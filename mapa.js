const mapaContratacao = (() => {
  const areas = {
    demandante: ['Área requisitante', 'Unidade requisitante', 'Instrui e fundamenta a demanda. Conforme o objeto, pode ser uma unidade de Engenharia, Logística, Tecnologia ou outra área.'],
    secretaria: ['Secretaria da Pasta', 'Secretaria ou autoridade equivalente', 'Ratifica a demanda e, conforme a competência aplicável, participa da decisão final.'],
    dclc: ['DCLC', 'Diretoria de Contratos, Licitações e Convênios', 'Coordena a instrução sob sua competência e submete processos à Assessoria Jurídica ou à autoridade competente.'],
    cppm: ['CPPM', 'Coordenação de Planejamento e Pesquisa de Mercado', 'Agrupa os núcleos de planejamento, economicidade e pesquisa de mercado da DCLC.'],
    nupe: ['NUPE', 'Núcleo de Planejamento e Economicidade', 'Pode participar da revisão do planejamento e da análise de economicidade conforme o encaminhamento do processo.'],
    nupemc: ['NUPEMC', 'Núcleo de Pesquisa de Mercado / Cotação', 'Pesquisa fontes comparáveis e instrui a estimativa de preços.'],
    coplo: ['COPLO', 'Coordenação de Planejamento e Orçamento', 'Verifica a disponibilidade de dotação e a compatibilidade orçamentária.'],
    cofin: ['COFIN', 'Coordenação de Financeiro', 'Atua nas providências de empenho, conforme a instrução da despesa.'],
    secof: ['SECOF', 'Secretaria de Orçamento e Finanças', 'Reúne a SUBSECOF e a DCLC. Registre o ato em análise quando o processo estiver na própria Secretaria.'],
    subsecof: ['SUBSECOF', 'Subsecretaria de Orçamento e Finanças', 'Coordena as áreas orçamentária, contábil e financeira.'],
    contab: ['CONTAB', 'Coordenação de Contabilidade', 'Pode ser consultada em questões contábeis do processo, conforme o encaminhamento.'],
    cl: ['CL', 'Coordenação de Licitações', 'Organiza os procedimentos de seleção e apoia a atuação dos agentes designados.'],
    nulic: ['NULIC', 'Núcleo de Licitações', 'Apoia a preparação do edital, a divulgação e a instrução da fase de seleção.'],
    nudisp: ['NUDISP', 'Núcleo de Dispensa Eletrônica', 'Apoia a instrução da dispensa eletrônica, o aviso e a sessão de seleção.'],
    assjur: ['ASSJUR', 'Assessoria Jurídica', 'Emite a manifestação jurídica quando couber. Uma devolução para ajustes pode trazer o processo de volta a outra área.'],
    agente: ['Agente de seleção', 'Pregoeiro, agente de contratação ou comissão', 'Conduz os atos da seleção conforme a designação e a modalidade, com apoio das unidades envolvidas.'],
    subgestao: ['SUBGESTÃO', 'Subdefensoria Pública Geral de Gestão', 'Pode receber recurso quando a decisão do agente ou pregoeiro não for reconsiderada, conforme a Resolução DPGERJ 1.201/2023.'],
    autoridade: ['Autoridade competente', 'Autoridade conforme a atribuição ou delegação vigente', 'Decide os atos que lhe competem, como a autorização de contratação direta ou os atos finais do certame.'],
    ccont: ['CCONT', 'Coordenação de Contratos', 'Acompanha a instrução da contratação direta e a formalização dos instrumentos.'],
    nucont: ['NUCONT', 'Núcleo de Contratos', 'Apoia a formalização, a coleta de assinaturas e a publicidade do instrumento, conforme o encaminhamento.'],
    copim: ['COPIM', 'Coordenação de Patrimônio Imobiliário', 'Apoia os processos com objeto imobiliário.'],
    nucim: ['NUCIM', 'Núcleo de Formalização de Contratos Imobiliários', 'Apoia a formalização do instrumento quando o objeto é imobiliário.'],
    tecnica: ['Área técnica', 'Unidade técnica consultada', 'Elabora a manifestação sobre requisitos, análise de propostas ou ajustes do objeto, quando solicitada.'],
    outra: ['Outra área', 'Unidade registrada no SEI', 'Informe o nome da unidade que está com o processo.']
  };

  const etapas = {
    dod: ['demandante', 'Comunicação Interna e Documento de Oficialização da Demanda (DOD)'],
    etp: ['demandante', 'Estudo Técnico Preliminar (ETP)'],
    riscos: ['demandante', 'Mapa de Riscos'],
    tr: ['demandante', 'Termo de Referência ou Projeto Básico'],
    lgpd: ['demandante', 'Formulário de adequação à LGPD'],
    ratificacao: ['secretaria', 'Despacho de ratificação da demanda'],
    planejamento: ['nupe', 'Análise de planejamento ou economicidade', true],
    pesquisa: ['nupemc', 'Pesquisa de preços e memória do valor estimado'],
    reserva: ['coplo', 'Informação de disponibilidade ou reserva orçamentária'],
    instrucao: ['dclc', 'Despacho de instrução e encaminhamento'],
    minuta: ['nulic', 'Minuta de edital e anexos'],
    minutaContrato: ['ccont', 'Minuta do instrumento contratual', true],
    juridico: ['assjur', 'Parecer ou manifestação jurídica', true],
    ajustes: ['demandante', 'Resposta às diligências e peças revisadas', true],
    tecnico: ['tecnica', 'Manifestação técnica sobre o objeto ou as propostas', true],
    irp: ['nulic', 'Intenção de Registro de Preços (IRP)', true],
    publicacao: ['nulic', 'Publicação do edital e avisos'],
    divulgacao: ['nulic', 'Acompanhamento do prazo para propostas'],
    esclarecimento: ['agente', 'Respostas a esclarecimentos e manifestação sobre impugnações', true],
    manifestacao: ['agente', 'Registro das manifestações de interesse'],
    dialogos: ['agente', 'Registros da pré-seleção e do diálogo competitivo'],
    editalFinal: ['nulic', 'Divulgação do edital da fase competitiva'],
    sessao: ['agente', 'Ata da sessão e registro dos lances, conforme a modalidade'],
    propostas: ['agente', 'Julgamento ou análise das propostas'],
    habilitacao: ['agente', 'Análise e decisão de habilitação'],
    recurso: ['agente', 'Análise e decisão de reconsideração do recurso', true],
    recursoSuperior: ['subgestao', 'Decisão de recurso encaminhado pela seleção', true],
    adjudicacao: ['secretaria', 'Ato de adjudicação'],
    homologacao: ['secretaria', 'Ato de homologação'],
    revisaoDireta: ['ccont', 'Instrução da dispensa ou inexigibilidade'],
    aviso: ['nudisp', 'Aviso de contratação direta'],
    janelaDireta: ['nudisp', 'Acompanhamento do prazo para propostas do aviso'],
    disputa: ['nudisp', 'Registro da sessão eletrônica de lances'],
    selecaoDireta: ['nudisp', 'Análise de propostas e habilitação da dispensa eletrônica'],
    inviabilidade: ['ccont', 'Demonstração da inviabilidade de competição e fundamento da inexigibilidade'],
    justificativas: ['ccont', 'Razão da escolha, justificativa de preço e prova da habilitação'],
    autorizacao: ['autoridade', 'Ato de autorização da contratação direta'],
    transparencia: ['nucont', 'Divulgação do ato que autorizou a contratação direta'],
    empenho: ['cofin', 'Nota de empenho'],
    assinaturas: ['nucont', 'Instrumento formalizado e coleta de assinaturas'],
    publicidade: ['nucont', 'Divulgação do instrumento, quando aplicável', true],
    imobiliario: ['copim', 'Instrução ou análise de contratação imobiliária', true],
    contratoImovel: ['nucim', 'Formalização do contrato imobiliário', true]
  };

  const fases = [
    ['Planejamento da demanda', 'planejamento'],
    ['Instrução e controle', 'instrucao'],
    ['Seleção e decisão', 'selecao'],
    ['Formalização', 'formalizacao']
  ];
  const licitacao = ['publicacao', 'divulgacao', 'esclarecimento', 'sessao', 'propostas', 'tecnico', 'habilitacao', 'recurso', 'recursoSuperior', 'adjudicacao', 'homologacao'];
  const nomesRitos = {
    pregao: 'Pregão', concorrencia: 'Concorrência', concurso: 'Concurso', leilao: 'Leilão', dialogo: 'Diálogo competitivo',
    dispensaEletronica: 'Dispensa eletrônica', dispensa: 'Dispensa sem disputa', inexigibilidade: 'Inexigibilidade'
  };

  const modalidades = ['Pregão','Concorrência','Concurso','Leilão','Diálogo competitivo','Dispensa','Inexigibilidade'];
  const normal = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function identificar(texto) {
    const t=normal(texto);
    if(!t)return '';
    if(/inexigib/.test(t))return 'Inexigibilidade';
    if(/dispens/.test(t))return 'Dispensa';
    if(t==='dialogo')return 'Diálogo competitivo';
    return modalidades.slice(0,5).find(m=>t.includes(normal(m)))||'';
  }
  function classificacao(p) {
    const cadastro=identificar(p?.modalidade),legal=identificar(p?.regime);
    const agenda=identificar(nomesRitos[p?.cronograma?.fluxo]);
    const oficial=identificar(p?.pncpDados?.modalidade);
    const fontes=[['PNCP',oficial],['Cadastro',cadastro],['Cronograma',agenda],['Campo anterior',legal]].filter(([,v])=>v);
    const nome=fontes[0]?.[1]||'Não informada';
    const conflito=new Set(fontes.map(([,v])=>v)).size>1;
    const forma=['Dispensa','Inexigibilidade'].includes(nome)?'Contratação direta':nome==='Não informada'?'Não informada':'Licitação';
    return {nome,forma,conflito,fontes};
  }
  function rito(projeto) {
    const valor=projeto?.cronograma?.fluxo;
    if(Object.hasOwn(nomesRitos,valor))return valor;
    const nome=classificacao(projeto).nome;
    if(nome==='Dispensa'){
      const t=normal([projeto?.modalidade,projeto?.regime,projeto?.pncpDados?.modalidade].join(' '));
      return /sem disputa/.test(t)?'dispensa':/eletronica|com disputa/.test(t)?'dispensaEletronica':'dispensa';
    }
    return Object.keys(nomesRitos).find(k=>nomesRitos[k]===nome)||'';
  }

  function percurso(fluxo, plano) {
    const direta = ['dispensaEletronica', 'dispensa', 'inexigibilidade'].includes(fluxo);
    const planejamento = ['dod', ...(!plano?.semEstudos ? ['etp', 'riscos'] : []), 'tr', 'lgpd', 'ratificacao'];
    const instrucao = ['planejamento', 'pesquisa', 'reserva', 'instrucao'];
    if (!direta) instrucao.push('irp', 'minuta');
    else instrucao.push('revisaoDireta');
    instrucao.push('minutaContrato', 'juridico', 'ajustes');
    let selecao = licitacao;
    const fim = ['empenho', 'assinaturas', 'publicidade'];
    if (direta) {
      selecao = [];
      if (fluxo === 'dispensaEletronica') selecao.push('aviso', 'janelaDireta', 'disputa', 'selecaoDireta');
      if (fluxo === 'dispensa' && plano?.aviso !== false) selecao.push('aviso', 'janelaDireta');
      if (fluxo === 'inexigibilidade') selecao.push('inviabilidade');
      selecao.push('justificativas', 'autorizacao', 'transparencia');
    } else if (fluxo === 'dialogo') {
      selecao = [licitacao[0], 'manifestacao', 'dialogos', 'editalFinal', ...licitacao.slice(1)];
    }
    return [planejamento, instrucao, selecao, fim];
  }

  const registroAtual = projeto => projeto?.mapaTramitacao?.at(-1);
  const ref = 'https://www.defensoria.rj.def.br/legislacao/detalhes/';
  const fontes = [
    ['Planejamento · Resolução 1.245/2024', ref + '29631-RESOLUCAO-DPGERJ-N-1245-DE-29-DE-FEVEREIRO-DE-2024'],
    ['Atribuições · Resolução 1.034/2020', ref + '9984-RESOLUCAO-DPGERJ-N-1034-DE-14-DE-FEVEREIRO-DE-2020'],
    ['Agentes · Resolução 1.201/2023', ref + '22847-RESOLUCAO-DPGERJ-N-1201-DE-18-DE-JANEIRO-DE-2023'],
    ['Contratação direta · Resolução 1.175/2022', ref + '20503-RESOLUCAO-DPGERJ-N-1175-DE-14-DE-SETEMBRO-DE-2022'],
    ['Estrutura · Resolução 1.331/2025', ref + '31887-Resolucao-DPGERJ-N-1331-de-21-de-fevereiro-de-2025']
  ];
  return { modalidades, classificacao, areas, etapas, fases, rito, percurso, nomesRitos, registroAtual, fontes };
})();

if (typeof module !== 'undefined') module.exports = mapaContratacao;

if (typeof window !== 'undefined' && typeof tabModes === 'object') {
  (() => {
    const m = mapaContratacao;
    let projetoId = '';
    let areaId = '';
    let etapaId = '';
    let ritoManual = '';
    let visual = 'percurso';
    let exemplo = false;
    let salvando = false;
    const falhas = new Set();
    const estados = { producao: 'Em elaboração', analise: 'Em análise', assinatura: 'Aguardando assinatura', retorno: 'Devolvido para ajustes', espera: 'Aguardando providência' };
    const e = esc;
    const op = (valor, texto, selecionado) => `<option value="${e(valor)}"${valor === selecionado ? ' selected' : ''}>${e(texto)}</option>`;
    const hoje = () => cronograma.dataIso(cronograma.hoje());
    const nomeArea = registro => registro?.unidade || m.areas[registro?.area]?.[1] || 'Área não informada';
    const unidadeProjeto = (projeto, id) => nomeAreaProjeto(projeto, { demandante: 'areaRequisitante', tecnica: 'areaTecnica' }[id]);
    const dataBr = valor => cronograma.dataNum(valor) === null ? 'Data não informada' : cronograma.dataBr(valor);
    const exemplos = () => ({
      id: 'exemplo-mapa', name: 'Aquisição de mobiliário', number: 'Processo fictício', regime: 'Pregão', etapa: 'juridico',
      areaRequisitante: 'Coordenação de Logística', areaTecnica: 'Equipe de especificação de mobiliário',
      mapaTramitacao: [
        { area: 'demandante', etapa: 'dod', unidade: 'Coordenação de Logística', documento: 'DOD', entrada: cronograma.dataIso(cronograma.hoje() - 12), situacao: 'producao' },
        { area: 'nupemc', etapa: 'pesquisa', documento: 'Mapa comparativo de preços', entrada: cronograma.dataIso(cronograma.hoje() - 7), situacao: 'producao' },
        { area: 'assjur', etapa: 'juridico', documento: 'Parecer sobre a minuta do edital', entrada: cronograma.dataIso(cronograma.hoje() - 3), situacao: 'analise' }
      ]
    });
    function projetoSelecionado() {
      return exemplo ? exemplos() : projects.find(p => p.id === projetoId);
    }
    function prepararSelecao(projeto) {
      const registro = m.registroAtual(projeto);
      const atual = registro?.encerrado ? null : registro;
      const chave = projeto ? stageOf(projeto).key : '';
      const sugestao = chave === 'pregao' ? 'sessao' : chave;
      etapaId = atual?.etapa || (m.etapas[sugestao] ? sugestao : 'dod');
      areaId = atual?.area || m.etapas[etapaId]?.[0] || 'demandante';
    }
    function descreverRegistro(registro) {
      return !registro ? '' : registro.encerrado ? 'Tramitação encerrada' : estados[registro.situacao] || 'Em andamento';
    }
    function card(id, titulo, unidade, atual, selecionado, etapa, condicional = false) {
      const aqui = atual?.area === id && (!etapa || atual.etapa === etapa);
      return `<button type="button" class="mp-card${aqui ? ' mp-ativo' : ''}" aria-pressed="${selecionado}" data-area="${e(id)}"${etapa ? ` data-etapa="${e(etapa)}"` : ''}>
        <span class="mp-sigla">${e(m.areas[id][0])}</span><strong>${e(titulo)}</strong>
        ${unidade ? `<span class="mp-card-nota">${e(unidade)}</span>` : ''}
        <span class="mp-card-nota">${aqui ? 'Processo nesta área' : (condicional ? 'Quando aplicável' : '')}</span></button>`;
    }
    function mapaPorEtapa(projeto, fluxo, plano, atual) {
      const linhas = m.percurso(fluxo, plano);
      return linhas.map((lista, i) => `<section class="mp-fase"><h3>${m.fases[i][0]}</h3><ol class="mp-cards">
        ${lista.map(chave => {
          const [area, documento, condicional] = m.etapas[chave];
          const id = atual?.etapa === chave ? atual.area : area;
          const unidade = atual?.etapa === chave ? atual.unidade : unidadeProjeto(projeto, id);
          return `<li>${card(id, documento, unidade, atual, etapaId === chave && areaId === id, chave, condicional)}</li>`;
        }).join('')}</ol></section>`).join('');
    }
    function organograma(projeto, atual) {
      const grupos = [
        ['Setor interessado e unidades de apoio', ['demandante','tecnica','secretaria','outra']],
        ['Orçamento e finanças', ['secof','subsecof','coplo','cofin','contab']],
        ['SECOF › DCLC › CPPM', ['dclc','cppm','nupe','nupemc']],
        ['SECOF › DCLC › CL', ['cl','nulic','nudisp','agente']],
        ['Assessoramento e decisão', ['assjur','subgestao','autoridade']],
        ['SECOF › DCLC › Contratos e patrimônio', ['ccont','nucont','copim','nucim']]
      ];
      return `<div class="mp-organograma">${grupos.map(([grupo, ids]) => `<section class="mp-fase"><h3>${e(grupo)}</h3>
        <div class="mp-cards">${ids.map(id => {
          const unidade = (atual?.area === id ? atual.unidade : '') || unidadeProjeto(projeto, id);
          return card(id, unidade || m.areas[id][1], '', atual, id === areaId);
        }).join('')}</div></section>`).join('')}</div>`;
    }
    function etapasDaArea(id, fluxo, plano, escolhido) {
      const chaves = m.percurso(fluxo, plano).flat();
      if (id === 'copim' || id === 'nucim') chaves.push('imobiliario', 'contratoImovel');
      const sugeridas = chaves.filter(chave => m.etapas[chave][0] === id);
      if (escolhido && m.etapas[escolhido] && !sugeridas.includes(escolhido)) sugeridas.unshift(escolhido);
      return sugeridas;
    }
    function detalhe(projeto, fluxo, plano, atual) {
      const dados = m.areas[areaId];
      if (!dados) return '<p>Selecione uma área para consultar suas atribuições e registrar a tramitação.</p>';
      const nestaArea = atual?.area === areaId;
      const chaves = etapasDaArea(areaId, fluxo, plano, etapaId);
      const escolhido = etapaId || chaves[0] || '';
      const textoAtual = nestaArea && (atual.etapa || '') === escolhido ? atual.documento : '';
      const pendencia = textoAtual || m.etapas[escolhido]?.[1] || '';
      const unidadeCadastrada = unidadeProjeto(projeto, areaId);
      const unidade = (nestaArea ? atual.unidade : '') || unidadeCadastrada;
      return `<h3>${e(dados[1])}</h3>${unidadeCadastrada ? `<p>Unidade cadastrada: <strong>${e(unidadeCadastrada)}</strong></p>` : ''}<p>${e(dados[2])}</p>
        ${nestaArea ? `<p class="mp-local"><strong>${e(atual.unidade || 'Processo nesta área')}.</strong> ${e(atual.documento)} desde ${dataBr(atual.entrada)}.</p>`
          : escolhido ? `<p class="mp-sugestao"><strong>Entrega de referência</strong><br>${e(pendencia)}</p>` : ''}
        ${!projeto || exemplo ? '' : `<form class="mp-registro">
          <label>Etapa do percurso<select name="etapa" aria-label="Etapa do percurso">${op('', 'Outra atividade ou etapa não informada', escolhido)}
            ${chaves.map(chave => op(chave, m.etapas[chave][1], escolhido)).join('')}</select></label>
          <label>Documento ou ato pendente<input name="documento" aria-label="Documento ou ato pendente" maxlength="250" required value="${e(pendencia)}"></label>
          <label>Nome da unidade, se necessário<input name="unidade" aria-label="Nome da unidade" maxlength="120" ${areaId === 'outra' ? 'required' : ''} value="${e(unidade)}" placeholder="Informe a unidade exata do SEI"></label>
          <div class="mp-form-grid"><label>Na área desde<input type="date" name="entrada" aria-label="Na área desde" required max="${hoje()}" value="${hoje()}"></label>
          <label>Situação<select name="situacao" aria-label="Situação">${Object.entries(estados).map(([id, texto]) => op(id, texto, areaId === 'assjur' ? 'analise' : 'producao')).join('')}</select></label></div>
          <label>Referência no SEI, opcional<input name="referencia" aria-label="Referência no SEI" maxlength="120" placeholder="ID do documento ou nº do despacho"></label>
          <button type="submit" ${salvando ? 'disabled' : ''}>Registrar nesta área</button>
          ${nestaArea ? `<button type="button" class="secondary mp-encerrar" ${salvando ? 'disabled' : ''}>Encerrar acompanhamento</button>` : ''}
          <p class="mp-feedback" role="status"></p></form>`}`;
    }
    function historico(projeto) {
      const entradas = projeto?.mapaTramitacao || [];
      if (!entradas.length) return '<p>Os encaminhamentos e retornos registrados aparecerão aqui.</p>';
      return `<ol class="mp-historico">${entradas.slice().reverse().map(registro => `<li><time>${dataBr(registro.entrada)}</time><div>
        <strong>${e(registro.encerrado ? 'Acompanhamento encerrado' : nomeArea(registro))}</strong>
        ${registro.encerrado ? '' : `<span>${e(registro.documento)} · ${e(descreverRegistro(registro))}</span>
        ${registro.referencia ? `<small>Referência SEI ${e(registro.referencia)}</small>` : ''}`}</div></li>`).join('')}</ol>`;
    }

    async function salvar(el, projeto, registro) {
      if (salvando || exemplo || !user || !projects.includes(projeto)) return;
      const aviso = el.querySelector('.mp-feedback');
      if (failed) {
        aviso.textContent = 'Há uma falha de salvamento no projeto. Confira o aviso no topo e atualize os dados antes de registrar outra etapa.';
        return;
      }
      salvando = true;
      el.querySelectorAll('.mp-registro button').forEach(botao => botao.disabled = true);
      aviso.textContent = 'Salvando registro…';
      (projeto.mapaTramitacao ??= []).push(registro);
      const anterior = active;
      active = projeto;
      save();
      active = anterior;
      await queue;
      if (failed) falhas.add(projeto);
      else falhas.delete(projeto);
      salvando = false;
      if (location.hash === '#mapa' && $('mp-alvo') && projetoSelecionado() === projeto) desenhar(failed
        ? 'O registro ficou na sessão atual. A nuvem não confirmou o salvamento.'
        : registro.encerrado ? 'Acompanhamento encerrado.' : 'Tramitação registrada.');
    }

    function desenhar(mensagem = '') {
      const el = $('mp-alvo') || $('extra');
      const projeto = projetoSelecionado();
      const ultimo = m.registroAtual(projeto);
      const atual = ultimo?.encerrado ? null : ultimo;
      const fluxo = ritoManual || m.rito(projeto) || 'pregao';
      const plano = !ritoManual || ritoManual === m.rito(projeto) ? projeto?.cronograma : null;
      const nomes = [...projects].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
      const data = cronograma.dataNum(atual?.entrada);
      const dias = data === null ? null : Math.max(0, cronograma.hoje() - data);
      const local = atual ? `<div class="mp-resumo"><span>${falhas.has(projeto) ? 'Registro local sem confirmação' : 'Localização registrada'}</span>
        <strong>${e(nomeArea(atual))}</strong><p>${e(atual.documento)}</p><small>${e(descreverRegistro(atual))} · Desde ${dataBr(atual.entrada)}${dias === null ? '' : ` · ${dias === 0 ? 'Hoje' : dias === 1 ? '1 dia corrido' : dias + ' dias corridos'}`}</small></div>`
        : `<div class="mp-resumo mp-neutro"><span>${ultimo?.encerrado ? 'Acompanhamento encerrado' : 'Sem localização registrada'}</span><p>${projeto ? 'Clique no setor que está com o processo e registre a entrega pendente.' : 'Selecione um projeto para acompanhar a tramitação.'}</p></div>`;
      el.innerHTML = `<div class="mp"><div class="mp-topo"><div><h2>Mapa da contratação</h2><p>Acompanhe as áreas da DPGERJ e a entrega pendente em cada passagem do processo.</p></div>
        <button type="button" class="secondary" data-exemplo>${exemplo ? 'Voltar aos projetos' : 'Ver exemplo visual'}</button></div>
        ${exemplo ? '<p class="mp-exemplo">Exemplo fictício para explorar o mapa.</p>' : ''}
        ${projeto&&!ritoManual&&!m.rito(projeto)?'<p class="notice61">Modalidade ainda não identificada. O mapa exibe o pregão como referência. Confira o fluxo antes de registrar a tramitação.</p>':''}
        ${projeto&&!ritoManual&&!projeto.cronograma?.fluxo&&m.classificacao(projeto).nome==='Dispensa'?'<p class="notice61">Confira se a dispensa terá disputa. O percurso exibido é uma referência até a definição do fluxo no cronograma.</p>':''}
        ${projeto&&m.classificacao(projeto).conflito?'<p class="notice61">Há divergência entre as classificações. Confira a ficha. Quando há cronograma, o mapa segue o fluxo nele registrado.</p>':''}
        <div class="mp-controles"><label>Projeto<select aria-label="Projeto" data-projeto ${exemplo ? 'disabled' : ''}>${op('', 'Selecione um projeto', projetoId)}
          ${nomes.map(p => op(p.id, (p.number ? p.number + ' · ' : '') + p.name, projetoId)).join('')}</select></label>
        <label>Rito exibido<select aria-label="Rito exibido" data-rito>${Object.entries(m.nomesRitos).map(([id, texto]) => op(id, texto, fluxo)).join('')}</select></label>
        ${projeto && !exemplo ? '<button type="button" class="secondary" data-ficha>Abrir ficha</button>' : ''}</div>
        ${projeto ? resumoAreasProjeto(projeto) : ''}${local}<p class="mp-msg" role="status">${e(mensagem)}</p>
        <div class="mp-troca" role="group" aria-label="Visualização do mapa">
          <button type="button" class="secondary" data-visual="percurso" aria-pressed="${visual === 'percurso'}">Percurso por etapa</button>
          <button type="button" class="secondary" data-visual="estrutura" aria-pressed="${visual === 'estrutura'}">Estrutura por área</button>
          ${atual ? '<button type="button" class="secondary" data-atual>Ver área atual</button>' : ''}</div>
        <div class="mp-painel"><div class="mp-mapa">${visual === 'estrutura' ? organograma(projeto, atual) : mapaPorEtapa(projeto, fluxo, plano, atual)}</div>
          <aside class="mp-detalhe" aria-label="Área selecionada">${detalhe(projeto, fluxo, plano, atual)}</aside></div>
        <details class="mp-referencias"><summary>Histórico da tramitação${projeto?.mapaTramitacao?.length ? ` (${projeto.mapaTramitacao.length})` : ''}</summary>${historico(projeto)}</details>
        <details class="mp-referencias"><summary>Referências e uso do mapa</summary>
          <p>Estrutura baseada no organograma de 04/12/2025. Os encaminhamentos sugeridos são referências de trabalho. A localização exibida vem dos registros feitos aqui com base na tramitação do SEI.</p>
          ${m.fontes.map(([titulo, url]) => `<a href="${e(url)}" target="_blank" rel="noopener">${e(titulo)}</a>`).join('')}</details></div>`;
      const foco = seletor => el.querySelector(seletor)?.focus({ preventScroll: true });
      el.querySelector('[data-projeto]').onchange = evento => {
        projetoId = evento.target.value;
        ritoManual = '';
        prepararSelecao(projetoSelecionado());
        desenhar();
        foco('[data-projeto]');
      };
      el.querySelector('[data-rito]').onchange = evento => {
        ritoManual = evento.target.value;
        desenhar();
        foco('[data-rito]');
      };
      el.querySelector('[data-exemplo]').onclick = () => {
        exemplo = !exemplo;
        ritoManual = '';
        prepararSelecao(projetoSelecionado());
        desenhar();
        foco('[data-exemplo]');
      };
      const ficha = el.querySelector('[data-ficha]');
      if (ficha) ficha.onclick = () => openProject(projeto.id);
      const voltar = el.querySelector('[data-atual]');
      if (voltar) voltar.onclick = () => {
        areaId = atual.area;
        etapaId = atual.etapa || '';
        if (!m.percurso(fluxo, plano).flat().includes(etapaId)) visual = 'estrutura';
        desenhar();
        foco('[data-atual]');
      };
      el.querySelectorAll('[data-visual]').forEach(botao => botao.onclick = () => {
        visual = botao.dataset.visual;
        desenhar();
        foco(`[data-visual="${visual}"]`);
      });
      el.querySelectorAll('[data-area]').forEach(botao => botao.onclick = () => {
        areaId = botao.dataset.area;
        etapaId = botao.dataset.etapa || (areaId === atual?.area ? atual.etapa : '') || '';
        desenhar();
        const selecionado = [...el.querySelectorAll('[data-area]')].find(b => b.dataset.area === areaId &&
          (visual === 'estrutura' || b.dataset.etapa === etapaId));
        selecionado?.focus({ preventScroll: true });
        if (innerWidth < 880) el.querySelector('.mp-detalhe').scrollIntoView({ block: 'start' });
      });
      const form = el.querySelector('.mp-registro');
      if (form) {
        form.elements.etapa.onchange = () => {
          etapaId = form.elements.etapa.value;
          form.elements.documento.value = m.etapas[etapaId]?.[1] || '';
        };
        form.onsubmit = evento => {
          evento.preventDefault();
          const campos = form.elements;
          const documento = campos.documento.value.trim();
          const unidade = campos.unidade.value.trim();
          const entrada = campos.entrada.value;
          if (!documento || (areaId === 'outra' && !unidade) || cronograma.dataNum(entrada) === null || entrada > hoje()) {
            el.querySelector('.mp-feedback').textContent = 'Confira o documento pendente, a unidade e a data de entrada.';
            return;
          }
          salvar(el, projeto, { area: areaId, etapa: campos.etapa.value, documento, unidade, entrada,
            situacao: campos.situacao.value, referencia: campos.referencia.value.trim(), registradoEm: new Date().toISOString() });
        };
        const encerrar = form.querySelector('.mp-encerrar');
        if (encerrar) encerrar.onclick = () => salvar(el, projeto, { encerrado: true, entrada: hoje(), registradoEm: new Date().toISOString() });
      }
    }
    if (typeof renderProject === 'function') {
      const fichaAnterior = renderProject;
      renderProject = function(id) {
        fichaAnterior(id);
        const linha = document.createElement('button');
        linha.className = 'secondary';
        linha.type = 'button';
        linha.textContent = 'Mapa da contratação';
        linha.onclick = () => {
          exemplo = false;
          ritoManual = '';
          projetoId = id;
          prepararSelecao(projetoSelecionado());
          window.mapaGeralAba = 'tramitacao';
          go('mapa');
        };
        $('editor').firstElementChild?.append(linha);
      };
    }
    // v6.8: o mapa geral (mapa-geral.js) abre esta visão já com o projeto escolhido.
    window.mapaTramitacaoAbrir = id => {
      exemplo = false;
      ritoManual = '';
      projetoId = id;
      prepararSelecao(projetoSelecionado());
    };
    const anterior = moduleView;
    tabModes.mapa = 'mapa';
    moduleView = function(modo) {
      if (modo === 'mapa') {
        if (!areaId) prepararSelecao(projetoSelecionado());
        desenhar();
      } else anterior(modo);
    };
    if (location.hash === '#mapa') route();
  })();
}
