// 5.9: propostas de fornecedores (ficha do projeto) e fornecedores do item pesquisado (aba Pesquisa de preços).
// As propostas ficam em p.propostas, dentro do JSON do projeto (mesma gravação de p.quotes e p.pesquisas; sem tabela nova).
// Os fornecedores do item vêm dos próprios registros de preços do Compras.gov.br já carregados (niFornecedor/nomeFornecedor).
// Os dados cadastrais vêm da BrasilAPI (espelho dos dados abertos de CNPJ da Receita Federal), consultada direto do navegador.

const propSituacoes = [
  ['a_solicitar', 'A solicitar'],
  ['solicitada', 'Solicitada'],
  ['recebida', 'Recebida'],
  ['sem_resposta', 'Sem resposta'],
  ['recusada', 'Recusou cotar'],
  ['desconsiderada', 'Desconsiderada']
];
const propSitNome = k => (propSituacoes.find(([v]) => v === k) || [k, k])[1];
let propEditando = null;

// ---------- funções puras (testadas em test/propostas.test.cjs) ----------
function propDigits(v) { return String(v ?? '').replace(/\D/g, ''); }
function propCnpjValido(v) {
  const d = propDigits(v);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = n => { let s = 0, w = n - 7; for (let i = 0; i < n; i++) { s += Number(d[i]) * w--; if (w < 2) w = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}
function propCnpjFmt(v) { const d = propDigits(v); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : String(v ?? ''); }
// CPF de pessoa física: mostrado mascarado (LGPD), como no Portal da Transparência.
function propDocFmt(v) { const d = propDigits(v); if (d.length === 11) return '***.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-**'; return propCnpjFmt(v); }
function propDiasEntre(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
function propAlertas(x, hoje) {
  const out = [];
  if (x.cnpj && !propCnpjValido(x.cnpj)) out.push('CNPJ inválido');
  if (x.situacao === 'recebida') {
    if (!Number.isFinite(x.valor) || x.valor <= 0) out.push('Recebida sem valor unitário');
    if (!x.cnpj) out.push('Sem CNPJ do fornecedor');
    if (!x.data) out.push('Sem data da proposta');
    else if (propDiasEntre(x.data, hoje) > 180) out.push('Proposta com mais de 6 meses');
    if (x.validade && x.validade < hoje) out.push('Validade vencida');
  }
  if (x.situacao === 'solicitada' && x.solicitadaEm && propDiasEntre(x.solicitadaEm, hoje) > 10) out.push('Sem resposta há mais de 10 dias');
  return out;
}
function propResumo(list) {
  const grupos = Object.create(null);
  for (const x of list) {
    if (x.situacao !== 'recebida' || !Number.isFinite(x.valor) || x.valor <= 0) continue;
    const k = String(x.item || '').trim() + (x.unidade ? ' (' + String(x.unidade).trim() + ')' : '');
    (grupos[k] ??= []).push(x.valor);
  }
  return Object.entries(grupos).map(([item, v]) => {
    const a = [...v].sort((p, q) => p - q), n = a.length, m = n >> 1;
    return { item, n, media: a.reduce((s, y) => s + y, 0) / n, mediana: n % 2 ? a[m] : (a[m - 1] + a[m]) / 2, min: a[0], max: a[n - 1] };
  });
}
// Agrupa os registros de preços por fornecedor (CNPJ/CPF), com número de vendas, UFs, marcas, menor preço e mediana.
function fornAgregar(rows) {
  const by = new Map();
  for (const r of rows) {
    const ni = propDigits(r.niFornecedor), nome = String(r.nomeFornecedor || '').trim();
    if (!ni && !nome) continue;
    const k = ni || nome.toUpperCase();
    let f = by.get(k);
    if (!f) by.set(k, f = { ni, nome, vendas: 0, ufs: new Set(), marcas: new Set(), precos: [], ultima: '', orgaos: new Set(), unidades: new Set() });
    f.vendas++;
    if (r.estado) f.ufs.add(String(r.estado));
    if (r.marca && String(r.marca).trim()) f.marcas.add(String(r.marca).trim().toUpperCase());
    if (r.nomeOrgao) f.orgaos.add(String(r.nomeOrgao));
    const u = typeof marketUnit === 'function' ? marketUnit(r) : '';
    if (u) f.unidades.add(u);
    const p = Number(r.precoUnitario);
    if (Number.isFinite(p) && p > 0) f.precos.push(p);
    const d = typeof r.dataResultado === 'string' ? r.dataResultado.slice(0, 10) : '';
    if (d > f.ultima) f.ultima = d;
  }
  return [...by.values()].map(f => {
    const a = f.precos.sort((x, y) => x - y), n = a.length, m = n >> 1;
    return { ni: f.ni, nome: f.nome, vendas: f.vendas, ufs: [...f.ufs].sort(), marcas: [...f.marcas], orgaos: f.orgaos.size, unidades: [...f.unidades], ultima: f.ultima, menor: n ? a[0] : null, mediana: n ? (n % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : null };
  }).sort((a, b) => b.vendas - a.vendas || String(b.ultima).localeCompare(String(a.ultima)) || a.nome.localeCompare(b.nome));
}

// ---------- ficha do projeto: propostas de fornecedores ----------
const propHoje = () => new Date().toLocaleDateString('sv-SE');
const propData = v => v ? String(v).split('-').reverse().join('/') : '';
function propostasSection() {
  const p = active, ed = $('editor');
  if (!p || !ed || ed.hidden) return;
  const anchor = $('quotes');
  if (!anchor) return;
  $('propbox')?.remove();
  propEditando = null;
  const box = document.createElement('div');
  box.id = 'propbox';
  box.innerHTML = `<h2>Propostas de fornecedores</h2>
<p class="muted">Pesquisa direta com fornecedores (IN SEGES/ME 65/2021, art. 5º, IV): registre cada pedido de cotação, inclusive os que não responderam, com a data e o documento recebido. Anexe o PDF em "Arquivos privados" ou informe o link.</p>
<div class="grid">
<div><label for="pf_fornecedor">Fornecedor (razão social) *</label><input id="pf_fornecedor" maxlength="200"></div>
<div><label for="pf_cnpj">CNPJ</label><input id="pf_cnpj" maxlength="18" inputmode="numeric" placeholder="00.000.000/0000-00"></div>
<div><label for="pf_contato">Contato (e-mail, telefone, responsável)</label><input id="pf_contato" maxlength="300"></div>
<div><label for="pf_situacao">Situação</label><select id="pf_situacao">${propSituacoes.map(([v, t]) => `<option value="${v}"${v === 'recebida' ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
<div style="grid-column:1/-1"><label for="pf_item">Item / descrição *</label><input id="pf_item" maxlength="500"></div>
<div><label for="pf_unidade">Unidade</label><input id="pf_unidade" maxlength="60"></div>
<div><label for="pf_qtd">Quantidade</label><input id="pf_qtd" type="number" min="0" step="any"></div>
<div><label for="pf_valor">Valor unitário (R$)</label><input id="pf_valor" type="number" min="0" step="0.01"></div>
<div><label for="pf_solicitada">Data da solicitação</label><input id="pf_solicitada" type="date"></div>
<div><label for="pf_data">Data da proposta</label><input id="pf_data" type="date"></div>
<div><label for="pf_validade">Validade até</label><input id="pf_validade" type="date"></div>
<div style="grid-column:span 2"><label for="pf_link">Link do documento (HTTPS)</label><input id="pf_link" type="url" maxlength="1000"></div>
<div style="grid-column:1/-1"><label for="pf_obs">Observações (condições, frete, garantia, motivo de desconsiderar)</label><textarea id="pf_obs" maxlength="2000" style="min-height:60px"></textarea></div>
</div>
<div class="row" style="margin-top:8px"><button id="pf_salvar" type="button" onclick="propSalvar()">Registrar proposta</button><button type="button" class="secondary" onclick="propLimpar()">Limpar</button><button type="button" class="secondary" onclick="propExportar()">Exportar propostas (Excel)</button></div>
<p id="pf_status" role="status" class="muted"></p>
<div id="proplist"></div>`;
  anchor.insertAdjacentElement('afterend', box);
  propLista();
}
function propCampos() {
  const g = id => $(id).value.trim();
  const num = id => $(id).value === '' ? null : Number($(id).value);
  return { fornecedor: g('pf_fornecedor'), cnpj: propDigits(g('pf_cnpj')), contato: g('pf_contato'), situacao: $('pf_situacao').value, item: g('pf_item'), unidade: g('pf_unidade'), quantidade: num('pf_qtd'), valor: num('pf_valor'), solicitadaEm: $('pf_solicitada').value, data: $('pf_data').value, validade: $('pf_validade').value, link: g('pf_link'), obs: g('pf_obs') };
}
function propLimpar() {
  for (const id of ['pf_fornecedor', 'pf_cnpj', 'pf_contato', 'pf_item', 'pf_unidade', 'pf_qtd', 'pf_valor', 'pf_solicitada', 'pf_data', 'pf_validade', 'pf_link', 'pf_obs']) $(id).value = '';
  $('pf_situacao').value = 'recebida';
  propEditando = null;
  $('pf_salvar').textContent = 'Registrar proposta';
  $('pf_status').textContent = '';
}
function propSalvar() {
  const p = active; if (!p) return;
  const x = propCampos(), st = $('pf_status');
  const erro = !x.fornecedor ? 'Informe o fornecedor.' : !x.item ? 'Informe o item ou a descrição.' :
    x.cnpj && x.cnpj.length !== 14 ? 'O CNPJ deve ter 14 dígitos.' :
    x.cnpj && !propCnpjValido(x.cnpj) ? 'CNPJ inválido (dígitos verificadores não conferem).' :
    x.valor !== null && (!Number.isFinite(x.valor) || x.valor < 0) ? 'Valor unitário inválido.' :
    x.quantidade !== null && (!Number.isFinite(x.quantidade) || x.quantidade < 0) ? 'Quantidade inválida.' :
    x.situacao === 'recebida' && x.valor === null ? 'Proposta recebida precisa do valor unitário.' :
    x.link && !safeLink(x.link) ? 'O link precisa começar com https://.' :
    x.data && x.validade && x.validade < x.data ? 'A validade não pode ser anterior à data da proposta.' : '';
  if (erro) { st.textContent = erro; return; }
  const list = (p.propostas ??= []);
  const agora = new Date().toISOString();
  if (propEditando) {
    const i = list.findIndex(y => y.id === propEditando);
    if (i < 0) { st.textContent = 'A proposta em edição não existe mais.'; return; }
    list[i] = { ...list[i], ...x, alteradoEm: agora };
    (p.history ??= []).push(agora + ' — Proposta de fornecedor alterada: ' + x.fornecedor + ' (' + propSitNome(x.situacao) + ')');
  } else {
    list.push({ id: crypto.randomUUID(), criadoEm: agora, origem: 'manual', ...x });
    (p.history ??= []).push(agora + ' — Proposta de fornecedor registrada: ' + x.fornecedor + ' (' + propSitNome(x.situacao) + (x.valor !== null ? ', ' + brl.format(x.valor) : '') + ')');
  }
  save();
  propLimpar();
  st.textContent = 'Proposta gravada no projeto.';
  propLista();
  propHistorico();
}
function propHistorico() { if ($('history') && active) $('history').innerHTML = active.history.map(h => `<p>${esc(h)}</p>`).join(''); }
function propEditar(id) {
  const x = (active?.propostas || []).find(y => y.id === id); if (!x) return;
  const set = (k, v) => { $(k).value = v ?? ''; };
  set('pf_fornecedor', x.fornecedor); set('pf_cnpj', x.cnpj ? propCnpjFmt(x.cnpj) : ''); set('pf_contato', x.contato); set('pf_situacao', x.situacao || 'recebida');
  set('pf_item', x.item); set('pf_unidade', x.unidade); set('pf_qtd', x.quantidade); set('pf_valor', x.valor); set('pf_solicitada', x.solicitadaEm);
  set('pf_data', x.data); set('pf_validade', x.validade); set('pf_link', x.link); set('pf_obs', x.obs);
  propEditando = id;
  $('pf_salvar').textContent = 'Salvar alterações';
  $('pf_status').textContent = 'Editando a proposta de ' + x.fornecedor + '.';
  $('pf_fornecedor').focus();
}
function propSituacao(id, v) {
  const x = (active?.propostas || []).find(y => y.id === id); if (!x || x.situacao === v) return;
  const de = propSitNome(x.situacao);
  x.situacao = v; x.alteradoEm = new Date().toISOString();
  if (v === 'recebida' && !x.data) x.data = propHoje();
  active.history.push(x.alteradoEm + ' — Proposta de ' + x.fornecedor + ': ' + de + ' → ' + propSitNome(v));
  save(); propLista(); propHistorico();
}
function propRemover(id) {
  const list = active?.propostas || [], i = list.findIndex(y => y.id === id); if (i < 0) return;
  if (!confirm('Remover a proposta de ' + list[i].fornecedor + '? Para manter o registro nos autos, prefira a situação "Desconsiderada".')) return;
  const x = list.splice(i, 1)[0];
  active.history.push(new Date().toISOString() + ' — Proposta de fornecedor removida: ' + x.fornecedor);
  if (propEditando === id) propLimpar();
  save(); propLista(); propHistorico();
}
function propLista() {
  const el = $('proplist'); if (!el || !active) return;
  const list = active.propostas || [], hoje = propHoje();
  if (!list.length) { el.innerHTML = '<p class="muted">Nenhuma proposta registrada.</p>'; return; }
  const conta = k => list.filter(x => x.situacao === k).length;
  const rows = list.map(x => {
    const al = propAlertas(x, hoje), tot = Number.isFinite(x.valor) && Number.isFinite(x.quantidade) && x.quantidade > 0 ? x.valor * x.quantidade : null;
    const link = safeLink(x.link);
    return `<tr${al.length ? ' class="propalerta"' : ''}><td><select aria-label="Situação" onchange="propSituacao('${esc(x.id)}',this.value)">${propSituacoes.map(([v, t]) => `<option value="${v}"${v === x.situacao ? ' selected' : ''}>${t}</option>`).join('')}</select></td>
<td><strong>${esc(x.fornecedor)}</strong>${x.cnpj ? '<br><span class="muted">' + esc(propCnpjFmt(x.cnpj)) + '</span>' : ''}${x.contato ? '<br><span class="muted">' + esc(x.contato) + '</span>' : ''}</td>
<td>${esc(x.item)}${x.obs ? `<details><summary class="muted">Observações</summary>${esc(x.obs)}</details>` : ''}</td>
<td>${x.quantidade ?? ''} ${esc(x.unidade || '')}</td>
<td>${Number.isFinite(x.valor) ? brl.format(x.valor) : ''}</td><td>${tot === null ? '' : brl.format(tot)}</td>
<td>${x.solicitadaEm ? 'Pedido: ' + propData(x.solicitadaEm) + '<br>' : ''}${x.data ? 'Proposta: ' + propData(x.data) : ''}${x.validade ? '<br>Validade: ' + propData(x.validade) : ''}</td>
<td>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : ''}</td>
<td>${al.map(a => `<div class="propwarn">⚠ ${esc(a)}</div>`).join('')}</td>
<td class="row" style="flex-wrap:nowrap"><button type="button" class="secondary" onclick="propEditar('${esc(x.id)}')">Editar</button><button type="button" class="secondary" onclick="propRemover('${esc(x.id)}')">Remover</button></td></tr>`;
  }).join('');
  const resumo = propResumo(list).map(r => `<p>${esc(r.item)}: ${r.n} proposta(s) recebida(s) • média ${brl.format(r.media)} • mediana ${brl.format(r.mediana)} • mín. ${brl.format(r.min)} • máx. ${brl.format(r.max)}${r.n < 3 ? ' • <span class="propwarn">menos de 3 propostas: justifique nos autos</span>' : ''}</p>`).join('');
  el.innerHTML = `<p class="muted">${list.length} registro(s): ${conta('recebida')} recebida(s), ${conta('solicitada')} aguardando resposta, ${conta('sem_resposta') + conta('recusada')} sem cotação, ${conta('a_solicitar')} a solicitar.</p>
<div class="scroll"><table class="proptable"><tr><th>Situação</th><th>Fornecedor</th><th>Item</th><th>Qtd.</th><th>Valor unit.</th><th>Total</th><th>Datas</th><th>Documento</th><th>Alertas</th><th></th></tr>${rows}</table></div>${resumo}
<p class="muted">Estatísticas apenas das propostas recebidas, agrupadas pelo texto do item e unidade. Não representam automaticamente o preço estimado.</p>`;
}
function propExportar() {
  const p = active; if (!p) return;
  const list = p.propostas || [];
  if (!list.length) { $('pf_status').textContent = 'Nenhuma proposta para exportar.'; return; }
  const hoje = propHoje();
  const head = ['Situação', 'Fornecedor', 'CNPJ', 'Contato', 'Item', 'Unidade', 'Quantidade', 'Valor unitário (R$)', 'Valor total (R$)', 'Data da solicitação', 'Data da proposta', 'Validade', 'Link do documento', 'Observações', 'Alertas', 'Origem'];
  const rows = list.map(x => [propSitNome(x.situacao), x.fornecedor, x.cnpj ? propCnpjFmt(x.cnpj) : '', x.contato, x.item, x.unidade, Number.isFinite(x.quantidade) ? x.quantidade : '', Number.isFinite(x.valor) ? x.valor : '', Number.isFinite(x.valor) && Number.isFinite(x.quantidade) ? x.valor * x.quantidade : '', propData(x.solicitadaEm), propData(x.data), propData(x.validade), x.link, x.obs, propAlertas(x, hoje).join('; '), x.origem === 'manual' ? 'Registro manual' : (x.origem || '')]);
  const resumo = [['Propostas de fornecedores'], ['Projeto', p.name], ['Processo', p.number], ['Gerado em', new Date().toLocaleString('pt-BR')], [], ['Item', 'Propostas recebidas', 'Média (R$)', 'Mediana (R$)', 'Mínimo (R$)', 'Máximo (R$)'], ...propResumo(list).map(r => [r.item, r.n, r.media, r.mediana, r.min, r.max])];
  const blob = marketWorkbook({ 'Propostas': [head, ...rows], 'Resumo': resumo });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'propostas-' + String(p.number || p.name || 'projeto').replace(/[^\w.-]+/g, '-').slice(0, 60) + '.xlsx';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- aba Pesquisa de preços: fornecedores do item ----------
const fornCache = new Map();
let fornLista = [];
async function fornReceita(cnpj) {
  cnpj = propDigits(cnpj);
  if (fornCache.has(cnpj)) return fornCache.get(cnpj);
  const fontes = ['https://brasilapi.com.br/api/cnpj/v1/' + cnpj, 'https://minhareceita.org/' + cnpj];
  let ultimo;
  for (const url of fontes) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (r.status === 404) throw Error('CNPJ não encontrado na base da Receita');
      if (!r.ok) throw Error('HTTP ' + r.status);
      const d = await r.json();
      const tel = [d.ddd_telefone_1, d.ddd_telefone_2].map(t => String(t || '').trim()).filter(Boolean);
      const out = {
        cnpj, fonte: url, consultadoEm: new Date().toISOString(),
        razao: d.razao_social || '', fantasia: d.nome_fantasia || '', situacao: d.descricao_situacao_cadastral || '', dataSituacao: d.data_situacao_cadastral || '',
        porte: d.porte || '', abertura: d.data_inicio_atividade || '', cnae: [d.cnae_fiscal, d.cnae_fiscal_descricao].filter(Boolean).join(' - '),
        endereco: [[d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(' '), d.numero, d.complemento, d.bairro].filter(Boolean).join(', '),
        municipio: [d.municipio, d.uf].filter(Boolean).join('/'), cep: d.cep || '',
        telefones: tel, email: d.email || '', simples: d.opcao_pelo_simples === true ? 'Sim' : d.opcao_pelo_simples === false ? 'Não' : '', mei: d.opcao_pelo_mei === true ? 'Sim' : d.opcao_pelo_mei === false ? 'Não' : ''
      };
      fornCache.set(cnpj, out);
      return out;
    } catch (e) { ultimo = e; if (/não encontrado/.test(e.message)) break; }
  }
  throw ultimo || Error('Consulta indisponível');
}
function fornContato(c) { return c ? [c.email, ...c.telefones.map(t => t.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3'))].filter(Boolean).join(' • ') : ''; }
function fornClear() { fornLista = []; const el = $('fornbox'); if (el) { el.hidden = true; el.textContent = ''; } }
function fornRender() {
  let el = $('fornbox');
  if (!el) { const r = $('marketresults'); if (!r) return; el = document.createElement('div'); el.id = 'fornbox'; r.insertAdjacentElement('afterend', el); }
  if (!marketState || !priceTypes.includes(marketState.tipo)) { fornClear(); return; }
  const items = marketEligible();
  fornLista = fornAgregar(items.map(it => it.row));
  el.hidden = false;
  if (!fornLista.length) { el.innerHTML = '<h3>Fornecedores deste item</h3><p class="muted">Nenhum fornecedor identificado nos registros carregados.</p>'; return; }
  const desc = String(items[0]?.row.descricaoItem || '').slice(0, 120);
  el.innerHTML = `<h3>Fornecedores deste item (${fornLista.length})</h3>
<p class="muted">Empresas que venderam o código ${esc(marketState.codigo)}${desc ? ' (' + esc(desc) + ')' : ''} nos ${items.length} registro(s) carregados e filtrados acima, a partir do Compras.gov.br. Para mais fornecedores, carregue mais páginas ou retire filtros. "Dados da Receita" consulta situação cadastral, endereço e contato pela BrasilAPI (dados abertos de CNPJ da Receita Federal); confira no SICAF antes de contratar.</p>
<div class="row" style="margin-bottom:8px"><input id="fornfiltro" placeholder="Filtrar por nome, CNPJ ou UF" style="max-width:320px" oninput="fornFiltrar()"><button type="button" class="secondary" onclick="fornExportar()">Exportar fornecedores (Excel)</button></div>
<p id="fornstatus" class="muted" role="status"></p>
<div class="scroll" style="max-height:480px"><table class="forntable"><thead><tr><th>Fornecedor</th><th>CNPJ / CPF</th><th>Vendas</th><th>UF</th><th>Última venda</th><th>Menor preço</th><th>Mediana</th><th>Marcas</th><th></th></tr></thead><tbody>${fornLista.map((f, i) => `<tr data-i="${i}" data-t="${esc((f.nome + ' ' + f.ni + ' ' + f.ufs.join(' ')).toLowerCase())}"><td>${esc(f.nome)}</td><td>${esc(propDocFmt(f.ni))}</td><td>${f.vendas}</td><td>${esc(f.ufs.join(', '))}</td><td>${esc(propData(f.ultima))}</td><td>${f.menor === null ? '' : brl.format(f.menor)}</td><td>${f.mediana === null ? '' : brl.format(f.mediana)}</td><td>${esc(f.marcas.slice(0, 3).join(', '))}${f.marcas.length > 3 ? '…' : ''}</td><td class="row" style="flex-wrap:nowrap">${f.ni.length === 14 ? `<button type="button" class="secondary" onclick="fornDetalhe(${i},this)">Dados da Receita</button>` : ''}<button type="button" class="secondary" onclick="fornAdicionar(${i},this)">Adicionar ao projeto</button></td></tr>`).join('')}</tbody></table></div>`;
}
function fornFiltrar() { const v = $('fornfiltro').value.toLowerCase().trim(); for (const tr of document.querySelectorAll('#fornbox tr[data-t]')) { tr.hidden = !!v && !tr.dataset.t.includes(v); const d = tr.nextElementSibling; if (d?.classList.contains('forndet')) d.hidden = tr.hidden; } }
async function fornDetalhe(i, btn) {
  const f = fornLista[i], tr = btn.closest('tr'); if (!f) return;
  const aberto = tr.nextElementSibling?.classList.contains('forndet') ? tr.nextElementSibling : null;
  if (aberto) { aberto.remove(); btn.textContent = 'Dados da Receita'; return; }
  btn.disabled = true; btn.textContent = 'Consultando…';
  const det = document.createElement('tr'); det.className = 'forndet'; const td = det.insertCell(); td.colSpan = 9; tr.after(det);
  try {
    const c = await fornReceita(f.ni);
    const ativa = /ativa/i.test(c.situacao);
    td.innerHTML = `<div class="grid forngrid"><div><strong>Razão social</strong><br>${esc(c.razao)}${c.fantasia ? '<br><span class="muted">' + esc(c.fantasia) + '</span>' : ''}</div>
<div><strong>Situação cadastral</strong><br><span class="${ativa ? '' : 'propwarn'}">${ativa ? '' : '⚠ '}${esc(c.situacao || 'Não informada')}</span>${c.dataSituacao ? ' desde ' + esc(propData(c.dataSituacao)) : ''}</div>
<div><strong>Porte</strong><br>${esc(c.porte)}${c.simples ? ' • Simples: ' + esc(c.simples) : ''}${c.mei ? ' • MEI: ' + esc(c.mei) : ''}</div>
<div><strong>Abertura</strong><br>${esc(propData(c.abertura))}</div>
<div style="grid-column:span 2"><strong>Atividade principal (CNAE)</strong><br>${esc(c.cnae)}</div>
<div style="grid-column:span 2"><strong>Endereço</strong><br>${esc(c.endereco)} • ${esc(c.municipio)}${c.cep ? ' • CEP ' + esc(c.cep) : ''}</div>
<div><strong>Contato</strong><br>${esc(fornContato(c) || 'Não informado na Receita')}</div></div>
<p class="muted">Fonte: <a href="${esc(c.fonte)}" target="_blank" rel="noopener noreferrer">${esc(new URL(c.fonte).hostname)}</a>, consulta em ${esc(new Date(c.consultadoEm).toLocaleString('pt-BR'))}. Contato informado na Receita pode estar desatualizado.</p>`;
    btn.textContent = 'Fechar dados';
  } catch (e) { td.innerHTML = '<p class="muted">Consulta indisponível: ' + esc(e.message) + '</p>'; btn.textContent = 'Dados da Receita'; }
  btn.disabled = false;
}
async function fornAdicionar(i, btn) {
  const f = fornLista[i], st = $('fornstatus'); if (!f) return;
  const p = projects.find(x => x.id === $('marketproject').value);
  if (!p) { st.textContent = 'Escolha o projeto de destino no seletor "Selecione o projeto", acima da tabela de preços.'; $('marketproject').focus(); return; }
  const codigo = String(marketState?.codigo ?? '');
  const ja = (p.propostas || []).find(x => x.cnpj && x.cnpj === f.ni && x.codigo === codigo);
  if (ja) { st.textContent = f.nome + ' já está nas propostas do projeto "' + p.name + '" para este código.'; return; }
  btn.disabled = true;
  let c = null;
  if (f.ni.length === 14) { try { c = await fornReceita(f.ni); } catch { } }
  const row = marketEligible().map(it => it.row).find(r => propDigits(r.niFornecedor) === f.ni) || {};
  const agora = new Date().toISOString();
  (p.propostas ??= []).push({
    id: crypto.randomUUID(), criadoEm: agora, origem: 'Compras.gov.br (código ' + codigo + ')', codigo, situacao: 'a_solicitar',
    fornecedor: c?.razao || f.nome, cnpj: f.ni.length === 14 ? f.ni : '', contato: fornContato(c), item: String(row.descricaoItem || ('Código ' + codigo)).slice(0, 500), unidade: f.unidades[0] || '',
    quantidade: null, valor: null, solicitadaEm: '', data: '', validade: '', link: '',
    obs: f.vendas + ' venda(s) do item no Compras.gov.br; última em ' + propData(f.ultima) + (f.menor === null ? '' : '; menor preço ' + brl.format(f.menor)) + (c && !/ativa/i.test(c.situacao) ? '. ATENÇÃO: situação cadastral ' + c.situacao : '') + '.'
  });
  (p.history ??= []).push(agora + ' — Fornecedor adicionado às propostas (a solicitar): ' + (c?.razao || f.nome) + ', a partir da pesquisa do código ' + codigo);
  const prev = active; active = p; save(); active = prev;
  btn.textContent = 'Adicionado ✓';
  st.textContent = (c?.razao || f.nome) + ' adicionado às propostas do projeto "' + p.name + '" como "A solicitar".';
  if (prev === p && $('proplist')) { propLista(); propHistorico(); }
}
function fornExportar() {
  if (!fornLista.length) return;
  const head = ['Fornecedor', 'CNPJ / CPF', 'Vendas do item', 'UFs', 'Órgãos compradores', 'Última venda', 'Menor preço (R$)', 'Mediana (R$)', 'Unidades', 'Marcas', 'Situação cadastral', 'Porte', 'Município/UF', 'Contato'];
  const rows = fornLista.map(f => { const c = fornCache.get(f.ni); return [f.nome, propDocFmt(f.ni), f.vendas, f.ufs.join(', '), f.orgaos, propData(f.ultima), f.menor ?? '', f.mediana ?? '', f.unidades.join('; '), f.marcas.join('; '), c?.situacao || '', c?.porte || '', c?.municipio || '', fornContato(c)]; });
  const blob = marketWorkbook({ 'Fornecedores': [head, ...rows], 'Fonte': [['Fornecedores do item'], ['Código', String(marketState?.codigo ?? '')], ['Fonte', 'Compras.gov.br (registros carregados e filtrados)'], ['Dados cadastrais', 'BrasilAPI / dados abertos de CNPJ da Receita Federal, apenas dos fornecedores consultados'], ['Gerado em', new Date().toLocaleString('pt-BR')], ...(marketState?.sources || []).map(u => ['Fonte consultada', u])] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fornecedores-' + String(marketState?.codigo ?? 'item') + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- ligações com o app.js (sem alterar o código existente) ----------
if (typeof window !== 'undefined' && typeof renderProject === 'function') {
  const _propRenderProject = renderProject;
  renderProject = function (id) { _propRenderProject(id); propostasSection(); };
  const _fornMarketRender = marketRender;
  marketRender = function (...a) { const r = _fornMarketRender(...a); try { fornRender(); } catch (e) { console.error(e); } return r; };
  const _fornClearMarket = clearMarket;
  clearMarket = function (...a) { const r = _fornClearMarket(...a); fornClear(); return r; };
  // Os filtros locais da pesquisa chamam a marketRender original; a lista de fornecedores acompanha os mesmos filtros.
  for (const id of ['marketstart', 'marketend', 'marketorg', 'marketuasg', 'marketunit', 'marketqmin', 'marketqmax']) $(id)?.addEventListener('input', () => { try { fornRender(); } catch (e) { console.error(e); } });
}
if (typeof module !== 'undefined') module.exports = { propDigits, propCnpjValido, propCnpjFmt, propDocFmt, propAlertas, propResumo, fornAgregar };
