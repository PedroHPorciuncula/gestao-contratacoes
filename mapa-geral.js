// Mapa da contratação, visão interativa (v6.8).
// Mapa geral por áreas e um mapa por procedimento. Os fluxos ficam em fluxos.js.
// Cada caixa mostra os projetos que estão ali agora, com dados, prazos e próximos passos.
const mapaGeral = (() => {
  const F = typeof FLUXOS_CONTRATACAO !== 'undefined' ? FLUXOS_CONTRATACAO : require('./fluxos.js');
  const DIA = 86400000;
  const normal = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // Lista de etapas de um procedimento: [{id, condicional}]
  function etapasDe(procId) {
    const proc = F.procedimentos[procId];
    if (!proc) return [];
    return proc.etapas.map(item => {
      const id = item.replace(/\?$/, '');
      return { id, condicional: item.endsWith('?'), ...F.etapas[id] };
    }).filter(etapa => etapa.nome);
  }

  // Qual procedimento o projeto segue. Credenciamento e adesão vêm do texto; o resto, do rito.
  function procedimentoDe(p) {
    const texto = normal([p?.modalidade, p?.regime, p?.pncpDados?.modalidade, p?.procedimento].join(' '));
    if (p?.procedimento && F.procedimentos[p.procedimento]) return { id: p.procedimento, aproximado: false };
    if (/credenci/.test(texto)) return { id: 'credenciamento', aproximado: false };
    if (/adesao|carona|ata de registro|\barp\b/.test(texto)) return { id: 'adesao', aproximado: false };
    let rito = p?.cronograma?.fluxo || '';
    if (!rito && typeof mapaContratacao !== 'undefined') rito = mapaContratacao.rito(p);
    if (!rito) {
      if (/inexig/.test(texto)) rito = 'inexigibilidade';
      else if (/dispens/.test(texto)) rito = 'dispensa';
      else if (/concorr/.test(texto)) rito = 'concorrencia';
      else if (/pregao/.test(texto)) rito = 'pregao';
    }
    if (F.procedimentos[rito]) return { id: rito, aproximado: false };
    if (F.ritosSemMapa[rito]) return { id: F.ritosSemMapa[rito], aproximado: rito !== 'dispensaEletronica', rito };
    return { id: 'pregao', aproximado: true };
  }

  const etapaKanban = p => {
    if (typeof stageOf === 'function') return stageOf(p).key;
    return p?.etapa || '';
  };
  const registroAtual = p => {
    const r = Array.isArray(p?.mapaTramitacao) ? p.mapaTramitacao.at(-1) : null;
    return r && !r.encerrado ? r : null;
  };

  // Acha a etapa do procedimento que corresponde a uma chave do quadro de andamento ou da tramitação.
  function casarEtapa(procId, chave) {
    const lista = etapasDe(procId);
    if (!chave) return { etapa: null, aproximada: false };
    const exata = lista.find(e => e.id === chave) || lista.find(e => (e.tambem || []).includes(chave));
    if (exata) return { etapa: exata, aproximada: false };
    const ref = F.etapas[chave] || Object.values(F.etapas).find(e => (e.tambem || []).includes(chave));
    const mesmaFase = ref && lista.find(e => e.fase === ref.fase);
    return { etapa: mesmaFase || null, aproximada: !!mesmaFase };
  }

  function hojeNum() {
    if (typeof cronograma !== 'undefined') return cronograma.hoje();
    return Math.floor(Date.parse(new Date().toISOString().slice(0, 10)) / DIA);
  }
  const dataNum = v => {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const t = Date.parse(v);
    return Number.isFinite(t) ? t / DIA : null;
  };

  // Dias úteis simples (segunda a sexta) entre duas datas, para comparar com o prazo de referência.
  function diasUteis(de, ate) {
    let n = 0;
    for (let d = de + 1; d <= ate; d++) { const s = new Date(d * DIA).getUTCDay(); if (s && s < 6) n++; }
    return n;
  }

  // Onde o projeto está: procedimento, etapa, área e há quanto tempo.
  function localizar(p, hoje = hojeNum()) {
    const proc = procedimentoDe(p);
    const reg = registroAtual(p);
    const chave = reg?.etapa || etapaKanban(p);
    let { etapa, aproximada } = casarEtapa(proc.id, chave);
    if (!etapa && !reg) { etapa = etapasDe(proc.id)[0]; aproximada = true; }
    const area = reg ? (F.equivalenciaAreas[reg.area] || 'outra') : etapa?.area || 'demandante';
    const atividade = (p?.cronograma?.atividades || []).find(a => a.chave === etapa?.id || a.chave === chave);
    const desdeTexto = reg?.entrada || atividade?.realInicio || '';
    const desde = dataNum(desdeTexto);
    const dias = desde === null ? null : Math.max(0, hoje - desde);
    const uteis = desde === null ? null : diasUteis(desde, hoje);
    const lista = etapasDe(proc.id);
    const i = etapa ? lista.findIndex(e => e.id === etapa.id) : -1;
    const proxima = i >= 0 ? lista.slice(i + 1).find(e => !e.condicional) || lista[i + 1] || null : null;
    const previsto = atividade?.fim || '';
    const prazoFinal = dataNum(p?.deadline);
    const alertas = [];
    if (prazoFinal !== null && prazoFinal < hoje) alertas.push('Prazo final do projeto vencido');
    if (dataNum(previsto) !== null && dataNum(previsto) < hoje && !atividade?.realFim) alertas.push('Etapa passou da data prevista no cronograma');
    if (uteis !== null && etapa?.prazo && uteis > etapa.prazo) alertas.push(`Na etapa há ${uteis} dias úteis, acima da referência de ${etapa.prazo}`);
    if (reg?.situacao === 'retorno') alertas.push('Devolvido para ajustes');
    return {
      projeto: p, procedimento: proc.id, procedimentoAproximado: proc.aproximado, etapa, etapaAproximada: aproximada,
      area, unidade: reg?.unidade || '', registro: reg, desde: desdeTexto, dias, uteis, proxima, previsto, alertas
    };
  }

  function distribuir(projetos, hoje) {
    return (projetos || []).map(p => localizar(p, hoje));
  }

  // Média real de permanência por área, a partir dos registros de tramitação.
  function mediasPorArea(projetos) {
    const soma = {};
    for (const p of projetos || []) {
      const regs = (p.mapaTramitacao || []).filter(r => dataNum(r.entrada) !== null);
      for (let i = 0; i < regs.length - 1; i++) {
        if (regs[i].encerrado) continue;
        const area = F.equivalenciaAreas[regs[i].area] || 'outra';
        const d = dataNum(regs[i + 1].entrada) - dataNum(regs[i].entrada);
        if (d < 0) continue;
        (soma[area] ??= []).push(d);
      }
    }
    return Object.fromEntries(Object.entries(soma).map(([a, l]) => [a, { media: Math.round(l.reduce((x, y) => x + y, 0) / l.length), n: l.length }]));
  }

  function valorDe(p) {
    for (const v of [p?.pncpDados?.estimado, p?.valorEstimado, p?.valor]) {
      const n = typeof v === 'string' ? Number(v.replace(/\./g, '').replace(',', '.')) : v;
      if (Number.isFinite(n) && n > 0) return n;
    }
    return null;
  }

  return { F, etapasDe, procedimentoDe, casarEtapa, localizar, distribuir, mediasPorArea, valorDe, diasUteis };
})();

if (typeof module !== 'undefined') module.exports = mapaGeral;

if (typeof window !== 'undefined' && typeof moduleView === 'function') {
  (() => {
    const g = mapaGeral, F = g.F;
    const e = typeof esc === 'function' ? esc : s => String(s ?? '');
    const st = { aba: 'geral', camada: 'projetos', sel: '', exemplo: false, sim: null, passo: 0 };
    let resize = null;
    const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
    const dataBr = v => v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : '';
    const situacoes = { producao: 'Em elaboração', analise: 'Em análise', assinatura: 'Aguardando assinatura', retorno: 'Devolvido para ajustes', espera: 'Aguardando providência' };

    function exemplos() {
      const h = typeof cronograma !== 'undefined' ? cronograma.hoje() : Math.floor(Date.now() / 86400000);
      const d = n => new Date((h - n) * 86400000).toISOString().slice(0, 10);
      return [
        { id: 'ex1', name: 'Aquisição de mobiliário de escritório', number: 'Processo fictício 001', modalidade: 'Pregão', etapa: 'juridico', phase: 1, deadline: d(-40), responsible: 'Ana', areaRequisitante: 'Área de logística', pncpDados: { estimado: 480000 },
          mapaTramitacao: [{ area: 'demandante', etapa: 'dod', entrada: d(30) }, { area: 'nupemc', etapa: 'pesquisa', entrada: d(22) }, { area: 'assjur', etapa: 'juridico', entrada: d(9), situacao: 'analise' }] },
        { id: 'ex2', name: 'Serviço de limpeza predial', number: 'Processo fictício 002', modalidade: 'Pregão', etapa: 'habilitacao', phase: 2, deadline: d(5), responsible: 'Bruno', areaRequisitante: 'Área de manutenção', pncpDados: { estimado: 2350000 } },
        { id: 'ex3', name: 'Licença de software jurídico', number: 'Processo fictício 003', modalidade: 'Inexigibilidade', etapa: 'tr', phase: 0, deadline: d(-80), responsible: 'Carla', areaRequisitante: 'Área de tecnologia' },
        { id: 'ex4', name: 'Credenciamento de peritos contábeis', number: 'Processo fictício 004', modalidade: 'Credenciamento', etapa: 'publicacao', phase: 2, deadline: d(-120), responsible: 'Daniel', areaRequisitante: 'Área demandante', pncpDados: { estimado: 300000 } },
        { id: 'ex5', name: 'Manutenção de ar-condicionado', number: 'Processo fictício 005', modalidade: 'Dispensa eletrônica', etapa: 'reserva', phase: 1, deadline: d(-15), responsible: 'Ana', pncpDados: { estimado: 55000 },
          mapaTramitacao: [{ area: 'coplo', etapa: 'reserva', entrada: d(12), situacao: 'espera' }] },
        { id: 'ex6', name: 'Notebooks por adesão a ata', number: 'Processo fictício 006', modalidade: 'Adesão a ata de registro de preços', etapa: 'esclarecimento', phase: 2, deadline: d(-25), responsible: 'Bruno', pncpDados: { estimado: 910000 } },
        { id: 'ex7', name: 'Reforma da sede regional', number: 'Processo fictício 007', modalidade: 'Concorrência', etapa: 'etp', phase: 0, deadline: d(-200), responsible: 'Carla', areaRequisitante: 'Área de engenharia' },
        { id: 'ex8', name: 'Material de expediente', number: 'Processo fictício 008', modalidade: 'Pregão', etapa: 'pesquisa', phase: 1, deadline: d(-30), responsible: 'Daniel', pncpDados: { estimado: 120000 } }
      ];
    }
    const lista = () => st.exemplo ? exemplos() : (typeof projects !== 'undefined' ? projects : []);

    // ---------- caixas ----------
    function caixa({ id, titulo, sub, nota, n, alertas, prazo, cond, contexto, num }) {
      return `<button type="button" class="mg-n${cond ? ' mg-cond' : ''}${contexto ? ' mg-ctx' : ''}${n ? ' mg-tem' : ''}${st.sel === id ? ' mg-sel' : ''}" id="mg-${e(id)}" data-k="${e(id)}" aria-pressed="${st.sel === id}">
        ${num ? `<span class="mg-num">${num}</span>` : ''}<strong>${e(titulo)}</strong><span class="mg-sub">${e(sub)}</span>
        ${nota ? `<span class="mg-nota">${e(nota)}</span>` : ''}
        <span class="mg-prazo">${prazo ? e(prazo) : ''}</span>
        ${n ? `<b class="mg-cont" aria-label="${n} projeto(s)">${n}</b>` : ''}${alertas ? `<b class="mg-al" aria-label="${alertas} com alerta">${alertas}</b>` : ''}</button>`;
    }

    function dadosGeral(locais) {
      const medias = g.mediasPorArea(lista());
      const cols = F.colunasGerais.map(([titulo, ids]) => [titulo, ids.map(id => {
        const a = F.areas[id], aqui = locais.filter(l => l.area === id);
        const ref = Object.values(F.etapas).filter(x => x.area === id);
        const m = medias[id];
        return { id, titulo: a.nome, sub: a.tecnico, contexto: a.contexto, n: aqui.length, alertas: aqui.filter(l => l.alertas.length).length,
          prazo: m ? `Média registrada: ${m.media} dias` : ref.length ? `${ref.length} etapas passam aqui` : '' };
      })]);
      const fios = F.ligacoesGerais.map(([a, b, tipo]) => [a, b, tipo === 'retorno']);
      return { cols, fios };
    }

    function dadosProc(procId, locais) {
      const etapas = g.etapasDe(procId);
      const fases = Object.keys(F.fases);
      const cols = fases.map(f => [F.fases[f], etapas.map((x, i) => ({ x, i })).filter(({ x }) => x.fase === f).map(({ x, i }) => {
        const aqui = locais.filter(l => l.procedimento === procId && l.etapa?.id === x.id);
        return { id: x.id, num: i + 1, titulo: x.nome, sub: F.areas[x.area]?.nome || '', cond: x.condicional, n: aqui.length,
          alertas: aqui.filter(l => l.alertas.length).length, prazo: x.prazo ? `Referência: ${x.prazo} dias úteis` : '', nota: x.condicional ? 'Quando aplicável' : '' };
      })]).filter(([, l]) => l.length);
      const fios = etapas.slice(1).map((x, i) => [etapas[i].id, x.id, false]);
      return { cols, fios, etapas };
    }

    // ---------- detalhe ----------
    function cartaoProjeto(l) {
      const p = l.projeto, v = g.valorDe(p), proc = F.procedimentos[l.procedimento];
      const sit = l.registro ? (situacoes[l.registro.situacao] || 'Em andamento') : 'Pela etapa do quadro de andamento';
      return `<li class="mg-proj${l.alertas.length ? ' mg-proj-al' : ''}"><div class="mg-proj-topo"><strong>${e(p.name || 'Sem objeto')}</strong>${v ? `<span class="mg-valor">${brl(v)}</span>` : ''}</div>
        <small>${e(p.number || 'Sem número')} · ${e(proc?.nome || '')}${l.procedimentoAproximado ? ' (a confirmar)' : ''} · ${e(l.etapa?.nome || 'Etapa não identificada')}${l.etapaAproximada ? ' (aproximada)' : ''}</small>
        <dl class="mg-fatos">
          <div><dt>Responsável</dt><dd>${e(p.responsible || 'Não informado')}</dd></div>
          <div><dt>Área demandante</dt><dd>${e(p.areaRequisitante || 'Não informada')}</dd></div>
          <div><dt>Situação</dt><dd>${e(sit)}${l.unidade ? ' · ' + e(l.unidade) : ''}</dd></div>
          <div><dt>Na etapa</dt><dd>${l.dias === null ? 'Sem data de entrada' : `${l.dias} dia(s) corridos${l.desde ? ' · desde ' + dataBr(l.desde) : ''}`}</dd></div>
          <div><dt>Previsto no cronograma</dt><dd>${l.previsto ? 'até ' + dataBr(l.previsto) : 'Sem cronograma'}</dd></div>
          <div><dt>Prazo final</dt><dd>${p.deadline ? dataBr(p.deadline) : 'Não definido'}</dd></div>
        </dl>
        ${l.proxima ? `<p class="mg-prox"><b>Próximo passo:</b> ${e(l.proxima.nome)} (${e(F.areas[l.proxima.area]?.nome || '')})</p>` : ''}
        ${l.alertas.map(a => `<p class="mg-alerta">${e(a)}</p>`).join('')}
        ${st.exemplo ? '' : `<div class="mg-acoes"><button type="button" class="secondary" data-abrir="${e(p.id)}">Abrir ficha</button><button type="button" class="secondary" data-tramitar="${e(p.id)}">Registrar tramitação</button></div>`}</li>`;
    }

    function detalheGeral(id, locais) {
      const a = F.areas[id];
      if (!a) return '';
      const aqui = locais.filter(l => l.area === id);
      const m = g.mediasPorArea(lista())[id];
      const etapasAqui = Object.entries(F.procedimentos).flatMap(([pid, pr]) => g.etapasDe(pid).filter(x => x.area === id).map(x => [x.nome, pr.nome]));
      const porEtapa = {};
      etapasAqui.forEach(([n, pr]) => (porEtapa[n] ??= []).push(pr));
      return `<div class="mg-tag">Nome técnico: ${e(a.tecnico)}</div><h3>${e(a.nome)}</h3><p class="mg-plain">${e(a.faz)}</p>
        <div class="mg-facts"><div><b>${aqui.length}</b><small>projeto(s) aqui agora</small></div><div><b>${aqui.filter(l => l.alertas.length).length}</b><small>com alerta</small></div>
        <div><b>${m ? m.media + ' dias' : 'Sem dados'}</b><small>${m ? `média registrada em ${m.n} passagem(ns)` : 'média de permanência (registre a tramitação)'}</small></div></div>
        <h4>Projetos nesta área</h4>${aqui.length ? `<ul class="mg-projs">${aqui.map(cartaoProjeto).join('')}</ul>` : '<p class="mg-nada">Nenhum projeto aqui agora.</p>'}
        ${Object.keys(porEtapa).length ? `<h4>O que acontece aqui</h4><ul class="mg-etapas">${Object.entries(porEtapa).map(([n, prs]) => `<li><b>${e(n)}</b><span>${e([...new Set(prs)].join(', '))}</span></li>`).join('')}</ul>` : ''}`;
    }

    function detalheProc(procId, id, locais) {
      const x = g.etapasDe(procId).find(t => t.id === id);
      if (!x) return '';
      const aqui = locais.filter(l => l.procedimento === procId && l.etapa?.id === id);
      return `<div class="mg-tag">Etapa ${g.etapasDe(procId).findIndex(t => t.id === id) + 1} · ${e(F.fases[x.fase])} · ${e(F.areas[x.area]?.nome || '')}${x.condicional ? ' · quando aplicável' : ''}</div>
        <h3>${e(x.nome)}</h3><p class="mg-plain">${e(x.leigo)}</p>
        <div class="mg-facts"><div><b>${aqui.length}</b><small>projeto(s) aqui agora</small></div><div><b>${x.prazo ? x.prazo + ' dias úteis' : '—'}</b><small>prazo de referência</small></div>
        <div><b>${e(x.proximo || '—')}</b><small>próximo passo</small></div></div>
        <h4>Projetos nesta etapa</h4>${aqui.length ? `<ul class="mg-projs">${aqui.map(cartaoProjeto).join('')}</ul>` : '<p class="mg-nada">Nenhum projeto aqui agora.</p>'}
        <h4>Base legal</h4><p>${e(x.base)}</p>
        <h4>Documentos esperados</h4><ul class="mg-docs">${(x.documentos || []).map(d => `<li>${e(d)}</li>`).join('')}</ul>`;
    }

    // ---------- fios ----------
    function desenharFios() {
      const dia = document.querySelector('.mg-dia'), svg = document.querySelector('.mg-fios');
      if (!dia || !svg || !dia.getBoundingClientRect) return;
      const b = dia.getBoundingClientRect();
      if (!b.width) return;
      const ctr = el => { const r = el.getBoundingClientRect(); return { l: r.left - b.left, r: r.right - b.left, t: r.top - b.top, b: r.bottom - b.top, x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; };
      const fios = JSON.parse(dia.dataset.fios || '[]');
      const sim = st.sim ? g.etapasDe(st.sim) : null;
      const acesos = sim && st.passo > 0 ? [sim[st.passo - 1].id, sim[st.passo].id] : [];
      const estreito = b.width < 760;
      svg.innerHTML = fios.map(([a, z, ret]) => {
        const A0 = document.getElementById('mg-' + a), Z0 = document.getElementById('mg-' + z);
        if (!A0 || !Z0) return '';
        const on = acesos.includes(a) && acesos.includes(z);
        if (estreito && !on) return '';
        const A = ctr(A0), Z = ctr(Z0);
        let d;
        if (Z.l >= A.r - 4 || A.l >= Z.r - 4) { const L = Z.l >= A.r - 4 ? A : Z, R = L === A ? Z : A, mx = (L.r + R.l) / 2; d = `M${L.r} ${L.y} C${mx} ${L.y} ${mx} ${R.y} ${R.l} ${R.y}`; }
        else { const T = A.y < Z.y ? A : Z, B = T === A ? Z : A, my = (T.b + B.t) / 2; d = `M${T.x} ${T.b} C${T.x} ${my} ${B.x} ${my} ${B.x} ${B.t}`; }
        return `<path d="${d}" class="${on ? 'mg-fio-on' : ret ? 'mg-fio-ret' : 'mg-fio'}"/>`;
      }).join('');
    }

    // ---------- tela ----------
    function abas() {
      const itens = [['geral', 'Mapa geral'], ...Object.entries(F.procedimentos).map(([id, p]) => [id, p.nome]), ['tramitacao', 'Acompanhar um projeto']];
      return `<nav class="mg-abas" aria-label="Mapas">${itens.map(([id, n]) => `<button type="button" data-aba="${id}" aria-pressed="${st.aba === id}">${e(n)}</button>`).join('')}</nav>`;
    }

    function desenhar() {
      const el = document.getElementById('extra');
      if (!el) return;
      if (st.aba === 'tramitacao') {
        el.innerHTML = `<div class="mg mg-envelope">${abas()}<div id="mp-alvo"></div></div>`;
        ligarAbas(el);
        anterior('mapa');
        return;
      }
      const locais = g.distribuir(lista());
      const geral = st.aba === 'geral';
      const proc = F.procedimentos[st.aba];
      const dados = geral ? dadosGeral(locais) : dadosProc(st.aba, locais);
      const ids = dados.cols.flatMap(([, l]) => l.map(c => c.id));
      if (!ids.includes(st.sel)) {
        const cheio = dados.cols.flatMap(([, l]) => l).sort((a, b) => b.n - a.n)[0];
        st.sel = cheio?.n ? cheio.id : ids[0];
      }
      const outros = geral ? locais.filter(l => l.area === 'outra') : locais.filter(l => l.procedimento === st.aba && !l.etapa);
      const semMapa = locais.filter(l => l.procedimentoAproximado).length;
      const doProc = geral ? locais.length : locais.filter(l => l.procedimento === st.aba).length;
      const legenda = st.camada === 'prazos'
        ? (geral ? 'Embaixo de cada área, a média de permanência registrada na tramitação ou quantas etapas passam por ela.' : 'Embaixo de cada etapa, o prazo de referência em dias úteis (cenário normal). Ajuste em fluxos.js.')
        : st.camada === 'atencao' ? 'Em vermelho, quantos projetos têm alerta: prazo vencido, etapa atrasada no cronograma, permanência acima da referência ou devolução.'
          : (geral ? 'Cada caixa é um local por onde o processo passa. O número verde mostra quantos projetos estão lá agora. Clique para ver quais são.' : 'Cada caixa é uma etapa, na ordem em que acontecem. Tracejada: só quando aplicável. O número verde mostra os projetos que estão nela.');
      el.innerHTML = `<div class="mg"><div class="mp-topo mg-titulo"><h2>Mapa da contratação</h2></div><div class="mg-topo"><div>
        <p class="mg-lede">${geral ? '<b>Em uma frase:</b> a área demandante pede, o planejamento e o orçamento preparam, o setor de contratações conduz com o controle jurídico, o agente seleciona o fornecedor e a autoridade decide e contrata.' : `<b>${e(proc.nome)}</b> · ${e(proc.grupo)} · ${e(proc.base)}. ${e(proc.resumo)}`}</p></div>
        <button type="button" class="secondary" data-exemplo>${st.exemplo ? 'Voltar aos meus projetos' : 'Ver com projetos de exemplo'}</button></div>
        ${abas()}
        ${st.exemplo ? '<p class="mg-aviso">Projetos fictícios, só para explorar o mapa.</p>' : ''}
        <div class="mg-ctl"><div class="mg-seg" role="group" aria-label="Camada">${[['projetos', 'Onde estão os projetos'], ['prazos', 'Prazos'], ['atencao', 'Pontos de atenção']].map(([id, n]) => `<button type="button" data-camada="${id}" aria-pressed="${st.camada === id}">${n}</button>`).join('')}</div>
          ${geral ? '' : `<button type="button" class="mg-play" data-sim aria-pressed="${st.sim === st.aba}">${st.sim === st.aba ? 'Encerrar o passo a passo' : `Ver ${e(proc.nome.toLowerCase())} passo a passo`}</button>`}
          <span class="mg-total">${doProc} projeto(s) ${geral ? 'no total' : 'neste procedimento'}</span></div>
        <p class="mg-leg">${legenda}</p>
        <div class="mg-board"><div class="mg-dia mg-c-${st.camada}" style="--cols:${dados.cols.length}" data-fios='${e(JSON.stringify(dados.fios))}'><svg class="mg-fios" aria-hidden="true"></svg>
          ${dados.cols.map(([t, l]) => `<div class="mg-col"><h3 class="mg-ch">${e(t)}</h3>${l.map(caixa).join('')}</div>`).join('')}</div>
          <div class="mg-cap" aria-live="polite"${st.sim === st.aba && !geral ? '' : ' hidden'}><span class="mg-k"></span><p></p><button type="button" class="secondary" data-passo="-1">Anterior</button><button type="button" class="secondary" data-passo="1">Próximo</button></div></div>
        ${outros.length ? `<p class="mg-aviso">${outros.length} projeto(s) ${geral ? 'registrados em outra área' : 'sem etapa identificada neste procedimento'}: ${outros.map(l => e(l.projeto.name)).join(', ')}.</p>` : ''}
        ${semMapa ? `<p class="mg-aviso">${semMapa} projeto(s) sem modalidade identificada ou com rito sem mapa próprio aparecem no mapa mais próximo. Confira a modalidade na ficha.</p>` : ''}
        <article class="mg-det" aria-live="polite">${geral ? detalheGeral(st.sel, locais) : detalheProc(st.aba, st.sel, locais)}</article>
        <details class="mg-gl"><summary>Palavras técnicas</summary><div>${F.glossario.map(([t, d]) => `<p><b>${e(t)}</b>${e(d)}</p>`).join('')}</div></details>
        <p class="mg-fonte">Fluxos de referência montados a partir da Lei 14.133/2021, com nomes genéricos de áreas. Prazos e documentos são ponto de partida para ajuste (arquivo fluxos.js). A posição de cada projeto vem do último registro de tramitação ou, na falta dele, da etapa do quadro de andamento.</p></div>`;
      ligarAbas(el);
      el.querySelector('[data-exemplo]').onclick = () => { st.exemplo = !st.exemplo; st.sel = ''; desenhar(); };
      el.querySelectorAll('[data-camada]').forEach(b => b.onclick = () => { st.camada = b.dataset.camada; desenhar(); });
      el.querySelectorAll('.mg-n').forEach(b => b.onclick = () => {
        st.sel = b.dataset.k; desenhar();
        const det = el.querySelector('.mg-det');
        if (innerWidth < 880 && det?.scrollIntoView) det.scrollIntoView({ block: 'start' });
        document.getElementById('mg-' + st.sel)?.focus({ preventScroll: true });
      });
      const sim = el.querySelector('[data-sim]');
      if (sim) sim.onclick = () => { if (st.sim === st.aba) st.sim = null; else { st.sim = st.aba; st.passo = 0; } desenhar(); };
      el.querySelectorAll('[data-passo]').forEach(b => b.onclick = () => {
        const n = g.etapasDe(st.aba).length;
        st.passo = Math.min(n - 1, Math.max(0, st.passo + Number(b.dataset.passo)));
        desenhar();
      });
      el.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => openProject(b.dataset.abrir));
      el.querySelectorAll('[data-tramitar]').forEach(b => b.onclick = () => {
        st.aba = 'tramitacao';
        if (typeof window.mapaTramitacaoAbrir === 'function') window.mapaTramitacaoAbrir(b.dataset.tramitar);
        desenhar();
      });
      if (st.sim === st.aba && !geral) {
        const etapas = g.etapasDe(st.aba), x = etapas[st.passo];
        st.sel = x.id;
        el.querySelectorAll('.mg-n').forEach(n => n.classList.toggle('mg-lit', n.dataset.k === x.id));
        el.querySelector('.mg-k').textContent = `Passo ${st.passo + 1} de ${etapas.length} · ${F.areas[x.area]?.nome || ''}`;
        el.querySelector('.mg-cap p').textContent = `${x.nome}: ${x.leigo}`;
        el.querySelector('[data-passo="-1"]').disabled = st.passo === 0;
        el.querySelector('[data-passo="1"]').disabled = st.passo === etapas.length - 1;
        el.querySelectorAll('.mg-n').forEach(n => n.classList.toggle('mg-sel', n.dataset.k === x.id));
        el.querySelector('.mg-det').innerHTML = detalheProc(st.aba, x.id, locais);
        el.querySelectorAll('.mg-det [data-abrir]').forEach(b => b.onclick = () => openProject(b.dataset.abrir));
      }
      const abaAtiva = el.querySelector('.mg-abas [aria-pressed="true"]');
      if (abaAtiva && abaAtiva.parentElement.scrollWidth > abaAtiva.parentElement.clientWidth) abaAtiva.parentElement.scrollLeft = abaAtiva.offsetLeft - 24;
      requestAnimationFrame(desenharFios);
      if (typeof ResizeObserver === 'function') {
        resize?.disconnect();
        resize = new ResizeObserver(() => desenharFios());
        resize.observe(el.querySelector('.mg-dia'));
      }
    }

    function ligarAbas(el) {
      el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => {
        st.aba = b.dataset.aba; st.sel = ''; if (st.sim !== st.aba) st.sim = null;
        desenhar();
        el.querySelector(`[data-aba="${st.aba}"]`)?.focus({ preventScroll: true });
      });
    }

    document.addEventListener('keydown', ev => {
      if (!st.sim || location.hash !== '#mapa' || st.aba !== st.sim) return;
      if (ev.key === 'ArrowRight') document.querySelector('[data-passo="1"]')?.click();
      if (ev.key === 'ArrowLeft') document.querySelector('[data-passo="-1"]')?.click();
      if (ev.key === 'Escape') { st.sim = null; desenhar(); }
    });

    const anterior = moduleView;
    moduleView = function(modo) {
      if (modo !== 'mapa') { resize?.disconnect(); return anterior(modo); }
      if (window.mapaGeralAba) { st.aba = window.mapaGeralAba; window.mapaGeralAba = ''; }
      desenhar();
    };
    window.mapaGeralEstado = st;
    window.mapaGeralDesenhar = desenhar;
    if (location.hash === '#mapa') route();
  })();
}
