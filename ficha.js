// Versão 6.3 · ficha do projeto enxuta.
// Reorganiza a ficha montada pelos outros módulos (app, propostas, cronograma, mapa, interface, central)
// sem mudar o formato dos dados: os mesmos campos continuam gravados nos mesmos lugares.
// Se a ficha não tiver a estrutura esperada, nada é alterado e a tela anterior continua valendo.
(() => {
  if (typeof renderProject !== 'function') return;
  const REGIME_PADRAO = 'Lei 14.133/2021';
  const ABAS = [['resumo', 'Resumo'], ['dados', 'Dados'], ['andamento', 'Andamento'], ['precos', 'Preços'], ['documentos', 'Documentos'], ['historico', 'Histórico']];
  const ANTIGAS = ['resumo', 'dados', 'tarefas', 'tempo', 'precos', 'documentos', 'assistente', 'historico'];
  const DE_PARA = { tarefas: 'andamento', tempo: 'andamento', assistente: 'resumo' };
  let aba = 'resumo', fichaAtual = null;

  const el = (tag, attrs = {}, ...filhos) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    n.append(...filhos.filter(Boolean));
    return n;
  };
  const normal = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const regimeAntigo = p => !!normal(p.regime) && normal(p.regime) !== normal(REGIME_PADRAO);
  const dataBr = v => (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v.split('-').reverse().join('/') : '';

  // Campo com rótulo: move o controle existente (que já sabe salvar) para dentro de um novo rótulo.
  function campo(rotulo, controle, extra) {
    if (!controle) return null;
    const l = el('label', { class: 'f63' }, el('span', { text: rotulo }), controle);
    if (extra) l.append(el('small', { class: 'muted', text: extra }));
    return l;
  }
  function bloco(titulo, ...itens) {
    const corpo = el('div', { class: 'grade63' }, ...itens);
    return el('section', { class: 'bloco63' }, el('h3', { text: titulo }), corpo);
  }
  function dobra(titulo, aberto, ...itens) {
    const d = el('details', { class: 'dobra63' }, el('summary', { text: titulo }), ...itens);
    d.open = !!aberto;
    return d;
  }
  // Remove o rótulo antigo que ficava solto antes do controle (formato do app.js: <label>…</label><input>).
  function soltarRotulo(controle) {
    const antes = controle?.previousElementSibling;
    if (antes?.tagName === 'LABEL' && !antes.contains(controle)) antes.remove();
  }
  const ctl = (raiz, chave) => raiz.querySelector(`[onchange^="change('${chave}'"]`);

  // Pequenas sincronizações para que a mesma informação não fique diferente em dois lugares.
  function sincronizar(p) {
    let mudou = false;
    const inicio = p.cronograma?.inicio;
    if (inicio && /^\d{4}-\d{2}-\d{2}$/.test(inicio) && p.start !== inicio) { p.start = inicio; mudou = true; }
    if (!p.modalidade && p.cronograma?.fluxo && typeof mapaContratacao !== 'undefined') {
      const nome = mapaContratacao.classificacao({ cronograma: p.cronograma }).nome;
      if (mapaContratacao.modalidades.includes(nome)) { p.modalidade = nome; mudou = true; }
    }
    if (mudou) { const anterior = active; active = p; save(); active = anterior; }
  }

  function avisoModalidade(p, alvo) {
    if (!alvo || typeof mapaContratacao === 'undefined') return;
    const c = mapaContratacao.classificacao(p);
    alvo.hidden = !c.conflito;
    alvo.replaceChildren();
    if (!c.conflito) return;
    const nomes = c.fontes.map(([k]) => k);
    const passos = [];
    if (nomes.includes('Campo anterior')) passos.push('ajuste ou limpe o campo antigo de regime');
    if (nomes.includes('Cronograma')) passos.push('gere de novo as datas em "Cronograma e classificação" (aba Andamento)');
    if (nomes.includes('PNCP')) passos.push('confira a contratação vinculada no PNCP');
    alvo.append('Atenção: as informações sobre a modalidade não batem (' + c.fontes.map(([k, v]) => k + ': ' + v).join(' · ') + ').' +
      (passos.length ? ' Se a modalidade acima estiver certa, ' + passos.join('; ') + '.' : ''));
    if (nomes.includes('Campo anterior')) {
      const b = el('button', { type: 'button', class: 'secondary', text: 'Ver campo antigo' });
      b.onclick = () => { const d = $('slot63regime')?.closest('details'); if (d) { d.hidden = false; d.open = true; d.querySelector('input')?.focus(); } };
      alvo.append(' ', b);
    }
  }

  function montarDados(painel, p, extras) {
    const q = s => painel.querySelector(s);
    const objeto = ctl(painel, 'name'), processo = ctl(painel, 'number'), tipo = ctl(painel, 'kind');
    const fase = ctl(painel, 'phase'), etapa = q('#etapasel'), prazo = ctl(painel, 'deadline');
    const inicio = ctl(painel, 'start'), resp = ctl(painel, 'responsible'), riscos = ctl(painel, 'risks');
    const regime = ctl(painel, 'regime'), modo = q('#mode62'), fonteModo = q('#source62');
    const areaReq = q('#areaRequisitante'), areaTec = q('#areaTecnica'), pncp = q('#pncpbox');
    const mercado = ctl(painel, 'market'), externo = ctl(painel, 'external'), excluir = q('button.danger[onclick^="removeProject"]');
    if (!objeto || !processo || !etapa || !prazo || !regime) return false;

    [objeto, processo, tipo, fase, prazo, inicio, resp, riscos, regime, mercado, externo].forEach(soltarRotulo);
    if (modo) modo.closest('label')?.replaceWith(modo);

    // Data de início: quando há cronograma, ele é a fonte; o campo vira só leitura para não haver duas datas.
    let campoInicio = campo('Início', inicio);
    if (inicio && p.cronograma?.inicio) {
      inicio.value = p.start || '';
      inicio.readOnly = true;
      inicio.title = 'Definida no cronograma';
      campoInicio = campo('Início', inicio, 'Definido no cronograma (aba Andamento).');
    }
    const aviso = el('p', { class: 'aviso63', role: 'status' });
    const notaRegime = (!p.modalidade && regimeAntigo(p)) ? el('small', { class: 'muted', text: 'No cadastro anterior consta: "' + p.regime + '". Escolha a modalidade correspondente.' }) : null;
    const blocos = [
      bloco('Identificação',
        el('div', { class: 'largo' }, campo('Objeto', objeto)),
        campo('Processo', processo),
        campo('Tipo de objeto', tipo),
        el('div', { class: 'largo' }, campo('Modalidade ou contratação direta', modo), notaRegime, aviso)),
      bloco('Situação e prazos',
        campo('Etapa atual', etapa, 'A fase é atualizada automaticamente pela etapa.'),
        campoInicio,
        campo('Prazo', prazo)),
      bloco('Responsáveis',
        campo('Área requisitante', areaReq),
        campo('Área técnica', areaTec),
        campo('Responsável', resp))
    ];
    const dobras = [];
    if (pncp) dobras.push(dobra(p.pncp ? 'Contratação no PNCP · vinculada' : 'Contratação no PNCP · vincular', !!p.pncp, el('div', { id: 'slot63pncp' }, pncp)));
    if (riscos) dobras.push(dobra('Riscos e medidas de tratamento' + (p.risks ? '' : ' · opcional'), !!p.risks, riscos));
    // Campo antigo "regime jurídico": só aparece se tiver algo diferente do padrão.
    const slotRegime = el('div', { id: 'slot63regime' }, regime);
    const dRegime = dobra('Informação do cadastro anterior (regime)', false, el('p', { class: 'muted', text: 'Campo das versões anteriores. Se a modalidade já está escolhida acima, pode deixar só "' + REGIME_PADRAO + '".' }), slotRegime);
    dRegime.hidden = !regimeAntigo(p);
    dobras.push(dRegime);
    if (excluir) dobras.push(dobra('Excluir projeto', false, el('p', { class: 'muted', text: 'Apaga o projeto e tudo o que foi registrado nele. Faça um backup antes.' }), excluir));

    // Guarda o que não é desta aba para outras abas; qualquer outro elemento desconhecido fica no fim, sem se perder.
    extras.mercado = mercado; extras.externo = externo;
    const conhecidos = new Set([objeto, processo, tipo, fase, etapa, prazo, inicio, resp, riscos, regime, modo, fonteModo, areaReq, areaTec, pncp, mercado, externo, excluir]);
    const desconhecidos = [...painel.querySelectorAll('input,select,textarea,button')].filter(n => ![...conhecidos].some(c => c && (c === n || c.contains(n))) && !(pncp && pncp.contains(n)));
    fonteModo?.remove();
    painel.replaceChildren(...blocos, ...dobras);
    if (desconhecidos.length) painel.append(el('div', { class: 'grade63' }, ...desconhecidos));
    avisoModalidade(p, aviso);
    for (const c of [modo, regime]) c?.addEventListener('change', () => setTimeout(() => avisoModalidade(active, aviso)));
    return true;
  }

  function montarAndamento(destino, p, tarefas, tempo, cgFicha, mapa) {
    destino.replaceChildren();
    const topo = el('div', { class: 'row topo63' });
    if (cgFicha) topo.append(...cgFicha.childNodes);
    if (mapa) { mapa.textContent = 'Registrar tramitação ↗'; mapa.title = 'Abre o Mapa da contratação'; topo.append(mapa); }
    destino.append(topo);
    destino.append(el('h3', { text: 'Cronograma' }), tempo);
    tempo.hidden = false;
    if (typeof cronogramaDaFicha === 'function') cronogramaDaFicha(tempo, p);
    destino.append(el('h3', { text: 'Tarefas por fase' }));
    // Cada fase vira um bloco recolhível; a fase atual fica aberta.
    const nos = [...tarefas.childNodes];
    let atual = null, i = -1;
    for (const n of nos) {
      if (n.nodeType === 1 && n.tagName === 'H2') {
        i++;
        const st = p.status?.[i] || [];
        const feitas = st.filter(x => x === 'ok').length, aplic = st.filter(x => x !== 'na').length;
        atual = dobra(`${n.textContent} · ${feitas} de ${aplic} concluídas`, i === p.phase);
        destino.append(atual);
      } else if (atual) atual.append(n);
      else destino.append(n);
    }
  }

  function escolha(nome, opcoes, aoEscolher) {
    const g = el('div', { class: 'escolha63', role: 'radiogroup' });
    for (const [valor, texto] of opcoes) {
      const r = el('input', { type: 'radio', name: nome, value: valor });
      r.onchange = () => aoEscolher(valor);
      g.append(el('label', {}, r, ' ' + texto));
    }
    return g;
  }

  function montarPrecos(painel, mercado) {
    const pesquisar = painel.querySelector('[data-pesquisar]');
    const h2Cot = [...painel.querySelectorAll('h2')].find(h => /Pesquisa de preços/.test(h.textContent));
    const gradeCot = painel.querySelector('#item')?.closest('.grid');
    const btnCot = painel.querySelector('button[onclick^="addQuote"]');
    const lista = painel.querySelector('#quotes'), prop = painel.querySelector('#propbox');
    const h2Pesq = [...painel.querySelectorAll('h2')].find(h => /Pesquisas oficiais/.test(h.textContent));
    const pesq = painel.querySelector('#researches');
    const notas = ctl(painel, 'notes');
    if (!gradeCot || !btnCot || !lista) return null;
    soltarRotulo(notas);
    h2Cot?.remove(); h2Pesq?.remove();

    // Formulário de proposta: separa o formulário da lista de propostas.
    let formProp = null, listaProp = null;
    if (prop) {
      prop.querySelector('h2')?.remove();
      const grade = prop.querySelector('.grid'), acoes = prop.querySelector('#pf_salvar')?.closest('.row');
      const ajuda = prop.querySelector('p.muted'), status = prop.querySelector('#pf_status');
      formProp = el('div', { class: 'form63', hidden: '' }, ajuda, grade, acoes, status);
      listaProp = prop.querySelector('#proplist');
      const exportar = acoes?.querySelector('[onclick^="propExportar"]');
      if (exportar) listaProp?.before(exportar);
      prop.replaceChildren(...[exportar, listaProp].filter(Boolean));
    }
    const formCot = el('div', { class: 'form63', hidden: '' },
      el('p', { class: 'muted', text: 'Para preços de sites, contratações similares, catálogos ou outras fontes que não sejam proposta de fornecedor.' }), gradeCot, btnCot);
    btnCot.style.marginTop = '8px';

    const caixa = el('div', { class: 'novo63', hidden: '' });
    const radios = escolha('fonte63', [['fornecedor', 'Proposta de fornecedor'], ['outra', 'Outra fonte (site, contratação similar, catálogo)']], v => {
      if (formProp) formProp.hidden = v !== 'fornecedor';
      formCot.hidden = v !== 'outra';
    });
    caixa.append(el('p', { class: 'pergunta63', text: 'De onde vem o preço?' }), radios, ...[formProp, formCot].filter(Boolean));
    const adicionar = el('button', { type: 'button', text: '＋ Adicionar preço' });
    adicionar.onclick = () => { caixa.hidden = !caixa.hidden; adicionar.setAttribute('aria-expanded', String(!caixa.hidden)); };
    adicionar.setAttribute('aria-expanded', 'false');
    if (pesquisar) pesquisar.textContent = 'Pesquisar preços oficiais (Compras.gov.br)';
    const itens = [
      el('div', { class: 'row topo63' }, adicionar, pesquisar), caixa,
      el('h3', { text: 'Propostas de fornecedores' }), prop,
      el('h3', { text: 'Preços de outras fontes' }), lista,
      el('h3', { text: 'Pesquisas oficiais salvas' }), pesq
    ];
    if (mercado) itens.push(dobra('Anotações sobre fornecedores, CCTs e composição de custos', !!active?.market, mercado));
    painel.replaceChildren(...itens.filter(Boolean));
    return { caixa, radios, formProp, adicionar, notas };
  }

  function montarDocumentos(painel, notas) {
    const h2 = painel.querySelector('h2'), gradeLink = painel.querySelector('#docname')?.closest('.grid');
    const btnLink = painel.querySelector('button[onclick^="addDoc"]'), docs = painel.querySelector('#docs');
    const gradeArq = painel.querySelector('#privatefile')?.closest('.grid'), btnArq = painel.querySelector('button[onclick^="uploadPrivate"]');
    const statusArq = painel.querySelector('#filestatus'), arqs = painel.querySelector('#privatefiles');
    const ajudaArq = [...painel.querySelectorAll('p.muted')].find(x => /50 MB/.test(x.textContent));
    if (!gradeLink || !btnLink || !docs || !gradeArq || !btnArq || !arqs) return false;
    h2?.remove();
    const formLink = el('div', { class: 'form63', hidden: '' }, el('p', { class: 'muted', text: 'Para documentos que estão no SEI, no Drive ou em outro endereço HTTPS.' }), gradeLink, btnLink);
    const formArq = el('div', { class: 'form63', hidden: '' }, ajudaArq, gradeArq, btnArq, statusArq);
    const caixa = el('div', { class: 'novo63', hidden: '' });
    caixa.append(el('p', { class: 'pergunta63', text: 'Como você quer guardar o documento?' }),
      escolha('doc63', [['link', 'Registrar um link'], ['arquivo', 'Enviar um arquivo do computador']], v => { formLink.hidden = v !== 'link'; formArq.hidden = v !== 'arquivo'; }),
      formLink, formArq);
    const adicionar = el('button', { type: 'button', text: '＋ Adicionar documento' });
    adicionar.setAttribute('aria-expanded', 'false');
    adicionar.onclick = () => { caixa.hidden = !caixa.hidden; adicionar.setAttribute('aria-expanded', String(!caixa.hidden)); };
    const itens = [el('div', { class: 'row topo63' }, adicionar), caixa,
      el('h3', { text: 'Documentos por link' }), docs,
      el('h3', { text: 'Arquivos enviados' }), arqs];
    if (notas) { notas.setAttribute('aria-label', 'Anotações e links soltos'); itens.push(el('h3', { text: 'Anotações e links soltos' }), notas); }
    painel.replaceChildren(...itens);
    return true;
  }

  function montarHistorico(painel, externo, p) {
    if (externo && (p.external || '').trim()) {
      painel.append(dobra('Anotações antigas da fase externa', false,
        el('p', { class: 'muted', text: 'Campo das versões anteriores. Para novos atos e decisões, use o registro acima.' }),
        campo('Atos, decisões e prazos da fase externa', externo)));
    }
  }

  const anterior = renderProject;
  renderProject = function (id) {
    anterior(id);
    const ed = $('editor'), p = projects.find(x => x.id === id);
    if (!ed || ed.hidden || !p) return;
    try { arrumar(ed, p); } catch (erro) { console.error('Ficha 6.3: mantida a tela anterior.', erro); }
  };

  function arrumar(ed, p) {
    const nav = ed.querySelector(':scope > .abas6');
    if (!nav) return;
    const paineis = [];
    for (let n = nav.nextElementSibling; n; n = n.nextElementSibling) if (n.tagName === 'DIV') paineis.push(n);
    if (paineis.length !== ANTIGAS.length) return;
    const P = Object.fromEntries(ANTIGAS.map((k, i) => [k, paineis[i]]));
    const anteriorAtiva = ANTIGAS.find(k => !P[k].hidden) || 'resumo';
    if (fichaAtual !== p.id) aba = 'resumo';
    else if (!ABAS.some(([k]) => k === aba)) aba = DE_PARA[anteriorAtiva] || anteriorAtiva;
    fichaAtual = p.id;

    sincronizar(p);
    const extras = {};
    if (!montarDados(P.dados, p, extras)) return;
    const precos = montarPrecos(P.precos, extras.mercado);
    montarDocumentos(P.documentos, precos?.notas);
    montarHistorico(P.historico, extras.externo, p);

    // Andamento: tarefas + cronograma + tramitação em uma aba só.
    const andamento = el('div', { id: 'andamento63' });
    const cg = ed.querySelector(':scope > .cg-ficha');
    const mapa = [...nav.children].find(b => !b.dataset.page);
    montarAndamento(andamento, p, P.tarefas, P.tempo, cg, mapa);
    cg?.remove();
    P.tarefas.remove();

    // Assistente vira um botão no topo da ficha.
    const ia = P.assistente.querySelector('button[onclick^="consultarProjeto"]');
    const topo = ed.firstElementChild;
    if (ia && topo) { ia.className = 'secondary ia63'; ia.textContent = 'Consultar IA sobre este projeto'; topo.append(ia); }
    P.assistente.remove();

    const novos = { resumo: P.resumo, dados: P.dados, andamento, precos: P.precos, documentos: P.documentos, historico: P.historico };
    nav.replaceChildren();
    nav.classList.add('abas63');
    let ultimo = nav;
    for (const [k, rotulo] of ABAS) {
      const b = el('button', { class: 'secondary', 'data-page': k, text: rotulo });
      b.onclick = () => selecionar(k);
      nav.append(b);
      ultimo.after(novos[k]);
      ultimo = novos[k];
    }
    function selecionar(k) {
      aba = k;
      for (const [chave] of ABAS) {
        novos[chave].hidden = chave !== k;
        nav.querySelector(`[data-page="${chave}"]`).setAttribute('aria-pressed', String(chave === k));
      }
    }
    selecionar(aba);
    ed.classList.add('ficha63');
  }

  // O PNCP recria a sua caixa logo depois do campo antigo de regime; aqui ela volta para o bloco certo.
  if (typeof pncpSection === 'function') {
    const pncpOriginal = pncpSection;
    pncpSection = function (...args) {
      const r = pncpOriginal.apply(this, args);
      const slot = $('slot63pncp'), box = $('pncpbox');
      if (slot && box && box.parentElement !== slot) slot.replaceChildren(box);
      return r;
    };
  }
  // Editar uma proposta abre o formulário de proposta.
  if (typeof propEditar === 'function') {
    const editarOriginal = propEditar;
    propEditar = function (...args) {
      const caixa = document.querySelector('#editor .novo63');
      const r = document.querySelector('#editor input[name="fonte63"][value="fornecedor"]');
      if (caixa && r) { caixa.hidden = false; r.checked = true; r.onchange(); }
      return editarOriginal.apply(this, args);
    };
  }
  // No cadastro de novo projeto, a modalidade substitui o campo de regime (que mantém o valor padrão).
  const regimeNovo = document.querySelector('.novo6 input[name=regime]');
  if (regimeNovo) regimeNovo.closest('label').hidden = true;
})();
