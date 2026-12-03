const cronograma = (() => {
  const dia = 86400000;
  const perfis = {
    normal: { nome: 'Normal', dias: 125, margem: 18, descricao: 'Objeto conhecido e tramitação habitual.' },
    prioritario: { nome: 'Prioritário', dias: 75, margem: 13, descricao: 'Atendimento preferencial para objeto de baixa ou média complexidade.' },
    complexo: { nome: 'Complexo', dias: 220, margem: 37, descricao: 'Mais tempo para especificações, custos, lotes ou análise técnica.' }
  };
  const duracoes = [
    ['dod', 5, 2, 7], ['etp', 15, 7, 25], ['tr', 12, 7, 25], ['pesquisa', 12, 7, 25],
    ['reserva', 4, 2, 7], ['minuta', 5, 3, 10], ['juridico', 15, 7, 20], ['publicacao', 3, 2, 5],
    ['divulgacao', 10, 10, 15], ['pregao', 1, 1, 2], ['propostas', 7, 3, 12], ['habilitacao', 5, 3, 10],
    ['recurso', 20, 20, 20], ['adjudicacao', 2, 1, 3], ['homologacao', 3, 2, 5], ['empenho', 3, 2, 5],
    ['assinaturas', 5, 3, 7]
  ];
  const janelas = {
    bens: [8, 'Bens, menor preço ou maior desconto'],
    outrosBens: [15, 'Bens, demais critérios aplicáveis'],
    comuns: [10, 'Serviços comuns ou obras e serviços comuns de engenharia, menor preço ou maior desconto'],
    especiais: [25, 'Serviços especiais ou obras e serviços especiais de engenharia, menor preço ou maior desconto'],
    tecnica: [35, 'Técnica e preço, melhor técnica ou conteúdo artístico'],
    lance: [15, 'Maior lance'],
    integrada: [60, 'Contratação integrada'],
    semi: [35, 'Contratação semi-integrada ou demais hipóteses de serviços e obras']
  };
  const prioridades = ['Crítica', 'Alta', 'Média', 'Baixa'];
  const complexidades = ['Alta', 'Média', 'Baixa'];
  const extras = { divulgacao: 'Edital divulgado · prazo para propostas', irp: 'Intenção de Registro de Preços', margem: 'Margem gerencial' };
  const marcos = { publicacao: 'Publicação do edital', pregao: 'Abertura da sessão', adjudicacao: 'Adjudicação', homologacao: 'Homologação', assinaturas: 'Assinaturas' };
  const dataIso = valor => new Date(valor * dia).toISOString().slice(0, 10);
  const dataNum = valor => {
    const tempo = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? Date.parse(valor) : NaN;
    return Number.isFinite(tempo) && dataIso(tempo / dia) === valor ? tempo / dia : null;
  };
  const dataCurta = valor => valor ? valor.split('-').reverse().slice(0, 2).join('/') : '';
  const dataBr = valor => valor ? valor.split('-').reverse().join('/') : '';
  const hoje = () => dataNum(new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const util = (valor, feriados) => {
    const semana = new Date(valor * dia).getUTCDay();
    return semana > 0 && semana < 6 && !feriados.has(dataIso(valor));
  };
  function proximoUtil(valor, feriados) {
    while (!util(valor, feriados)) valor++;
    return valor;
  }
  function somarUteis(inicio, dias, feriados) {
    let data = proximoUtil(inicio, feriados);
    for (let i = 1; i < dias; i++) data = proximoUtil(data + 1, feriados);
    return data;
  }
  function atraso(fim, referencia, feriados) {
    if (referencia <= fim) return 0;
    const semanas = Math.floor((referencia - fim) / 7);
    if (!semanas) {
      let dias = 0;
      for (let data = fim + 1; data <= referencia; data++) if (util(data, feriados)) dias++;
      return dias;
    }
    const limite = fim + semanas * 7;
    const semFeriados = new Set();
    const feriadosUteis = [...feriados].map(dataNum).filter(data => data !== null && data > fim && data <= limite && util(data, semFeriados)).length;
    return semanas * 5 - feriadosUteis + atraso(limite, referencia, feriados);
  }
  function classificar(prioridade, complexidade) {
    if (complexidade === 'Alta') return 'complexo';
    return ['Alta', 'Crítica'].includes(prioridade) ? 'prioritario' : 'normal';
  }

  function gerar(config) {
    if (!Object.hasOwn(perfis, config.perfil) || !Object.hasOwn(janelas, config.janela)) throw Error('Selecione um cenário e um prazo de divulgação.');
    const inicio = dataNum(config.inicio);
    if (inicio === null || inicio < dataNum('1900-01-01') || inicio > dataNum('2200-12-31')) throw Error('Informe uma data inicial entre 1900 e 2200.');
    const feriados = new Set(config.feriados || []);
    const coluna = Object.keys(perfis).indexOf(config.perfil) + 1;
    const atividades = [];
    let seguinte = proximoUtil(inicio, feriados);
    function inserir(chave, quantidade, inicio, fim) {
      const de = inicio ?? seguinte;
      const ate = fim ?? somarUteis(de, quantidade, feriados);
      atividades.push({ chave, inicio: dataIso(de), fim: dataIso(ate), realInicio: '', realFim: '' });
      if (inicio === undefined) seguinte = proximoUtil(ate + 1, feriados);
    }
    for (const linha of duracoes) {
      const chave = linha[0];
      if (chave === 'recurso' && !config.recurso) continue;
      if (chave === 'minuta' && config.irp) inserir('irp', 12);
      let quantidade = linha[coluna];
      if (chave === 'divulgacao') quantidade = Math.max(quantidade, janelas[config.janela][0]);
      inserir(chave, quantidade);
      if (chave === 'divulgacao') {
        const janela = atividades.at(-1);
        inserir('esclarecimento', quantidade, dataNum(janela.inicio), dataNum(janela.fim));
      }
    }
    inserir('margem', perfis[config.perfil].margem);
    return atividades;
  }

  function validar(config, atividades) {
    const feriados = new Set(config.feriados);
    for (const item of atividades) {
      const previstoInicio = dataNum(item.inicio), previstoFim = dataNum(item.fim);
      const realInicio = dataNum(item.realInicio), realFim = dataNum(item.realFim);
      if ([previstoInicio, previstoFim].some(data => data === null || !util(data, feriados)) || previstoFim < previstoInicio) {
        return { chave: item.chave, mensagem: 'Informe um período previsto válido, com início e fim em dias de expediente.' };
      }
      if ((item.realInicio && realInicio === null) || (item.realFim && realFim === null) || (realFim !== null && realInicio !== null && realFim < realInicio)) {
        return { chave: item.chave, mensagem: 'Confira as datas realizadas. O fim deve ser igual ou posterior ao início.' };
      }
    }
    const buscar = chave => atividades.find(item => item.chave === chave);
    const pub = buscar('publicacao'), janela = buscar('divulgacao'), sessao = buscar('pregao'), esclarecimento = buscar('esclarecimento');
    const inicioJanela = dataNum(janela.inicio), fimJanela = dataNum(janela.fim);
    if (inicioJanela <= dataNum(pub.fim) || fimJanela < somarUteis(inicioJanela, janelas[config.janela][0], feriados) || dataNum(sessao.inicio) <= fimJanela) {
      return { chave: 'divulgacao', mensagem: 'Mantenha o prazo mínimo para propostas após a publicação e antes da sessão.' };
    }
    if (dataNum(esclarecimento.inicio) < inicioJanela || dataNum(esclarecimento.fim) > fimJanela) {
      return { chave: 'esclarecimento', mensagem: 'Situe esclarecimentos e impugnações dentro do período de divulgação.' };
    }
    const irp = buscar('irp');
    if (irp && dataNum(irp.fim) < somarUteis(dataNum(irp.inicio), 8, feriados)) {
      return { chave: 'irp', mensagem: 'Reserve pelo menos 8 dias úteis para a IRP quando aplicável.' };
    }
    if (buscar('homologacao').inicio < sessao.inicio || buscar('assinaturas').inicio < buscar('homologacao').fim ||
      buscar('margem').inicio <= buscar('assinaturas').fim) {
      return { chave: 'homologacao', mensagem: 'Confira a sequência entre sessão, homologação, assinaturas e margem.' };
    }
    return null;
  }

  function blocos(perfil) {
    const coluna = Object.keys(perfis).indexOf(perfil) + 1;
    const fase = linhas => linhas.reduce((total, linha) => total + linha[coluna], 0);
    return [fase(duracoes.slice(0, 8)), fase(duracoes.slice(8, 12).concat(duracoes.slice(13, 15))),
      fase(duracoes.slice(15)), perfis[perfil].margem];
  }
  return { perfis, janelas, prioridades, complexidades, extras, marcos, dataIso, dataNum, dataCurta, dataBr, hoje, atraso, classificar, gerar, validar, blocos };
})();

if (typeof module !== 'undefined') module.exports = cronograma;

if (typeof window !== 'undefined' && typeof moduleView === 'function') {
  (() => {
    const c = cronograma;
    const anteriores = { vista: moduleView, ficha: renderProject, cartao: kanbanCard };
    const abertos = new Set();
    let demonstracao = false;
    const filtros = { busca: '', fase: '', prioridade: '', complexidade: '', responsavel: '', periodo: 'tudo', escala: 'mes', ordem: 'prazo' };
    const e = esc;
    const nome = chave => c.extras[chave] || stages.find(etapa => etapa.key === chave)?.nome || chave;
    const opcoes = (valores, atual) => valores.map(([valor, texto]) => `<option value="${e(valor)}" ${valor === atual ? 'selected' : ''}>${e(texto)}</option>`).join('');
    const comoOpcoes = valores => valores.map(valor => [valor, valor]);
    const campo = (rotulo, controle) => `<label class="cg-field"><span>${rotulo}</span>${controle.replace(/^<(input|select|textarea)/, `<$1 aria-label="${e(rotulo)}"`)}</label>`;
    const filtro = (id, rotulo, valores) => campo(rotulo, `<select data-filtro="${id}">${opcoes(valores, filtros[id])}</select>`);
    const dados = projeto => projeto.cronograma;
    const tags = projeto => [
      ['prioridade', projeto.prioridade, c.prioridades],
      ['complexidade', projeto.complexidade, c.complexidades]
    ].filter(([, valor, lista]) => lista.includes(valor))
      .map(([tipo, valor, lista]) => `<span class="cg-tag cg-${tipo}-${lista.indexOf(valor)}">${tipo === 'prioridade' ? 'Prioridade' : 'Complexidade'} ${e(valor.toLowerCase())}</span>`).join('');

    function faixa(projeto) {
      const atividades = dados(projeto)?.atividades || [];
      const limites = atividades.filter(item => item.chave !== 'margem').flatMap(item => [c.dataNum(item.inicio), c.dataNum(item.fim)]).filter(Number.isFinite);
      const inicio = c.dataNum(projeto.start), fim = c.dataNum(projeto.deadline);
      if (limites.length) return [Math.min(...limites), Math.max(...limites)];
      return inicio !== null && fim !== null && inicio <= fim ? [inicio, fim] : null;
    }

    function exemplo(hoje) {
      const plano = { perfil: 'normal', janela: 'comuns', inicio: c.dataIso(hoje - 48), feriados: [] };
      const atividades = c.gerar(plano);
      for (const item of atividades.slice(0, 2)) {
        item.realInicio = item.inicio;
        item.realFim = item.fim;
      }
      return { id: 'exemplo', name: 'Contratação de apoio administrativo', number: 'Exemplo fictício',
        responsible: 'Equipe de compras', prioridade: 'Alta', complexidade: 'Média',
        phase: 0, etapa: 'tr', cronograma: { ...plano, atividades } };
    }

    function linhas(el) {
      const painel = el.querySelector('.cg-resultados');
      const scrollAnterior = painel.querySelector('.cg-scroll');
      const posicao = scrollAnterior?.scrollLeft || 0;
      const hoje = c.hoje();
      const periodo = Number(filtros.periodo);
      const q = filtros.busca.trim().toLocaleLowerCase('pt-BR');
      const prazo = p => faixa(p)?.[1] ?? Infinity;
      const prioridade = p => c.prioridades.includes(p.prioridade) ? c.prioridades.indexOf(p.prioridade) : 4;
      const complexidade = p => c.complexidades.includes(p.complexidade) ? c.complexidades.indexOf(p.complexidade) : 3;
      const projetos = (demonstracao ? [exemplo(hoje)] : projects).filter(p => {
        const f = faixa(p);
        const noPeriodo = !periodo || (f && f[1] >= hoje && f[0] <= hoje + periodo);
        if (demonstracao) return noPeriodo;
        return (!q || [p.name, p.number].some(valor => String(valor ?? '').toLocaleLowerCase('pt-BR').includes(q)))
          && (!filtros.fase || String(p.phase) === filtros.fase)
          && (!filtros.prioridade || p.prioridade === filtros.prioridade)
          && (!filtros.complexidade || p.complexidade === filtros.complexidade)
          && (!filtros.responsavel || (p.responsible?.trim() || '-') === filtros.responsavel)
          && noPeriodo;
      }).sort((a, b) => {
        if (filtros.ordem === 'prioridade') return prioridade(a) - prioridade(b) || prazo(a) - prazo(b);
        if (filtros.ordem === 'complexidade') return complexidade(a) - complexidade(b) || prazo(a) - prazo(b);
        return prazo(a) - prazo(b);
      });
      const pendencias = projetos.filter(p => ['Crítica', 'Alta'].includes(p.prioridade) && (!p.responsible?.trim() || !dados(p)?.atividades?.length));
      const atrasadas = projetos.reduce((total, p) => {
        const feriados = new Set(dados(p)?.feriados || []);
        return total + (dados(p)?.atividades || []).filter(item =>
          !['margem', 'divulgacao', 'esclarecimento'].includes(item.chave) && !item.realFim &&
          c.dataNum(item.fim) !== null && c.atraso(c.dataNum(item.fim), hoje, feriados) > 0).length;
      }, 0);
      el.querySelector('.cg-contadores').innerHTML = [
        [projetos.length, 'Projetos na visão'], [projetos.filter(p => dados(p)?.atividades?.length).length, 'Cronogramas por etapa'],
        [atrasadas, 'Etapas vencidas sem conclusão registrada'], [pendencias.length, 'Prioritários sem responsável ou cronograma']
      ].map(([valor, label]) => `<div><strong>${valor}</strong><span>${label}</span></div>`).join('');

      const limites = projetos.flatMap(p => [
        ...(faixa(p) || []),
        ...(dados(p)?.atividades || []).flatMap(item => [c.dataNum(item.realInicio), c.dataNum(item.realFim), c.dataNum(item.fim)]).filter(Number.isFinite)
      ]);
      let inicio = periodo ? hoje : Math.min(hoje, ...limites);
      const fim = periodo ? hoje + periodo : Math.max(hoje + 30, ...limites);
      const semanas = filtros.escala === 'semana';
      const primeiro = new Date(inicio * 86400000);
      if (semanas) inicio -= (primeiro.getUTCDay() + 6) % 7;
      else inicio -= primeiro.getUTCDate() - 1;
      const amplitude = fim - inicio + 1;
      const largura = Math.min(12500, Math.max(640, Math.ceil(amplitude / (semanas ? 7 : 30) * (semanas ? 85 : 115))));
      const pos = valor => (valor - inicio) / amplitude * 100;
      const ticks = [];
      const passo = Math.max(1, Math.ceil(amplitude / (semanas ? 7 : 30) / 150));
      for (let data = inicio; data <= fim;) {
        const date = new Date(data * 86400000);
        const seguinte = semanas ? data + 7 * passo : Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + passo, 1) / 86400000;
        const texto = semanas ? c.dataCurta(c.dataIso(data)) : new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date);
        ticks.push({ data, texto });
        data = seguinte;
      }
      const grade = ticks.map(({ data }) => `<i class="cg-grade" style="left:${pos(data)}%"></i>`).join('');
      const agora = `<i class="cg-hoje" style="left:${pos(hoje) + 50 / amplitude}%"></i>`;
      const barras = (de, ate, classe, titulo) => {
        if (!Number.isFinite(de) || !Number.isFinite(ate) || ate < inicio || de > fim || ate < de) return '';
        return `<span class="cg-barra ${classe}" style="left:${pos(Math.max(de, inicio))}%;width:${pos(Math.min(ate, fim) + 1) - pos(Math.max(de, inicio))}%" title="${e(titulo)}"></span>`;
      };
      const marco = (dia, texto) => dia >= inicio && dia <= fim
        ? `<span class="cg-marco" style="left:${pos(dia) + 50 / amplitude}%" title="${e(texto)}"></span>` : '';
      const linha = (titulo, conteudo, classe = '') => `<div class="cg-linha ${classe}"><div class="cg-nome">${titulo}</div><div class="cg-trilho">${grade}${conteudo}${agora}</div></div>`;
      const corpo = projetos.map(p => {
        const plano = dados(p);
        const atividades = plano?.atividades || [];
        const atual = stageOf(p).key;
        const bounds = faixa(p);
        const resumo = bounds ? barras(...bounds, 'cg-prevista', 'Período previsto do projeto') : '';
        const marcoProjeto = atividades.filter(item => c.marcos[item.chave]).map(item => {
          const data = item.chave === 'pregao' ? item.inicio : item.fim;
          return marco(c.dataNum(data), c.marcos[item.chave] + ' · ' + c.dataBr(data));
        }).join('');
        const estaAberto = abertos.has(p.id) && atividades.length;
        const assist = pendencias.includes(p) ? '<span class="cg-pendente">Definir responsável ou cronograma</span>' : '';
        const meta = c.dataNum(p.deadline);
        const metaUltrapassada = atividades.length && bounds && meta !== null && bounds[1] > meta;
        const titulo = `<div class="cg-projeto">${atividades.length ? `<button type="button" class="cg-expande" data-expandir="${e(p.id)}" aria-expanded="${Boolean(estaAberto)}" aria-label="${estaAberto ? 'Recolher etapas' : 'Expandir etapas'} de ${e(p.name)}">${estaAberto ? '−' : '+'}</button>` : ''}
          <div><strong>${e(p.name)}</strong><small>${e(p.number || 'Sem número de processo')} · ${e(nome(atual))}</small><div class="cg-tags">${tags(p)}</div>${assist}</div></div>
          ${demonstracao ? '' : `<button type="button" class="cg-link" data-editar="${e(p.id)}">${atividades.length ? 'Editar cronograma' : 'Montar cronograma'}</button>`}
          ${bounds ? `<small>${c.dataBr(c.dataIso(bounds[0]))} a ${c.dataBr(c.dataIso(bounds[1]))}</small>` : '<small>Sem datas previstas</small>'}
          ${metaUltrapassada ? `<span class="cg-pendente">Previsão após o prazo do projeto (${c.dataBr(p.deadline)})</span>` : ''}`;
        const feriados = new Set(plano?.feriados || []);
        return linha(titulo, resumo + marcoProjeto, 'cg-resumo') + (estaAberto ? atividades.map(item => {
          const de = c.dataNum(item.inicio), ate = c.dataNum(item.fim);
          const rd = c.dataNum(item.realInicio), ra = c.dataNum(item.realFim);
          const especial = ['margem', 'divulgacao', 'esclarecimento'].includes(item.chave);
          const dias = !especial && ate !== null ? c.atraso(ate, ra ?? hoje, feriados) : 0;
          const estado = dias ? `${ra !== null ? 'Concluída com' : ''} ${dias} dia(s) útil(eis) de atraso`.trim()
            : ra !== null ? 'Concluída' : rd !== null ? 'Em andamento' : '';
          const label = `${e(nome(item.chave))}${item.chave === atual ? ' <span class="cg-atual">No Kanban</span>' : ''}`;
          const legenda = `<small>Previsto ${c.dataBr(item.inicio)} a ${c.dataBr(item.fim)}</small>` +
            (rd !== null || ra !== null ? `<small>Realizado ${c.dataBr(item.realInicio) || '…'} a ${c.dataBr(item.realFim) || '…'}</small>` : '') +
            (estado ? `<small class="${dias ? 'cg-atraso-texto' : ''}">${estado}</small>` : '');
          const planejada = barras(de, ate, item.chave === 'margem' ? 'cg-margem' : dias && ra === null ? 'cg-atrasada' : 'cg-prevista', 'Previsto · ' + c.dataBr(item.inicio) + ' a ' + c.dataBr(item.fim));
          const real = rd !== null || ra !== null ? barras(rd ?? ra, ra ?? Math.max(rd, hoje), 'cg-real', 'Realizado') : '';
          return linha(label + legenda, planejada + real, 'cg-etapa');
        }).join('') : '');
      }).join('');

      painel.innerHTML = corpo ? `<div class="cg-scroll" tabindex="0" aria-label="Linha do tempo das contratações">
        <div class="cg-tabela" style="--cg-largura:${largura}px">
        ${linha('<strong>Contratação e etapas</strong>', ticks.map(({ data, texto }) => `<span class="cg-tick" style="left:${pos(data)}%">${e(texto)}</span>`).join('') + '<span class="cg-tick cg-tick-hoje" style="left:' + (pos(hoje) + 50 / amplitude) + '%">Hoje</span>', 'cg-cabecalho')}
        ${corpo}</div></div>` : '<p class="cg-vazio">Nenhuma contratação nesta visão. Confira os filtros ou cadastre um projeto.</p>';
      const scroll = painel.querySelector('.cg-scroll');
      if (scroll) {
        scroll.scrollLeft = posicao;
        el.querySelector('.cg-ir-hoje').onclick = () => { scroll.scrollLeft = largura * (pos(hoje) / 100) - 75; };
      }
      el.querySelector('.cg-ir-hoje').disabled = !scroll;
      painel.onclick = evento => {
        const expandir = evento.target.closest('[data-expandir]');
        const editar = evento.target.closest('[data-editar]');
        if (expandir) {
          const id = expandir.dataset.expandir;
          if (abertos.has(id)) abertos.delete(id);
          else abertos.add(id);
          linhas(el);
          [...painel.querySelectorAll('[data-expandir]')].find(botao => botao.dataset.expandir === id)?.focus({ preventScroll: true });
        }
        if (editar) abrirEditor(projects.find(p => p.id === editar.dataset.editar));
      };
    }

    function vista() {
      const el = $('extra');
      const blocos = ['Até a publicação', 'Divulgação até homologação', 'Empenho e assinaturas', 'Margem'];
      const nomes = [...new Set(projects.map(p => p.responsible?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      el.innerHTML = `<div class="cg">
        <div class="cg-topo"><div><h2>Cronograma de contratações</h2><p>Compare os prazos de referência e acompanhe as datas previstas e realizadas por etapa.</p></div>
        <button type="button" class="secondary cg-demo" aria-pressed="${demonstracao}">${demonstracao ? 'Voltar aos projetos' : 'Ver exemplo visual'}</button></div>
        <div class="cg-perfis" aria-label="Cenários de referência em dias úteis">
        ${Object.entries(c.perfis).map(([id, p]) => `<div class="cg-perfil cg-${id}"><span>${p.nome}</span><div><strong>${p.dias}</strong> dias úteis</div>
        <div class="cg-compara" role="img" aria-label="${c.blocos(id).map((dias, i) => blocos[i] + ' ' + dias + ' dias úteis').join(', ')}">
        ${c.blocos(id).map((dias, i) => `<span class="cg-bloco-${i}" style="width:${dias / 220 * 100}%" title="${blocos[i]} · ${dias} dias úteis"></span>`).join('')}</div><p>${p.descricao}</p></div>`).join('')}
        </div>
        <div class="cg-chave-perfis">${blocos.map((bloco, i) => `<span><i class="cg-bloco-${i}"></i>${bloco}</span>`).join('')}</div>
        <details class="cg-fontes"><summary>O que entra nos prazos de referência</summary>
        <p>Da formalização da demanda às assinaturas, incluindo margem para ajustes. IRP e recurso são opcionais. A janela do edital varia conforme o objeto e o critério de julgamento. Cadastre os dias sem expediente do órgão para ajustar a contagem.</p>
        <p><a href="https://portal.ifrj.edu.br/node/10236" target="_blank" rel="noopener">IFRJ</a> · <a href="https://www2.ifal.edu.br/o-ifal/administracao/licitacoes-e-contratos/calendario-de-compras-e-contratacoes-comuns-2021.pdf/@@download/file/CCC%202023.pdf" target="_blank" rel="noopener">Calendário do IFAL</a> · <a href="https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm" target="_blank" rel="noopener">Lei 14.133/2021</a></p></details>
        ${demonstracao ? '<p class="cg-exemplo"><strong>Exemplo visual.</strong> Os dados abaixo são fictícios.</p>' : ''}
        <div class="cg-contadores" aria-live="polite"></div>
        <div class="cg-filtros">
        ${campo('Buscar projeto', `<input type="search" data-filtro="busca" value="${e(filtros.busca)}" placeholder="Objeto ou processo">`)}
        ${filtro('fase', 'Fase atual', [['', 'Todas'], ...phases.map((fase, i) => [String(i), fase])])}
        ${filtro('responsavel', 'Responsável', [['', 'Todos'], ['-', 'Sem responsável'], ...comoOpcoes(nomes)])}
        ${filtro('prioridade', 'Prioridade', [['', 'Todas'], ...comoOpcoes(c.prioridades)])}
        ${filtro('complexidade', 'Complexidade', [['', 'Todas'], ...comoOpcoes(c.complexidades)])}
        ${filtro('periodo', 'Período', [['tudo', 'Todas as datas'], ['30', 'Próximos 30 dias'], ['90', 'Próximos 90 dias'], ['180', 'Próximos 180 dias']])}
        ${filtro('ordem', 'Ordenar por', [['prazo', 'Prazo'], ['prioridade', 'Prioridade'], ['complexidade', 'Complexidade']])}
        ${filtro('escala', 'Escala', [['mes', 'Meses'], ['semana', 'Semanas']])}
        </div><div class="cg-legenda"><span class="cg-leg-prev">Previsto</span><span class="cg-leg-real">Realizado</span><span class="cg-leg-atraso">Em atraso</span><span class="cg-leg-margem">Margem</span><span class="cg-leg-marco">Marco</span><span class="cg-leg-hoje">Hoje</span><button type="button" class="secondary cg-ir-hoje">Ir para hoje</button></div>
        <div class="cg-resultados"></div></div>`;
      el.querySelector('.cg-demo').onclick = () => {
        demonstracao = !demonstracao;
        if (demonstracao) abertos.add('exemplo');
        vista();
        el.querySelector('.cg-demo').focus({ preventScroll: true });
      };
      el.querySelectorAll('[data-filtro]').forEach(controle => {
        if (demonstracao && !['escala', 'periodo'].includes(controle.dataset.filtro)) controle.disabled = true;
        controle.addEventListener(controle.tagName === 'INPUT' ? 'input' : 'change', () => {
        filtros[controle.dataset.filtro] = controle.value;
        linhas(el);
        });
      });
      linhas(el);
    }

    function abrirEditor(projeto) {
      if (!projeto) return;
      const plano = dados(projeto);
      let atividades = (plano?.atividades || []).map(item => ({ ...item }));
      let configuracao = plano;
      const dialogo = document.createElement('dialog');
      dialogo.className = 'cg-dialogo';
      dialogo.setAttribute('aria-labelledby', 'cg-editar-titulo');
      const perfis = Object.entries(c.perfis).map(([id, info]) => [id, info.nome + ' · ' + info.dias + ' dias úteis']);
      dialogo.innerHTML = `<form><div class="cg-dialogo-topo"><div><h2 id="cg-editar-titulo">Planejar contratação</h2><p>${e(projeto.name)}</p></div><button type="button" class="secondary" data-fechar>Fechar</button></div>
        <div class="cg-ed-filtros">
        ${campo('Prioridade', `<select name="prioridade">${opcoes([['', 'Sem classificação'], ...comoOpcoes(c.prioridades)], projeto.prioridade)}</select>`)}
        ${campo('Complexidade', `<select name="complexidade">${opcoes([['', 'Sem classificação'], ...comoOpcoes(c.complexidades)], projeto.complexidade)}</select>`)}
        ${campo('Cenário', `<select name="perfil">${opcoes(perfis, plano?.perfil || c.classificar(projeto.prioridade, projeto.complexidade))}</select>`)}
        ${campo('Início do planejamento', `<input type="date" name="inicio" value="${e(plano?.inicio || (c.dataNum(projeto.start) !== null ? projeto.start : c.dataIso(c.hoje())))}">`)}
        </div>
        ${campo('Justificativa da classificação', `<input name="justificativa" maxlength="500" value="${e(projeto.justificativaClassificacao || '')}">`)}
        ${campo('Prazo de divulgação aplicável', `<select name="janela">${opcoes(Object.entries(c.janelas).map(([id, [dias, texto]]) => [id, dias + ' dias úteis · ' + texto]), plano?.janela || (projeto.kind === 'Bens' ? 'bens' : 'comuns'))}</select>`)}
        ${campo('Feriados e dias sem expediente', `<textarea name="feriados" placeholder="Uma data por linha, no formato AAAA-MM-DD">${e((plano?.feriados || []).join('\n'))}</textarea>`)}
        <div class="cg-ajustes"><label><input type="checkbox" name="irp" ${plano?.irp ? 'checked' : ''}> Incluir IRP</label><label><input type="checkbox" name="recurso" ${plano?.recurso ? 'checked' : ''}> Reservar 20 dias úteis para recurso</label>
        <button class="secondary" type="button" data-gerar>Gerar datas previstas</button></div>
        <p class="cg-instrucao">Gere as datas e ajuste cada etapa conforme o fluxo do órgão. Ao regerar, as datas realizadas são preservadas nas etapas mantidas.</p>
        <div class="cg-ed-datas"></div><p class="cg-ed-status" role="status"></p>
        <div class="cg-dialogo-rodape"><button type="submit">Salvar cronograma</button><button type="submit" class="secondary" value="classificacao">Salvar só classificação</button><button type="button" class="secondary" data-fechar>Cancelar</button></div></form>`;
      document.body.append(dialogo);
      const form = dialogo.querySelector('form'), campos = form.elements;
      const area = dialogo.querySelector('.cg-ed-datas');
      const status = dialogo.querySelector('.cg-ed-status');
      function lerConfig() {
        const feriados = [...new Set(campos.feriados.value.split(/[\s,]+/).filter(Boolean))].sort();
        if (feriados.length > 500 || feriados.some(valor => c.dataNum(valor) === null)) throw Error('Informe até 500 datas de feriados no formato AAAA-MM-DD.');
        return { perfil: campos.perfil.value, inicio: campos.inicio.value, janela: campos.janela.value,
          irp: campos.irp.checked, recurso: campos.recurso.checked, feriados };
      }
      function desenharDatas() {
        if (!atividades.length) { area.innerHTML = ''; return; }
        area.innerHTML = `<div class="cg-scroll" tabindex="0" aria-label="Edição de datas por etapa"><table><thead><tr><th>Etapa</th><th>Início previsto</th><th>Fim previsto</th><th>Início realizado</th><th>Fim realizado</th></tr></thead><tbody>
          ${atividades.map(item => `<tr data-etapa="${e(item.chave)}"><th scope="row">${e(nome(item.chave))}</th>${['inicio', 'fim', 'realInicio', 'realFim'].map((chave, i) => `<td>${item.chave === 'margem' && i > 1 ? '' : `<input type="date" data-data="${chave}" aria-label="${['Início previsto', 'Fim previsto', 'Início realizado', 'Fim realizado'][i]} de ${e(nome(item.chave))}" value="${e(item[chave])}">`}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>`;
        area.oninput = evento => {
          if (!evento.target.dataset.data) return;
          const item = atividades.find(item => item.chave === evento.target.closest('tr').dataset.etapa);
          item[evento.target.dataset.data] = evento.target.value;
        };
      }
      function gerar() {
        const config = lerConfig();
        const novas = c.gerar(config);
        const removidas = atividades.filter(item => (item.realInicio || item.realFim) && !novas.some(nova => nova.chave === item.chave));
        if (removidas.length) throw Error('Há datas realizadas em uma etapa que seria removida. Preserve a etapa ou limpe as datas antes de recalcular.');
        for (const item of novas) {
          const anterior = atividades.find(antigo => antigo.chave === item.chave);
          if (anterior) { item.realInicio = anterior.realInicio; item.realFim = anterior.realFim; }
        }
        atividades = novas;
        configuracao = config;
        desenharDatas();
        const assinatura = atividades.find(item => item.chave === 'assinaturas');
        status.textContent = 'Assinaturas previstas para ' + c.dataBr(assinatura.fim) + '. Com a margem, o planejamento vai até ' + c.dataBr(atividades.at(-1).fim) + '.';
      }
      dialogo.querySelector('[data-gerar]').onclick = () => {
        try { gerar(); } catch (erro) { status.textContent = erro.message; }
      };
      for (const campo of [campos.prioridade, campos.complexidade]) campo.onchange = () => {
        if (!atividades.length) campos.perfil.value = c.classificar(campos.prioridade.value, campos.complexidade.value);
      };
      dialogo.querySelectorAll('[data-fechar]').forEach(botao => botao.onclick = () => dialogo.close());
      dialogo.addEventListener('close', () => dialogo.remove());
      form.onsubmit = evento => {
        evento.preventDefault();
        try {
          const config = lerConfig();
          if (evento.submitter?.value !== 'classificacao') {
            if (!atividades.length) gerar();
            if (['perfil', 'inicio', 'janela', 'irp', 'recurso'].some(chave => configuracao[chave] !== config[chave])) {
              throw Error('Gere as datas novamente para aplicar a alteração do cenário ou do calendário.');
            }
            const erro = c.validar(config, atividades);
            if (erro) {
              area.querySelector(`[data-etapa="${erro.chave}"] input`)?.focus();
              throw Error(nome(erro.chave) + '. ' + erro.mensagem);
            }
            projeto.cronograma = { ...config, atividades };
            abertos.add(projeto.id);
          }
          if ((projeto.prioridade || '') !== campos.prioridade.value || (projeto.complexidade || '') !== campos.complexidade.value ||
            (projeto.justificativaClassificacao || '') !== campos.justificativa.value.trim()) {
            (projeto.history ??= []).push(new Date().toISOString() + ' · Prioridade ' + (campos.prioridade.value || 'sem classificação') +
              ' · Complexidade ' + (campos.complexidade.value || 'sem classificação') +
              (campos.justificativa.value.trim() ? ' · ' + campos.justificativa.value.trim() : ''));
          }
          projeto.prioridade = campos.prioridade.value;
          projeto.complexidade = campos.complexidade.value;
          projeto.justificativaClassificacao = campos.justificativa.value.trim();
          const anterior = active;
          active = projeto;
          save();
          active = anterior;
          dialogo.close();
          if (location.hash === '#cronograma') vista();
          if (!$('editor').hidden && active?.id === projeto.id) renderProject(projeto.id);
        } catch (erro) { status.textContent = erro.message; }
      };
      desenharDatas();
      dialogo.showModal();
    }

    moduleView = function(modo) {
      if (modo === 'timeline') vista();
      else anteriores.vista(modo);
    };
    kanbanCard = function(projeto) {
      return anteriores.cartao(projeto).replace('<div class="kbar"', `<div class="cg-tags">${tags(projeto)}</div><div class="kbar"`);
    };
    renderProject = function(id) {
      anteriores.ficha(id);
      const projeto = projects.find(p => p.id === id);
      if (!projeto) return;
      const area = document.createElement('div');
      area.className = 'cg-ficha';
      area.innerHTML = `<div class="cg-tags">${tags(projeto)}</div><button type="button" class="secondary">Cronograma e classificação</button>`;
      area.querySelector('button').onclick = () => abrirEditor(projeto);
      $('editor').firstElementChild.after(area);
    };
    if (location.hash === '#cronograma') route();
  })();
}
