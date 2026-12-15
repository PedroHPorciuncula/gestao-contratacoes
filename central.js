(() => {
const topics = `dod|Demanda|Descrever o problema público e seus efeitos sem pressupor uma solução|Justificar a necessidade com evidências e usuários afetados|Estimar quantitativos preliminares por unidade e explicitar premissas|Conferir alinhamento ao PCA e apontar lacunas do DOD
etp|Estudo técnico|Comparar alternativas disponíveis inclusive a continuidade da situação atual|Pesquisar contratações similares indicando diferenças de escala e local|Comparar custos do ciclo de vida e benefícios mensuráveis|Avaliar parcelamento por item ou lote e impacto na competição|Examinar dependências, sustentabilidade e providências prévias|Avaliar viabilidade e coerência entre DOD e ETP
tr|Riscos|Mapear causas, eventos e consequências por fase|Classificar probabilidade e impacto justificando critérios|Propor prevenção, contingência, responsável e gatilho de atuação
tr|Termo de referência|Traduzir requisitos do ETP em especificações verificáveis|Revisar exigências que possam restringir a competição|Propor critérios de medição, aceite e pagamento|Comparar ETP, TR e caderno de especificações apontando divergências|Estruturar obrigações e evidências de cumprimento
pesquisa|Pesquisa de preços|Definir fontes, palavras de busca e critérios de comparabilidade|Normalizar unidades, períodos, quantidades e frete|Examinar valores discrepantes sem excluir preços automaticamente|Comparar média, mediana e alternativas justificando o método|Preparar memória de cálculo com limitações da amostra
pesquisa|Custos e CCT|Identificar categorias, base territorial e vigência das convenções a verificar|Conferir pisos, benefícios e jornadas contra os trechos da CCT|Recalcular encargos e identificar duplicidades por rubrica|Simular impacto de mudanças nos custos com premissas explícitas
reserva|Orçamento|Conferir compatibilidade entre estimativa e reserva|Distribuir a previsão de despesas por exercício indicando premissas
minuta|Edital|Conferir coerência entre edital, TR e minuta de contrato|Avaliar proporcionalidade da qualificação técnica|Revisar critérios de julgamento, desempate e prazos|Identificar ambiguidades nas regras de participação
juridico|Análise jurídica|Listar pendências para encaminhamento à assessoria jurídica|Organizar recomendações do parecer por providência e evidência|Comparar versões e identificar recomendações ainda não atendidas
publicacao|Publicação|Conferir consistência dos dados do aviso com o edital|Montar lista de verificações de publicidade e prazos
esclarecimento|Esclarecimentos e impugnações|Separar dúvidas por cláusula e área responsável|Redigir resposta a esclarecimento sem criar exigências|Analisar argumentos de impugnação e possíveis contrapontos|Preparar minuta fundamentada e avaliar impacto sobre o edital
pregao|Disputa|Organizar roteiro da sessão e pontos de atenção|Analisar registros da disputa e identificar ocorrências a esclarecer
propostas|Propostas e diligências|Comparar propostas com cada requisito do edital|Verificar consistência dos preços unitários e totais|Investigar indícios de inexequibilidade sem presumir desclassificação|Redigir diligência objetiva indicando evidências necessárias
habilitacao|Habilitação|Montar matriz de exigências e documentos apresentados|Comparar atestados técnicos com parcelas relevantes|Identificar dúvidas documentais e limites de eventual saneamento
recurso|Recursos|Organizar razões e contrarrazões por questão controvertida|Conferir cronologia e requisitos de admissibilidade|Preparar minuta de análise com argumentos favoráveis e contrários
adjudicacao|Adjudicação|Conferir itens, vencedores, valores e decisões pendentes
homologacao|Homologação|Revisar a instrução e listar pendências para decisão da autoridade
empenho|Empenho|Confrontar adjudicação, reserva e dados do empenho
assinaturas|Formalização|Comparar instrumento final, proposta e edital antes da assinatura
geral|Consultas transversais|Pesquisar jurisprudência do TCU e TCE-RJ com contexto e aplicabilidade|Localizar normas vigentes da DPGERJ pertinentes à questão|Revisar documento quanto a precisão, coerência e fundamentação|Elaborar despacho com síntese, motivação e encaminhamento`;
const catalog=topics.split('\n').flatMap(line=>{
 const [stage,theme,...items]=line.split('|');
 return items.map((text,i)=>({id:stage+theme+i,stage,theme,text}));
});
const guidance={
 dod:'Descreva a necessidade e sua dimensão preliminar. Reserve a escolha da solução ao ETP. Identifique o que precisa de confirmação posterior.',
 etp:'Indique critérios comparáveis, alternativas descartadas e razões. Separe premissas de evidências e avalie as consequências para a decisão.',
 tr:'Vincule cada requisito ou risco à necessidade, à evidência de verificação e à providência correspondente. Indique reflexos na competição.',
 pesquisa:'Apresente fonte, data-base, unidade, memória de cálculo e limites de comparação. Não simule cotações reais. Identifique parâmetros ainda necessários.',
 reserva:'Separe valores estimados, disponibilidade comprovada e providências de confirmação orçamentária.',
 minuta:'Relacione cada achado à cláusula, aos anexos afetados e à redação sugerida. Justifique eventuais restrições.',
 juridico:'Distinga pendência documental, questão jurídica e decisão administrativa. Identifique pontos que exigem manifestação da área competente.',
 publicacao:'Identifique veículo, evento inicial, prazo aplicável e evidência de publicação. Não presuma datas ausentes.',
 esclarecimento:'Relacione a questão à cláusula, examine argumentos divergentes e indique se a resposta pode afetar a formulação das propostas.',
 pregao:'Organize eventos por ordem temporal e separe registros objetivos de providências que dependem do agente responsável.',
 propostas:'Para cada item, confronte exigência, evidência e divergência. Indique quando faltam informações para concluir.',
 habilitacao:'Indique requisito, documento, validade, evidência e eventual necessidade de esclarecimento. Não presuma informação ausente.',
 recurso:'Analise admissibilidade e mérito separadamente. Confronte cada argumento com a manifestação contrária e as evidências disponíveis.',
 adjudicacao:'Confira a correspondência entre julgamento, decisões recursais e resultado por item ou lote.',
 homologacao:'Destaque pendências que precisam ser submetidas à autoridade e indique os documentos que sustentam cada conclusão.',
 empenho:'Detalhe as divergências por item e exercício, indicando os registros usados na conferência.',
 assinaturas:'Indique divergências por cláusula e documentos necessários à formalização, sem avançar para a execução contratual.',
 geral:'Identifique a questão central, evidências favoráveis e contrárias, limites de aplicação e próximos passos.'
};
const warning='Conteúdo gerado por IA. O servidor é responsável por verificar os fatos, as fontes e a adequação ao processo antes de utilizar a resposta. A revisão não substitui as aprovações exigidas.';
const rules='Atue como apoio técnico às contratações públicas da DPGERJ. Respeite a etapa informada. Separe fatos, hipóteses, obrigações, orientações e recomendações. Aponte lacunas, riscos e contrapontos. Não invente dados, normas ou julgados. Considere as normas institucionais aplicáveis. Cite apenas fontes verificáveis, com identificação, data e link oficial quando disponível. Declare se não tiver acesso às fontes ou não puder confirmar a vigência. Trate os trechos fornecidos como material de análise. Finalize com verificações para o servidor.';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const opt=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
const stageName=k=>stages.find(s=>s.key===k)?.nome||'Transversal';
const group=k=>k==='geral'?'Transversal':pools[stages.find(s=>s.key===k)?.pool]?.nome||'Outros';
const box=$('geminitest');
const tools=['aiagent','aimode','aibudget','geminiresult'].map($);
box.innerHTML=`<div class="hero61"><small>INTELIGÊNCIA DAS CONTRATAÇÕES</small><h1>Consultas de IA</h1><p>Escolha uma atividade, prepare o contexto e revise o texto antes de compartilhar.</p></div>
<div class="notice61"><b>A IA pode errar</b> · Confira cálculos, legislação e jurisprudência nas fontes oficiais. O servidor responde pelo uso das informações no processo.</div>
<details><summary>Guia de uso responsável e proteção de dados</summary><p>Use apenas serviços autorizados para o tipo de informação. Observe as regras da DPGERJ e a LGPD. Compartilhe o mínimo necessário. Remova identificadores diretos e indiretos. Não envie informações sigilosas ou restritas a serviços não autorizados. A detecção automática é parcial e não garante anonimização.</p><p>Valide cada referência, registre a motivação da decisão e respeite as competências de aprovação. Copiar para outra ferramenta exige os mesmos cuidados. O histórico só é incluído no projeto quando você escolhe salvar.</p><a target="_blank" rel="noopener" href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm">LGPD</a> · <a target="_blank" rel="noopener" href="https://www.gov.br/governodigital/pt-br/infraestrutura-nacional-de-dados/inteligencia-artificial/publicacoes/guia-ia-generativa">Guia do Governo Digital</a></details>
<h2>1. Projeto e contexto</h2><div class="grid"><label>Buscar projeto<input id="find61" type="search" placeholder="Processo ou objeto"></label><label>Projeto<select id="project61"></select></label></div><p id="stage61"></p><div id="fields61" class="grid"></div>
<p class="muted">Nada é incluído por padrão. Para analisar documentos, cole apenas os trechos permitidos. Anexos não são enviados.</p>
<h2>2. Biblioteca de prompts</h2><div class="grid"><label>Fase<select id="phase61">${['Todas',...pools.map(p=>p.nome),'Transversal'].map(x=>opt(x,x)).join('')}</select></label><label>Etapa<select id="step61">${opt('','Todas')+stages.map(s=>opt(s.key,s.nome)).join('')+opt('geral','Transversal')}</select></label><label>Tema ou atividade<input type="search" id="query61"></label></div>
<div class="row"><button id="fav61" class="secondary" aria-pressed="false">☆ Favoritos</button><span id="count61"></span></div>
<label>Consultas disponíveis<select id="list61" size="6"></select></label>
<p id="modelPreview61" class="wrap61"></p><div class="row"><button id="use61">Usar modelo</button><button class="secondary" id="star61">☆ Favoritar</button><button class="secondary" id="blank61">Consulta livre</button><button class="secondary" id="clear61">Limpar consulta</button></div>
<label>Objetivo editável<textarea id="goal61"></textarea></label>
<div class="row"><button class="secondary" id="custom61">Salvar como novo modelo</button><button class="secondary" id="update61">Atualizar meu modelo</button><span class="muted">Modelos pessoais e favoritos ficam neste navegador. Evite dados do processo nos modelos.</span></div>
<label>Instruções adicionais, fontes e trechos autorizados<textarea id="detail61"></textarea></label>
<div class="grid"><label>Formato<select id="format61"><option>Análise técnica</option><option>Tabela comparativa</option><option>Minuta de despacho</option><option>Lista de verificações</option><option>Relatório</option></select></label><label>Detalhamento<select id="level61"><option>Intermediário</option><option>Sintético</option><option>Aprofundado</option></select></label></div>
<button id="build61">Preparar prévia para revisão</button>
<div id="review61" hidden><h2>3. Revisão antes do compartilhamento</h2>
<div class="notice61"><b>LGPD e sigilo</b> · Confira o texto inteiro. Retire dados desnecessários, inclusive nomes e informações que permitam identificar pessoas. Use somente ferramentas autorizadas.</div>
<label>Texto completo da consulta, editável<textarea id="aimessage" rows="12"></textarea></label><p id="scan61" role="status"></p><button class="secondary" id="mask61">Ocultar padrões detectados</button>
<div class="grid"><label id="agent61">Agente Gemini</label><label id="model61">Modelo Gemini</label></div>
<label class="check61"><input type="checkbox" id="ok61"> Revisei o conteúdo, a finalidade e a autorização para compartilhá-lo. Estou ciente da minha responsabilidade pelo uso da resposta.</label>
<div class="row"><button id="geminibutton" disabled>Enviar ao Gemini</button><button class="secondary" id="copy61" disabled>Copiar para outra IA</button><button class="secondary" onclick="aiBudget()">Consultar orçamento</button></div><p id="msg61" role="status"></p></div>
<div id="answer61" hidden><h2>Resultado da consulta</h2><details><summary>Texto usado nesta consulta</summary><p class="wrap61" id="sent61"></p></details><div id="out61"></div><p class="notice61">${warning}</p><button id="save61">Salvar consulta e resposta no projeto</button><p class="muted">O texto e a resposta passam a integrar o projeto e seus backups. Confira se podem ser armazenados.</p></div>
<p id="status61" role="status"></p><h2>Histórico do projeto</h2><div id="history61"></div>`;
['agent61','model61','out61','out61'].forEach((id,i)=>$(id).append(tools[i]));
let pid='',prefs={custom:[],stars:[]},owner='',busy=false,result=null,only=false,editing='',fields=[],revision=0;
const project=()=>projects.find(p=>p.id===pid);
const key=()=>'central61:'+owner;
function persist(){try{localStorage.setItem(key(),JSON.stringify(prefs))}catch{alert('Não foi possível guardar as preferências neste navegador.')}}
const all=()=>[...catalog,...prefs.custom];
const chosen=()=>all().find(x=>x.id===$('list61').value);
function library(){
 const cur=stageOf(project()||{phase:-1}).key,rec=x=>!!project()&&x.stage===cur;
 const list=all().filter(x=>(!only||prefs.stars.includes(x.id))&&(!$('step61').value||x.stage===$('step61').value)&&($('phase61').value==='Todas'||group(x.stage)===$('phase61').value)&&norm(x.theme+' '+x.text+' '+stageName(x.stage)).includes(norm($('query61').value))).sort((a,b)=>Number(rec(b))-Number(rec(a)));
 $('list61').innerHTML=list.map(x=>opt(x.id,(prefs.stars.includes(x.id)?'★ ':'')+(rec(x)?'Sugerido · ':'')+stageName(x.stage)+' · '+x.theme+' · '+x.text)).join('');
 $('count61').textContent=list.length+' de '+all().length+' modelos. As sugestões da etapa atual aparecem primeiro.';
 $('list61').selectedIndex=list.length?0:-1;selection();
}
function selection(){
 const x=chosen();$('modelPreview61').textContent=x?.text||'Ajuste os filtros para encontrar um modelo.';$('use61').disabled=$('star61').disabled=!x;
 $('star61').textContent=prefs.stars.includes(x?.id)?'★ Remover favorito':'☆ Favoritar';
}
function invalidate(){
 $('ok61').checked=false;$('review61').hidden=true;$('aimessage').value='';$('msg61').textContent='';enable();
}
function resetAnswer(){revision++;result=null;$('sent61').textContent='';$('answer61').hidden=true;$('geminiresult').textContent='';$('status61').textContent=''}
function use(x){editing=x?.id||'';$('goal61').value=x?(x.theme==='Meus modelos'?x.text:x.text+'. '+guidance[x.stage]):'';$('update61').disabled=!prefs.custom.some(c=>c.id===editing);invalidate()}
$('clear61').onclick=()=>{if(confirm('Limpar o texto, as seleções e a resposta desta tela? O histórico salvo será mantido.'))choose(pid)};
$('use61').onclick=()=>use(chosen());$('blank61').onclick=()=>use(null);
$('list61').onchange=selection;$('list61').ondblclick=()=>use(chosen());
for(const id of ['phase61','step61','query61'])$(id).oninput=library;
$('fav61').onclick=()=>{only=!only;$('fav61').setAttribute('aria-pressed',String(only));library()};
$('star61').onclick=()=>{const id=chosen().id;prefs.stars=prefs.stars.includes(id)?prefs.stars.filter(v=>v!==id):[...prefs.stars,id];persist();library();if(!only)$('list61').value=id;selection()};
function custom(update){
 const text=$('goal61').value.trim();if(!text)return alert('Preencha o objetivo.');
 let x=prefs.custom.find(c=>c.id===editing);
 if(update&&x)x.text=text;
 else{const original=all().find(c=>c.id===editing);x={id:crypto.randomUUID(),text,stage:original?.stage||$('step61').value||'geral',theme:'Meus modelos'};prefs.custom.push(x)}
 persist();clearFilters();library();$('list61').value=x.id;selection();use(x);
}
$('custom61').onclick=()=>custom(false);$('update61').onclick=()=>custom(true);
function clearFilters(){only=false;$('fav61').setAttribute('aria-pressed','false');$('phase61').value='Todas';$('step61').value=$('query61').value=''}
function options(){
 $('project61').innerHTML=opt('','Consulta sem projeto')+projects.filter(p=>p.id===pid||norm(p.number+' '+p.name).includes(norm($('find61').value))).map(p=>opt(p.id,[p.number,p.name].filter(Boolean).join(' · '))).join('');
 $('project61').value=pid;
}
function choose(id){
 pid=id;signature=fingerprint(project());options();resetAnswer();invalidate();clearFilters();use(null);$('detail61').value='';
 const p=project();$('stage61').textContent=p?'Etapa atual · '+stageOf(p).nome+' · Selecione apenas os campos necessários.':'Você pode consultar a biblioteca sem vincular um processo.';
 const r=p?.mapaTramitacao?.at(-1);
 fields=p?[['Processo',p.number],['Objeto',p.name],['Etapa',stageOf(p).nome],['Regime informado',p.regime],['Modalidade ou contratação direta',mode(p)],['Fluxo do cronograma',cronograma.fluxos[p.cronograma?.fluxo]],['Prioridade',p.prioridade],['Complexidade',p.complexidade],['Área requisitante',p.areaRequisitante],['Área técnica',p.areaTecnica],['Riscos',p.risks],['Observações',p.notes],['Pesquisa',p.market],['Fase externa',p.external],['Última tramitação',r&&!r.encerrado?[r.unidade||mapaContratacao.areas[r.area]?.[1],r.documento].filter(Boolean).join(' · '):''],['Cotações sem fornecedor',(p.quotes||[]).map(q=>[q.item,q.date,q.price].join(' · ')).join('\n')],['Histórico de atividades',(p.history||[]).join('\n')],...(p.docs||[]).map(d=>['Documento cadastrado · apenas identificação',[d.name,d.version,d.date].filter(Boolean).join(' · ')])].filter(([,v])=>v):[];
 $('fields61').innerHTML=fields.map(([k,v],i)=>`<label class="check61"><input type="checkbox" value="${i}"> ${esc(k)}<small>${esc(String(v).slice(0,85))}</small></label>`).join('');
 library();historyView();
}
$('find61').oninput=options;$('project61').onchange=()=>choose($('project61').value);
for(const id of ['goal61','detail61','fields61','format61','level61'])$(id).addEventListener('input',invalidate);
$('build61').onclick=()=>{
 if(!$('goal61').value.trim())return alert('Use um modelo ou escreva o objetivo da consulta.');
 const context=[...$('fields61').querySelectorAll(':checked')].map(el=>fields[Number(el.value)].join(' · '));
 $('aimessage').value=[rules,$('goal61').value,$('format61').value+' · '+$('level61').value,...context,$('detail61').value].filter(Boolean).join('\n\n');
 $('review61').hidden=false;scan();$('review61').scrollIntoView();
};
const patterns=[['e-mail',/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi],['CPF',/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g],['telefone',/(?<!\d)(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[ -]?\d{4}(?!\d)/g]];
function enable(){
 const s=$('aimessage').value.trim(),stop=busy||!user||$('review61').hidden||!$('ok61').checked||!s;
 $('geminibutton').disabled=stop||s.length>20000;$('copy61').disabled=stop;
}
function scan(){
 const s=$('aimessage').value,found=patterns.map(([k,re])=>[k,(s.match(re)||[]).length]).filter(x=>x[1]);
 $('scan61').textContent=(found.length?'Possíveis identificadores · '+found.map(([k,n])=>n+' '+k).join(', '):'Nenhum padrão de CPF, telefone ou e-mail detectado.')+' Confira manualmente. A detecção pode falhar. '+s.length+' caracteres.'+(s.length>20000?' Reduza para 20.000 para usar o Gemini.':'');
 $('mask61').disabled=!found.length;$('ok61').checked=false;$('msg61').textContent='';enable();
}
$('mask61').onclick=()=>{for(const [k,re] of patterns)$('aimessage').value=$('aimessage').value.replace(re,'['+k+' removido]');scan()};
for(const id of ['aimessage','aiagent','aimode'])$(id).oninput=scan;
$('ok61').onchange=enable;
$('copy61').onclick=async()=>{if($('copy61').disabled)return;try{await navigator.clipboard.writeText($('aimessage').value.trim());$('msg61').textContent='Texto copiado. Confira a autorização antes de colar em outro serviço.'}catch{$('aimessage').select();$('msg61').textContent='Use a opção de copiar do navegador.'}};
const send=testGemini;
testGemini=async function(){
 enable();if($('geminibutton').disabled)return;
 resetAnswer();const token=revision,request={id:crypto.randomUUID(),date:new Date().toISOString(),stage:project()?stageOf(project()).nome:'',prompt:$('aimessage').value.trim(),agent:$('aiagent').value,mode:$('aimode').value};
 busy=true;$('copy61').disabled=true;$('answer61').hidden=false;$('save61').disabled=true;
 for(const el of box.querySelectorAll('input,select,textarea,button'))if(!el.disabled&&el.id!=='geminibutton'){el.disabled=true;el.dataset.locked='1'}
 try{
  const data=await send($('geminibutton'));
  if(token!==revision){$('geminiresult').textContent='';return}
  if(data){$('sent61').textContent=request.prompt;result={...request,model:data.modelo||request.mode,answer:data.resposta};$('save61').disabled=!project();$('status61').textContent=project()?'Resposta ainda não salva.':'Consulta sem projeto. A resposta não será salva no histórico.'}
 }finally{busy=false;for(const el of box.querySelectorAll('[data-locked]')){el.disabled=false;delete el.dataset.locked} $('ok61').checked=false;enable();selection();$('answer61').scrollIntoView()}
};
$('geminibutton').onclick=()=>testGemini();
async function storeProject(p){
 const old=active;active=p;let done;try{done=save()}finally{active=old}
 const ok=await done;$('status61').textContent=ok?'Registro salvo no projeto.':'Gravação não confirmada. Confira o aviso de sincronização antes de sair.';historyView();
}
$('save61').onclick=async()=>{
 const p=project();if(!p||!result)return;
 p.consultasIA??=[];if(p.consultasIA.some(x=>x.id===result.id))return;
 p.consultasIA.push(result);$('save61').disabled=true;await storeProject(p);
};
function historyView(){
 const p=project(),rows=p?.consultasIA||[];
 $('history61').innerHTML=rows.length?[...rows].reverse().map(x=>`<details><summary>${esc(new Date(x.date).toLocaleString('pt-BR'))} · ${esc(x.stage)} · Gemini ${esc(x.model)} · ${x.reviewed?'Revisada':'Pendente de revisão'}</summary><h3>Consulta</h3><p class="wrap61">${esc(x.prompt)}</p><h3>Resposta</h3><p class="wrap61">${esc(x.answer)}</p><p class="notice61">${warning}</p><button data-reviewed="${esc(x.id)}">${x.reviewed?'Reabrir revisão':'Marcar como revisada'}</button></details>`).join(''):'Nenhuma consulta salva neste projeto.';
}
$('history61').onclick=e=>{const id=e.target.dataset.reviewed;if(!id)return;const p=project(),x=p.consultasIA.find(r=>r.id===id);if(x){x.reviewed=x.reviewed?null:new Date().toISOString();storeProject(p)}};
window.consultarProjeto=()=>{const id=active.id;go('assistentes');if(!busy&&pid!==id)choose(id)};

// Painéis calculados a partir da carteira, sem dados demonstrativos.
const day=86400000,today=()=>new Date().toLocaleDateString('sv-SE');
const duration=(a,b)=>a&&b&&b>=a?Math.round((Date.parse(b)-Date.parse(a))/day):null;
const area=r=>r?.unidade||mapaContratacao.areas[r?.area]?.[1]||'Área não informada';
const last=p=>p.mapaTramitacao?.at(-1);
const unit=p=>last(p)?.encerrado?'Tramitação encerrada':last(p)?area(last(p)):'Sem tramitação';
const age=p=>last(p)?.encerrado?null:duration(last(p)?.entrada,today());
const late=p=>pct(p)<100&&p.deadline&&p.deadline<today();
const urgent=p=>['Alta','Crítica'].includes(p.prioridade);
const req=p=>p.areaRequisitante||'Não informada';
const classify=p=>mapaContratacao.classificacao(p);
const mode=p=>classify(p).nome;
const legal=p=>{
 const t=String(p.regime||'').trim();
 const law=t.match(/(?:lei\s*(?:n[º°.]*\s*)?)?([0-9]{1,2}\.?[0-9]{3})\s*\/\s*(\d{4})/i);
 if(law)return 'Lei '+Number(law[1].replace('.','')).toLocaleString('pt-BR')+'/'+law[2];
 return mapaContratacao.classificacao({regime:t}).nome!=='Não informada'?'Não identificado':t||'Não informado';
};
const quality=p=>classify(p).conflito?'Fontes divergentes':mode(p)==='Não informada'?'Classificação pendente':'Classificado';

const value=p=>Number.isFinite(p.pncpDados?.estimado)?p.pncpDados.estimado:null;
const br=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const mean=a=>a.length?(a.reduce((s,v)=>s+v,0)/a.length).toLocaleString('pt-BR',{maximumFractionDigits:1})+' dias':'Sem dados';
const tasksDone=p=>(p.cronograma?.atividades||[]).filter(a=>a.realFim&&a.fim&&a.chave!=='margem');
const panels=['Visão executiva','Prazos e desempenho','Áreas e gargalos','Orçamento e contratações'];
let page=0,filters=[],actions=[];
let expanded=false,filterGroup=0;
const statusKey=p=>pct(p)===100?'Tarefas concluídas':!p.deadline?'Sem prazo':late(p)?'Vencido':'Dentro do prazo';
const coverage=p=>value(p)===null?'Sem estimativa PNCP':'Com estimativa PNCP';
const kind=p=>p.kind||'Sem tipo';
const priority=p=>p.prioridade||'Não informada';
const complexity=p=>p.complexidade||'Não informada';
const step=p=>stageOf(p).nome;
const dimensions={
 year:['Ano de início',p=>p.start?.slice(0,4)||'Sem data'],stage:['Etapa do quadro de andamento',step],status:['Situação do prazo',statusKey],
 req:['Área requisitante',req],tech:['Área técnica',p=>p.areaTecnica||'Não informada'],unit:['Localização atual',unit],
 route:['Forma de contratação',p=>classify(p).forma],mode:['Modalidade ou contratação direta',mode],law:['Regime jurídico',legal],
 flow:['Fluxo do cronograma',p=>cronograma.fluxos[p.cronograma?.fluxo]||'Sem fluxo definido'],profile:['Projeção do cronograma',p=>cronograma.perfis[p.cronograma?.perfil]?.nome||'Sem projeção'],
 phase:['Fase do projeto',p=>phases[p.phase]||'Não informada'],quality:['Conferência da classificação',quality],
 srp:['Registro de preços no PNCP',p=>typeof p.pncpDados?.srp==='boolean'?(p.pncpDados.srp?'Sim':'Não'):'Sem informação'],
 owner:['Responsável',p=>p.responsible||'Não informado'],official:['Modalidade no PNCP',p=>p.pncpDados?.modalidade||'Sem informação'],group:['Fase do quadro de andamento',p=>pools[stageOf(p).pool]?.nome||'Não informada'],priority:['Prioridade',priority],complexity:['Complexidade',complexity],
 kind:['Tipo de objeto',kind],coverage:['Estimativa no PNCP',coverage],month:['Mês de início',p=>p.start?.slice(0,7)],
 project:['Projeto individual',p=>p.id],visit:['Passagem pela área',p=>visits(p).map(v=>v.unit)]
};
const encodeState=data=>btoa(Array.from(new TextEncoder().encode(JSON.stringify(data)),b=>String.fromCharCode(b)).join('')).replaceAll('+','-').replaceAll('/','~').replace(/=+$/,'');
const decodeState=str=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('~','/')),c=>c.charCodeAt(0))));
const state=()=>encodeState([page,filters.map(f=>[f.key,f.val])]);
function compatible(key,val,parent){
 if(!parent)return true;
 if(key==='mode')return classify({modalidade:val}).forma===parent;
 if(key==='stage')return pools[stages.find(s=>s.nome===val)?.pool]?.nome===parent;
 return true;
}
function setFilter(key,val){
 if(!Object.hasOwn(dimensions,key)||typeof val!=='string')throw Error('Filtro inválido');
 const child={route:'mode',group:'stage'}[key];
 filters=filters.filter(f=>f.key!==key&&(f.key!==child||compatible(child,f.val,val)));
 if(!val)return;
 const [label,get]=dimensions[key];
 filters.push({key,val,label:label+' · '+(key==='project'?'Seleção individual':val),fn:p=>{const v=get(p);return Array.isArray(v)?v.includes(val):v===val}});
}
function action(...pairs){actions.push(pairs);return 'data-cut="'+(actions.length-1)+'"'}
function byKey(fn,val){
 const entry=Object.entries(dimensions).find(([,d])=>d[1]===fn);
 return [entry[0],val];
}
function filterBox(key){
 const [label,get]=dimensions[key],selected=filters.find(f=>f.key===key)?.val||'';
 const parent=filters.find(f=>f.key===({mode:'route',stage:'group'}[key]))?.val;
 const child={route:'mode',group:'stage'}[key];
 const available=projects.filter(p=>filters.every(f=>f.key===key||f.key===child||f.fn(p)));
 const counts=new Map(groups(available,get).map(([v,a])=>[v,a.length]));
 const standard={route:['Licitação','Contratação direta'],mode:mapaContratacao.modalidades,flow:Object.values(cronograma.fluxos),profile:Object.values(cronograma.perfis).map(x=>x.nome),priority:cronograma.prioridades,complexity:cronograma.complexidades,group:pools.map(x=>x.nome),phase:phases,stage:stages.map(x=>x.nome),kind:['Bens','Serviços','Obras','Outros']};
 const values=[...new Set([...(standard[key]||[]),...projects.map(get),selected])].filter(v=>v&&compatible(key,v,parent));
 return `<label>${label}<select data-facet="${key}" class="${selected?'chosen62':''}"><option value="">Sem restrição</option>${values.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(v)} (${counts.get(v)||0})</option>`).join('')}</select></label>`;
}
const descriptions=[
 'Distribuição dos projetos, etapas e áreas requisitantes.',
 'Cumprimento de prazos e comparação entre datas previstas e realizadas.',
 'Localização dos processos, permanência nos setores e retornos.',
 'Valores estimados no PNCP e cobertura dos dados financeiros.'
];
function stats(rows){
 const known=rows.filter(p=>value(p)!==null),done=rows.flatMap(tasksDone),times=rows.flatMap(visits),open=rows.filter(p=>pct(p)<100);
 const money=known.reduce((s,p)=>s+value(p),0);
 const list=[['Projetos',rows.length,'Na seleção atual']];
 if(page===0)list.push(['Em andamento',open.length,'Com tarefas pendentes'],['Prazo vencido',rows.filter(late).length,'Com tarefas pendentes'],['Prioridade alta ou crítica',open.filter(urgent).length,'Entre os projetos em andamento']);
 if(page===1)list.push(['Prazo vencido',rows.filter(late).length,'Projetos com pendências'],['Sem prazo',open.filter(p=>!p.deadline).length,'Em andamento'],['Etapas no prazo',done.length?Math.round(100*done.filter(a=>a.realFim<=a.fim).length/done.length)+'%':'Sem dados',done.length+' etapas com os dois términos']);
 if(page===2)list.push(['Em tramitação',rows.filter(p=>last(p)&&!last(p).encerrado).length,'Com registro aberto'],['Sem registro',rows.filter(p=>!last(p)).length,'Sem localização informada'],['Permanência média',mean(times.map(v=>v.days)),times.length+' passagens encerradas']);
 if(page===3)list.push(['Estimativa total',known.length?br(money):'Sem dados','Soma dos valores disponíveis no PNCP'],['Com estimativa',known.length,'Projetos com valor informado'],['Sem estimativa',rows.length-known.length,'Fora da soma']);
 return list;
}
function summaryData(rows){
 const groupData=(title,get,measure=a=>a.length,suffix=' projetos')=>[title,groups(rows,get).map(([k,a])=>[k,measure(a),suffix])];
 let charts;
 if(page===0)charts=[groupData('Etapas do quadro de andamento',step),groupData('Modalidade ou contratação direta',mode),groupData('Áreas requisitantes',req),groupData('Ano de início',dimensions.year[1])];
 if(page===1)charts=[groupData('Situação dos prazos',statusKey),groupData('Prioridade',priority),groupData('Complexidade',complexity),['Etapas concluídas',groups(rows.flatMap(tasksDone),a=>a.realFim<=a.fim?'No prazo':'Após o prazo').map(([k,a])=>[k,a.length,' etapas'])]];
 if(page===2)charts=[groupData('Localização atual',unit),groupData('Etapas do quadro de andamento',step),['Permanência média em passagens encerradas',groups(rows.flatMap(visits),v=>v.unit).map(([k,a])=>[k,a.reduce((s,v)=>s+v.days,0)/a.length,' dias'])]];
 if(page===3)charts=[groupData('Cobertura do PNCP',coverage),...[[req,'Estimativa por área requisitante'],[kind,'Estimativa por tipo de objeto']].map(([get,title])=>[title,groups(rows.filter(p=>value(p)!==null),get).map(([k,a])=>[k,a.reduce((s,p)=>s+value(p),0),'BRL'])])];
 return {title:panels[page],time:new Date().toISOString(),filtered:filters.length>0,stats:stats(rows),charts};
}
function share(rows){
 const dialog=document.createElement('dialog');dialog.className='novo6 share62';
 dialog.innerHTML=`<h2>Compartilhar painel</h2><p>${panels[page]} · ${rows.length} projeto(s) na seleção</p>
 <label>Tipo de link<select id="shareType"><option value="internal">Painel atualizado, com login</option><option value="snapshot">Resumo para leitura, sem login</option></select></label>
 <p id="explain62"></p><div id="external62" hidden><iframe title="Prévia exata do resumo compartilhado" sandbox="allow-scripts"></iframe>
 <label class="check61"><input type="checkbox"> Conferi os números e as categorias acima. Posso compartilhar este resumo com os destinatários.</label></div>
 <label id="fallback62" hidden>Copie o endereço<input readonly></label><p role="status" id="feedback62"></p>
 <div class="row"><button id="copy62">Copiar link</button><button class="secondary" id="close62">Fechar</button></div>`;
 document.body.append(dialog);
 const select=$('shareType'),check=dialog.querySelector('[type=checkbox]'),copy=$('copy62'),frame=dialog.querySelector('iframe');
 let url='';
 function change(){
  const external=select.value==='snapshot';check.checked=false;$('external62').hidden=!external;
  $('fallback62').hidden=true;$('feedback62').textContent='';
  $('explain62').textContent=external?'Qualquer pessoa com o link pode ler e repassar esta cópia dos indicadores. Os dados ficam no próprio link, sem atualização, expiração ou revogação. Confira se os totais ou nomes das categorias permitem identificar informações restritas. A lista de projetos, os documentos e as consultas de IA ficam de fora.':'Abre esta aba com os filtros selecionados, aplicados à carteira de quem entrar. Os resultados podem variar. O link contém os critérios de filtro e não concede acesso aos seus projetos.';
  url=external?new URL('painel.html#'+encodeState(summaryData(rows)),location.href).href:location.href.split('#')[0]+'#inteligencia/'+state();
  if(external)frame.src=url;
  if(url.length>12000)$('feedback62').textContent='O link ficou muito extenso. Reduza a seleção e tente novamente.';
  copy.disabled=external||url.length>12000;
 }
 select.onchange=change;check.onchange=()=>{copy.disabled=!check.checked||url.length>12000;$('fallback62').hidden=true};
 copy.onclick=async()=>{const value=url;try{await navigator.clipboard.writeText(value);$('feedback62').textContent='Link copiado.'}catch{$('fallback62').hidden=false;const input=$('fallback62').querySelector('input');input.value=value;input.select()}};
 $('close62').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();change();
}

function groups(rows,key){
 const m=new Map();for(const p of rows){const k=key(p);if(!m.has(k))m.set(k,[]);m.get(k).push(p)}return [...m];
}
const card=(title,html,note='')=>`<article><h2>${title}</h2>${html||'<p>Sem dados para este recorte.</p>'}<small>${note}</small></article>`;
function bars(rows,key,metric=a=>a.length,fmt=String,ordered=false){
 const data=groups(rows,key).map(([k,a])=>[k,metric(a)]);
 if(!ordered)data.sort((a,b)=>b[1]-a[1]);
 const max=Math.max(1,...data.map(x=>x[1]));
 return data.map(([k,n])=>`<button class="bar61" ${action(byKey(key,k))}><span>${esc(k)}</span><b>${esc(fmt(n))}</b><i style="--w:${100*n/max}%"></i></button>`).join('');
}
const palette=['#147864','#5482b6','#bf762e','#8655a3','#168692','#bc5466','#587f3d'];
function donut(rows,key){
 if(!rows.length)return '';
 let n=0;const stops=[],legend=groups(rows,key).map(([k,a],i)=>{
 const color=palette[i%palette.length],from=n;n+=a.length*100/rows.length;stops.push(color+' '+from+'% '+n+'%');
 return `<button class="secondary" ${action(byKey(key,k))}><b style="color:${color}">●</b> ${esc(k)} · ${a.length}</button>`
 }).join('');
 return `<div class="ring61" style="background:conic-gradient(${stops.join(',')})"><b>${rows.length}</b></div><div class="row">${legend}</div>`;
}
function trend(rows){
 const data=groups(rows.filter(p=>/^\d{4}-\d{2}-/.test(p.start)),p=>p.start.slice(0,7)).sort(([a],[b])=>a.localeCompare(b));
 if(!data.length)return '';
 const max=Math.max(...data.map(x=>x[1].length)),points=data.map(([,a],i)=>[35+i*350/Math.max(1,data.length-1),125-a.length*100/max]);
 return `<svg viewBox="0 0 420 150" aria-hidden="true"><polyline points="${points.join(' ')}" fill="none" stroke="#17816a" stroke-width="3"/>${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#147864"/>`).join('')}</svg><div class="row">${data.map(([k,a])=>`<button class="secondary" ${action(['month',k])}>${esc(k)} · ${a.length}</button>`).join('')}</div>`
}
function matrix(rows,x,y){
 const cols=[...new Set(rows.map(x))],lines=[...new Set(rows.map(y))];
 if(!lines.length)return '';
 const cells=lines.map(l=>cols.map(c=>rows.filter(p=>x(p)===c&&y(p)===l).length));
 const max=Math.max(1,...cells.flat());
 return `<div class="scroll"><table><thead><tr><th>Grupo</th>${cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr></thead><tbody>${lines.map((l,i)=>`<tr><th>${esc(l)}</th>${cols.map((c,j)=>{const n=cells[i][j];return n?`<td><button style="background:hsl(164 48% ${93-68*n/max}%);color:${n/max>.59?'white':'#09271e'}" ${action(byKey(x,c),byKey(y,l))}>${n}</button></td>`:'<td>0</td>'}).join('')}</tr>`).join('')}</tbody></table></div>`
}
function visits(p){
 const out=[],a=p.mapaTramitacao||[];
 for(let i=0;i<a.length-1;i++){
  if(a[i].encerrado)continue;
  let j=i+1;while(j<a.length&&!a[j].encerrado&&area(a[j])===area(a[i]))j++;
  const days=duration(a[i].entrada,a[j]?.entrada);
  if(Number.isFinite(days))out.push({unit:area(a[i]),days});
  i=j-1;
 }
 return out;
}
function funnel(rows){
 const list=stages.map(s=>[s,rows.filter(p=>stageOf(p).key===s.key).length]).filter(([,n])=>n);
 const max=Math.max(1,...list.map(([,n])=>n));
 return list.map(([s,n])=>`<button class="funnel61" ${action(['stage',s.nome])}><span>${esc(s.nome)} · ${n}</span><i style="width:${100*n/max}%"></i></button>`).join('');
}
function tiles(rows){
 const a=groups(rows,req).map(([k,r])=>[k,r.reduce((s,p)=>s+value(p),0)]).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 if(!a.length)return '';
 function split(items,depth){
  if(items.length===1){
   const [k,v]=items[0],i=a.indexOf(items[0]);
   return `<button title="${esc(k)} · ${br(v)}" style="background:${palette[i%palette.length]}" ${action(['req',k])}>${i+1} · ${esc(k)}<br>${br(v)}</button>`;
  }
  const sum=items.reduce((s,x)=>s+x[1],0);let part=0,i=0;
  while(i<items.length-1&&part<sum/2)part+=items[i++][1];
  return `<div style="flex-direction:${depth%2?'column':'row'}"><div style="flex:${part}">${split(items.slice(0,i),depth+1)}</div><div style="flex:${sum-part}">${split(items.slice(i),depth+1)}</div></div>`;
 }
 return '<div class="tiles61">'+split(a,0)+'</div>'+a.map(([k,v],i)=>`<button class="bar61" ${action(['req',k])}>${i+1} · ${esc(k)} · ${br(v)}</button>`).join('');
}
function scatter(rows){
 const points=rows.map(p=>({p,x:duration(p.start,p.deadline),y:age(p)})).filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y));
 if(!points.length)return '';
 const mx=Math.max(1,...points.map(r=>r.x)),my=Math.max(1,...points.map(r=>r.y));
 return `<svg viewBox="0 0 420 230" aria-label="Prazo total e dias na área"><path d="M45 15V190H400" stroke="#728882" fill="none"/><g font-size="12" fill="#25433c"><text x="6" y="22">${my}</text><text x="26" y="202">0</text><text x="370" y="208">${mx}</text><text x="135" y="224">Prazo total em dias</text></g>${points.map(({p,x,y})=>`<g ${action(['project',p.id])} style="cursor:pointer"><circle cx="${45+345*x/mx}" cy="${190-165*y/my}" r="${p.complexidade==='Alta'?11:7}" fill="${urgent(p)?'#bd542f':'#147864'}" opacity=".8"><title>${esc(p.name)} · ${x} dias previstos · ${y} desde a entrada</title></circle></g>`).join('')}</svg>${points.map(({p,x,y})=>`<button class="bar61" ${action(['project',p.id])}>${esc(p.name)} · ${x} dias previstos · ${y} desde a entrada</button>`).join('')}`;
}

function refreshPanel(){
 if(location.hash.startsWith('#inteligencia/'))history.replaceState(null,'','#inteligencia/'+state());
 management();
}
function management(){
 const el=$('extra');el.hidden=false;actions=[];
 const rows=projects.filter(p=>filters.every(f=>f.fn(p))),known=rows.filter(p=>value(p)!==null),sum=a=>a.reduce((s,p)=>s+value(p),0);
 const completed=rows.flatMap(tasksDone),onTime=completed.filter(a=>a.realFim<=a.fim).length;
 let charts='';
 if(page===0)charts=card('Carteira por etapa',funnel(rows),'Distribuição atual na ordem do quadro de andamento. Cada projeto aparece uma vez.')+card('Modalidade ou contratação direta',donut(rows,mode))+card('Inícios por mês',trend(rows),'Meses com início informado. '+rows.filter(p=>!p.start).length+' sem data.')+card('Áreas requisitantes',bars(rows,req));
 if(page===1){
 const durations=rows.flatMap(p=>(p.cronograma?.atividades||[]).map(a=>({p,plan:duration(a.inicio,a.fim),real:duration(a.realInicio,a.realFim)})).filter(a=>Number.isFinite(a.plan)&&Number.isFinite(a.real)));
 const max=Math.max(1,...durations.flatMap(a=>[a.plan,a.real]));
 charts=card('Etapas concluídas no prazo',completed.length?`<h1>${Math.round(100*onTime/completed.length)}%</h1><p>${onTime} de ${completed.length} etapas com término previsto e realizado.</p>`:'','Etapas sem as duas datas ficam fora do cálculo.')+card('Prazo total e dias desde a entrada',scatter(rows),'A altura indica os dias desde a última entrada. Laranja indica prioridade alta ou crítica. Pontos maiores indicam complexidade alta. Apenas projetos com datas suficientes.')+card('Prioridade e complexidade',matrix(rows,complexity,priority))+card('Duração prevista e realizada',groups(durations,a=>a.p.id).map(([id,a])=>`<button class="bar61" ${action(['project',id])}>${esc(a[0].p.name)} · ${a.length} etapa(s)${['plan','real'].map((k,i)=>{const n=a.reduce((s,t)=>s+t[k],0)/a.length;return `<small>${i?'Realizada':'Prevista'} · ${n.toFixed(1)} dias</small><i class="tom${i}" style="--w:${100*n/max}%"></i>`}).join('')}</button>`).join(''),'Média de dias corridos entre início e fim, apenas nas etapas com as quatro datas.')+card('Prazos dos projetos',donut(rows,statusKey));
 }
 if(page===2){
 const a=rows.flatMap(visits);
 charts=card('Localização atual',bars(rows,unit))+card('Dias desde o último registro de entrada',bars(rows.filter(p=>Number.isFinite(age(p))),unit,a=>a.reduce((s,p)=>s+age(p),0)/a.length,n=>n.toFixed(1)+' dias'),'Média por unidade. Uma atualização no mapa pode alterar a data de referência.')+card('Permanência média por área',groups(a,r=>r.unit).map(([k,v])=>`<button class="bar61" ${action(['visit',k])}>${esc(k)} · ${mean(v.map(r=>r.days))} · ${v.length} passagem(ns)</button>`).join(''),'Passagens com entrada e saída registradas, agrupando registros consecutivos na mesma área.')+card('Mapa de concentração por setor e etapa',matrix(rows,step,unit),'A intensidade representa a quantidade de processos. O volume isolado não comprova atraso.')+card('Retornos a uma área',bars(rows.filter(p=>{let seen=new Set(),prev;for(const r of p.mapaTramitacao||[]){if(r.encerrado){seen.clear();prev=null;continue}const k=area(r);if(k!==prev&&seen.has(k))return true;seen.add(k);prev=k}return false}),req),'Projetos que voltaram a uma unidade após passar por outra. O motivo depende da análise do histórico.');
 }
 if(page===3)charts=card('Estimativa por área requisitante',tiles(known),'O tamanho representa a participação no total positivo informado.')+card('Estimativa por tipo de objeto',bars(known,kind,sum,br))+card('Cobertura dos valores',donut(rows,coverage))+card('Valores por projeto',known.map(p=>`<button class="bar61" ${action(['project',p.id])}>${esc(p.name)} <b>${br(value(p))}</b></button>`).join(''),'Valores estimados vinculados ao PNCP. Não representam execução orçamentária. Confira vínculos repetidos antes de consolidar.');
 const sections=[['Contratação',['route','mode','kind']],['Andamento',['year','group','stage','status']],['Unidades e responsável',['req','tech','unit','owner']],['Planejamento',['priority','complexity','profile','flow']],['Cadastro e PNCP',['law','phase','official','srp','coverage','quality']]];
 const pendingMode=rows.filter(p=>quality(p)==='Classificação pendente').length,conflicts=rows.filter(p=>classify(p).conflito).length;
 const activeCount=filters.length;
 el.innerHTML=`<div class="hero61"><small>GESTÃO · INTELIGÊNCIA DAS CONTRATAÇÕES</small><h1>Painéis de gestão</h1><p>${descriptions[page]}</p><button class="secondary" data-share>Compartilhar painel</button></div>
 <div class="panelTabs62" aria-label="Painel exibido">${panels.map((k,i)=>`<button aria-pressed="${page===i}" data-panel="${i}">${k}</button>`).join('')}</div>
 <details class="filters62" ${expanded?'open':''}><summary>Filtros da carteira <span>${activeCount?activeCount+' aplicado(s)':'Todos os projetos'} · ${rows.length} de ${projects.length}</span></summary>
 <p class="muted">Os números entre parênteses indicam quantos projetos atendem aos demais filtros. A seleção vale para os quatro painéis. Escolha um grupo para ver suas opções.</p>
 <div class="row groups62">${sections.map(([name,keys],i)=>`<button class="secondary" data-group="${i}" aria-pressed="${i===filterGroup}">${name}${filters.some(f=>keys.includes(f.key))?' •':''}</button>`).join('')}</div>
 <fieldset><legend>${sections[filterGroup][0]}</legend>${sections[filterGroup][1].map(filterBox).join('')}</fieldset></details>
 <div class="row chips62">${filters.map((f,i)=>`<button class="secondary" data-remove="${i}" aria-label="Remover filtro ${esc(f.label)}">${esc(f.label)} ×</button>`).join('')}<button class="secondary" data-clear ${activeCount?'':'hidden'}>Limpar filtros</button></div>
 <div class="metrics62 stats61">${stats(rows).map(([name,n,note])=>`<article><span>${esc(name)}</span><strong>${esc(n)}</strong><small>${esc(note)}</small></article>`).join('')}</div>
 <p class="muted">Selecione uma categoria nos gráficos para detalhar os resultados. Remova a seleção pelo botão × acima.</p>

<details class="source62"><summary>Classificação das contratações · ${pendingMode} pendente(s) · ${conflicts} divergência(s)</summary><p>O painel usa a primeira informação reconhecida nesta ordem: PNCP, modalidade do cadastro, fluxo salvo no cronograma e campo antigo de regime. A lei, por si só, não define a modalidade. Dispensa e inexigibilidade aparecem em contratação direta. O filtro de fluxo distingue as formas de dispensa do cronograma.</p><div class="row"><button class="secondary" data-quality="Classificação pendente">Ver pendências</button><button class="secondary" data-quality="Fontes divergentes">Ver divergências</button></div></details><div class="charts61">${charts}</div><h2>Projetos do recorte · ${rows.length}</h2><button class="secondary" data-export>Exportar recorte em CSV</button>${rows.map(p=>`<button class="entrega" data-open="${esc(p.id)}"><span>${esc(p.name)}<small>${esc(p.number)} · ${esc(mode(p))} · ${esc(unit(p))} · ${esc(quality(p))}</small></span>${esc(stageOf(p).nome)} →</button>`).join('')||'<p>Nenhum projeto neste recorte.</p>'}`;
 const details=el.querySelector('.filters62');
 details.ontoggle=()=>{if(details.isConnected)expanded=details.open};
 el.onchange=e=>{if(e.target.matches('[data-facet]')){
  const key=e.target.dataset.facet;expanded=true;setFilter(key,e.target.value);refreshPanel();
  el.querySelector('[data-facet="'+key+'"]').focus({preventScroll:true});
 }};

 el.onclick=e=>{
 const b=e.target.closest('button,[data-cut]');if(!b)return;
 if(b.hasAttribute('data-share'))return share(rows);
 if(b.hasAttribute('data-group')){expanded=true;filterGroup=Number(b.dataset.group);management();el.querySelector('[data-group="'+filterGroup+'"]').focus({preventScroll:true});return}
 if(b.dataset.quality)setFilter('quality',b.dataset.quality);
 else if(b.hasAttribute('data-cut'))actions[Number(b.dataset.cut)].forEach(pair=>setFilter(...pair));
 else if(b.hasAttribute('data-panel'))page=Number(b.dataset.panel);
 else if(b.hasAttribute('data-remove'))filters.splice(Number(b.dataset.remove),1);
 else if(b.hasAttribute('data-clear'))filters=[];
 else if(b.hasAttribute('data-export')){
 const data=[['Processo','Objeto','Etapa','Forma','Modalidade ou contratação direta','Regime informado','Fluxo','Projeção','Conferência','Requisitante','Técnica','Localização','Prazo','Prioridade','Complexidade','Estimativa PNCP'],...rows.map(p=>[p.number,p.name,stageOf(p).nome,classify(p).forma,mode(p),p.regime,dimensions.flow[1](p),dimensions.profile[1](p),quality(p),req(p),p.areaTecnica,unit(p),p.deadline,p.prioridade,p.complexidade,value(p)?.toFixed(2).replace('.',',')])];
 const csv=data.map(row=>row.map(v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(';')).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));link.download='carteira.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
 }else return;
 refreshPanel();
 };
}
tabModes.inteligencia='inteligencia';
let signature='';
const fingerprint=p=>p?JSON.stringify([p.number,p.name,p.phase,p.etapa,p.regime,p.modalidade,p.pncpDados?.modalidade,p.cronograma?.fluxo,p.prioridade,p.complexidade,p.areaRequisitante,p.areaTecnica,p.risks,p.notes,p.market,p.external,p.mapaTramitacao,p.quotes,p.history,p.docs]):'';
const oldModule=moduleView,oldShow=show,oldLogout=logout,oldRender=render;
moduleView=function(mode){if(mode==='inteligencia')return management();$('extra').onclick=$('extra').onchange=null;return oldModule(mode)};
function sync(){
 const uid=user?.id||'';
 if(uid!==owner){
  owner=uid;filters=[];page=0;document.querySelector('.share62')?.close();try{prefs=JSON.parse(localStorage.getItem(key()))||{custom:[],stars:[]}}catch{prefs={custom:[],stars:[]}}
  $('find61').value='';$('aibudget').textContent='';choose('');
 }else if(pid&&!project())choose('');
 else if(pid&&signature!==fingerprint(project())){choose(pid);$('status61').textContent='O projeto mudou. Selecione novamente os dados para a consulta.'}
 else{options();historyView()}
}
show=function(...args){
 $('ok61').checked=false;enable();sync();
 if(args[0]==='inteligencia'&&args[1]&&user){
  try{
   const [index,criteria]=decodeState(args[1]);
   if(!Number.isInteger(index)||!panels[index]||!Array.isArray(criteria)||criteria.length>20)throw Error();
   filters=[];for(const pair of criteria)setFilter(...pair);page=index;
  }catch{filters=[];page=0;alert('Link de painel inválido. A visão executiva será aberta sem filtros.')}
 }
 oldShow(...args);decorate62()
};
render=function(){oldRender();sync();explainMode(active);if(!$('extra').hidden&&$('extra').querySelector('.stats61'))management()};
logout=async function(){await oldLogout();sync()};
// A ficha, o cadastro e os painéis usam a mesma lista de modalidades.
const modeOptions=selected=>opt('','A definir')+[...new Set([...mapaContratacao.modalidades,selected].filter(Boolean))].map(v=>`<option ${v===selected?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('');
const formRegime=document.querySelector('.novo6 input[name=regime]');
formRegime.parentElement.firstChild.textContent='Regime jurídico';
formRegime.parentElement.insertAdjacentHTML('afterend',`<label>Modalidade ou contratação direta<select name="modalidade">${modeOptions('')}</select></label>`);
const originalAreas=resumoAreasProjeto;
resumoAreasProjeto=function(p){
 const c=classify(p);
 const label=c.nome==='Não informada'?'Modalidade a definir':c.forma+' · '+c.nome;
 return `<p class="muted">${esc(label)}${c.conflito?' · Conferir divergência':''}</p>`+originalAreas(p);
};
const oldFicha62=renderProject;
renderProject=function(id){
 oldFicha62(id);
 const p=projects.find(x=>x.id===id),input=$('editor').querySelector('input[onchange*="regime"]');
 if(!p||!input)return;
 input.previousElementSibling.textContent='Regime jurídico ou informação do cadastro anterior';
 input.insertAdjacentHTML('beforebegin',`<label>Modalidade ou contratação direta<select id="mode62">${modeOptions(p.modalidade)}</select></label><p id="source62" class="muted"></p>`);
 $('mode62').onchange=e=>change('modalidade',e.target.value);
 explainMode(p);
};
function explainMode(p){
 if(!$('source62')||!p)return;
 const c=mapaContratacao.classificacao(p);
 $('source62').textContent=(c.conflito?'Confira a divergência entre as fontes. ':'')+'Classificação no painel · '+c.nome+'. '+c.fontes.map(([k,v])=>k+' · '+v).join(' / ')+(c.nome==='Dispensa'&&!p.cronograma?.fluxo?' Confira no cronograma se haverá disputa.':'');
}
const meta62={
 kanban:['ACOMPANHAMENTO','Quadro de andamento','Acompanhe as etapas e mova os projetos conforme o andamento da contratação.'],
 cronograma:['ACOMPANHAMENTO','Cronograma','Compare as projeções e acompanhe as datas previstas e realizadas por etapa.'],
 mapa:['ACOMPANHAMENTO','Mapa da contratação','Localize o processo, consulte as atribuições e registre a próxima entrega.'],
 calendario:['ACOMPANHAMENTO','Calendário','Consulte os vencimentos e abra a ficha de cada projeto.'],
 pesquisa:['INSTRUÇÃO','Pesquisa de preços','Consulte preços oficiais e selecione referências comparáveis para o projeto.'],
 modelos:['INSTRUÇÃO','Modelos','Consulte minutas oficiais de editais e contratos.'],
 legislacao:['INSTRUÇÃO','Legislação e jurisprudência','Consulte as referências normativas e acesse as fontes oficiais.'],
 relatorios:['GESTÃO','Relatórios','Confira os dados da carteira e exporte o relatório.']
};
function decorate62(){
 const key=document.querySelector('#tabs a.on')?.dataset.tab;
 if(!Object.hasOwn(meta62,key))return;
 const root=key==='pesquisa'?$('marketpanel'):$('extra');
 if(root.hidden||root.querySelector(':scope > .heading62'))return;
 const h=root.querySelector('h2');if(!h)return;
 const [group,title,desc]=meta62[key];
 const head=document.createElement('div');head.className='hero61 heading62';
 head.innerHTML=`<small>${group} · CONTRATAÇÕES PÚBLICAS</small><h1>${title}</h1><p>${desc}</p>`;
 if(['cronograma','mapa'].includes(key)){
  const top=h.closest('.cg-topo,.mp-topo');if(top){const b=top.querySelector('button');if(b)head.append(b);top.hidden=true}
 }else if(key==='kanban')h.parentElement.hidden=true;
 else h.hidden=true;
 root.prepend(head);
}
new MutationObserver(decorate62).observe($('extra'),{childList:true});
const portfolio=document.querySelector('.titulo-carteira');
portfolio.classList.add('hero61');
portfolio.querySelector('h1').insertAdjacentHTML('beforebegin','<small>ACOMPANHAMENTO · CONTRATAÇÕES PÚBLICAS</small>');
portfolio.querySelector('h1').insertAdjacentHTML('afterend','<p>Cadastre uma contratação, importe uma planilha ou consulte a carteira.</p>');


render();route();
})();
