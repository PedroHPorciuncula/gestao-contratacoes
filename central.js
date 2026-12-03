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
box.innerHTML=`<div class="hero61"><small>INTELIGÊNCIA DAS CONTRATAÇÕES</small><h1>Consultas de IA</h1><p>Escolha uma atividade, prepare o contexto e revise o texto antes de compartilhar.</p><button class="secondary" onclick="go('inteligencia')">Painéis de gestão →</button></div>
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
 fields=p?[['Processo',p.number],['Objeto',p.name],['Etapa',stageOf(p).nome],['Regime',p.regime],['Área requisitante',p.areaRequisitante],['Área técnica',p.areaTecnica],['Riscos',p.risks],['Observações',p.notes],['Pesquisa',p.market],['Fase externa',p.external],['Última tramitação',r&&!r.encerrado?[r.unidade||mapaContratacao.areas[r.area]?.[1],r.documento].filter(Boolean).join(' · '):''],['Cotações sem fornecedor',(p.quotes||[]).map(q=>[q.item,q.date,q.price].join(' · ')).join('\n')],['Histórico de atividades',(p.history||[]).join('\n')],...(p.docs||[]).map(d=>['Documento cadastrado · apenas identificação',[d.name,d.version,d.date].filter(Boolean).join(' · ')])].filter(([,v])=>v):[];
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
const mode=p=>p.pncpDados?.modalidade||p.cronograma?.fluxo||p.regime||'Não informado';
const value=p=>Number.isFinite(p.pncpDados?.estimado)?p.pncpDados.estimado:null;
const br=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const mean=a=>a.length?(a.reduce((s,v)=>s+v,0)/a.length).toLocaleString('pt-BR',{maximumFractionDigits:1})+' dias':'Sem dados';
const tasksDone=p=>(p.cronograma?.atividades||[]).filter(a=>a.realFim&&a.fim&&a.chave!=='margem');
const panels=['Visão executiva','Prazos e desempenho','Áreas e gargalos','Orçamento e contratações'];
let page=0,filters=[],actions=[];
function action(label,fn){actions.push({label,fn});return 'data-cut="'+(actions.length-1)+'"'}
function groups(rows,key){
 const m=new Map();for(const p of rows){const k=key(p);if(!m.has(k))m.set(k,[]);m.get(k).push(p)}return [...m];
}
const card=(title,html,note='')=>`<article><h2>${title}</h2>${html||'<p>Sem dados para este recorte.</p>'}<small>${note}</small></article>`;
function bars(rows,key,metric=a=>a.length,fmt=String,ordered=false){
 const data=groups(rows,key).map(([k,a])=>[k,metric(a)]);
 if(!ordered)data.sort((a,b)=>b[1]-a[1]);
 const max=Math.max(1,...data.map(x=>x[1]));
 return data.map(([k,n])=>`<button class="bar61" ${action(k,p=>key(p)===k)}><span>${esc(k)}</span><b>${esc(fmt(n))}</b><i style="--w:${100*n/max}%"></i></button>`).join('');
}
const palette=['#147864','#5482b6','#bf762e','#8655a3','#168692','#bc5466','#587f3d'];
function donut(rows,key){
 if(!rows.length)return '';
 let n=0;const stops=[],legend=groups(rows,key).map(([k,a],i)=>{
 const color=palette[i%palette.length],from=n;n+=a.length*100/rows.length;stops.push(color+' '+from+'% '+n+'%');
 return `<button class="secondary" ${action(k,p=>key(p)===k)}><b style="color:${color}">●</b> ${esc(k)} · ${a.length}</button>`
 }).join('');
 return `<div class="ring61" style="background:conic-gradient(${stops.join(',')})"><b>${rows.length}</b></div><div class="row">${legend}</div>`;
}
function trend(rows){
 const data=groups(rows.filter(p=>/^\d{4}-\d{2}-/.test(p.start)),p=>p.start.slice(0,7)).sort(([a],[b])=>a.localeCompare(b));
 if(!data.length)return '';
 const max=Math.max(...data.map(x=>x[1].length)),points=data.map(([,a],i)=>[35+i*350/Math.max(1,data.length-1),125-a.length*100/max]);
 return `<svg viewBox="0 0 420 150" aria-hidden="true"><polyline points="${points.join(' ')}" fill="none" stroke="#17816a" stroke-width="3"/>${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="#147864"/>`).join('')}</svg><div class="row">${data.map(([k,a])=>`<button class="secondary" ${action(k,p=>p.start?.slice(0,7)===k)}>${esc(k)} · ${a.length}</button>`).join('')}</div>`
}
function matrix(rows,x,y){
 const cols=[...new Set(rows.map(x))],lines=[...new Set(rows.map(y))];
 if(!lines.length)return '';
 const cells=lines.map(l=>cols.map(c=>rows.filter(p=>x(p)===c&&y(p)===l).length));
 const max=Math.max(1,...cells.flat());
 return `<div class="scroll"><table><thead><tr><th>Grupo</th>${cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr></thead><tbody>${lines.map((l,i)=>`<tr><th>${esc(l)}</th>${cols.map((c,j)=>{const n=cells[i][j];return n?`<td><button style="background:hsl(164 48% ${93-68*n/max}%);color:${n/max>.59?'white':'#09271e'}" ${action(l+' · '+c,p=>x(p)===c&&y(p)===l)}>${n}</button></td>`:'<td>0</td>'}).join('')}</tr>`).join('')}</tbody></table></div>`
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
 return list.map(([s,n])=>`<button class="funnel61" ${action(s.nome,p=>stageOf(p).key===s.key)}><span>${esc(s.nome)} · ${n}</span><i style="width:${100*n/max}%"></i></button>`).join('');
}
function tiles(rows){
 const a=groups(rows,req).map(([k,r])=>[k,r.reduce((s,p)=>s+value(p),0)]).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 if(!a.length)return '';
 function split(items,depth){
  if(items.length===1){
   const [k,v]=items[0],i=a.indexOf(items[0]);
   return `<button title="${esc(k)} · ${br(v)}" style="background:${palette[i%palette.length]}" ${action(k,p=>req(p)===k)}>${i+1} · ${esc(k)}<br>${br(v)}</button>`;
  }
  const sum=items.reduce((s,x)=>s+x[1],0);let part=0,i=0;
  while(i<items.length-1&&part<sum/2)part+=items[i++][1];
  return `<div style="flex-direction:${depth%2?'column':'row'}"><div style="flex:${part}">${split(items.slice(0,i),depth+1)}</div><div style="flex:${sum-part}">${split(items.slice(i),depth+1)}</div></div>`;
 }
 return '<div class="tiles61">'+split(a,0)+'</div>'+a.map(([k,v],i)=>`<button class="bar61" ${action(k,p=>req(p)===k)}>${i+1} · ${esc(k)} · ${br(v)}</button>`).join('');
}
function scatter(rows){
 const points=rows.map(p=>({p,x:duration(p.start,p.deadline),y:age(p)})).filter(r=>Number.isFinite(r.x)&&Number.isFinite(r.y));
 if(!points.length)return '';
 const mx=Math.max(1,...points.map(r=>r.x)),my=Math.max(1,...points.map(r=>r.y));
 return `<svg viewBox="0 0 420 230" aria-label="Prazo total e dias na área"><path d="M45 15V190H400" stroke="#728882" fill="none"/><g font-size="12" fill="#25433c"><text x="6" y="22">${my}</text><text x="26" y="202">0</text><text x="370" y="208">${mx}</text><text x="135" y="224">Prazo total em dias</text></g>${points.map(({p,x,y})=>`<g ${action(p.name,q=>q.id===p.id)} style="cursor:pointer"><circle cx="${45+345*x/mx}" cy="${190-165*y/my}" r="${p.complexidade==='Alta'?11:7}" fill="${urgent(p)?'#bd542f':'#147864'}" opacity=".8"><title>${esc(p.name)} · ${x} dias previstos · ${y} desde a entrada</title></circle></g>`).join('')}</svg>${points.map(({p,x,y})=>`<button class="bar61" ${action(p.name,q=>q.id===p.id)}>${esc(p.name)} · ${x} dias previstos · ${y} desde a entrada</button>`).join('')}`;
}

function management(){
 const el=$('extra');el.hidden=false;actions=[];
 const rows=projects.filter(p=>filters.every(f=>f.fn(p))),known=rows.filter(p=>value(p)!==null),sum=a=>a.reduce((s,p)=>s+value(p),0);
 const completed=rows.flatMap(tasksDone),onTime=completed.filter(a=>a.realFim<=a.fim).length;
 const kpi=(label,n,fn)=>`<button ${action(label,fn)}>${label}<strong>${esc(n)}</strong></button>`;
 let charts='';
 if(page===0)charts=card('Carteira por etapa',funnel(rows),'Distribuição atual na ordem do Kanban. Cada projeto aparece uma vez.')+card('Modalidade ou regime informado',donut(rows,mode))+card('Inícios por mês',trend(rows),'Meses com início informado. '+rows.filter(p=>!p.start).length+' sem data.')+card('Áreas requisitantes',bars(rows,req));
 if(page===1){
 const durations=rows.flatMap(p=>(p.cronograma?.atividades||[]).map(a=>({p,plan:duration(a.inicio,a.fim),real:duration(a.realInicio,a.realFim)})).filter(a=>Number.isFinite(a.plan)&&Number.isFinite(a.real)));
 const max=Math.max(1,...durations.flatMap(a=>[a.plan,a.real]));
 charts=card('Etapas concluídas no prazo',completed.length?`<h1>${Math.round(100*onTime/completed.length)}%</h1><p>${onTime} de ${completed.length} etapas com término previsto e realizado.</p>`:'','Etapas sem as duas datas ficam fora do cálculo.')+card('Prazo total e dias desde a entrada',scatter(rows),'A altura indica os dias desde a última entrada. Laranja indica prioridade alta ou crítica. Pontos maiores indicam complexidade alta. Apenas projetos com datas suficientes.')+card('Prioridade e complexidade',matrix(rows,p=>p.complexidade||'Sem complexidade',p=>p.prioridade||'Sem prioridade'))+card('Duração prevista e realizada',groups(durations,a=>a.p.id).map(([id,a])=>`<button class="bar61" ${action(a[0].p.name,p=>p.id===id)}>${esc(a[0].p.name)} · ${a.length} etapa(s)${['plan','real'].map((k,i)=>{const n=a.reduce((s,t)=>s+t[k],0)/a.length;return `<small>${i?'Realizada':'Prevista'} · ${n.toFixed(1)} dias</small><i class="tom${i}" style="--w:${100*n/max}%"></i>`}).join('')}</button>`).join(''),'Média de dias corridos entre início e fim, apenas nas etapas com as quatro datas.')+card('Prazos dos projetos',donut(rows,p=>pct(p)===100?'Tarefas concluídas':!p.deadline?'Sem prazo':late(p)?'Vencido':'Dentro do prazo'));
 }
 if(page===2){
 const a=rows.flatMap(visits);
 charts=card('Localização atual',bars(rows,unit))+card('Dias desde o último registro de entrada',bars(rows.filter(p=>Number.isFinite(age(p))),unit,a=>a.reduce((s,p)=>s+age(p),0)/a.length,n=>n.toFixed(1)+' dias'),'Média por unidade. Uma atualização no mapa pode alterar a data de referência.')+card('Permanência média por área',groups(a,r=>r.unit).map(([k,v])=>`<button class="bar61" ${action(k,p=>visits(p).some(x=>x.unit===k))}>${esc(k)} · ${mean(v.map(r=>r.days))} · ${v.length} passagem(ns)</button>`).join(''),'Passagens com entrada e saída registradas, agrupando registros consecutivos na mesma área.')+card('Mapa de concentração por setor e etapa',matrix(rows,p=>stageOf(p).nome,unit),'A intensidade representa a quantidade de processos. O volume isolado não comprova atraso.')+card('Retornos a uma área',bars(rows.filter(p=>{let seen=new Set(),prev;for(const r of p.mapaTramitacao||[]){if(r.encerrado){seen.clear();prev=null;continue}const k=area(r);if(k!==prev&&seen.has(k))return true;seen.add(k);prev=k}return false}),req),'Projetos que voltaram a uma unidade após passar por outra. O motivo depende da análise do histórico.');
 }
 if(page===3)charts=card('Estimativa por área requisitante',tiles(known),'O tamanho representa a participação no total positivo informado.')+card('Estimativa por tipo de objeto',bars(known,p=>p.kind||'Sem tipo',sum,br))+card('Cobertura dos valores',donut(rows,p=>value(p)===null?'Sem estimativa PNCP':'Com estimativa PNCP'))+card('Valores por projeto',known.map(p=>`<button class="bar61" ${action(p.name,x=>x.id===p.id)}>${esc(p.name)} <b>${br(value(p))}</b></button>`).join(''),'Valores estimados vinculados ao PNCP. Não representam execução orçamentária. Confira vínculos repetidos antes de consolidar.');
 const choices=[['Área requisitante',req],['Área técnica',p=>p.areaTecnica||'Não informada'],['Modalidade ou regime',mode],['Etapa',p=>stageOf(p).nome],['Prioridade',p=>p.prioridade||'Não informada'],['Ano de início',p=>p.start?.slice(0,4)||'Sem data']];
 el.innerHTML=`<div class="hero61"><small>CENTRAL DE INTELIGÊNCIA DAS CONTRATAÇÕES</small><h1>Painéis de gestão</h1><p>Selecione uma barra, legenda ou indicador para filtrar todos os painéis.</p><button class="secondary" onclick="go('assistentes')">Consultas de IA →</button></div>
 <div class="row abas6">${panels.map((k,i)=>`<button class="secondary" aria-pressed="${page===i}" data-panel="${i}">${k}</button>`).join('')}</div>
 <div class="grid">${choices.map(([label,fn])=>`<label>${label}<select data-facet>${opt('','Todos')+groups(projects,fn).map(([k])=>{action(label+' · '+k,p=>fn(p)===k);return opt(actions.length-1,k)}).join('')}</select></label>`).join('')}</div>
 <div class="row abas6">${filters.map((f,i)=>`<button data-remove="${i}">${esc(f.label)} ×</button>`).join('')}<button class="secondary" data-clear>Limpar filtros</button></div>
 <div class="indicadores stats61">${kpi('Projetos no recorte',rows.length,()=>true)}${kpi('Prazos vencidos',rows.filter(late).length,late)}${kpi('Prioridade alta ou crítica',rows.filter(urgent).length,urgent)}${kpi('Estimativa PNCP · '+known.length+' de '+rows.length,known.length?br(sum(known)):'Sem dados',p=>value(p)!==null)}</div>
 <div class="charts61">${charts}</div><h2>Projetos do recorte · ${rows.length}</h2><button class="secondary" data-export>Exportar recorte em CSV</button>${rows.map(p=>`<button class="entrega" data-open="${esc(p.id)}"><span>${esc(p.name)}<small>${esc(p.number)} · ${esc(unit(p))}</small></span>${esc(stageOf(p).nome)} →</button>`).join('')||'<p>Nenhum projeto neste recorte.</p>'}`;
 el.onchange=e=>{if(e.target.matches('[data-facet]')&&e.target.value!==''){filters.push(actions[Number(e.target.value)]);management()}};
 el.onclick=e=>{
 const b=e.target.closest('button,[data-cut]');if(!b)return;
 if(b.hasAttribute('data-cut'))filters.push(actions[Number(b.dataset.cut)]);
 else if(b.hasAttribute('data-panel'))page=Number(b.dataset.panel);
 else if(b.hasAttribute('data-remove'))filters.splice(Number(b.dataset.remove),1);
 else if(b.hasAttribute('data-clear'))filters=[];
 else if(b.hasAttribute('data-export')){
 const data=[['Processo','Objeto','Etapa','Requisitante','Técnica','Localização','Prazo','Prioridade','Complexidade','Estimativa PNCP'],...rows.map(p=>[p.number,p.name,stageOf(p).nome,req(p),p.areaTecnica,unit(p),p.deadline,p.prioridade,p.complexidade,value(p)?.toFixed(2).replace('.',',')])];
 const csv=data.map(row=>row.map(v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(';')).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));link.download='carteira.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
 }else return;
 management();
 };
}
tabModes.inteligencia='inteligencia';
let signature='';
const fingerprint=p=>p?JSON.stringify([p.number,p.name,p.phase,p.etapa,p.regime,p.areaRequisitante,p.areaTecnica,p.risks,p.notes,p.market,p.external,p.mapaTramitacao,p.quotes,p.history,p.docs]):'';
const oldModule=moduleView,oldShow=show,oldLogout=logout,oldRender=render;
moduleView=function(mode){if(mode==='inteligencia')return management();$('extra').onclick=$('extra').onchange=null;return oldModule(mode)};
function sync(){
 const uid=user?.id||'';
 if(uid!==owner){
  owner=uid;filters=[];page=0;try{prefs=JSON.parse(localStorage.getItem(key()))||{custom:[],stars:[]}}catch{prefs={custom:[],stars:[]}}
  $('find61').value='';$('aibudget').textContent='';choose('');
 }else if(pid&&!project())choose('');
 else if(pid&&signature!==fingerprint(project())){choose(pid);$('status61').textContent='O projeto mudou. Selecione novamente os dados para a consulta.'}
 else{options();historyView()}
}
show=function(...args){
 $('ok61').checked=false;enable();sync();return oldShow(...args)
};
render=function(){oldRender();sync();if(!$('extra').hidden&&$('extra').querySelector('.stats61'))management()};
logout=async function(){await oldLogout();sync()};
sync();route();
})();
