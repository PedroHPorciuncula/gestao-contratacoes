const cronograma = (() => {
  const dia = 86400000;
  const perfis = {
    normal: { nome: 'Normal', dias: 125, margem: 18, descricao: 'Objeto conhecido e tramitação habitual.' },
    prioritario: { nome: 'Prioritário', dias: 75, margem: 13, descricao: 'Atendimento preferencial para objeto de baixa ou média complexidade.' },
    complexo: { nome: 'Complexo', dias: 220, margem: 37, descricao: 'Mais tempo para especificações, custos, lotes ou análise técnica.' }
  };
  perfis.compensado = { nome: 'Complexo e prioritário', dias: Math.round(perfis.prioritario.dias * perfis.complexo.dias / perfis.normal.dias), descricao: 'Prazo prioritário ajustado pela complexidade.' };
  const fluxos = {
    pregao: 'Pregão', concorrencia: 'Concorrência', concurso: 'Concurso', leilao: 'Leilão',
    dialogo: 'Diálogo competitivo', dispensaEletronica: 'Dispensa eletrônica com disputa',
    dispensa: 'Dispensa sem disputa', inexigibilidade: 'Inexigibilidade'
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
  const janelasPorFluxo = {
    pregao: ['comuns', 'bens'],
    concorrencia: ['comuns', 'especiais', 'tecnica', 'integrada', 'semi'],
    concurso: ['tecnica'], leilao: ['lance']
  };
  const direta = fluxo => ['dispensaEletronica', 'dispensa', 'inexigibilidade'].includes(fluxo);
  const prioridades = ['Crítica', 'Alta', 'Média', 'Baixa'];
  const complexidades = ['Alta', 'Média', 'Baixa'];
  const extras = { divulgacao: 'Edital divulgado · prazo para propostas', irp: 'Intenção de Registro de Preços', margem: 'Margem gerencial',
    sessao: 'Sessão de seleção', aviso: 'Divulgação do aviso de contratação direta', janelaDireta: 'Prazo para propostas no aviso',
    disputa: 'Sessão de lances', justificativas: 'Razão da escolha e justificativa de preço',
    inviabilidade: 'Demonstração da inviabilidade de competição', autorizacao: 'Autorização da autoridade competente',
    transparencia: 'Divulgação do ato autorizado', formalizacao: 'Formalização do instrumento',
    manifestacao: 'Manifestação de interesse', dialogos: 'Pré-seleção e diálogo', editalFinal: 'Divulgação do edital da fase competitiva'
  };
  const marcos = { publicacao: 'Publicação do edital', pregao: 'Abertura da sessão', adjudicacao: 'Adjudicação', homologacao: 'Homologação', assinaturas: 'Assinaturas',
    aviso: 'Aviso de contratação direta', disputa: 'Sessão de lances', sessao: 'Sessão de seleção',
    autorizacao: 'Autorização da contratação direta', transparencia: 'Divulgação do ato autorizado', formalizacao: 'Formalização',
    editalFinal: 'Edital da fase competitiva'
  };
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
    const prioritario = ['Alta', 'Crítica'].includes(prioridade);
    if (complexidade === 'Alta') return prioritario ? 'compensado' : 'complexo';
    return prioritario ? 'prioritario' : 'normal';
  }

  function repartir(etapas, total) {
    const minimo = etapas.reduce((soma, etapa) => soma + etapa.minimo, 0);
    const extras = total - minimo;
    const pesos = etapas.map(etapa => Math.max(0, etapa.referencia - etapa.minimo));
    const somaPesos = pesos.reduce((a, b) => a + b, 0);
    const cotas = pesos.map((peso, i) => {
      const rateio = extras * (somaPesos ? peso / somaPesos : 1 / etapas.length);
      return { i, inteiros: Math.floor(rateio), fracao: rateio % 1 };
    });
    const saldo = extras - cotas.reduce((soma, cota) => soma + cota.inteiros, 0);
    [...cotas].sort((a, b) => b.fracao - a.fracao || a.i - b.i).slice(0, saldo).forEach(cota => cota.inteiros++);
    return etapas.map((etapa, i) => ({ ...etapa, dias: etapa.minimo + cotas[i].inteiros }));
  }

  function desenho(config) {
    const fluxo = config.fluxo || 'pregao';
    const perfil = config.perfil;
    if (!Object.hasOwn(fluxos, fluxo) || !Object.hasOwn(perfis, perfil)) throw Error('Selecione um rito de contratação e um cenário.');
    const fatorComplexo = perfis.complexo.dias / perfis.normal.dias;
    const fatorPrioritario = perfis.prioritario.dias / perfis.normal.dias;
    const fator = { normal: 1, prioritario: fatorPrioritario, complexo: fatorComplexo, compensado: fatorPrioritario * fatorComplexo }[perfil];
    const etapa = (chave, referencia, minimo = 1) => ({ chave, referencia, minimo });
    let etapas;
    let referencia;
    if (direta(fluxo)) {
      const aviso = fluxo === 'dispensaEletronica' || (fluxo === 'dispensa' && config.aviso);
      etapas = [
        etapa('dod', 2), ...(!config.semEstudos ? [etapa('etp', 4)] : []), etapa('tr', 4),
        etapa('pesquisa', 4), etapa('reserva', 2), etapa('juridico', 4)
      ];
      if (aviso) etapas.push(etapa('aviso', 1), etapa('janelaDireta', 3, 3));
      if (fluxo === 'dispensaEletronica') etapas.push(etapa('disputa', 1));
      if (fluxo === 'inexigibilidade') etapas.push(etapa('inviabilidade', 4));
      etapas.push(etapa('justificativas', 3), etapa('habilitacao', 2), etapa('autorizacao', 2),
        etapa('transparencia', 1), etapa('empenho', 1), etapa('formalizacao', 2), etapa('margem', 3, 0));
      referencia = Math.round(etapas.reduce((total, item) => total + item.referencia, 0) * fator);
    } else {
      const escolhas = janelasPorFluxo[fluxo];
      if (escolhas && !escolhas.includes(config.janela)) throw Error('Selecione um prazo de divulgação compatível com a modalidade.');
      const janela = fluxo === 'dialogo' ? 60 : janelas[config.janela][0];
      const coluna = perfil === 'normal' ? 1 : perfil === 'complexo' ? 3 : 2;
      const peso = linha => perfil === 'compensado' && linha[1] ? linha[2] * linha[3] / linha[1] : linha[coluna];
      etapas = duracoes.filter(([chave]) => chave !== 'recurso' || config.recurso).map(linha => {
        const chave = linha[0];
        if (chave === 'divulgacao') return etapa(chave, Math.max(janela, Math.round(peso(linha))), janela);
        if (chave === 'recurso') return etapa(chave, 20, 20);
        return etapa(chave === 'pregao' && fluxo !== 'pregao' ? 'sessao' : chave, peso(linha));
      });
      let adicional = 0;
      if (config.irp) {
        etapas.splice(etapas.findIndex(item => item.chave === 'minuta'), 0, etapa('irp', 12, 8));
        adicional += 12;
      }
      if (fluxo === 'dialogo') {
        etapas.splice(etapas.findIndex(item => item.chave === 'divulgacao'), 0, etapa('manifestacao', 25, 25),
          etapa('dialogos', 25), etapa('editalFinal', 3));
        adicional += 53;
      }
      etapas.push(etapa('margem', perfis[perfil].margem || perfis.prioritario.margem * fatorComplexo, 0));
      const janelaReferencia = perfil === 'complexo' ? 15 : 10;
      referencia = perfis[perfil].dias + Math.max(0, janela - janelaReferencia) + adicional + (config.recurso ? 20 : 0);
    }
    const minimoSequencial = etapas.reduce((total, item) => total + item.minimo, 0);
    const total = config.prazo ?? Math.max(minimoSequencial, referencia);
    if (config.prazo != null && (!Number.isSafeInteger(config.prazo) || config.prazo <= 21)) throw Error('Informe um prazo total em dias úteis, com 22 dias ou mais.');

    // Só sobrepõe atividades que podem tramitar em paralelo no modelo comprimido.
    const pares = [['tr', 'pesquisa'], ['reserva', 'minuta'], ['adjudicacao', 'homologacao']];
    let minimo = minimoSequencial;
    for (const [primeira, segunda] of pares) {
      if (total >= minimo) break;
      const a = etapas.findIndex(item => item.chave === primeira), b = etapas.findIndex(item => item.chave === segunda);
      if (a < 0 || b !== a + 1) continue;
      etapas.splice(a, 2, { ...etapa(primeira, Math.max(etapas[a].referencia, etapas[b].referencia)), paralelo: segunda });
      minimo--;
    }
    if (total < minimo) throw Error('O fluxo escolhido precisa de pelo menos ' + minimo + ' dias úteis com os prazos de divulgação e as etapas selecionadas.');
    return { etapas: repartir(etapas, total), total, minimo };
  }

  function gerar(config) {
    const { etapas, total } = desenho(config);
    const inicio = dataNum(config.inicio);
    if (inicio === null || inicio < dataNum('1900-01-01') || inicio > dataNum('2200-12-31')) throw Error('Informe uma data inicial entre 1900 e 2200.');
    const feriados = new Set(config.feriados || []);
    if (total > atraso(inicio - 1, dataNum('9999-12-31'), feriados)) throw Error('O prazo informado excede a última data exibida pelo calendário.');
    const atividades = [];
    let seguinte = proximoUtil(inicio, feriados);
    const incluir = (chave, de, ate) => atividades.push({ chave, inicio: dataIso(de), fim: dataIso(ate), realInicio: '', realFim: '' });
    for (const etapa of etapas) {
      if (!etapa.dias) continue;
      const fim = somarUteis(seguinte, etapa.dias, feriados);
      incluir(etapa.chave, seguinte, fim);
      if (etapa.paralelo) incluir(etapa.paralelo, seguinte, fim);
      if (etapa.chave === 'divulgacao') incluir('esclarecimento', seguinte, fim);
      if (etapa !== etapas.at(-1)) seguinte = proximoUtil(fim + 1, feriados);
    }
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
    const fluxo = config.fluxo || 'pregao';
    const buscar = chave => atividades.find(item => item.chave === chave);
    function conferirJanela(publicacao, chave, sessao, minimo) {
      const janela = buscar(chave);
      if (!janela) return { chave, mensagem: 'Gere a janela prevista para este rito.' };
      const inicio = dataNum(janela.inicio), fim = dataNum(janela.fim);
      if (inicio <= dataNum(buscar(publicacao).fim) || fim < somarUteis(inicio, minimo, feriados) ||
        (sessao && dataNum(buscar(sessao).inicio) <= fim)) {
        return { chave, mensagem: 'Preserve pelo menos ' + minimo + ' dias úteis após a divulgação e antes da próxima etapa.' };
      }
      return null;
    }
    if (direta(fluxo)) {
      if (fluxo === 'dispensaEletronica' || (fluxo === 'dispensa' && config.aviso)) {
        const seguinte = fluxo === 'dispensaEletronica' ? 'disputa' : 'justificativas';
        const erro = conferirJanela('aviso', 'janelaDireta', seguinte, 3);
        if (erro) return erro;
      }
      if (buscar('transparencia').inicio < buscar('autorizacao').fim || buscar('formalizacao').inicio < buscar('autorizacao').fim) {
        return { chave: 'autorizacao', mensagem: 'Posicione a divulgação e a formalização a partir da autorização.' };
      }
    } else {
      const sessao = fluxo === 'pregao' ? 'pregao' : 'sessao';
      if (fluxo === 'dialogo') {
        const erro = conferirJanela('publicacao', 'manifestacao', 'dialogos', 25);
        if (erro) return erro;
        if (buscar('editalFinal').inicio < buscar('dialogos').fim) return { chave: 'editalFinal', mensagem: 'Conclua o diálogo antes do edital da fase competitiva.' };
      }
      const erro = conferirJanela(fluxo === 'dialogo' ? 'editalFinal' : 'publicacao', 'divulgacao', sessao,
        fluxo === 'dialogo' ? 60 : janelas[config.janela][0]);
      if (erro) return erro;
      const janela = buscar('divulgacao'), esclarecimento = buscar('esclarecimento');
      if (esclarecimento.inicio < janela.inicio || esclarecimento.fim > janela.fim) {
        return { chave: 'esclarecimento', mensagem: 'Situe esclarecimentos e impugnações dentro do período de divulgação.' };
      }
      const irp = buscar('irp');
      if (irp && dataNum(irp.fim) < somarUteis(dataNum(irp.inicio), 8, feriados)) {
        return { chave: 'irp', mensagem: 'Reserve pelo menos 8 dias úteis para a IRP quando aplicável.' };
      }
      if (buscar('homologacao').inicio < buscar(sessao).inicio || buscar('assinaturas').inicio < buscar('homologacao').fim) {
        return { chave: 'homologacao', mensagem: 'Confira a sequência entre sessão, homologação e assinaturas.' };
      }
    }
    const encerramento = buscar(direta(fluxo) ? 'formalizacao' : 'assinaturas');
    if (buscar('margem')?.inicio <= encerramento.fim) return { chave: 'margem', mensagem: 'Posicione a margem após a formalização.' };
    return null;
  }

  function blocos(perfil) {
    const { etapas } = desenho({ fluxo: 'pregao', perfil, janela: 'comuns' });
    const publicacao = etapas.findIndex(item => item.chave === 'publicacao');
    const homologacao = etapas.findIndex(item => item.chave === 'homologacao');
    const somar = linhas => linhas.reduce((total, item) => total + item.dias, 0);
    return [somar(etapas.slice(0, publicacao + 1)), somar(etapas.slice(publicacao + 1, homologacao + 1)),
      somar(etapas.slice(homologacao + 1, -1)), etapas.at(-1).dias];
  }
  return { perfis, fluxos, direta, janelas, janelasPorFluxo, prioridades, complexidades, extras, marcos, dataIso, dataNum, dataCurta, dataBr, hoje, atraso, classificar, gerar, validar, blocos, desenho };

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
    const nome = (chave, config) => {
      if (config?.semEstudos && chave === 'tr') return 'Termo de Referência';
      return c.extras[chave] || stages.find(etapa => etapa.key === chave)?.nome || chave;
    };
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
        areaRequisitante: 'Coordenação de Logística', areaTecnica: 'Equipe de especificação de serviços',
        responsible: 'Equipe de compras', prioridade: 'Alta', complexidade: 'Média',
        phase: 0, etapa: 'tr', cronograma: { ...plano, atividades } };
    }

    function linhas(el, individual = null) {
      const painel = el.querySelector('.cg-resultados');
      const scrollAnterior = painel.querySelector('.cg-scroll');
      const posicao = scrollAnterior?.scrollLeft || 0;
      const hoje = c.hoje();
      const periodo = individual ? 0 : Number(filtros.periodo);
      const q = filtros.busca.trim().toLocaleLowerCase('pt-BR');
      const prazo = p => faixa(p)?.[1] ?? Infinity;
      const prioridade = p => c.prioridades.includes(p.prioridade) ? c.prioridades.indexOf(p.prioridade) : 4;
      const complexidade = p => c.complexidades.includes(p.complexidade) ? c.complexidades.indexOf(p.complexidade) : 3;
      const projetos = individual ? [individual] : (demonstracao ? [exemplo(hoje)] : projects).filter(p => {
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
        ...(dados(p)?.atividades || []).flatMap(item => [c.dataNum(item.realInicio), c.dataNum(item.realFim), c.dataNum(item.fim)]).filter(Number.isFinite),
        ...(window.eventosProjeto?.(p) || []).map(item => c.dataNum(item.data)).filter(Number.isFinite)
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
      // Eventos do calendário do projeto (versão 6.3): marcadores próprios na linha do projeto e na etapa vinculada.
      const evento = item => {
        const dia = c.dataNum(item.data);
        return dia !== null && dia >= inicio && dia <= fim
          ? `<span class="cg-evento" style="left:${pos(dia) + 50 / amplitude}%" title="${e(item.titulo + ' · ' + c.dataBr(item.data) + (item.hora ? ' ' + item.hora : '') + ' · ' + item.tipo)}"></span>` : '';
      };
      const linha = (titulo, conteudo, classe = '') => `<div class="cg-linha ${classe}"><div class="cg-nome">${titulo}</div><div class="cg-trilho">${grade}${conteudo}${agora}</div></div>`;
      const corpo = projetos.map(p => {
        const plano = dados(p);
        const atividades = plano?.atividades || [];
        const atual = stageOf(p).key;
        const bounds = faixa(p);
        const resumo = bounds ? barras(...bounds, 'cg-prevista', 'Período previsto do projeto') : '';
        const marcoProjeto = atividades.filter(item => c.marcos[item.chave]).map(item => {
          const data = ['pregao', 'sessao', 'disputa'].includes(item.chave) ? item.inicio : item.fim;
          return marco(c.dataNum(data), c.marcos[item.chave] + ' · ' + c.dataBr(data));
        }).join('');
        const estaAberto = abertos.has(p.id) && atividades.length;
        const assist = pendencias.includes(p) ? '<span class="cg-pendente">Definir responsável ou cronograma</span>' : '';
        const meta = c.dataNum(p.deadline);
        const metaUltrapassada = atividades.length && bounds && meta !== null && bounds[1] > meta;
        const titulo = `<div class="cg-projeto">${atividades.length ? `<button type="button" class="cg-expande" data-expandir="${e(p.id)}" aria-expanded="${Boolean(estaAberto)}" aria-label="${estaAberto ? 'Recolher etapas' : 'Expandir etapas'} de ${e(p.name)}">${estaAberto ? '−' : '+'}</button>` : ''}
          <div><strong>${e(p.name)}</strong><small>${e(p.number || 'Sem número de processo')} · ${e(nome(atual))}${plano?.fluxo ? ' · ' + e(c.fluxos[plano.fluxo]) : ''}</small>${resumoAreasProjeto(p)}<div class="cg-tags">${tags(p)}</div>${assist}</div></div>
          ${demonstracao && !individual ? '' : `<button type="button" class="cg-link" data-editar="${e(p.id)}">${atividades.length ? 'Editar cronograma' : 'Montar cronograma'}</button>`}
          ${bounds ? `<small>${c.dataBr(c.dataIso(bounds[0]))} a ${c.dataBr(c.dataIso(bounds[1]))}</small>` : '<small>Sem datas previstas</small>'}
          ${metaUltrapassada ? `<span class="cg-pendente">Previsão após o prazo do projeto (${c.dataBr(p.deadline)})</span>` : ''}`;
        const feriados = new Set(plano?.feriados || []);
        const eventos = window.eventosProjeto?.(p) || [];
        return linha(titulo, resumo + marcoProjeto + eventos.map(evento).join(''), 'cg-resumo') + (estaAberto ? atividades.map(item => {
          const de = c.dataNum(item.inicio), ate = c.dataNum(item.fim);
          const rd = c.dataNum(item.realInicio), ra = c.dataNum(item.realFim);
          const especial = ['margem', 'divulgacao', 'esclarecimento'].includes(item.chave);
          const dias = !especial && ate !== null ? c.atraso(ate, ra ?? hoje, feriados) : 0;
          const estado = dias ? `${ra !== null ? 'Concluída com' : ''} ${dias} dia(s) útil(eis) de atraso`.trim()
            : ra !== null ? 'Concluída' : rd !== null ? 'Em andamento' : '';
          const label = `${e(nome(item.chave, plano))}${item.chave === atual ? ' <span class="cg-atual">No Kanban</span>' : ''}`;
          const legenda = `<small>Previsto ${c.dataBr(item.inicio)} a ${c.dataBr(item.fim)}</small>` +
            (rd !== null || ra !== null ? `<small>Realizado ${c.dataBr(item.realInicio) || '…'} a ${c.dataBr(item.realFim) || '…'}</small>` : '') +
            (estado ? `<small class="${dias ? 'cg-atraso-texto' : ''}">${estado}</small>` : '');
          const planejada = barras(de, ate, item.chave === 'margem' ? 'cg-margem' : dias && ra === null ? 'cg-atrasada' : 'cg-prevista', 'Previsto · ' + c.dataBr(item.inicio) + ' a ' + c.dataBr(item.fim));
          const real = rd !== null || ra !== null ? barras(rd ?? ra, ra ?? Math.max(rd, hoje), 'cg-real', 'Realizado') : '';
          return linha(label + legenda, planejada + real + eventos.filter(ev => ev.ev?.etapa === item.chave).map(evento).join(''), 'cg-etapa');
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
          linhas(el, individual);
          [...painel.querySelectorAll('[data-expandir]')].find(botao => botao.dataset.expandir === id)?.focus({ preventScroll: true });
        }
        if (editar) abrirEditor(projects.find(p => p.id === editar.dataset.editar));
      };
    }

    window.cronogramaDaFicha = (el, projeto) => {
      el.innerHTML = `<div class="cg"><div class="cg-contadores" hidden></div>
        <div class="cg-legenda"><span class="cg-leg-prev">Previsto</span><span class="cg-leg-real">Realizado</span>
        <span class="cg-leg-atraso">Em atraso</span><span class="cg-leg-evento">Evento do projeto</span><button class="secondary cg-ir-hoje" type="button">Ir para hoje</button></div>
        <div class="cg-resultados"></div></div>`;
      abertos.add(projeto.id);
      linhas(el, projeto);
    };

    function vista() {
      const el = $('extra');
      const referenciaMaxima = Math.max(...Object.values(c.perfis).map(perfil => perfil.dias));
      const blocos = ['Até a publicação', 'Divulgação até homologação', 'Empenho e assinaturas', 'Margem'];
      const nomes = [...new Set(projects.map(p => p.responsible?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      el.innerHTML = `<div class="cg">
        <div class="cg-topo"><div><h2>Cronograma de contratações</h2><p>Compare os prazos de referência e acompanhe as datas previstas e realizadas por etapa.</p></div>
        <button type="button" class="secondary cg-demo" aria-pressed="${demonstracao}">${demonstracao ? 'Voltar aos projetos' : 'Ver exemplo visual'}</button></div>
        <div class="cg-perfis" aria-label="Cenários de referência em dias úteis">
        ${Object.entries(c.perfis).map(([id, p]) => `<div class="cg-perfil cg-${id}"><span>${p.nome}</span><div><strong>${p.dias}</strong> dias úteis</div>
        <div class="cg-compara" role="img" aria-label="${c.blocos(id).map((dias, i) => blocos[i] + ' ' + dias + ' dias úteis').join(', ')}">
        ${c.blocos(id).map((dias, i) => `<span class="cg-bloco-${i}" style="width:${dias / referenciaMaxima * 100}%" title="${blocos[i]} · ${dias} dias úteis"></span>`).join('')}</div><p>${p.descricao}</p></div>`).join('')}
        </div>
        <div class="cg-chave-perfis">${blocos.map((bloco, i) => `<span><i class="cg-bloco-${i}"></i>${bloco}</span>`).join('')}</div>
        <details class="cg-fontes"><summary>O que entra nos prazos de referência</summary>
        <p>As barras comparam o pregão de referência. A complexidade alta aumenta a base em 76%. Esse mesmo fator aplicado aos 75 dias do prioritário resulta em 132 dias úteis. Prazos de divulgação, IRP e recurso podem alterar a projeção.</p>
        <p>Os fluxos administrativos da DPE-RJ servem de referência para o planejamento e a contratação direta. Os prazos sugeridos são estimativas editáveis.</p>
        <p>Na fase de planejamento, registre a instrução pelo setor interessado no SEI e a ratificação da demanda pela Secretaria da Pasta ou autoridade equivalente. A estrutura publicada distingue a Diretoria de Contratos, Licitações e Convênios da Subsecretaria de Orçamento e Finanças.</p>
        <p><a href="https://www.defensoria.rj.def.br/legislacao/detalhes/29631-RESOLUCAO-DPGERJ-N-1245-DE-29-DE-FEVEREIRO-DE-2024" target="_blank" rel="noopener">Planejamento na DPE-RJ</a> · <a href="https://www.defensoria.rj.def.br/legislacao/detalhes/20503-RESOLUCAO-DPGERJ-N-1175-DE-14-DE-SETEMBRO-DE-2022" target="_blank" rel="noopener">Contratação direta na DPE-RJ</a></p>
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
        </div><div class="cg-legenda"><span class="cg-leg-prev">Previsto</span><span class="cg-leg-real">Realizado</span><span class="cg-leg-atraso">Em atraso</span><span class="cg-leg-evento">Evento do projeto</span><span class="cg-leg-margem">Margem</span><span class="cg-leg-marco">Marco</span><span class="cg-leg-hoje">Hoje</span><button type="button" class="secondary cg-ir-hoje">Ir para hoje</button></div>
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
      let chaveConfiguracao = "";
      let recalculado = false;
      const dialogo = document.createElement('dialog');
      dialogo.className = 'cg-dialogo';
      dialogo.setAttribute('aria-labelledby', 'cg-editar-titulo');
      const rito = [projeto.modalidade, projeto.regime].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const inferido = [
        [/inexigibilidade/, 'inexigibilidade'], [/dispensa[^/]*eletr[oô]nica/, 'dispensaEletronica'],
        [/dispensa/, 'dispensa'], [/concorrencia/, 'concorrencia'], [/concurso/, 'concurso'],
        [/leilao/, 'leilao'], [/dialogo competitivo/, 'dialogo']
      ].find(([padrao]) => padrao.test(rito))?.[1];
      const fluxoInicial = plano?.fluxo || (typeof mapaContratacao !== 'undefined' && mapaContratacao.rito(projeto)) || inferido || 'pregao';
      const janelaInicial = plano?.janela || (projeto.kind === 'Bens' ? 'bens' : 'comuns');
      dialogo.innerHTML = `<form><div class="cg-dialogo-topo"><div><h2 id="cg-editar-titulo">Planejar contratação</h2><p>${e(projeto.name)}</p>${resumoAreasProjeto(projeto)}</div><button type="button" class="secondary" data-fechar>Fechar</button></div>
        <div class="cg-ed-filtros">
        ${campo('Prioridade', `<select name="prioridade">${opcoes([['', 'Sem classificação'], ...comoOpcoes(c.prioridades)], projeto.prioridade)}</select>`)}
        ${campo('Complexidade', `<select name="complexidade">${opcoes([['', 'Sem classificação'], ...comoOpcoes(c.complexidades)], projeto.complexidade)}</select>`)}
        ${campo('Rito de contratação', `<select name="fluxo">${opcoes(Object.entries(c.fluxos), fluxoInicial)}</select>`)}
        ${campo('Prazo total personalizado (dias úteis)', `<input type="number" name="prazo" step="1" min="22" placeholder="Automático" value="${e(plano?.prazo || '')}">`)}
        ${campo('Início do planejamento', `<input type="date" name="inicio" value="${e(plano?.inicio || (c.dataNum(projeto.start) !== null ? projeto.start : c.dataIso(c.hoje())))}">`)}
        </div>
        ${campo('Justificativa da classificação', `<input name="justificativa" maxlength="500" value="${e(projeto.justificativaClassificacao || '')}">`)}
        <div class="cg-projecao" aria-live="polite"></div>
        <div data-janela>${campo('Prazo de divulgação aplicável', '<select name="janela"></select>')}</div>
        <p class="cg-instrucao" data-regras></p>
        ${campo('Feriados e dias sem expediente', `<textarea name="feriados" placeholder="Uma data por linha, no formato AAAA-MM-DD">${e((plano?.feriados || []).join('\n'))}</textarea>`)}
        <div class="cg-ajustes">
        <label data-licitacao><input type="checkbox" name="irp" ${plano?.irp ? 'checked' : ''}> Incluir IRP</label>
        <label data-licitacao><input type="checkbox" name="recurso" ${plano?.recurso ? 'checked' : ''}> Reservar 20 dias úteis para recurso</label>
        <label data-aviso hidden><input type="checkbox" name="aviso" ${plano?.aviso !== false ? 'checked' : ''}> Prever aviso para propostas adicionais</label>
        <label data-estudos hidden><input type="checkbox" name="semEstudos" ${plano?.semEstudos ? 'checked' : ''}> ETP e análise de riscos dispensados no caso</label>
        <button class="secondary" type="button" data-gerar>Gerar datas previstas</button></div>
        <p class="cg-instrucao">Gere as datas e ajuste cada etapa conforme o fluxo do órgão. Ao regerar, as datas realizadas são preservadas nas etapas mantidas.</p>
        <div class="cg-ed-datas"></div><p class="cg-ed-status" role="status"></p>
        <div class="cg-dialogo-rodape"><button type="submit">Salvar cronograma</button><button type="submit" class="secondary" value="classificacao" formnovalidate>Salvar só classificação</button><button type="button" class="secondary" data-fechar>Cancelar</button></div></form>`;
      document.body.append(dialogo);
      const form = dialogo.querySelector('form'), campos = form.elements;
      const area = dialogo.querySelector('.cg-ed-datas');
      const status = dialogo.querySelector('.cg-ed-status');
      function lerConfig() {
        const feriados = [...new Set(campos.feriados.value.split(/[\s,]+/).filter(Boolean))].sort();
        if (feriados.length > 500 || feriados.some(valor => c.dataNum(valor) === null)) throw Error('Informe até 500 datas de feriados no formato AAAA-MM-DD.');
        if (campos.prazo.validity.badInput || (campos.prazo.value !== '' && (!campos.prazo.validity.valid || !Number.isSafeInteger(Number(campos.prazo.value))))) {
          throw Error('Informe um prazo total inteiro de 22 dias úteis ou mais.');
        }
        const fluxo = campos.fluxo.value;
        const licitacao = !c.direta(fluxo);
        return {
          perfil: c.classificar(campos.prioridade.value, campos.complexidade.value),
          fluxo, prazo: campos.prazo.value === '' ? null : Number(campos.prazo.value),
          inicio: campos.inicio.value, janela: campos.janela.value || null, feriados,
          irp: licitacao && campos.irp.checked, recurso: licitacao && campos.recurso.checked,
          aviso: fluxo === 'dispensa' && campos.aviso.checked,
          semEstudos: ['dispensa', 'dispensaEletronica'].includes(fluxo) && campos.semEstudos.checked
        };
      }
      function atualizarProjecao() {
        const painel = dialogo.querySelector('.cg-projecao');
        try {
          const config = lerConfig();
          const { total } = c.desenho(config);
          const perfil = c.perfis[config.perfil];
          const conta = config.perfil === 'compensado'
            ? ' · Complexidade alta aplica +76% à base prioritária' : '';
          painel.textContent = perfil.nome + conta + ' · ' + total + ' dias úteis' + (config.prazo ? ' (prazo informado)' : ' (sugestão)');
        } catch (erro) { painel.textContent = erro.message; }
      }
      function atualizarRito(janelaPreferida) {
        const fluxo = campos.fluxo.value;
        const opcoesJanela = c.janelasPorFluxo[fluxo] || [];
        campos.janela.innerHTML = opcoes(opcoesJanela.map(id => [id, c.janelas[id][0] + ' dias úteis · ' + c.janelas[id][1]]), janelaPreferida);
        dialogo.querySelector('[data-janela]').hidden = !opcoesJanela.length;
        dialogo.querySelectorAll('[data-licitacao]').forEach(campo => campo.hidden = c.direta(fluxo));
        dialogo.querySelector('[data-aviso]').hidden = fluxo !== 'dispensa';
        dialogo.querySelector('[data-estudos]').hidden = !['dispensaEletronica', 'dispensa'].includes(fluxo);
        dialogo.querySelector('[data-regras]').textContent =
          fluxo === 'dialogo' ? 'O modelo reserva 25 dias úteis para manifestação de interesse e 60 para propostas na fase competitiva.' :
          ['dispensaEletronica', 'dispensa'].includes(fluxo) ? 'Quando houver aviso para propostas, o modelo reserva ao menos 3 dias úteis. Confira a hipótese de dispensa e a norma aplicável ao processo.' :
          fluxo === 'inexigibilidade' ? 'O fluxo inclui demonstração de inviabilidade de competição, justificativas e autorização da contratação direta.' : '';
        atualizarProjecao();
      }
      function desenharDatas() {
        const configuracao = recalculado ? lerConfig() : plano;
        if (!atividades.length) { area.innerHTML = ''; return; }
        area.innerHTML = `<div class="cg-scroll" tabindex="0" aria-label="Edição de datas por etapa"><table><thead><tr><th>Etapa</th><th>Início previsto</th><th>Fim previsto</th><th>Início realizado</th><th>Fim realizado</th></tr></thead><tbody>
          ${atividades.map(item => `<tr data-etapa="${e(item.chave)}"><th scope="row">${e(nome(item.chave, configuracao))}</th>${['inicio', 'fim', 'realInicio', 'realFim'].map((chave, i) => `<td>${item.chave === 'margem' && i > 1 ? '' : `<input type="date" data-data="${chave}" aria-label="${['Início previsto', 'Fim previsto', 'Início realizado', 'Fim realizado'][i]} de ${e(nome(item.chave, configuracao))}" value="${e(item[chave])}">`}</td>`).join('')}</tr>`).join('')}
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
        chaveConfiguracao = JSON.stringify(config);
        recalculado = true;
        desenharDatas();
        const fim = atividades.find(item => ['assinaturas', 'formalizacao'].includes(item.chave));
        status.textContent = 'Formalização prevista para ' + c.dataBr(fim.fim) + '. Cronograma até ' + c.dataBr(atividades.at(-1).fim) + '.';
      }
      dialogo.querySelector('[data-gerar]').onclick = () => {
        try { gerar(); } catch (erro) { status.textContent = erro.message; }
      };
      campos.fluxo.onchange = () => atualizarRito(campos.janela.value);
      form.addEventListener('input', atualizarProjecao);
      atualizarRito(janelaInicial);
      chaveConfiguracao = JSON.stringify(lerConfig());
      dialogo.querySelectorAll('[data-fechar]').forEach(botao => botao.onclick = () => dialogo.close());
      dialogo.addEventListener('close', () => dialogo.remove());
      form.onsubmit = evento => {
        evento.preventDefault();
        try {
          if (evento.submitter?.value !== 'classificacao') {
            const config = lerConfig();
            if (!atividades.length) gerar();
            if (JSON.stringify(config) !== chaveConfiguracao) throw Error('Gere as datas novamente para aplicar a alteração do prazo ou do rito.');
            const configuracaoEfetiva = recalculado ? config : { ...plano, feriados: config.feriados };
            const erro = c.validar(configuracaoEfetiva, atividades);
            if (erro) {
              area.querySelector(`[data-etapa="${erro.chave}"] input`)?.focus();
              throw Error(nome(erro.chave) + '. ' + erro.mensagem);
            }
            projeto.cronograma = { ...configuracaoEfetiva, atividades };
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
