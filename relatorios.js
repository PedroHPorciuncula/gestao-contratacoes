// Versão 6.5 · aba Relatórios.
// Quatro relatórios (carteira, prazos e agenda, resumo do projeto, gerencial do mês), todos montados a partir
// de um mesmo "modelo" que vira tela, PDF (impressão com cabeçalho do órgão) e Excel formatado (uma aba por quadro).
// Só lê os dados dos projetos: nada é gravado no banco. O cabeçalho do órgão e as colunas escolhidas ficam no navegador.
(() => {
  const C = typeof cronograma !== 'undefined' ? cronograma : null;
  const e = esc;
  const hoje = () => new Date().toLocaleDateString('sv-SE');
  const dia = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? Date.parse(v + 'T00:00:00Z') / 86400000 : null;
  const br = v => typeof fmtData === 'function' ? fmtData(v) : String(v || '');
  const moeda = n => Number.isFinite(n) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
  const guardar = (k, v) => { try { localStorage.setItem('rel65.' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
  const ler = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem('rel65.' + k)); return v ?? padrao; } catch { return padrao; } };

  // ---------- Informações derivadas de cada projeto ----------
  const modalidade = p => typeof mapaContratacao !== 'undefined' ? mapaContratacao.classificacao(p).nome : (p.modalidade || 'Não informada');
  const etapa = p => typeof stageOf === 'function' ? stageOf(p).nome : '';
  const proxima = p => { const f = phaseInfo(p, p.phase); return f.doing[0] || f.next || 'Sem tarefa pendente nesta fase'; };
  const concluido = p => pct(p) >= 100;
  const diasPrazo = p => { const d = dia(p.deadline); return d === null ? null : d - dia(hoje()); };
  const situacaoPrazo = p => {
    const d = diasPrazo(p);
    if (d === null) return 'Sem prazo';
    if (concluido(p)) return 'Concluído';
    if (d < 0) return `Vencido há ${-d} dia(s)`;
    if (d === 0) return 'Vence hoje';
    return `Faltam ${d} dia(s)`;
  };
  const nomeEtapaCg = (chave, plano) => (plano?.semEstudos && chave === 'tr') ? 'Termo de Referência'
    : C?.extras?.[chave] || (typeof stages !== 'undefined' && stages.find(s => s.key === chave)?.nome) || chave;
  const atividades = p => (p.cronograma?.atividades || []).filter(a => !['margem'].includes(a.chave));
  const atrasoUteis = (p, a, ref) => {
    if (!C) return 0;
    const fim = C.dataNum(a.fim); if (fim === null) return 0;
    return C.atraso(fim, ref ?? C.hoje(), new Set(p.cronograma?.feriados || []));
  };
  const registros = p => (p.history || []).map(x => { const m = /^(\d{4}-\d{2}-\d{2})T[\d:.]+Z\s*[—-]\s*(.*)$/s.exec(String(x)); return m ? { data: m[1], texto: m[2], bruto: x } : null; }).filter(Boolean);
  const precosPorItem = p => {
    const grupos = {};
    for (const q of p.quotes || []) if (Number.isFinite(q.price)) (grupos[q.item] ??= { cot: [], prop: [] }).cot.push(q.price);
    for (const x of p.propostas || []) if (x.situacao === 'recebida' && Number.isFinite(x.valor)) (grupos[x.item] ??= { cot: [], prop: [] }).prop.push(x.valor);
    return Object.entries(grupos).map(([item, g]) => {
      const v = [...g.cot, ...g.prop].sort((a, b) => a - b), m = v.length >> 1;
      const mediana = v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : NaN;
      return { item, n: v.length, cot: g.cot.length, prop: g.prop.length, media: v.reduce((s, x) => s + x, 0) / (v.length || 1), mediana, min: v[0], max: v.at(-1) };
    });
  };

  // ---------- 1. Carteira ----------
  const COLUNAS = [
    ['processo', 'Processo', p => p.number || ''], ['objeto', 'Objeto', p => p.name], ['tipo', 'Tipo de objeto', p => p.kind || ''],
    ['modalidade', 'Modalidade', modalidade], ['fase', 'Fase', p => phases[p.phase] || ''], ['etapa', 'Etapa atual', etapa],
    ['proxima', 'Próxima providência', proxima], ['areaReq', 'Área requisitante', p => p.areaRequisitante || ''],
    ['areaTec', 'Área técnica', p => p.areaTecnica || ''], ['responsavel', 'Responsável', p => p.responsible || ''],
    ['inicio', 'Início', p => br(p.start)], ['prazo', 'Prazo', p => br(p.deadline)], ['situacao', 'Situação do prazo', situacaoPrazo],
    ['tarefas', '% de tarefas', p => pct(p) + '%'], ['prioridade', 'Prioridade', p => p.prioridade || ''],
    ['precos', 'Preços registrados', p => String((p.quotes || []).length + (p.propostas || []).length)]
  ];
  const PADRAO_COLUNAS = ['processo', 'objeto', 'modalidade', 'etapa', 'proxima', 'areaReq', 'responsavel', 'prazo', 'situacao'];
  const filtrosCarteira = { busca: '', fase: '', modalidade: '', area: '', responsavel: '', situacao: 'andamento', ordem: 'prazo' };
  const distintos = f => [...new Set(projects.map(f).map(v => String(v || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const SITUACOES = { todas: 'Todas', andamento: 'Em andamento', atrasadas: 'Com prazo vencido', proximas: 'Vencem em até 30 dias', concluidas: 'Concluídas' };

  function carteira() {
    const f = filtrosCarteira, q = f.busca.trim().toLocaleLowerCase('pt-BR');
    const cols = COLUNAS.filter(([k]) => ler('colunas', PADRAO_COLUNAS).includes(k) || k === 'objeto');
    const lista = projects.filter(p => {
      const d = diasPrazo(p);
      const sit = { todas: true, andamento: !concluido(p), atrasadas: !concluido(p) && d !== null && d < 0,
        proximas: !concluido(p) && d !== null && d >= 0 && d <= 30, concluidas: concluido(p) }[f.situacao];
      return sit && (!q || [p.name, p.number, p.areaRequisitante, p.responsible].join(' ').toLocaleLowerCase('pt-BR').includes(q))
        && (f.fase === '' || String(p.phase) === f.fase) && (!f.modalidade || modalidade(p) === f.modalidade)
        && (!f.area || (p.areaRequisitante || '').trim() === f.area) && (!f.responsavel || (p.responsible || '').trim() === f.responsavel);
    }).sort((a, b) => f.ordem === 'objeto' ? a.name.localeCompare(b.name, 'pt-BR') : f.ordem === 'fase' ? a.phase - b.phase || (diasPrazo(a) ?? 1e9) - (diasPrazo(b) ?? 1e9)
      : (diasPrazo(a) ?? 1e9) - (diasPrazo(b) ?? 1e9));
    const filtros = [SITUACOES[f.situacao], f.fase !== '' && 'Fase: ' + phases[f.fase], f.modalidade && 'Modalidade: ' + f.modalidade,
      f.area && 'Área requisitante: ' + f.area, f.responsavel && 'Responsável: ' + f.responsavel, q && 'Busca: ' + f.busca].filter(Boolean).join(' · ');
    return {
      titulo: 'Relatório da carteira de contratações', filtros,
      cartoes: [['Projetos no relatório', lista.length], ['Com prazo vencido', lista.filter(p => !concluido(p) && (diasPrazo(p) ?? 0) < 0).length],
        ['Vencem em até 30 dias', lista.filter(p => !concluido(p) && diasPrazo(p) !== null && diasPrazo(p) >= 0 && diasPrazo(p) <= 30).length]],
      secoes: [{ titulo: 'Contratações', aba: 'Carteira', colunas: cols.map(c => c[1]), linhas: lista.map(p => cols.map(c => c[2](p))),
        destaque: lista.map(p => !concluido(p) && (diasPrazo(p) ?? 0) < 0), vazio: 'Nenhuma contratação com esses filtros.' }]
    };
  }
  function controlesCarteira() {
    const f = filtrosCarteira, sel = (k, rotulo, opcoes) => `<label class="f63"><span>${rotulo}</span><select data-f="${k}">${opcoes.map(([v, t]) => `<option value="${e(v)}" ${String(f[k]) === String(v) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
    const escolhidas = ler('colunas', PADRAO_COLUNAS);
    return `<div class="grade63 rel65-filtros">
      <label class="f63"><span>Buscar</span><input data-f="busca" value="${e(f.busca)}" placeholder="Objeto, processo, área"></label>
      ${sel('situacao', 'Situação', Object.entries(SITUACOES))}
      ${sel('fase', 'Fase', [['', 'Todas'], ...phases.map((x, i) => [i, x])])}
      ${sel('modalidade', 'Modalidade', [['', 'Todas'], ...distintos(modalidade).map(x => [x, x])])}
      ${sel('area', 'Área requisitante', [['', 'Todas'], ...distintos(p => p.areaRequisitante).map(x => [x, x])])}
      ${sel('responsavel', 'Responsável', [['', 'Todos'], ...distintos(p => p.responsible).map(x => [x, x])])}
      ${sel('ordem', 'Ordenar por', [['prazo', 'Prazo'], ['objeto', 'Objeto'], ['fase', 'Fase']])}
    </div>
    <details class="dobra63"><summary>Colunas do relatório (${escolhidas.length + (escolhidas.includes('objeto') ? 0 : 1)})</summary><div class="escolha63 rel65-colunas">
      ${COLUNAS.map(([k, t]) => `<label><input type="checkbox" data-coluna="${k}" ${escolhidas.includes(k) || k === 'objeto' ? 'checked' : ''} ${k === 'objeto' ? 'disabled' : ''}> ${t}</label>`).join('')}
      <button type="button" class="secondary" data-colunas-padrao>Voltar ao padrão</button></div></details>`;
  }

  // ---------- 2. Prazos e agenda ----------
  const estadoPrazos = { janela: 30 };
  function prazos() {
    const n = estadoPrazos.janela, h = hoje(), hd = dia(h);
    const pend = projects.filter(p => !concluido(p));
    const vencidos = pend.filter(p => (diasPrazo(p) ?? 0) < 0).sort((a, b) => diasPrazo(a) - diasPrazo(b));
    const proximos = pend.filter(p => diasPrazo(p) !== null && diasPrazo(p) >= 0 && diasPrazo(p) <= n).sort((a, b) => diasPrazo(a) - diasPrazo(b));
    const etapasAtrasadas = [], etapasProximas = [];
    for (const p of projects) for (const a of atividades(p)) {
      if (a.realFim || ['divulgacao', 'esclarecimento'].includes(a.chave)) continue;
      const fim = dia(a.fim); if (fim === null) continue;
      const linha = [p.number || '', p.name, nomeEtapaCg(a.chave, p.cronograma), br(a.fim)];
      if (fim < hd) etapasAtrasadas.push([...linha, String(atrasoUteis(p, a) || (hd - fim)), a.realInicio ? 'Em andamento' : 'Não iniciada', p.responsible || '']);
      else if (fim - hd <= n) etapasProximas.push([...linha, String(fim - hd), a.realInicio ? 'Em andamento' : 'Não iniciada', p.responsible || '']);
    }
    etapasAtrasadas.sort((a, b) => Number(b[4]) - Number(a[4])); etapasProximas.sort((a, b) => Number(a[4]) - Number(b[4]));
    const agenda = [];
    for (const p of projects) {
      const itens = typeof window.eventosProjeto === 'function' ? window.eventosProjeto(p) : [];
      for (const it of itens) { const d = dia(it.data); if (d !== null && d >= hd && d - hd <= n) agenda.push([br(it.data), it.hora || '', it.titulo, it.tipo, p.number || '', p.name]); }
      for (const a of atividades(p)) {
        if (!C?.marcos?.[a.chave]) continue;
        const data = ['pregao', 'sessao', 'disputa'].includes(a.chave) ? a.inicio : a.fim, d = dia(data);
        if (d !== null && d >= hd && d - hd <= n) agenda.push([br(data), '', C.marcos[a.chave], 'Marco do cronograma', p.number || '', p.name]);
      }
    }
    agenda.sort((a, b) => a[0].split('/').reverse().join('').localeCompare(b[0].split('/').reverse().join('')) || a[1].localeCompare(b[1]));
    const linhaProj = (p, extra) => [p.number || '', p.name, br(p.deadline), extra, etapa(p), p.responsible || ''];
    return {
      titulo: 'Relatório de prazos e agenda', filtros: `Hoje (${br(h)}) e os próximos ${n} dias`,
      cartoes: [['Prazos vencidos', vencidos.length], [`Prazos nos próximos ${n} dias`, proximos.length], ['Etapas atrasadas', etapasAtrasadas.length], ['Compromissos na agenda', agenda.length]],
      secoes: [
        { titulo: 'Prazos de projetos vencidos', aba: 'Vencidos', colunas: ['Processo', 'Objeto', 'Prazo', 'Dias de atraso', 'Etapa atual', 'Responsável'], linhas: vencidos.map(p => linhaProj(p, String(-diasPrazo(p)))), vazio: 'Nenhum prazo vencido.', destaque: vencidos.map(() => true) },
        { titulo: `Prazos de projetos nos próximos ${n} dias`, aba: 'Próximos prazos', colunas: ['Processo', 'Objeto', 'Prazo', 'Dias restantes', 'Etapa atual', 'Responsável'], linhas: proximos.map(p => linhaProj(p, String(diasPrazo(p)))), vazio: 'Nenhum prazo neste período.' },
        { titulo: 'Etapas do cronograma atrasadas', aba: 'Etapas atrasadas', colunas: ['Processo', 'Objeto', 'Etapa', 'Fim previsto', 'Dias úteis de atraso', 'Situação', 'Responsável'], linhas: etapasAtrasadas, vazio: 'Nenhuma etapa atrasada.', destaque: etapasAtrasadas.map(() => true) },
        { titulo: `Etapas que terminam nos próximos ${n} dias`, aba: 'Próximas etapas', colunas: ['Processo', 'Objeto', 'Etapa', 'Fim previsto', 'Dias restantes', 'Situação', 'Responsável'], linhas: etapasProximas, vazio: 'Nenhuma etapa termina neste período.' },
        { titulo: `Agenda dos próximos ${n} dias`, aba: 'Agenda', colunas: ['Data', 'Hora', 'Compromisso', 'Tipo', 'Processo', 'Objeto'], linhas: agenda, vazio: 'Nenhum evento ou marco neste período.' }
      ]
    };
  }

  // ---------- 3. Resumo do projeto ----------
  const estadoResumo = { id: '' };
  function resumo() {
    const p = projects.find(x => x.id === estadoResumo.id) || projects[0];
    if (!p) return { titulo: 'Resumo do projeto', filtros: '', secoes: [{ titulo: 'Sem projetos', colunas: [], linhas: [], vazio: 'Cadastre um projeto primeiro.' }] };
    estadoResumo.id = p.id;
    const kv = (titulo, aba, pares) => ({ titulo, aba, colunas: ['Campo', 'Informação'], linhas: pares.filter(([, v]) => v !== undefined), chaveValor: true });
    const tram = p.mapaTramitacao?.at(-1);
    const secoes = [
      kv('Identificação', 'Identificação', [['Objeto', p.name], ['Processo', p.number || ''], ['Tipo de objeto', p.kind || ''], ['Modalidade', modalidade(p)],
        ['Área requisitante', p.areaRequisitante || 'A definir'], ['Área técnica', p.areaTecnica || 'A definir'], ['Responsável', p.responsible || 'A definir'],
        ['Prioridade / complexidade', [p.prioridade, p.complexidade].filter(Boolean).join(' / ') || 'Sem classificação'],
        ['Início', br(p.start) || 'Sem data'], ['Prazo', br(p.deadline) || 'Sem prazo'], ['Situação do prazo', situacaoPrazo(p)],
        ...(p.pncpDados ? [['PNCP', [p.pncpDados.controle, p.pncpDados.situacao].filter(Boolean).join(' · ')]] : [])]),
      kv('Andamento', 'Andamento', [['Fase', phases[p.phase]], ['Etapa atual', etapa(p)], ['Tarefas concluídas', pct(p) + '% das tarefas aplicáveis'],
        ['Próxima providência', proxima(p)], ['Tramitação', tram ? (tram.encerrado ? 'Encerrada' : [tram.unidade, tram.documento].filter(Boolean).join(' · ') || 'Registrada') : 'Sem registro'],
        ...(p.risks ? [['Riscos e tratamento', p.risks]] : [])])
    ];
    const ats = atividades(p);
    if (ats.length) secoes.push({ titulo: 'Cronograma', aba: 'Cronograma', colunas: ['Etapa', 'Previsto', 'Realizado', 'Situação'],
      linhas: ats.map(a => {
        const atraso = a.realFim ? (dia(a.realFim) > dia(a.fim) ? 'Concluída com atraso' : 'Concluída') : (dia(a.fim) !== null && dia(a.fim) < dia(hoje()) && !['divulgacao', 'esclarecimento'].includes(a.chave) ? `Atrasada (${atrasoUteis(p, a)} dia(s) útil(eis))` : a.realInicio ? 'Em andamento' : 'Prevista');
        return [nomeEtapaCg(a.chave, p.cronograma), `${br(a.inicio)} a ${br(a.fim)}`, a.realInicio || a.realFim ? `${br(a.realInicio) || '…'} a ${br(a.realFim) || '…'}` : '', atraso];
      }) });
    const precos = precosPorItem(p);
    secoes.push({ titulo: 'Pesquisa de preços', aba: 'Preços', colunas: ['Item', 'Fontes', 'Cotações', 'Propostas recebidas', 'Média', 'Mediana', 'Menor', 'Maior', 'Alerta'],
      linhas: precos.map(x => [x.item, String(x.n), String(x.cot), String(x.prop), moeda(x.media), moeda(x.mediana), moeda(x.min), moeda(x.max), x.n < 3 ? 'Menos de 3 fontes: justificar nos autos' : '']),
      vazio: 'Nenhum preço registrado.', nota: (p.researches?.length ? `${p.researches.length} pesquisa(s) oficial(is) salva(s). ` : '') + 'Estatísticas descritivas: não representam automaticamente o preço estimado.' });
    const docs = p.docs || [];
    secoes.push({ titulo: 'Documentos registrados', aba: 'Documentos', colunas: ['Documento', 'Versão', 'Data', 'Link'], linhas: docs.map(d => [d.name, d.version || '', br(d.date), d.link || '']), vazio: 'Nenhum documento por link.' });
    const evs = (typeof window.eventosProjeto === 'function' ? window.eventosProjeto(p) : []).filter(x => x.data >= hoje());
    if (evs.length) secoes.push({ titulo: 'Próximos eventos', aba: 'Eventos', colunas: ['Data', 'Hora', 'Evento', 'Tipo'], linhas: evs.map(x => [br(x.data), x.hora || '', x.titulo, x.tipo]) });
    secoes.push({ titulo: 'Últimos registros', aba: 'Histórico', colunas: ['Data', 'Registro'], linhas: registros(p).slice(-10).reverse().map(r => [br(r.data), r.texto]), vazio: 'Sem registros.' });
    return { titulo: 'Resumo do projeto', subtitulo: p.name, filtros: p.number || '', secoes, nomeArquivo: 'resumo-' + (p.number || p.name) };
  }

  // ---------- 4. Gerencial do mês ----------
  const estadoMes = { mes: hoje().slice(0, 7) };
  function gerencial() {
    const m = estadoMes.mes, [ano, mm] = m.split('-').map(Number);
    const fimMes = new Date(Date.UTC(ano, mm, 0)).toISOString().slice(0, 10), noMes = d => typeof d === 'string' && d.startsWith(m);
    const nomeMes = new Date(Date.UTC(ano, mm - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const iniciados = projects.filter(p => noMes(p.start));
    const movimentos = projects.flatMap(p => registros(p).filter(r => noMes(r.data)).map(r => ({ p, ...r })));
    const trocas = movimentos.filter(r => /^Etapa alterada/.test(r.texto));
    const concluidas = projects.flatMap(p => atividades(p).filter(a => noMes(a.realFim)).map(a => ({ p, a })));
    const noPrazo = concluidas.filter(({ a }) => dia(a.realFim) <= dia(a.fim)).length;
    const formalizadas = concluidas.filter(({ a }) => ['assinaturas', 'formalizacao'].includes(a.chave));
    const vencidosFimMes = projects.filter(p => !concluido(p) && p.deadline && p.deadline >= m + '-01' && (fimMes < hoje() ? p.deadline <= fimMes : p.deadline < hoje()));
    // Previsto x realizado por etapa: todas as etapas concluídas até o fim do mês.
    const porEtapa = {};
    for (const p of projects) for (const a of atividades(p)) {
      if (!a.realFim || a.realFim > fimMes) continue;
      const prev = dia(a.fim) - dia(a.inicio) + 1, real = dia(a.realFim) - (dia(a.realInicio) ?? dia(a.inicio)) + 1, atraso = dia(a.realFim) - dia(a.fim);
      if (![prev, real, atraso].every(Number.isFinite)) continue;
      const g = porEtapa[nomeEtapaCg(a.chave, p.cronograma)] ??= { n: 0, prev: 0, real: 0, atraso: 0, ok: 0 };
      g.n++; g.prev += prev; g.real += real; g.atraso += Math.max(0, atraso); if (atraso <= 0) g.ok++;
    }
    const linhasEtapa = Object.entries(porEtapa).map(([nome, g]) => [nome, String(g.n), (g.prev / g.n).toFixed(1).replace('.', ','), (g.real / g.n).toFixed(1).replace('.', ','), (g.atraso / g.n).toFixed(1).replace('.', ','), Math.round(g.ok / g.n * 100) + '%'])
      .sort((a, b) => parseFloat(b[4].replace(',', '.')) - parseFloat(a[4].replace(',', '.')));
    return {
      titulo: 'Relatório gerencial do mês', subtitulo: nomeMes[0].toUpperCase() + nomeMes.slice(1), filtros: 'Período: ' + br(m + '-01') + ' a ' + br(fimMes),
      cartoes: [['Projetos iniciados', iniciados.length], ['Mudanças de etapa', trocas.length], ['Etapas concluídas', concluidas.length],
        ['Concluídas no prazo', concluidas.length ? Math.round(noPrazo / concluidas.length * 100) + '%' : '—'], ['Contratações formalizadas', formalizadas.length], ['Prazos do mês já vencidos', vencidosFimMes.length]],
      secoes: [
        { titulo: 'Previsto x realizado por etapa (todas as etapas concluídas até o fim do mês)', aba: 'Previsto x realizado', colunas: ['Etapa', 'Concluídas', 'Duração prevista (dias)', 'Duração realizada (dias)', 'Atraso médio (dias)', 'No prazo'], linhas: linhasEtapa,
          vazio: 'Ainda não há etapas com data realizada. Registre as datas realizadas no cronograma de cada projeto.', nota: 'Dias corridos. A etapa com maior atraso médio aparece primeiro: é onde o processo costuma travar.' },
        { titulo: 'Etapas concluídas no mês', aba: 'Etapas concluídas', colunas: ['Processo', 'Objeto', 'Etapa', 'Fim previsto', 'Fim realizado', 'Resultado'],
          linhas: concluidas.map(({ p, a }) => [p.number || '', p.name, nomeEtapaCg(a.chave, p.cronograma), br(a.fim), br(a.realFim), dia(a.realFim) <= dia(a.fim) ? 'No prazo' : `${dia(a.realFim) - dia(a.fim)} dia(s) de atraso`]), vazio: 'Nenhuma etapa concluída no mês.' },
        { titulo: 'Projetos iniciados no mês', aba: 'Iniciados', colunas: ['Processo', 'Objeto', 'Início', 'Modalidade', 'Área requisitante'], linhas: iniciados.map(p => [p.number || '', p.name, br(p.start), modalidade(p), p.areaRequisitante || '']), vazio: 'Nenhum projeto iniciado no mês.' },
        { titulo: 'Movimentações registradas no mês', aba: 'Movimentações', colunas: ['Data', 'Processo', 'Objeto', 'Registro'], linhas: movimentos.sort((a, b) => a.bruto.localeCompare(b.bruto)).slice(-300).map(r => [br(r.data), r.p.number || '', r.p.name, r.texto]), vazio: 'Nenhuma movimentação registrada no mês.' }
      ]
    };
  }

  // ---------- Tela, impressão e Excel ----------
  const RELATORIOS = { carteira: ['Carteira', carteira], prazos: ['Prazos e agenda', prazos], resumo: ['Resumo do projeto', resumo], gerencial: ['Gerencial do mês', gerencial] };
  let atual = 'carteira';
  const orgao = () => String(ler('orgao', '') || '').trim();

  function documento(m) {
    const emissao = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    const tabela = s => {
      if (!s.linhas.length) return `<p class="muted">${e(s.vazio || 'Sem dados.')}</p>`;
      if (s.chaveValor) return `<dl class="rel65-kv">${s.linhas.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`;
      return `<div class="scroll"><table class="rel65-tab"><thead><tr>${s.colunas.map(c => `<th>${e(c)}</th>`).join('')}</tr></thead><tbody>${s.linhas.map((l, i) => `<tr${s.destaque?.[i] ? ' class="rel65-alerta"' : ''}>${l.map(v => `<td>${e(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    return `<div class="rel65-doc">
      <div class="rel65-cab">${orgao() ? `<div class="rel65-orgao">${e(orgao())}</div>` : ''}<h2>${e(m.titulo)}</h2>${m.subtitulo ? `<div class="rel65-sub">${e(m.subtitulo)}</div>` : ''}
        <div class="rel65-meta">${m.filtros ? e(m.filtros) + ' · ' : ''}Emitido em ${e(emissao)}</div></div>
      ${m.cartoes ? `<div class="rel65-cartoes">${m.cartoes.map(([t, v]) => `<div><strong>${e(v)}</strong><span>${e(t)}</span></div>`).join('')}</div>` : ''}
      ${m.secoes.map(s => `<div class="rel65-sec"><h3>${e(s.titulo)}${s.chaveValor || !s.linhas.length ? '' : ` <small>(${s.linhas.length})</small>`}</h3>${tabela(s)}${s.nota && s.linhas.length ? `<p class="muted">${e(s.nota)}</p>` : ''}</div>`).join('')}
    </div>`;
  }

  function imprimir(el) {
    const doc = el.querySelector('.rel65-doc'); if (!doc) return;
    const area = document.createElement('div'); area.id = 'print65'; area.append(doc.cloneNode(true));
    document.body.append(area); document.documentElement.classList.add('imp65');
    const limpar = () => { area.remove(); document.documentElement.classList.remove('imp65'); window.removeEventListener('afterprint', limpar); };
    window.addEventListener('afterprint', limpar);
    window.print();
    setTimeout(() => { if (document.getElementById('print65')) limpar(); }, 60000);
  }

  const nomeArquivo = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(0, 70).toLowerCase();
  const nomeAba = (t, usadas) => { let n = String(t).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Dados'; let i = 2; while (usadas.has(n)) n = n.slice(0, 28) + ' ' + i++; usadas.add(n); return n; };
  const prefixo = m => { const t = m.titulo.replace(/^Relatório (da |de |do )?/i, '').split(' ')[0]; return t.charAt(0).toUpperCase() + t.slice(1); };
  async function excel(modelos, arquivo, status) {
    status.textContent = 'Gerando o Excel…';
    try {
      const Excel = await loadExcel(), wb = new Excel.Workbook(), usadas = new Set();
      wb.creator = 'Gestão de Contratações Públicas'; wb.created = new Date();
      const verde = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF103A33' } }, borda = { style: 'thin', color: { argb: 'FFD5E0DC' } };
      for (const m of modelos) for (const s of m.secoes) {
        const ws = wb.addWorksheet(nomeAba(modelos.length > 1 ? prefixo(m) + (m.secoes.length > 1 ? ' · ' + (s.aba || s.titulo) : '') : (s.aba || s.titulo), usadas), { views: [{ state: 'frozen', ySplit: 0 }] });
        const cab = [orgao(), m.titulo + (m.subtitulo ? ' · ' + m.subtitulo : ''), s.titulo, (m.filtros ? m.filtros + ' · ' : '') + 'Emitido em ' + new Date().toLocaleString('pt-BR')].filter(Boolean);
        cab.forEach((t, i) => { const r = ws.addRow([t]); r.font = { bold: i < cab.length - 1, size: i === (orgao() ? 1 : 0) ? 14 : 11, color: { argb: i === cab.length - 1 ? 'FF55706A' : 'FF103A33' } }; });
        ws.addRow([]);
        const inicio = ws.rowCount + 1;
        const h = ws.addRow(s.colunas);
        h.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = verde; c.alignment = { vertical: 'middle', wrapText: true }; c.border = { top: borda, bottom: borda, left: borda, right: borda }; });
        s.linhas.forEach((l, i) => {
          const r = ws.addRow(l);
          r.eachCell(c => { c.alignment = { vertical: 'top', wrapText: true }; c.border = { bottom: borda }; });
          if (s.destaque?.[i]) r.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBE9E7' } }; });
        });
        if (!s.linhas.length) ws.addRow([s.vazio || 'Sem dados.']);
        if (s.nota) ws.addRow([s.nota]).font = { italic: true, color: { argb: 'FF55706A' } };
        s.colunas.forEach((c, i) => { const larg = Math.max(String(c).length, ...s.linhas.map(l => String(l[i] ?? '').length)); ws.getColumn(i + 1).width = Math.min(60, Math.max(10, larg + 2)); });
        if (s.linhas.length && !s.chaveValor) ws.autoFilter = { from: { row: inicio, column: 1 }, to: { row: inicio + s.linhas.length, column: s.colunas.length } };
        ws.views = [{ state: 'frozen', ySplit: inicio }];
        ws.pageSetup = { orientation: s.colunas.length > 5 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
      }
      const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nomeArquivo(arquivo) + '-' + hoje() + '.xlsx'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      status.textContent = 'Excel gerado.';
    } catch (erro) { status.textContent = 'Não foi possível gerar o Excel: ' + erro.message; }
  }

  function controles() {
    if (atual === 'carteira') return controlesCarteira();
    if (atual === 'prazos') return `<div class="grade63 rel65-filtros"><label class="f63"><span>Período à frente</span><select data-janela>${[7, 15, 30, 60, 90].map(n => `<option value="${n}" ${n === estadoPrazos.janela ? 'selected' : ''}>Próximos ${n} dias</option>`).join('')}</select></label></div>`;
    if (atual === 'resumo') return `<div class="grade63 rel65-filtros"><label class="f63 largo"><span>Projeto</span><select data-projeto>${projects.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(p => `<option value="${e(p.id)}" ${p.id === estadoResumo.id ? 'selected' : ''}>${e((p.number ? p.number + ' · ' : '') + p.name)}</option>`).join('')}</select></label></div>`;
    return `<div class="grade63 rel65-filtros"><label class="f63"><span>Mês</span><input type="month" data-mes value="${e(estadoMes.mes)}" max="${hoje().slice(0, 7)}"></label></div>`;
  }

  function desenhar(el) {
    if (atual === 'resumo' && !estadoResumo.id && active) estadoResumo.id = active.id;
    const modelo = RELATORIOS[atual][1]();
    el.innerHTML = `<h2>Relatórios</h2><div class="ev63 rel65">
      <div class="row rel65-abas" role="tablist">${Object.entries(RELATORIOS).map(([k, [t]]) => `<button type="button" role="tab" data-rel="${k}" class="${k === atual ? '' : 'secondary'}" aria-selected="${k === atual}">${t}</button>`).join('')}</div>
      ${controles()}
      <div class="row rel65-acoes"><button type="button" data-imprimir>Imprimir / salvar PDF</button><button type="button" class="secondary" data-excel>Baixar Excel</button>
        ${atual !== 'resumo' ? '<button type="button" class="secondary" data-excel-tudo title="Carteira, prazos e gerencial do mês num só arquivo">Excel com todos os relatórios</button>' : ''}
        <span class="muted" role="status" data-status></span></div>
      <details class="dobra63"><summary>Cabeçalho do órgão no PDF e no Excel${orgao() ? ' · ' + e(orgao()) : ''}</summary>
        <label class="f63"><span>Texto do cabeçalho</span><input data-orgao maxlength="200" value="${e(orgao())}" placeholder="Ex.: Defensoria Pública do Estado do Rio de Janeiro · Diretoria de Contratos e Licitações"></label>
        <p class="muted">Fica salvo neste navegador.</p></details>
      ${documento(modelo)}</div>`;
    const status = el.querySelector('[data-status]');
    el.querySelector('.rel65').onclick = evt => {
      const b = evt.target.closest('button'); if (!b) return;
      if (b.dataset.rel) { atual = b.dataset.rel; desenhar(el); }
      if (b.hasAttribute('data-imprimir')) imprimir(el);
      if (b.hasAttribute('data-excel')) excel([RELATORIOS[atual][1]()], modelo.nomeArquivo || modelo.titulo, status);
      if (b.hasAttribute('data-excel-tudo')) excel([carteira(), prazos(), gerencial()], 'relatorios-contratacoes', status);
      if (b.hasAttribute('data-colunas-padrao')) { guardar('colunas', PADRAO_COLUNAS); desenhar(el); }
    };
    el.querySelector('.rel65').onchange = evt => {
      const t = evt.target;
      if (t.dataset.f) { filtrosCarteira[t.dataset.f] = t.value; desenhar(el); el.querySelector(`[data-f="${t.dataset.f}"]`)?.focus(); }
      if (t.dataset.coluna) { const s = new Set(ler('colunas', PADRAO_COLUNAS)); t.checked ? s.add(t.dataset.coluna) : s.delete(t.dataset.coluna); guardar('colunas', COLUNAS.map(c => c[0]).filter(k => s.has(k))); desenhar(el); el.querySelector('.rel65-colunas')?.closest('details')?.setAttribute('open', ''); }
      if (t.hasAttribute('data-janela')) { estadoPrazos.janela = Number(t.value) || 30; desenhar(el); }
      if (t.hasAttribute('data-projeto')) { estadoResumo.id = t.value; desenhar(el); }
      if (t.hasAttribute('data-mes') && /^\d{4}-\d{2}$/.test(t.value)) { estadoMes.mes = t.value; desenhar(el); }
      if (t.hasAttribute('data-orgao')) { guardar('orgao', t.value.trim()); desenhar(el); }
    };
    const busca = el.querySelector('[data-f="busca"]');
    if (busca) busca.oninput = () => { clearTimeout(busca._t); busca._t = setTimeout(() => { filtrosCarteira.busca = busca.value; const pos = busca.selectionStart; desenhar(el); const n = el.querySelector('[data-f="busca"]'); n.focus(); n.setSelectionRange(pos, pos); }, 350); };
  }

  const vistaAnterior = moduleView;
  moduleView = function (modo) {
    if (modo !== 'reports') return vistaAnterior(modo);
    const el = $('extra');
    el.hidden = false; $('editor').hidden = true;
    desenhar(el);
  };
  window.relatorios65 = { carteira, prazos, resumo, gerencial };
  if (location.hash === '#relatorios' && typeof route === 'function') route();
})();
