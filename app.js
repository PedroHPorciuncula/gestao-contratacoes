const phases=['Planejamento','Pesquisa de mercado','Fase externa']; const tasks=[['DFD','PCA (quando aplicável)','ETP','Análise de riscos','TR ou projeto','Caderno de especificações','Aprovação da fase'],['Definir metodologia','Coletar fontes de preços','Analisar comparabilidade e discrepâncias','Memória de cálculo','Mapa comparativo','Validar estimativa'],['Edital','Publicação','Esclarecimentos e impugnações','Propostas','Julgamento','Habilitação','Recursos','Adjudicação','Homologação']];let projects=[];let active=null;const $=id=>document.getElementById(id);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});let client, user, queue=Promise.resolve(), failed=false, pending=0;function enqueue(action){pending++;$('sync').textContent='Salvando…';queue=queue.then(async()=>{try{const result=await action();if(result.error)throw result.error;if(!result.data?.length)throw Error('Nenhum registro confirmado');return true;}catch(e){failed=true;$('sync').textContent='Falha ao salvar: '+e.message;return false;}finally{pending--;if(!pending&&!failed)$('sync').textContent='Salvo na nuvem';}});return queue}function save(){if(!user||!active)return;const p=JSON.parse(JSON.stringify(active));const row={id:p.id,owner:user.id,title:p.name,process:p.number,category:p.kind,phase:phases[p.phase],progress:pct(p),deadline:p.deadline||null,data:p,modified:new Date().toISOString()};const confirmation=enqueue(()=>saveRow(row));render();return confirmation}function pct(p){let a=p.status.flat().filter(x=>x!=='na');return a.length?Math.round(a.filter(x=>x==='ok').length/a.length*100):0}function render(){marketProjects();let q=$('search').value.toLowerCase();$('metrics').innerHTML=[['Projetos',projects.length],...phases.map((s,i)=>[s,projects.filter(p=>p.phase===i).length])].map(([s,n])=>`<article><div class="muted">${s}</div><div class="metric">${n}</div></article>`).join('');$('projects').innerHTML=projects.filter(p=>(p.name+' '+p.number).toLowerCase().includes(q)).map(p=>`<article><strong>${esc(p.name)}</strong><p>${esc(p.number)} • ${phases[p.phase]} • ${esc(p.kind)}</p><progress max="100" value="${pct(p)}"></progress><p>${pct(p)}% das tarefas aplicáveis • Prazo: ${esc(p.deadline||'não definido')} ${p.deadline&&p.deadline<new Date().toLocaleDateString('sv-SE')&&pct(p)<100?' • Prazo vencido':''}</p><button onclick="openProject('${p.id}')">Abrir</button></article>`).join('')||'<p>Nenhum projeto encontrado.</p>'}function newProject(dados={}){let p={id:crypto.randomUUID(),name:'Novo projeto',number:'',kind:'Serviços',phase:0,deadline:'',notes:'',regime:'Lei 14.133/2021',status:tasks.map(t=>t.map(()=> 'todo')),quotes:[],history:[],...dados};projects.push(p);active=p;const gravacao=save();openProject(p.id);return gravacao}function change(k,v){active[k]=v;save()}function openProject(id){active=projects.find(p=>p.id===id);let p=active;$('editor').hidden=false;$('editor').innerHTML=`<div class="row"><button class="secondary" onclick="go('projetos')">← Voltar aos projetos</button><h2 style="margin:0 auto 0 4px">Ficha do projeto</h2><button data-pesquisar class="secondary" onclick="researchFor('${p.id}')">Pesquisar preços para este projeto</button></div><label data-bloco="dados">Objeto</label><input value="${esc(p.name)}" onchange="change('name',this.value)"><div class="grid"><div><label>Processo</label><input value="${esc(p.number)}" onchange="change('number',this.value)"></div><div><label>Tipo de objeto</label><select onchange="change('kind',this.value)">${['Serviços','Bens','Obras','Outros'].map(x=>`<option ${p.kind===x?'selected':''}>${x}</option>`)}</select></div><div><label>Fase atual</label><select onchange="change('phase',Number(this.value))">${phases.map((x,i)=>`<option value="${i}" ${p.phase===i?'selected':''}>${x}</option>`)}</select></div><div><label>Etapa (Kanban)</label><select id="etapasel" onchange="setEtapa(active.id,this.value)">${stageOptions(p)}</select></div><div><label>Prazo</label><input type="date" value="${esc(p.deadline)}" onchange="change('deadline',this.value)"></div></div><label>Regime jurídico / modalidade</label><input value="${esc(p.regime)}" onchange="change('regime',this.value)">${editarAreasProjeto(p)}${tasks.map((t,i)=>`<h2 data-bloco="tarefas">${phases[i]}</h2>${t.map((x,j)=>`<div class="task"><span>${x}</span><select style="width:145px" onchange="active.status[${i}][${j}]=this.value;save()">${[['todo','Pendente'],['doing','Em andamento'],['ok','Concluído'],['na','Não aplicável']].map(([v,l])=>`<option value="${v}" ${p.status[i][j]===v?'selected':''}>${l}</option>`)}</select></div>`).join('')}`).join('')}<h2 data-bloco="precos">Pesquisa de preços</h2><div class="grid"><input id="item" placeholder="Item / unidade"><input id="source" placeholder="Fonte / fornecedor"><input id="date" type="date"><input id="price" type="number" min="0" step="0.01" placeholder="Preço unitário"></div><button style="margin-top:8px" onclick="addQuote()">Adicionar cotação</button><div id="quotes"></div><label>Notas, referências e documentos (links)</label><textarea onchange="change('notes',this.value)">${esc(p.notes)}</textarea><h2 data-bloco="documentos">Documentos e controle de versões</h2><div class="grid"><input id="docname" placeholder="Nome do documento"><input id="docversion" placeholder="Versão"><input id="doclink" type="url" placeholder="Link HTTPS do documento"></div><button onclick="addDoc()">Registrar documento</button><div id="docs"></div><h3>Arquivos privados</h3><p class="muted">PDF, Word, Excel, PowerPoint, CSV, imagens e ZIP, até 50 MB por arquivo. Cada envio cria uma versão independente. O backup JSON não inclui os arquivos.</p><div class="grid"><input id="filename" placeholder="Nome do documento"><input id="fileversion" placeholder="Versão"><input id="privatefile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.zip"></div><button onclick="uploadPrivate(this)">Enviar arquivo privado</button><p id="filestatus" role="status"></p><div id="privatefiles"></div><h2 data-bloco="precos">Pesquisas oficiais salvas</h2><div id="researches"></div><h2 data-bloco="dados">Dados complementares</h2><label>Data de início</label><input type="date" value="${esc(p.start||'')}" onchange="change('start',this.value)"><label>Responsável</label><input value="${esc(p.responsible||'')}" onchange="change('responsible',this.value)"><label>Riscos e medidas de tratamento</label><textarea onchange="change('risks',this.value)">${esc(p.risks||'')}</textarea><label>Fornecedores, CCTs e composição de custos</label><textarea onchange="change('market',this.value)">${esc(p.market||'')}</textarea><label>Atos, decisões e prazos da fase externa</label><textarea onchange="change('external',this.value)">${esc(p.external||'')}</textarea><h2 data-bloco="assistente">Assistente de IA</h2><label>Tipo de análise</label><select id="projectaimode"><option>Revisão geral</option><option>Comparação ETP, TR e caderno</option><option>Pesquisa de preços e CCTs</option><option>Análise de riscos</option><option>Fase externa</option></select><label>Trechos documentais para análise (sem dados restritos)</label><textarea id="aitext"></textarea><p>Gere um contexto para análise no ChatGPT. Revise e retire informações sigilosas antes de enviar.</p><button onclick="ai()">Gerar solicitação de análise</button><textarea id="prompt" readonly placeholder="Solicitação gerada aqui"></textarea><div class="row"><button class="secondary" onclick="copyPrompt()">Copiar solicitação</button><a href="https://chatgpt.com/" target="_blank" rel="noopener">Abrir ChatGPT</a></div><h2 data-bloco="historico">Registro de atividades</h2><input id="event" placeholder="Registrar decisão ou atividade"><button onclick="addEvent()">Registrar</button><div id="history">${p.history.map(x=>`<p>${esc(x)}</p>`).join('')}</div><button data-bloco="dados" class="danger" onclick="removeProject()">Excluir projeto</button>`;quotes();showDocs();showResearches();listPrivate()}function addQuote(){let item=$('item').value.trim(),source=$('source').value.trim(),date=$('date').value,price=Number($('price').value);if(!item||!source||!date||!$('price').value||!Number.isFinite(price)||price<0)return alert('Preencha os campos corretamente.');active.quotes.push({item,source,date,price});save();quotes();$('price').value=''}function quotes(){let groups=Object.create(null);active.quotes.forEach(q=>(groups[q.item]??=[]).push(q.price));$('quotes').innerHTML='<div class="scroll"><table><tr><th>Item</th><th>Fonte</th><th>Data</th><th>Preço</th><th></th></tr>'+active.quotes.map((q,i)=>`<tr><td>${esc(q.item)}</td><td>${esc(q.source)}</td><td>${esc(q.date)}</td><td>${money(q.price)}</td><td><button class="secondary" onclick="active.quotes.splice(${i},1);save();quotes()">Remover</button></td></tr>`).join('')+'</table></div>'+Object.entries(groups).map(([k,a])=>{a.sort((x,y)=>x-y);let m=a.length>>1;return `<p>${esc(k)}: média ${money(a.reduce((s,v)=>s+v,0)/a.length)} • mediana ${money(a.length%2?a[m]:(a[m-1]+a[m])/2)} • ${a.length} fonte(s)</p>`}).join('')+'<p class="muted">Estatísticas descritivas, não representam automaticamente preço estimado válido.</p>'}function addEvent(){let v=$('event').value.trim();if(!v)return;active.history.push(new Date().toISOString()+' — '+v);save();$('history').innerHTML=active.history.map(x=>`<p>${esc(x)}</p>`).join('');$('event').value=''}function ai(){$('prompt').value='Tipo de análise: '+$('projectaimode').value+'\nTrechos: '+$('aitext').value+'\nAnalise este projeto de contratação pública. Identifique pendências, divergências, riscos, fundamentos normativos em fontes oficiais atualizadas e ações propostas. Não invente dados nem referências. Diferencie recomendações de obrigações. Dados: '+JSON.stringify(active,null,2)+'\nChecklist: '+JSON.stringify(tasks)}async function copyPrompt(){if(!$('prompt').value)ai();try{await navigator.clipboard.writeText($('prompt').value);alert('Copiado')}catch(e){$('prompt').select();alert('Selecione e copie manualmente.')}}function removeProject(){if(confirm('Excluir este projeto? Exclua antes os arquivos privados na seção de documentos; eles não são removidos automaticamente.')){const id=active.id;enqueue(()=>client.from('projects').delete().eq('id',id).eq('owner',user.id).select('id'));projects=projects.filter(p=>p!==active);active=null;render();go('projetos')}}function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(projects,null,2)],{type:'application/json'}));a.download='contratacoes-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}async function restore(el){try{let data=JSON.parse(await el.files[0].text());if(!Array.isArray(data)||!data.every(p=>p&&typeof p.id==='string'&&/^[a-z0-9-]+$/i.test(p.id)&&typeof p.name==='string'&&Number.isInteger(p.phase)&&p.phase>=0&&p.phase<3&&Array.isArray(p.status)&&p.status.length===3&&p.status.every((s,i)=>Array.isArray(s)&&s.length===tasks[i].length&&s.every(v=>['todo','doing','ok','na'].includes(v)))&&Array.isArray(p.quotes)&&p.quotes.every(q=>q&&typeof q.item==='string'&&Number.isFinite(q.price))&&Array.isArray(p.history)))throw Error();if(confirm('Importar projetos novos do backup, sem substituir os existentes?')){for(const p of data){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.id)||projects.some(x=>x.id===p.id))continue;projects.push(p);active=p;save()}active=null;$('editor').hidden=true;render()}}catch(e){alert('Backup inválido')}el.value=''}async function refresh(){if(!user)return;await queue;if(failed&&!confirm('Há alterações que não foram gravadas na nuvem. Se continuar, elas serão descartadas e os dados serão recarregados do servidor. Exporte um backup antes, se precisar. Continuar?'))return;const result=await client.from('projects').select('id,data,modified').eq('owner',user.id);if(result.error){$('sync').textContent=result.error.message;return}failed=false;for(const k in versions)delete versions[k];for(const r of result.data)versions[r.id]=r.modified;projects=result.data.map(r=>({...r.data,id:r.id}));active=null;$('editor').hidden=true;render();$('sync').textContent='Dados atualizados'}async function enter(session){user=session.user;$('login').hidden=true;$('app').hidden=false;await refresh()}async function logout(){await queue;if(failed){alert('Há alterações com falha. Exporte um backup antes de sair.');return}const r=await client.auth.signOut();if(r.error){alert(r.error.message);return}user=null;clearMarket();projects=[];active=null;$('geminiresult').textContent='';$('extra').innerHTML='';$('extra').hidden=true;$('editor').innerHTML='';$('editor').hidden=true;render();$('app').hidden=true;$('login').hidden=false}window.addEventListener('beforeunload',e=>{if(pending||failed){e.preventDefault();e.returnValue=''}});async function init(){try{client=supabase.createClient('https://upmktypmuogddwvw jowh.supabase.co'.replace(' ',''),'sb_publishable_GQrc0fYZ9J1hk-x-jhWB6g_oELat6ig');$('loginform').onsubmit=async e=>{e.preventDefault();$('loginmsg').textContent='Entrando…';const r=await client.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(r.error){$('loginmsg').textContent=r.error.message;return}$('loginmsg').textContent='';await enter(r.data.session)};const r=await client.auth.getSession();if(r.data.session)await enter(r.data.session)}catch(e){$('loginmsg').textContent='Falha de conexão: '+e.message}}
const camposAreasProjeto = [
  ['areaRequisitante', 'Área requisitante', 'Ex.: Coordenação de Logística'],
  ['areaTecnica', 'Área técnica', 'Ex.: Coordenação de Engenharia']
];
function nomeAreaProjeto(projeto, campo) {
  return typeof projeto?.[campo] === 'string' ? projeto[campo].trim() : '';
}
function editarAreasProjeto(projeto) {
  return `<div class="grid areas-projeto-campos">${camposAreasProjeto.map(([campo, rotulo, exemplo]) =>
    `<label>${rotulo}<input id="${campo}" maxlength="120" placeholder="${exemplo}"
      value="${esc(nomeAreaProjeto(projeto, campo))}" onchange="change('${campo}',this.value.trim())"></label>`
  ).join('')}</div>`;
}
function resumoAreasProjeto(projeto) {
  return `<dl class="areas-projeto">${camposAreasProjeto.map(([campo, rotulo]) =>
    `<div><dt>${rotulo}</dt><dd>${esc(nomeAreaProjeto(projeto, campo) || 'A definir')}</dd></div>`
  ).join('')}</dl>`;
}

function safeLink(v){try{let u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}}
function showDocs(){if(!$('docs'))return;$('docs').innerHTML=(active.docs||[]).map((d,i)=>`<p>${esc(d.name)} • ${esc(d.version)} • ${esc(d.date)} ${safeLink(d.link)?`<a href="${esc(safeLink(d.link))}" target="_blank" rel="noopener noreferrer">Abrir</a>`:''} <button class="secondary" onclick="active.docs.splice(${i},1);save();showDocs()">Remover</button></p>`).join('')}
function addDoc(){let name=$('docname').value.trim(),version=$('docversion').value.trim(),link=safeLink($('doclink').value);if(!name||!version||!link)return alert('Informe nome, versão e link HTTPS.');(active.docs??=[]).push({name,version,link,date:new Date().toLocaleDateString('pt-BR')});save();showDocs()}
function moduleView(mode){let el=$('extra');el.hidden=mode==='projects';if(mode==='projects')return;$('editor').hidden=true;let today=new Date().toLocaleDateString('sv-SE');let overdue=projects.filter(p=>p.deadline&&p.deadline<today&&pct(p)<100);let card=p=>`<article><strong>${esc(p.name)}</strong><p>${esc(p.number)} • ${pct(p)}%</p><button onclick="openProject('${p.id}')">Abrir</button></article>`;if(mode==='dashboard')el.innerHTML=`<h2>Indicadores e alertas</h2><p>Projetos com prazo vencido: <strong>${overdue.length}</strong></p>${overdue.map(card).join('')}<h3>Distribuição por fase</h3>${phases.map((x,i)=>{let n=projects.filter(p=>p.phase===i).length;return `<p>${x} • ${n}</p><div class="bar" style="width:${projects.length?n/projects.length*100:0}%"></div>`}).join('')}`;if(mode==='kanban')el.innerHTML='<h2>Kanban por fase</h2><div class="board">'+phases.map((x,i)=>`<div class="lane"><h3>${x}</h3>${projects.filter(p=>p.phase===i).map(card).join('')||'Sem projetos'}</div>`).join('')+'</div>';if(mode==='calendar')el.innerHTML='<h2>Agenda de vencimentos</h2>'+projects.filter(p=>p.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline)).map(p=>`<p class="pill">${esc(p.deadline)}</p>${card(p)}`).join('');if(mode==='timeline'){let dated=projects.filter(p=>p.start&&p.deadline&&p.start<=p.deadline);let min=Math.min(...dated.map(p=>Date.parse(p.start))),max=Math.max(...dated.map(p=>Date.parse(p.deadline)));let span=Math.max(86400000,max-min+86400000);el.innerHTML='<h2>Cronograma de Gantt</h2><p>Defina início e prazo na ficha do projeto.</p>'+dated.map(p=>`<p>${esc(p.name)} • ${esc(p.start)} a ${esc(p.deadline)}</p><div style="background:#eee;border-radius:5px"><div class="bar" style="margin-left:${(Date.parse(p.start)-min)/span*100}%;width:${(Date.parse(p.deadline)-Date.parse(p.start)+86400000)/span*100}%"></div></div>`).join('');}if(mode==='law')renderLegislacao(el);if(mode==='reports')el.innerHTML='<h2>Relatórios</h2><button onclick="csvReport()">Exportar CSV para Excel</button> <button onclick="print()">Imprimir / salvar PDF</button><div class="scroll"><table><tr><th>Objeto</th><th>Fase</th><th>Execução</th><th>Prazo</th></tr>'+projects.map(p=>`<tr><td>${esc(p.name)}</td><td>${phases[p.phase]}</td><td>${pct(p)}%</td><td>${esc(p.deadline)}</td></tr>`).join('')+'</table></div>'}
function csvReport(){let cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';let rows=[['Objeto','Processo','Fase','Execução (%)','Prazo'],...projects.map(p=>[p.name,p.number,phases[p.phase],pct(p),p.deadline])];let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='relatorio-contratacoes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
// 5.4: bloqueio otimista. Cada gravação confere a versão (coluna modified) carregada; se outra aba ou dispositivo gravou antes, nada é sobrescrito.
const versions=Object.create(null);
async function saveRow(row){let r;if(row.id in versions){let q=client.from('projects').update(row).eq('id',row.id).eq('owner',user.id);q=versions[row.id]==null?q.is('modified',null):q.eq('modified',versions[row.id]);r=await q.select('id,modified');if(!r.error&&!r.data?.length)throw Error('conflito. Este projeto foi alterado em outra aba ou dispositivo e suas últimas alterações NÃO foram gravadas. Exporte um backup e clique em "Atualizar dados".');}else{r=await client.from('projects').insert(row).select('id,modified');}if(!r.error&&r.data?.[0])versions[row.id]=r.data[0].modified;return r}
const bucket='contratacoes-docs';
function folder(p){return user.id+'/'+p.id}
async function listPrivate(){const p=active, el=$('privatefiles');if(!p||!el)return;const path=folder(p);const r=await client.storage.from(bucket).list(path,{limit:100,sortBy:{column:'created_at',order:'desc'}});if(active!==p||$('privatefiles')!==el)return;if(r.error){el.textContent=r.error.message;return}el.replaceChildren();for(const f of r.data){if(!f.id)continue;const row=document.createElement('p');const parts=f.name.split('__');row.textContent=(parts.slice(2).join('__')||f.name)+' • '+(parts[1]||'')+' ';for(const [label,fn] of [['Baixar',async()=>{const x=await client.storage.from(bucket).download(path+'/'+f.name);if(x.error)return alert(x.error.message);const a=document.createElement('a');a.href=URL.createObjectURL(x.data);a.download=parts.slice(2).join('__')||f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}],['Excluir',async()=>{if(!confirm('Excluir este arquivo definitivamente?'))return;const x=await client.storage.from(bucket).remove([path+'/'+f.name]);if(x.error)return alert(x.error.message);listPrivate()}]]){const b=document.createElement('button');b.className='secondary';b.textContent=label;b.onclick=fn;row.append(b)}el.append(row)}if(!el.children.length)el.textContent='Nenhum arquivo enviado.'}
async function uploadPrivate(button){const p=active, f=$('privatefile').files[0], status=$('filestatus');if(!p||!f)return alert('Selecione um arquivo.');const version=$('fileversion').value.trim();if(!version)return alert('Informe a versão.');const ext=f.name.split('.').pop().toLowerCase();const types={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',csv:'text/csv',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',zip:'application/zip'};if(!types[ext]||f.size>52428800||!f.size)return alert('Arquivo inválido ou superior a 50 MB.');const clean=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9. -]/g,'-').slice(0,100);const name=clean($('filename').value.trim()||f.name.replace(/\.[^.]+$/,''))+'.'+ext;const path=folder(p)+'/'+crypto.randomUUID()+'__'+clean(version)+'__'+name;button.disabled=true;status.textContent='Enviando…';try{await queue;if(failed)throw Error('Resolva a falha de salvamento do projeto antes de enviar.');const r=await client.storage.from(bucket).upload(path,f,{contentType:types[ext],upsert:false});if(r.error)throw r.error;status.textContent='Arquivo enviado.';if(active===p)await listPrivate()}catch(e){status.textContent='Falha: '+e.message}finally{button.disabled=false}}
async function testGemini(button){
 const output=$('geminiresult'), uid=user?.id;
 if(!uid||button.disabled)return;
 const mensagem=$('aimessage').value.trim(), agente=$('aiagent').value, modo=$('aimode').value;
 if(!mensagem){output.textContent='Digite uma consulta.';return;}
 button.disabled=true;output.textContent='Verificando sessão…';
 try{
  const {data,error}=await client.auth.getSession();
  if(error||!data.session||data.session.user.id!==uid)throw Error('Sessão indisponível. Entre novamente.');
  if(user?.id!==uid)return;
  output.textContent='Consultando Gemini…';
  const r=await client.functions.invoke('gemini-assistente',{
   headers:{Authorization:'Bearer '+data.session.access_token},
   body:{mensagem,agente,modo}
  });
  if(user?.id!==uid)return;
  if(r.error){let detail='';try{const ctx=r.error.context;if(ctx instanceof Response){const body=await ctx.json();detail='HTTP '+ctx.status+' — '+String(body.erro||'Falha na função')+(body.codigo?' (Gemini '+body.codigo+')':'');}}catch{}throw Error(detail||r.error.message);}
  const d=r.data;if(!d||typeof d.resposta!=='string')throw Error('Resposta inesperada.');
  output.textContent='Modelo: '+d.modelo+'\n\n'+d.resposta+'\n\nCusto estimado: '+(typeof d.custo_estimado_usd==='number'?'US$ '+d.custo_estimado_usd.toFixed(6):'Não informado')+'\nTokens: '+(d.consumo?.totalTokenCount??'Não informado');
 }catch(e){if(user?.id===uid)output.textContent='Falha: '+e.message;}finally{button.disabled=false;if(user?.id===uid)aiBudget();}
}
async function aiBudget(){
 const uid=user?.id, out=$('aibudget');if(!uid)return;
 out.textContent='Consultando orçamento…';
 try{
 const now=new Date(), start=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)).toISOString();
 const {data:cfg,error:e}=await client.from('ai_settings').select('monthly_limit_usd,enabled').eq('user_id',uid).single();if(e)throw e;
 let total=0, offset=0;
 while(true){const {data,error}=await client.from('ai_usage').select('id,cost_usd').eq('user_id',uid).gte('created_at',start).order('id').range(offset,offset+499);if(error)throw error;for(const row of data)total+=Number(row.cost_usd);if(data.length<500)break;offset+=500;}
 if(user?.id===uid)out.textContent='Orçamento interno: US$ '+Number(cfg.monthly_limit_usd).toFixed(2)+' | Consumo e reservas: US$ '+total.toFixed(6)+' | Saldo estimado: US$ '+Math.max(0,Number(cfg.monthly_limit_usd)-total).toFixed(6)+(cfg.enabled?'':' | IA desativada')+' (mês UTC)';
 }catch{if(user?.id===uid)out.textContent='Não foi possível consultar o orçamento.';}
}
let marketState=null, marketRun=0, marketSaving=false;
const priceTypes=['material','servico'];
const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const numbr=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
function clearMarket(){marketRun++;marketState=null;for(const id of ['marketstatus','marketsource','marketresults','marketraw','marketstats'])$(id).textContent='';$('marketanalysis').hidden=true;$('marketexport').disabled=true;$('marketsave').disabled=true;$('marketsavestatus').textContent='';}
function marketUnit(r) {
  const [fornecimento, medida, siglaFornecimento, siglaMedida] =
    [r.nomeUnidadeFornecimento, r.nomeUnidadeMedida, r.siglaUnidadeFornecimento, r.siglaUnidadeMedida].map(s => String(s ?? '').trim());
  const unidade = fornecimento || medida || siglaFornecimento || siglaMedida;
  if (!unidade) return '';
  return [unidade, fornecimento && medida, r.capacidadeUnidadeFornecimento > 0 && String(r.capacidadeUnidadeFornecimento)].filter(Boolean).join(' / ');
}
function marketItemUnit(it) {
  return marketUnit(it.row) || (it.referenciaUnidade ? it.unidadeManual : '') || '';
}
function marketValidPrice(it) {
  const preco = marketNumber(it.row.precoUnitario);
  return Number.isFinite(preco) && preco > 0;
}
function marketUnitOptions() {
  const select = $('marketunit');
  const selected = select.value;
  const units = new Map();
  for (const it of marketState.items) {
    const unit = marketItemUnit(it);
    if (unit) units.set(marketNorm(unit), unit);
  }
  select.replaceChildren(new Option('Todas', ''));
  for (const [key, unit] of [...units].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))) {
    select.add(new Option(unit, key));
  }
  if (units.has(selected)) select.value = selected;
}
function marketNumber(v){return v===null||v===undefined||v===''?NaN:Number(v);}
function marketDate(r){return typeof r.dataResultado==='string'?r.dataResultado.slice(0,10):'';}
function marketNorm(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();}
function marketStats(values){if(!values.length)return null;const a=[...values].sort((x,y)=>x-y),n=a.length,mean=a.reduce((s,v)=>s+v,0)/n,median=n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2,sd=n>1?Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):null;return {n,mean,median,min:a[0],max:a[n-1],sd,cv:sd===null||mean===0?null:100*sd/mean};}
function marketEligible(){if(!marketState)return [];const start=$('marketstart').value,end=$('marketend').value,org=marketNorm($('marketorg').value),uasg=$('marketuasg').value.trim(),unit=$('marketunit').value,qmin=marketNumber($('marketqmin').value),qmax=marketNumber($('marketqmax').value);if((start&&end&&start>end)||(Number.isFinite(qmin)&&Number.isFinite(qmax)&&qmin>qmax))return [];return marketState.items.filter(it=>{const r=it.row,date=marketDate(r),q=marketNumber(r.quantidade);return (!marketState.uf||marketNorm(r.estado)===marketState.uf)&&(!start||(date&&date>=start))&&(!end||(date&&date<=end))&&(!org||marketNorm(r.nomeOrgao).includes(org)||String(r.codigoOrgao??'')===org)&&(!uasg||String(r.codigoUasg??'')===uasg)&&(!unit||marketNorm(marketItemUnit(it))===unit)&&(!Number.isFinite(qmin)||(Number.isFinite(q)&&q>=qmin))&&(!Number.isFinite(qmax)||(Number.isFinite(q)&&q<=qmax));});}
function marketCanInclude(it) { return marketValidPrice(it) && !!marketItemUnit(it); }
function marketSummary(){if(!marketState)return;const items=marketEligible(),chosen=items.filter(it=>it.status==='incluir'&&marketCanInclude(it)),units=new Set(chosen.map(it=>marketNorm(marketItemUnit(it)))),missing=items.filter(it=>it.status==='excluir'&&!it.reason.trim()),pending=items.filter(it=>it.status==='pendente');let text='Carregados: '+marketState.items.length+' | Após filtros: '+items.length+' | Incluídos: '+chosen.length+' | Excluídos: '+items.filter(it=>it.status==='excluir').length+' | Pendentes: '+pending.length+'. ';let stats=null;if(units.size>1)text+='Há preços incluídos em unidades diferentes. Use o filtro Unidade para calcular e salvar uma unidade por vez. ';else if(chosen.length){stats=marketStats(chosen.map(it=>marketNumber(it.row.precoUnitario)));text+='Unidade: '+marketItemUnit(chosen[0])+'. Média: '+brl.format(stats.mean)+' | Mediana: '+brl.format(stats.median)+' | Mínimo: '+brl.format(stats.min)+' | Máximo: '+brl.format(stats.max)+' | Desvio padrão amostral: '+(stats.sd===null?'não aplicável':brl.format(stats.sd))+' | CV: '+(stats.cv===null?'não aplicável':numbr.format(stats.cv)+'%')+'. ';}else text+='Selecione os registros comparáveis para calcular. ';if(chosen.length&&chosen.length<3)text+='Atenção: menos de 3 preços incluídos. A IN SEGES/ME 65/2021 exige, como regra, no mínimo 3 preços; justifique nos autos se não for possível. ';const flagged=items.filter(it=>marketFlag(it,items)).length;if(flagged)text+=flagged+' registro(s) sinalizado(s) como possivelmente discrepante(s): analise antes de decidir. ';if(missing.length)text+='Justifique cada exclusão antes de exportar ou salvar. ';if(pending.length)text+=pending.length+' registro(s) pendente(s): não entram no cálculo e saem no Excel como pendentes. ';if(!chosen.length)text+='Para exportar ou salvar no projeto, marque ao menos um registro como Incluir. ';$('marketstats').textContent=text;$('marketexport').disabled=!stats||!!missing.length;$('marketsave').disabled=marketSaving||$('marketexport').disabled;return {items,chosen,stats};}
function marketSourceLink(cell, it) {
  if (!it?.pncp || cell.querySelector('[data-market-pncp]')) return;
  const link = document.createElement('a');
  link.href = it.pncp;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'PNCP';
  link.dataset.marketPncp = '';
  link.style.display = 'block';
  cell.append(link);
}

function marketRender() {
  if (!marketState) return;
  const items = marketEligible();
  const root = $('marketresults');
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const name of ['Decisão', 'Justificativa de exclusão', 'Data do resultado', 'Órgão / UASG / UF', 'Descrição detalhada', 'Unidade', 'Quantidade', 'Preço unitário', 'Fornecedor', 'Fonte']) {
    const th = document.createElement('th');
    th.textContent = name;
    head.append(th);
  }
  const indexes = new Map(marketState.items.map((item, index) => [item, index]));
  const body = table.createTBody();
  for (const it of items) {
    const r = it.row, tr = body.insertRow();
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Decisão sobre o preço');
    for (const [v, t] of [['pendente', 'Pendente'], ['incluir', 'Incluir'], ['excluir', 'Excluir']]) {
      select.add(new Option(t, v));
    }
    const incluir = select.options[1];
    const aviso = document.createElement('small');
    aviso.className = 'market-unit-note';
    const reason = document.createElement('textarea');
    reason.rows = 2;
    reason.style.minHeight = '45px';
    reason.style.minWidth = '160px';
    reason.maxLength = 1000;
    reason.value = it.reason;
    reason.placeholder = 'Motivo da exclusão';
    reason.setAttribute('aria-label', 'Justificativa de exclusão');

    const atualizarDecisao = () => {
      incluir.disabled = !marketCanInclude(it);
      if (incluir.disabled && it.status === 'incluir') it.status = 'pendente';
      select.value = it.status;
      reason.disabled = it.status !== 'excluir';
      aviso.textContent = incluir.disabled
        ? (marketValidPrice(it) ? 'Confirme a unidade e indique a fonte para incluir.' : 'Preço unitário ausente ou inválido.')
        : '';
    };
    atualizarDecisao();
    select.onchange = () => { it.status = select.value; atualizarDecisao(); marketSummary(); };
    reason.oninput = () => { it.reason = reason.value; marketSummary(); };
    tr.insertCell().append(select, aviso);
    tr.insertCell().append(reason);
    for (const v of [marketDate(r), [r.nomeOrgao, r.codigoUasg, r.estado].filter(Boolean).join(' / '), '',
      marketUnit(r) || 'Unidade ausente na API', r.quantidade,
      Number.isFinite(marketNumber(r.precoUnitario)) ? brl.format(marketNumber(r.precoUnitario)) : 'Não informado', r.nomeFornecedor]) {
      const td = tr.insertCell();
      td.textContent = String(v ?? '');
      td.style.verticalAlign = 'top';
    }
    if (!marketUnit(r) && marketValidPrice(it)) {
      const cell = tr.cells[5];
      const fields = [
        ['unidadeManual', 'Unidade confirmada', 'Ex.: POSTO/MÊS', 120],
        ['referenciaUnidade', 'Fonte da unidade', 'Link, documento ou página', 400]
      ];
      const inputs = fields.map(([key, label, placeholder, limit]) => {
        const wrapper = document.createElement('label');
        wrapper.textContent = label;
        const input = document.createElement('input');
        input.value = it[key] || '';
        input.placeholder = placeholder;
        input.maxLength = limit;
        wrapper.append(input);
        cell.append(wrapper);
        return input;
      });
      cell.classList.add('market-unit-fields');
      for (const [index, input] of inputs.entries()) {
        input.oninput = () => {
          it[fields[index][0]] = input.value.trim();
          atualizarDecisao();
          marketUnitOptions();
          marketSummary();
        };
      }
    }
    const fl = marketFlag(it, items);
    if (fl) {
      const badge = document.createElement('div');
      badge.textContent = '⚠ Possível discrepante (' + (fl > 0 ? '+' : '') + numbr.format(Math.round(fl * 10) / 10) + '% da mediana)';
      badge.className = 'propwarn';
      tr.cells[7].append(badge);
      tr.style.background = '#fff6f0';
    }
    const desc = tr.cells[4];
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = String(r.descricaoDetalhadaItem || r.objetoCompra || r.descricaoItem || 'Sem descrição').slice(0, 150);
    const full = document.createElement('div');
    full.textContent = [r.descricaoItem, r.descricaoDetalhadaItem, r.objetoCompra].filter(Boolean).join('\n\n');
    full.style.whiteSpace = 'pre-wrap';
    details.append(summary, full);
    desc.append(details);
    desc.style.minWidth = '260px';
    const link = document.createElement('a');
    link.href = it.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Página ' + it.page;
    const fonte = tr.insertCell();
    fonte.dataset.marketSource = indexes.get(it);
    fonte.append(link);
    marketSourceLink(fonte, it);
  }
  root.replaceChildren(table);
  marketSummary();
}
function marketCatalog(rows){const cols=[...new Set(rows.flatMap(x=>Object.keys(x)))];$('marketresults').innerHTML='<table><thead><tr>'+cols.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(x=>'<tr>'+cols.map(k=>'<td>'+esc(x[k]&&typeof x[k]==='object'?JSON.stringify(x[k]):x[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';}
async function marketCall(body){const r=await client.functions.invoke('pesquisa-mercado',{body});if(r.error){let msg=r.error.message;try{const c=r.error.context;if(c instanceof Response){const d=await c.json();msg='HTTP '+c.status+' '+(d.erro||msg)+(d.codigoHttp?' | Compras.gov.br: '+d.codigoHttp:'');}}catch{}throw Error(msg);}if(!r.data?.sucesso)throw Error(r.data?.erro||'Resposta inesperada');return r.data;}
$('marketform').addEventListener('submit',async e=>{e.preventDefault();if(!user)return;const uid=user.id,btn=$('marketbutton');clearMarket();const run=marketRun,tipo=$('markettype').value,codigo=$('marketcode').value,descricao=$('marketdesc').value.trim(),estado=$('marketuf').value,isprice=priceTypes.includes(tipo),first=Number($('marketpage').value),count=Number($('marketcount').value),pages=isprice?Number($('marketpages').value):1;if(!codigo&&(tipo!=='catmat'||!descricao)){$('marketstatus').textContent='Informe um código ou, para CATMAT, uma descrição.';return;}if(!Number.isSafeInteger(first)||first<1||!Number.isSafeInteger(count)||count<10||count>100||!Number.isSafeInteger(pages)||pages<1||pages>5)return;btn.disabled=true;const responses=[],items=[];let total=null,totalPages=null,warning='';try{for(let i=0;i<pages;i++){const page=first+i;if(totalPages!==null&&page>totalPages)break;$('marketstatus').textContent='Consultando página '+page+'…';const body={tipo,pagina:page,quantidade:count};if(codigo)body.codigo=Number(codigo);if(tipo==='catmat'&&descricao)body.descricao=descricao;if(isprice&&estado)body.estado=estado;let d;try{d=await marketCall(body);}catch(err){if(!responses.length)throw err;warning='Consulta parcial: página '+page+' falhou ('+err.message+').';break;}if(user?.id!==uid||run!==marketRun)return;const raw=d.dados,rows=Array.isArray(raw)?raw:[raw?.resultado,raw?.resultados,raw?.data,raw?.items,raw?.content].find(Array.isArray);if(!rows)throw Error('Formato não reconhecido');const url=new URL(d.urlConsulta);if(url.origin!=='https://dadosabertos.compras.gov.br')throw Error('Fonte inesperada');responses.push(d);total=Number.isFinite(raw?.totalRegistros)?raw.totalRegistros:total;totalPages=Number.isFinite(raw?.totalPaginas)?raw.totalPaginas:totalPages;for(const row of rows)items.push({row,url:url.href,page,status:'pendente',reason:''});if(!rows.length||rows.length<count)break;}if(user?.id!==uid||run!==marketRun)return;$('marketraw').textContent=JSON.stringify(responses.length===1?responses[0]:responses,null,2);for(const [i,d] of responses.entries()){const a=document.createElement('a');a.href=d.urlConsulta;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Fonte oficial, página '+(first+i);a.style.marginRight='12px';$('marketsource').append(a);}$('marketstatus').textContent='Consulta em '+new Date().toLocaleString('pt-BR')+'. '+items.length+' registros carregados em '+responses.length+' página(s)'+(total===null?'':'; total informado pela API: '+total)+'. '+warning;if(isprice){marketState={items,uf:estado,tipo,codigo,first,count,total,totalPages,warning,consulted:new Date().toISOString(),sources:responses.map(d=>d.urlConsulta)}; $('marketunit').value='';marketUnitOptions();$('marketanalysis').hidden=false;marketRender();}else marketCatalog(items.map(it=>it.row));if(isprice)marketPncp(run);}catch(err){if(user?.id===uid&&run===marketRun)$('marketstatus').textContent='Falha: '+err.message;}finally{btn.disabled=false;}});
for(const id of ['marketstart','marketend','marketorg','marketuasg','marketunit','marketqmin','marketqmax','marketdev'])$(id).addEventListener('input',marketRender);
// Exportação XLSX sem dependência externa: ZIP sem compressão, XML de planilha e células textuais explícitas.
const marketXml=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function marketSheet(rows){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{let n=j+1,col='';while(n){n--;col=String.fromCharCode(65+n%26)+col;n=Math.floor(n/26);}const ref=col+(i+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+marketXml(String(v??'').slice(0,32767))+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';}
function marketZip(files){const enc=new TextEncoder(),parts=[],central=[];let off=0,cs=0;const bytes=(size)=>{const a=new Uint8Array(size);return [a,new DataView(a.buffer)];};function crc(a){let c=-1;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;}for(const [name,value] of Object.entries(files)){const n=enc.encode(name),d=enc.encode(value),check=crc(d),[h,v]=bytes(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,check,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);parts.push(h,n,d);const [c,w]=bytes(46);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint32(16,check,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,n.length,true);w.setUint32(42,off,true);central.push(c,n);cs+=c.length+n.length;off+=h.length+n.length+d.length;}const [e,v]=bytes(22);v.setUint32(0,0x06054b50,true);v.setUint16(8,Object.keys(files).length,true);v.setUint16(10,Object.keys(files).length,true);v.setUint32(12,cs,true);v.setUint32(16,off,true);return new Blob([...parts,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
function marketWorkbook(sheets){const names=Object.keys(sheets),files={};files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+names.map((n,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';files['_rels/.rels']='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';files['xl/workbook.xml']='<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,i)=>'<sheet name="'+marketXml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+names.map((n,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>';names.forEach((n,i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=marketSheet(sheets[n]));return marketZip(files);}
$('marketexport').onclick=()=>{const result=marketSummary();if(!result?.stats||$('marketexport').disabled)return;const {items,stats}=result,s=marketState,eligible=new Set(items);const overview=[['Pesquisa de preços - amostra selecionada'],['Fonte','Compras.gov.br'],['Data da consulta',s.consulted],['Tipo',s.tipo],['Código',s.codigo],['UF solicitada',s.uf||'Todas'],['Total informado pela API',s.total],['Registros carregados',s.items.length],['Registros após filtros',items.length],['Data inicial',$('marketstart').value],['Data final',$('marketend').value],['Órgão',$('marketorg').value],['UASG',$('marketuasg').value],['Quantidade mínima',$('marketqmin').value],['Quantidade máxima',$('marketqmax').value],['Unidade',marketItemUnit(result.chosen[0])],['Incluídos',stats.n],['Média (R$)',stats.mean],['Mediana (R$)',stats.median],['Mínimo (R$)',stats.min],['Máximo (R$)',stats.max],['Desvio padrão amostral (R$)',stats.sd],['CV (%)',stats.cv],['Limitação','Amostra de páginas carregadas; não representa necessariamente todo o período ou universo. Validação de comparabilidade obrigatória.'],['Aviso',s.warning],...s.sources.map(url=>['Fonte consultada',url])];const cols=['Situação','Justificativa','Data do resultado','Código','Descrição','Descrição detalhada','Objeto','Unidade','Quantidade','Preço unitário (R$)','Órgão','UASG','UF','Fornecedor','Identificação do fornecedor','ID do item','ID compra/item (quando textual)','Página','URL da fonte','Sinalizado como discrepante','Link PNCP da contratação','Referência da unidade conferida'];const rows=s.items.map(it=>{const r=it.row;return [eligible.has(it)?it.status:'Fora dos filtros',it.status==='excluir'?it.reason:'',marketDate(r),String(r.codigoItemCatalogo??''),r.descricaoItem,r.descricaoDetalhadaItem,r.objetoCompra,marketItemUnit(it),r.quantidade,r.precoUnitario,r.nomeOrgao,String(r.codigoUasg??''),r.estado,r.nomeFornecedor,String(r.niFornecedor??''),String(r.idItemCompra??''),typeof r.idCompraItem==='string'?r.idCompraItem:typeof r.idCompra==='string'?r.idCompra:'',it.page,it.url,eligible.has(it)&&marketFlag(it,items)?'Sim':'',it.pncp||'',it.referenciaUnidade||''];});const blob=marketWorkbook({'Resumo':overview,'Registros':[cols,...rows]});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='pesquisa-precos-'+s.codigo+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
init();
// 5.3: sinalização de discrepantes (apenas alerta; a decisão continua humana) e persistência da pesquisa no projeto.
function marketMedianOf(items){const v=items.filter(marketCanInclude).map(it=>marketNumber(it.row.precoUnitario));const s=marketStats(v);return s?s.median:null;}
function marketFlag(it,items){if(!marketCanInclude(it))return 0;const lim=marketNumber($('marketdev').value);if(!Number.isFinite(lim)||lim<=0)return 0;const unit=marketNorm(marketItemUnit(it));const med=marketMedianOf(items.filter(x=>marketNorm(marketItemUnit(x))===unit));if(!med)return 0;const d=(marketNumber(it.row.precoUnitario)-med)/med*100;return Math.abs(d)>lim?d:0;}
function marketProjects(){const sel=$('marketproject');if(!sel)return;const cur=sel.value;sel.replaceChildren(new Option('Selecione o projeto',''));for(const p of projects)sel.add(new Option((p.number?p.number+' • ':'')+p.name,p.id));if(projects.some(p=>p.id===cur))sel.value=cur;}
$('marketsave').onclick = async () => {
  const result = marketSummary(), status = $('marketsavestatus');
  if (marketSaving || !result?.stats || $('marketsave').disabled || !user) return;
  const p = projects.find(x => x.id === $('marketproject').value);
  if (!p) { status.textContent = 'Selecione o projeto de destino.'; return; }
  if (failed) { status.textContent = 'Há uma falha de salvamento. Confira a mensagem no topo antes de tentar novamente.'; return; }
  const s = marketState, { items, stats } = result, uid = user.id;
  const rec = {
    id: crypto.randomUUID(), salvoEm: new Date().toISOString(), consultadoEm: s.consulted, fonte: 'Compras.gov.br',
    tipo: s.tipo, codigo: String(s.codigo), uf: s.uf || '',
    filtros: {
      inicio: $('marketstart').value, fim: $('marketend').value, orgao: $('marketorg').value, uasg: $('marketuasg').value,
      qmin: $('marketqmin').value, qmax: $('marketqmax').value, limiteDesvio: $('marketdev').value
    },
    unidade: marketItemUnit(result.chosen[0]), estatisticas: stats, fontes: s.sources,
    itens: items.filter(it => it.status !== 'pendente').map(it => {
      const r = it.row;
      return {
        decisao: it.status, justificativa: it.status === 'excluir' ? it.reason : '', sinalizado: !!marketFlag(it, items),
        url: it.url, pncp: it.pncp || '', data: marketDate(r), orgao: String(r.nomeOrgao ?? ''), uasg: String(r.codigoUasg ?? ''),
        uf: String(r.estado ?? ''), nomeUasg: String(r.nomeUasg ?? ''),
        descricao: String(r.descricaoDetalhadaItem || r.objetoCompra || r.descricaoItem || '').slice(0, 2000),
        unidade: marketItemUnit(it), referenciaUnidade: it.referenciaUnidade || '', quantidade: marketNumber(r.quantidade),
        preco: marketNumber(r.precoUnitario), fornecedor: String(r.nomeFornecedor ?? ''),
        idItem: String(r.idItemCompra ?? ''), idCompra: String(r.idCompra ?? '')
      };
    })
  };
  marketSaving = true;
  $('marketsave').disabled = true;
  status.textContent = 'Salvando pesquisa…';
  (p.pesquisas ??= []).push(rec);
  const evento = new Date().toISOString() + ' · Pesquisa oficial de preços salva (código ' + rec.codigo + ', ' + stats.n + ' preço(s), mediana ' + brl.format(stats.median) + ')';
  (p.history ??= []).push(evento);
  const prev = active;
  active = p;
  const confirmado = save();
  active = prev;
  const sucesso = await confirmado;

  marketSaving = false;
  if (!sucesso) {
    p.pesquisas = p.pesquisas.filter(pesquisa => pesquisa !== rec);
    p.history = p.history.filter(item => item !== evento);
  }
  if (user?.id !== uid) return;
  if (marketState) marketSummary();
  if (s === marketState) {
    status.textContent = sucesso
      ? 'Pesquisa salva no projeto ' + p.name + '.'
      : 'O servidor não confirmou o salvamento. A pesquisa segue disponível nesta tela. Confira o aviso no topo.';
    if (sucesso) {
      const link = document.createElement('a');
      link.href = '#projeto/' + p.id;
      link.textContent = ' Abrir o projeto';
      status.append(link);
    }
  }
  if (active === p && !$('editor').hidden) {
    showResearches();
    $('history').innerHTML = p.history.map(x => `<p>${esc(x)}</p>`).join('');
  }
};
function showResearches(){const el=$('researches');if(!el||!active)return;const list=active.pesquisas||[];if(!list.length){el.innerHTML='<p class="muted">Nenhuma pesquisa salva. Use "Salvar no projeto" no módulo de pesquisa oficial de preços.</p>';return;}el.innerHTML=`<div class="row" style="margin-bottom:10px"><label for="dprjcrit" style="margin:0">Critério do valor estimado</label><select id="dprjcrit" style="width:auto"><option value="media">Média</option><option value="mediana">Mediana</option></select><button onclick="dprjExport(this)">Exportar mapa de preços (modelo DPRJ)</button></div><p class="muted">Cada pesquisa salva vira um item do mapa. Preencha nº do item, lote, quantidade e descrição abaixo.</p>`+list.map((r,i)=>{const mp=r.mapa||{};const st=r.estatisticas||{};const inc=(r.itens||[]).filter(x=>x.decisao==='incluir'),exc=(r.itens||[]).filter(x=>x.decisao==='excluir');return `<article style="padding:12px"><strong>Código ${esc(r.codigo)} • ${esc(r.unidade)}</strong><p class="muted">Consulta em ${esc(new Date(r.consultadoEm).toLocaleString('pt-BR'))} • ${esc(r.fonte)}${r.uf?' • UF '+esc(r.uf):''}</p><p>${st.n} preço(s) • Média ${brl.format(st.mean)} • Mediana ${brl.format(st.median)} • Mín. ${brl.format(st.min)} • Máx. ${brl.format(st.max)}${st.cv==null?'':' • CV '+numbr.format(st.cv)+'%'}</p>${st.n<3?'<p style="color:#9c3434">Menos de 3 preços: registre a justificativa nos autos.</p>':''}<details><summary>Ver registros (${inc.length} incluídos, ${exc.length} excluídos)</summary><div class="scroll"><table><tr><th>Decisão</th><th>Justificativa</th><th>Data</th><th>Órgão / UASG</th><th>Descrição</th><th>Unidade</th><th>Qtd.</th><th>Preço</th><th>Fornecedor</th><th>Contratação</th></tr>${(r.itens||[]).map(x=>`<tr><td>${x.decisao==='incluir'?'Incluído':'Excluído'}${x.sinalizado?' ⚠':''}</td><td>${esc(x.justificativa)}</td><td>${esc(x.data)}</td><td>${esc(x.orgao)} / ${esc(x.uasg)}</td><td>${esc(String(x.descricao).slice(0,160))}</td><td>${esc(x.unidade)}${x.referenciaUnidade?`<br><small>Fonte da unidade: ${esc(x.referenciaUnidade)}</small>`:''}</td><td>${esc(x.quantidade)}</td><td>${Number.isFinite(x.preco)?brl.format(x.preco):''}</td><td>${esc(x.fornecedor)}</td><td>${safeLink(x.pncp)?`<a href="${esc(safeLink(x.pncp))}" target="_blank" rel="noopener noreferrer">PNCP</a>`:''}</td></tr>`).join('')}</table></div></details><div class="grid" style="margin-top:8px"><div><label>Item nº</label><input value="${esc(mp.item??i+1)}" onchange="setMapa(${i},'item',this.value)"></div><div><label>Lote</label><input value="${esc(mp.lote??'01')}" onchange="setMapa(${i},'lote',this.value)"></div><div><label>Quantidade</label><input type="number" min="0" step="any" value="${esc(mp.qtd??'')}" onchange="setMapa(${i},'qtd',this.value)"></div></div><label>Descrição do item no mapa</label><textarea style="min-height:60px" onchange="setMapa(${i},'desc',this.value)">${esc(mp.desc??'')}</textarea><button class="secondary" onclick="removeResearch(${i})">Remover pesquisa</button></article>`}).join('');}
function removeResearch(i){if(!active?.pesquisas?.[i])return;if(!confirm('Remover esta pesquisa salva do projeto?'))return;const r=active.pesquisas.splice(i,1)[0];active.history.push(new Date().toISOString()+' — Pesquisa oficial removida (código '+r.codigo+')');save();showResearches();$('history').innerHTML=active.history.map(x=>`<p>${esc(x)}</p>`).join('');}
// 5.4: links do PNCP. A função pesquisa-mercado converte o idCompra do Compras.gov.br no endereço do edital no PNCP (Lei 14.133).
async function marketPncp(run){const s=marketState;if(!s)return;const ids=[...new Set(s.items.map(it=>String(it.row.idCompra??'')).filter(x=>/^\d{10,30}$/.test(x)))];if(!ids.length)return;const map={};try{for(let i=0;i<ids.length;i+=60){const d=await marketCall({tipo:'pncp',ids:ids.slice(i,i+60)});Object.assign(map,d.links||{});if(run!==marketRun)return;}}catch(e){if(run===marketRun)$('marketstatus').textContent+=' Links do PNCP indisponíveis no momento.';return;}if(run!==marketRun||marketState!==s)return;let n=0;for(const it of s.items){const l=map[String(it.row.idCompra??'')];if(l&&/^https:\/\/pncp\.gov\.br\//.test(l)){it.pncp=l;n++;}}$('marketstatus').textContent+=' Links do PNCP encontrados para '+n+' de '+s.items.length+' registros (compras anteriores à Lei 14.133 podem não ter).';for(const cell of $('marketresults').querySelectorAll('[data-market-source]'))marketSourceLink(cell,s.items[Number(cell.dataset.marketSource)]);}
// 5.4: mapa de preços no modelo da DPRJ (itens nas linhas, contratações nas colunas, média, mediana, desvio padrão populacional e CV sobre a mediana).
function setMapa(i,k,v){const r=active?.pesquisas?.[i];if(!r)return;(r.mapa??={})[k]=v;save();}
let excelLib=null;
function loadExcel(){if(window.ExcelJS)return Promise.resolve(window.ExcelJS);return excelLib??=new Promise((ok,err)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';s.onload=()=>ok(window.ExcelJS);s.onerror=()=>{excelLib=null;err(Error('não foi possível carregar o gerador de Excel'))};document.head.append(s);});}
function dprjCol(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
function dprjTitle(s){return String(s||'').toLowerCase().replace(/(^|[\s\-\/(.])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());}
const dprjMod={'05':'P.E','06':'D.E','07':'Inex.','04':'Conc.','03':'Conc.','02':'T.P','01':'Convite','20':'Conc.','22':'Cred.','33':'Pré-qual.','44':'D.E'};
const dprjRegion={RJ:0,ES:1,MG:1,SP:1,PR:2,SC:2,RS:2,DF:3,GO:3,MT:3,MS:3,AL:4,BA:4,CE:4,MA:4,PB:4,PE:4,PI:4,RN:4,SE:4,AC:5,AM:5,AP:5,PA:5,RO:5,RR:5,TO:5};
function dprjSource(x){const id=String(x.idCompra||'');let label;if(/^\d{17}$/.test(id))label=(dprjMod[id.slice(6,8)]||'Compra')+' '+id.slice(8,13)+'/'+id.slice(13,17)+' ';else label='';label+=dprjTitle(x.nomeUasg||x.orgao).slice(0,40)+' ('+(x.uf||'-')+')';return {id:id||('sem-id:'+x.orgao+':'+x.uasg+':'+x.data),label,uf:x.uf||'',nome:x.nomeUasg||x.orgao||''};}
async function dprjExport(btn){const p=active;if(!p?.pesquisas?.length)return;btn.disabled=true;const old=btn.textContent;btn.textContent='Gerando…';try{const Excel=await loadExcel();const crit=$('dprjcrit').value;
 const rows=p.pesquisas.map((r,i)=>({r,i,mp:r.mapa||{}})).sort((a,b)=>(Number(a.mp.item??a.i+1)||0)-(Number(b.mp.item??b.i+1)||0));
 const cols=new Map();const cell=rows.map(()=>new Map());
 rows.forEach((row,k)=>{const seen={};for(const x of row.r.itens||[]){if(x.decisao!=='incluir'||!Number.isFinite(x.preco))continue;const s=dprjSource(x);const n=(seen[s.id]=(seen[s.id]||0)+1);const key=s.id+'#'+n;if(!cols.has(key))cols.set(key,{...s,label:s.label+(n>1?' ['+n+']':'')});cell[k].set(key,x.preco);}});
 const keys=[...cols.keys()].sort((a,b)=>{const A=cols.get(a),B=cols.get(b);return (dprjRegion[A.uf]??9)-(dprjRegion[B.uf]??9)||A.uf.localeCompare(B.uf)||A.nome.localeCompare(B.nome)||a.localeCompare(b);});
 const nS=keys.length,first=5,lastS=first+nS-1,cM=lastS+1,cMT=cM+1,cMd=cM+2,cMdT=cM+3,cDP=cM+4,cCV=cM+5,L=dprjCol;
 const wb=new Excel.Workbook();wb.calcProperties.fullCalcOnLoad=true;const ws=wb.addWorksheet('Mapa de preços',{pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0},views:[{state:'frozen',xSplit:4,ySplit:5,zoomScale:85}]});
 const thin={style:'thin'},border={top:thin,left:thin,bottom:thin,right:thin},center={horizontal:'center',vertical:'middle',wrapText:true},money='"R$" #,##0.00';
 const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+c}});
 const put=(addr,v,o={})=>{const c=ws.getCell(addr);c.value=v;c.font={name:'Calibri',size:o.sz||8,bold:!!o.b};c.alignment=o.al||center;if(o.border!==false)c.border=border;if(o.fill)c.fill=fill(o.fill);if(o.fmt)c.numFmt=o.fmt;return c;};
 const lastCol=L(cCV),hdrEnd=L(cMdT);
 ws.mergeCells('A1:'+hdrEnd+'1');put('A1','PLANILHA DE ORÇAMENTOS',{sz:9,b:1,fill:'BFBFBF'});
 ws.mergeCells('A2:'+hdrEnd+'2');put('A2',p.number||'',{b:1});ws.mergeCells('A3:'+hdrEnd+'3');put('A3',p.name||'',{b:1});
 for(const [c,t] of [['A','I\nT\nE\nM'],['B','DESCRIÇÃO DOS ITENS'],['C','LOTE'],['D','QTD']]){ws.mergeCells(c+'4:'+c+'5');put(c+'4',t,{b:1,fill:'BFBFBF'});}
 keys.forEach((k,i)=>{put(L(first+i)+'4',cols.get(k).label,{sz:7,b:1,fill:'BFBFBF'});put(L(first+i)+'5','VALOR UNITÁRIO',{sz:6,b:1,fill:'BFBFBF'});});
 ws.mergeCells(L(cM)+'4:'+L(cMT)+'4');put(L(cM)+'4','MÉDIA',{b:1,fill:'999999'});ws.mergeCells(L(cMd)+'4:'+L(cMdT)+'4');put(L(cMd)+'4','MEDIANA',{b:1,fill:'999999'});
 put(L(cDP)+'4','DESVIO PADRÃO',{b:1,fill:'999999'});put(L(cCV)+'4','CV',{b:1,fill:'999999'});
 for(const [c,t] of [[cM,'VALOR UNITÁRIO'],[cMT,'VALOR TOTAL'],[cMd,'VALOR UNITÁRIO'],[cMdT,'VALOR TOTAL'],[cDP,'x'],[cCV,'x']])put(L(c)+'5',t,{sz:6,b:1,fill:'999999'});
 const r0=6;rows.forEach((row,k)=>{const n=r0+k,rg=L(first)+n+':'+L(lastS)+n;const mp=row.mp;
  put('A'+n,String(mp.item??row.i+1).padStart(2,'0'));put('B'+n,mp.desc||('Código '+row.r.codigo+' – '+row.r.unidade),{sz:7});put('C'+n,String(mp.lote??'01'));const q=Number(mp.qtd);put('D'+n,Number.isFinite(q)&&mp.qtd!==''&&mp.qtd!=null?q:null);
  keys.forEach((key,i)=>{const v=cell[k].get(key);put(L(first+i)+n,v??'-',{fmt:money});});
  if(nS){put(L(cM)+n,{formula:'ROUND(AVERAGE('+rg+'),2)'},{fill:'999999',fmt:money});put(L(cMT)+n,{formula:L(cM)+n+'*D'+n},{fill:'999999',fmt:money});put(L(cMd)+n,{formula:'ROUND(MEDIAN('+rg+'),2)'},{fill:'999999',fmt:money});put(L(cMdT)+n,{formula:L(cMd)+n+'*D'+n},{fill:'999999',fmt:money});put(L(cDP)+n,{formula:'STDEVP('+rg+')'},{fmt:money});put(L(cCV)+n,{formula:'IF(COUNT('+rg+')>0,'+L(cDP)+n+'/'+L(cMd)+n+',"")'},{b:1,fmt:'0%'});}
  ws.getRow(n).height=92;});
 const lastR=r0+rows.length-1,lotes=[...new Set(rows.map(r=>String(r.mp.lote??'01')))];if(rows.length>1&&lotes.length===1)ws.mergeCells('C'+r0+':C'+lastR);
 const tR=lastR+1,lot=lotes.length===1?lotes[0]:'';put(L(cM)+tR,'TOTAL'+(lot?' – LOTE '+lot:''),{sz:7,b:1,fill:'808080'});put(L(cMT)+tR,{formula:'SUM('+L(cMT)+r0+':'+L(cMT)+lastR+')'},{b:1,fill:'808080',fmt:money});put(L(cMd)+tR,'TOTAL'+(lot?' – LOTE '+lot:''),{sz:7,b:1,fill:'808080'});put(L(cMdT)+tR,{formula:'SUM('+L(cMdT)+r0+':'+L(cMdT)+lastR+')'},{b:1,fill:'808080',fmt:money});
 const eR=tR+1;ws.mergeCells('A'+eR+':'+L(lastS>=first?lastS:4)+eR);put('A'+eR,'Valor total estimado'+(lot?' do lote '+lot:'')+' (critério adotado: '+(crit==='media'?'média':'mediana')+')',{b:1});put(L(cMT)+eR,{formula:(crit==='media'?L(cMT):L(cMdT))+tR},{b:1,fill:'808080',fmt:money});
 const notes=['Constam apenas os parâmetros válidos (registros marcados como "Incluir" na análise crítica). Os parâmetros excluídos e as justificativas estão na aba Registros.','Valores unitários nominais, sem reajuste. Desvio padrão populacional; CV = desvio padrão ÷ mediana, conforme o modelo da DPRJ.','Fonte: Compras.gov.br (Dados Abertos, pesquisa de preços). Links das contratações no PNCP na aba Registros, quando disponíveis.'];
 notes.forEach((t,i)=>{const n=eR+1+i;ws.mergeCells('A'+n+':'+lastCol+n);put('A'+n,t,{sz:7,al:{vertical:'top',wrapText:true},border:false});ws.getRow(n).height=22;});
 ws.getRow(4).height=88;ws.getColumn(1).width=4;ws.getColumn(2).width=42;ws.getColumn(3).width=5;ws.getColumn(4).width=6;for(let c=first;c<=lastS;c++)ws.getColumn(c).width=12;[13,14,13,14,12,6].forEach((w,i)=>ws.getColumn(cM+i).width=w);
 const reg=wb.addWorksheet('Registros');reg.addRow(['Item','Código','Decisão','Justificativa','Sinalizado','Data','Órgão','UASG','UF','Contratação','Descrição','Unidade','Quantidade','Preço unitário (R$)','Fornecedor','Link PNCP','Fonte Compras.gov.br','Referência da unidade conferida']);reg.getRow(1).font={bold:true};
 for(const row of rows)for(const x of row.r.itens||[])reg.addRow([String(row.mp.item??row.i+1),row.r.codigo,x.decisao==='incluir'?'Incluído':'Excluído',x.justificativa||'',x.sinalizado?'Sim':'',x.data,x.nomeUasg||x.orgao,x.uasg,x.uf,dprjSource(x).label,x.descricao,x.unidade,Number.isFinite(x.quantidade)?x.quantidade:'',Number.isFinite(x.preco)?x.preco:'',x.fornecedor,x.pncp||'',x.url||'',x.referenciaUnidade||'']);
 reg.getColumn(14).numFmt=money;reg.columns.forEach((c,i)=>c.width=[6,10,10,30,9,11,30,8,5,30,50,14,10,14,30,40,40,40][i]);
 const buf=await wb.xlsx.writeBuffer();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='mapa-de-precos-'+String(p.number||p.name||'projeto').replace(/[^\w.-]+/g,'-').slice(0,60)+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}catch(e){alert('Falha ao gerar o mapa: '+e.message)}finally{btn.disabled=false;btn.textContent=old;}}

// 5.5: navegação por abas, com os projetos no centro. O endereço (#projetos, #projeto/<id>, #pesquisa...) guarda a tela atual, então o botão Voltar do navegador funciona.
const tabModes={painel:'dashboard',kanban:'kanban',cronograma:'timeline',calendario:'calendar',legislacao:'law',relatorios:'reports'};
const _openProject=openProject,_refresh=refresh;
function show(view,id,push){if(view==='projeto'&&!projects.some(p=>p.id===id))view='projetos';if(!(view in tabModes||['projetos','projeto','pesquisa','assistentes'].includes(view)))view='projetos';
 const h=view==='projeto'?'#projeto/'+id:'#'+view;if(push&&location.hash!==h)history.pushState(null,'',h);
 $('view-projetos').hidden=view!=='projetos';$('marketpanel').hidden=view!=='pesquisa';$('pncppanel').hidden=view!=='pesquisa';$('geminitest').hidden=view!=='assistentes';$('extra').hidden=!(view in tabModes);
 if(view==='projeto')renderProject(id);else $('editor').hidden=true;
 if(view in tabModes)moduleView(tabModes[view]);
 const tab=view==='projeto'?'projetos':view;for(const a of document.querySelectorAll('#tabs a'))a.classList.toggle('on',a.dataset.tab===tab);
 window.scrollTo(0,0)}
function route(){const [view,id]=decodeURIComponent(location.hash.slice(1)).split('/');show(view||'painel',id,false)}
function go(view){show(view,null,true)}
openProject=function(id){show('projeto',id,true)};
refresh=async function(...a){const r=await _refresh(...a);route();return r};
// 5.5: Kanban em duas piscinas (fase interna; fase externa e contratação), com uma raia por etapa.
// Cada projeto guarda a etapa em p.etapa. Mover o cartão muda a etapa e ajusta a "Fase atual" (campo antigo, usado nas tarefas e relatórios).
const pools=[{nome:'Fase interna',raias:[['dod','DOD',0],['etp','ETP',0],['tr','TR / Mapa de riscos',0],['pesquisa','Pesquisa de mercado',1],['reserva','Reserva orçamentária',1],['minuta','Minuta de edital e contrato',1],['juridico','Análise jurídica',1],['publicacao','Publicação do edital',2]]},
 {nome:'Fase externa e contratação',raias:[['esclarecimento','Esclarecimento / Impugnação',2],['pregao','Pregão',2],['propostas','Análise das propostas',2],['habilitacao','Habilitação',2],['recurso','Recurso',2],['adjudicacao','Adjudicação',2],['homologacao','Homologação',2],['empenho','Empenho',2],['assinaturas','Coleta de assinaturas',2]]}];
const stages=pools.flatMap((pl,k)=>pl.raias.map(([key,nome,fase])=>({key,nome,fase,pool:k})));
const defaultStage=['dod','pesquisa','esclarecimento'];
function stageOf(p){const s=stages.find(x=>x.key===p.etapa);return s&&s.fase===p.phase?s:stages.find(x=>x.key===defaultStage[p.phase])||stages[0]}
function stageOptions(p){const cur=stageOf(p).key;return pools.map(pl=>`<optgroup label="${pl.nome}">${pl.raias.map(([k,n])=>`<option value="${k}" ${k===cur?'selected':''}>${n}</option>`).join('')}</optgroup>`).join('')}
const _moduleView=moduleView,_change=change;
moduleView=function(mode){if(mode==='kanban')kanban();else _moduleView(mode)};
change=function(k,v){_change(k,v);if(k==='phase'&&active){const sel=$('etapasel');if(sel&&!$('editor').hidden)sel.innerHTML=stageOptions(active)}};
function phaseInfo(p,i){const st=p.status[i]||[];const ap=st.map((v,j)=>[v,tasks[i][j]]).filter(([v])=>v!=='na');const ok=ap.filter(([v])=>v==='ok').length;return {ap:ap.length,ok,doing:ap.filter(([v])=>v==='doing').map(([,t])=>t),next:ap.find(([v])=>v==='todo')?.[1]}}
function kanbanCard(p){const i=p.phase,f=phaseInfo(p,i),cur=stageOf(p).key,today=new Date().toLocaleDateString('sv-SE');const late=p.deadline&&p.deadline<today&&pct(p)<100;const soon=!late&&p.deadline&&(Date.parse(p.deadline)-Date.parse(today))/86400000<=7&&pct(p)<100;const fp=f.ap?Math.round(f.ok/f.ap*100):0;const n=(p.pesquisas||[]).length;
 return `<article class="kcard" draggable="true" data-id="${esc(p.id)}" tabindex="0" aria-label="${esc(p.name)}"><div class="khead"><strong>${esc(p.name)}</strong>${p.deadline?`<span class="kdate ${late?'late':soon?'soon':''}">${late?'Vencido ':''}${esc(p.deadline.split('-').reverse().join('/'))}</span>`:''}</div><p class="muted">${esc(p.number||'Sem nº de processo')} • ${esc(p.kind)}</p>${resumoAreasProjeto(p)}<div class="kbar" title="Tarefas da fase ${phases[i]}"><div style="width:${fp}%"></div></div><p class="kline">${phases[i]}: ${f.ap?`${f.ok} de ${f.ap} tarefas`:'sem tarefas aplicáveis'} • Geral ${pct(p)}%</p>${f.doing.length?`<p class="kline">Em andamento: ${esc(f.doing.slice(0,2).join(', '))}${f.doing.length>2?' e mais '+(f.doing.length-2):''}</p>`:''}${f.next?`<p class="kline">Próxima: ${esc(f.next)}</p>`:f.ap?`<p class="kline kdone">✓ Tarefas da fase concluídas</p>`:''}${n?`<p class="kline">${n} pesquisa(s) de preços salva(s)</p>`:''}${p.pncpDados?`<p class="kline"><span class="kpncp">PNCP</span> ${esc(p.pncpDados.situacao)}</p>`:''}<div class="kfoot"><button class="secondary" onclick="openProject('${esc(p.id)}')">Abrir</button><select aria-label="Mover para a etapa" onchange="setEtapa('${esc(p.id)}',this.value)">${pools.map(pl=>`<optgroup label="${pl.nome}">${pl.raias.map(([k,nm])=>`<option value="${k}" ${k===cur?'selected':''}>${k===cur?'Etapa: ':'Mover para: '}${nm}</option>`).join('')}</optgroup>`).join('')}</select></div></article>`}
function kanban(moved){const el=$('extra');el.hidden=false;$('editor').hidden=true;const before=new Map([...el.querySelectorAll('.kcard')].map(c=>[c.dataset.id,c.getBoundingClientRect()]));
 el.innerHTML='<div class="row" style="justify-content:space-between"><h2 style="margin:0">Kanban do processo</h2><p class="muted" style="margin:0">Arraste o cartão para outra raia, ou use "Mover para", para mudar a etapa do projeto.</p></div>'+pools.map((pl,k)=>{const lanes=pl.raias.map(([key,nome])=>{const ps=projects.filter(p=>stageOf(p).key===key);return `<div class="lane" data-stage="${key}"><h3>${nome} <span class="kcount">${ps.length}</span></h3>${ps.map(kanbanCard).join('')||'<p class="muted kempty">Sem projetos</p>'}</div>`});const tot=projects.filter(p=>stageOf(p).pool===k).length;return `<section class="pool"><h3 class="poolh">${pl.nome} <span class="kcount">${tot}</span></h3><div class="board kboard" style="grid-template-columns:repeat(${pl.raias.length},minmax(230px,1fr))">${lanes.join('')}</div></section>`}).join('');
 for(const c of el.querySelectorAll('.kcard')){c.ondragstart=e=>{e.dataTransfer.setData('text/plain',c.dataset.id);e.dataTransfer.effectAllowed='move';c.classList.add('dragging')};c.ondragend=()=>c.classList.remove('dragging');c.ondblclick=()=>openProject(c.dataset.id);c.onkeydown=e=>{if(e.key==='Enter'&&e.target===c)openProject(c.dataset.id)}}
 for(const l of el.querySelectorAll('.lane')){l.ondragover=e=>{e.preventDefault();l.classList.add('over')};l.ondragleave=e=>{if(!l.contains(e.relatedTarget))l.classList.remove('over')};l.ondrop=e=>{e.preventDefault();l.classList.remove('over');setEtapa(e.dataTransfer.getData('text/plain'),l.dataset.stage)}}
 kanbanAnimate(el,before,moved)}
// Animação: cada cartão desliza da posição antiga para a nova (técnica FLIP); o cartão movido ganha um destaque.
function kanbanAnimate(el,before,moved){const still=matchMedia('(prefers-reduced-motion: reduce)').matches;const mc=moved&&el.querySelector('.kcard[data-id="'+moved+'"]');if(mc){mc.scrollIntoView({block:'nearest',inline:'center'});mc.classList.add('kmoved');setTimeout(()=>mc.classList.remove('kmoved'),1600)}if(still||!before.size)return;
 for(const c of el.querySelectorAll('.kcard')){const a=before.get(c.dataset.id);if(!a)continue;const b=c.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(Math.abs(dx)<1&&Math.abs(dy)<1)continue;const big=c.dataset.id===moved;c.animate([{transform:`translate(${dx}px,${dy}px)${big?' scale(1.04)':''}`,boxShadow:big?'0 12px 28px rgba(20,67,42,.28)':'none',zIndex:3},{transform:'none',zIndex:3}],{duration:big?650:400,easing:'cubic-bezier(.2,.8,.2,1)'})}}
function setEtapa(id,key){const p=projects.find(x=>x.id===id),s=stages.find(x=>x.key===key);if(!p||!s)return;const from=stageOf(p);if(from.key!==s.key||p.etapa!==s.key){p.etapa=s.key;let msg='Etapa alterada de '+from.nome+' para '+s.nome;if(p.phase!==s.fase){msg+=' (fase: '+phases[s.fase]+')';p.phase=s.fase}if(from.key!==s.key)(p.history??=[]).push(new Date().toISOString()+' — '+msg+' (Kanban)');const prev=active;active=p;save();active=prev}
 if(!$('extra').hidden&&$('extra').querySelector('.pool'))kanban(id);if(!$('editor').hidden&&active?.id===id)renderProject(id)}
// 5.6: integração com o PNCP (API pública, consultada direto do navegador). A contratação vinculada fica em p.pncp; o último retrato baixado, em p.pncpDados.
const PNCP='https://pncp.gov.br';
function renderProject(id){_openProject(id);pncpSection()}
function pncpParse(v){v=String(v||'').trim();let m=v.match(/(\d{14})\/(\d{4})\/(\d+)/);if(m)return {cnpj:m[1],ano:m[2],seq:String(Number(m[3]))};m=v.match(/(\d{14})-\d-0*(\d+)\/(\d{4})/);if(m)return {cnpj:m[1],ano:m[3],seq:String(Number(m[2]))};return null}
function pncpLink(r){return r?`${PNCP}/app/editais/${r.cnpj}/${r.ano}/${r.seq}`:''}
async function pncpJson(path){const r=await fetch(PNCP+path,{headers:{Accept:'application/json'}});if(r.status===204||r.status===404)return null;if(!r.ok)throw Error('PNCP respondeu '+r.status);const t=await r.text();return t?JSON.parse(t):null}
const fmtDate=v=>v?new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:String(v).includes('T')&&!/T00:00(:00)?$/.test(v)?'short':undefined}):'';
function pncpSuggest(d){if(!d)return null;const now=Date.now(),enc=d.encerramento&&Date.parse(d.encerramento),sit=(d.situacao||'').toLowerCase();if(/revogad|anulad|desert|fracassad|suspens/.test(sit))return null;if(d.atas?.length)return 'assinaturas';if(d.itens?.some(i=>i.resultado))return 'homologacao';if(enc&&now<enc)return 'esclarecimento';if(enc&&now>=enc)return 'propostas';return 'publicacao'}
function pncpSection(){const p=active,ed=$('editor');if(!p||ed.hidden)return;const anchor=ed.querySelector('input[onchange*="regime"]');if(!anchor)return;const old=$('pncpbox');if(old)old.remove();const box=document.createElement('div');box.id='pncpbox';anchor.insertAdjacentElement('afterend',box);
 const d=p.pncpDados,r=p.pncp,sug=pncpSuggest(d),sugSt=sug&&stages.find(s=>s.key===sug),cur=stageOf(p).key;
 if(!r){box.innerHTML=`<h3>Contratação no PNCP</h3><p class="muted">Vincule a contratação publicada no PNCP para trazer situação, datas, itens, resultados, documentos e atas para este projeto.</p><div class="row"><input id="pncpref" style="flex:1;min-width:240px" placeholder="Link do PNCP ou nº de controle (ex.: 42414284000102-1-000134/2026)"><button onclick="pncpLinkFromInput()">Vincular</button></div><details id="pncpsearchbox"><summary>Não sabe o número? Buscar no PNCP</summary><div class="row" style="margin-top:8px"><input id="pncpq" style="flex:1;min-width:220px" value="${esc(p.name==='Novo projeto'?'':p.name)}" placeholder="Objeto, órgão ou nº do edital"><select id="pncpuf" style="width:auto"><option value="">Todas as UFs</option>${['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(u=>`<option ${u==='RJ'?'selected':''}>${u}</option>`).join('')}</select><button class="secondary" onclick="pncpSearch(1)">Buscar</button></div><div id="pncpresults"></div></details><p id="pncpmsg" class="muted" role="status"></p>`;return}
 const itens=d?.itens||[],arq=d?.arquivos||[],atas=d?.atas||[];
 box.innerHTML=`<h3>Contratação no PNCP</h3><div class="row"><a href="${esc(pncpLink(r))}" target="_blank" rel="noopener noreferrer"><strong>${esc(d?.controle||pncpLink(r))}</strong></a><span class="grow" style="flex:1"></span><button class="secondary" onclick="pncpRefresh(this)">Atualizar do PNCP</button><button class="secondary" onclick="pncpUnlink()">Desvincular</button></div>${d?`<p class="muted">Dados de ${esc(fmtDate(d.atualizadoEm))}. Fonte: PNCP.</p>
 <div class="pncpgrid"><div><span class="muted">Situação</span><strong>${esc(d.situacao)}</strong></div><div><span class="muted">Modalidade</span><strong>${esc(d.modalidade)}${d.srp?' • SRP':''}</strong></div><div><span class="muted">Valor estimado</span><strong>${d.estimado!=null?money(d.estimado):'Sigiloso / não informado'}</strong></div><div><span class="muted">Valor homologado</span><strong>${d.homologado!=null&&d.homologado>0?money(d.homologado):'—'}</strong></div><div><span class="muted">Publicação no PNCP</span><strong>${esc(fmtDate(d.publicacao))}</strong></div><div><span class="muted">Propostas</span><strong>${esc(fmtDate(d.abertura))} a ${esc(fmtDate(d.encerramento))}</strong></div></div>
 <p><strong>Objeto:</strong> ${esc(d.objeto)}<br><span class="muted">${esc(d.orgao)}${d.unidade?' • '+esc(d.unidade):''}${d.processo?' • Processo '+esc(d.processo):''}</span></p>
 ${sugSt&&sug!==cur?`<p class="pncpsug">Pelo PNCP, a etapa provável é <strong>${esc(sugSt.nome)}</strong>. <button class="secondary" onclick="setEtapa('${esc(p.id)}','${sug}')">Mover para ${esc(sugSt.nome)}</button></p>`:''}
 <details><summary>Itens (${itens.length}${d.itensTotal>itens.length?' de '+d.itensTotal:''})</summary><div class="scroll"><table><tr><th>Item</th><th>Descrição</th><th>Qtd.</th><th>Unid.</th><th>Valor unit. estimado</th><th>Situação</th><th>Fornecedor</th><th>Valor unit. homologado</th></tr>${itens.map(i=>`<tr><td>${esc(i.n)}</td><td>${esc(i.descricao)}</td><td>${esc(i.qtd)}</td><td>${esc(i.unidade)}</td><td>${i.estimado!=null?money(i.estimado):''}</td><td>${esc(i.situacao)}</td><td>${esc(i.resultado?.fornecedor||'')}</td><td>${i.resultado?.valor!=null?money(i.resultado.valor):''}</td></tr>`).join('')}</table></div></details>
 <details><summary>Documentos (${arq.length})</summary>${arq.map(a=>`<p><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.tipo)}: ${esc(a.titulo)}</a> <span class="muted">${esc(fmtDate(a.data))}</span></p>`).join('')||'<p class="muted">Nenhum documento publicado.</p>'}</details>
 ${atas.length?`<details><summary>Atas de registro de preços (${atas.length})</summary>${atas.map(a=>`<p>Ata ${esc(a.numero)}/${esc(a.ano)} • vigência ${esc(fmtDate(a.inicio))} a ${esc(fmtDate(a.fim))}${a.cancelada?' • cancelada':''}</p>`).join('')}</details>`:''}`:'<p class="muted">Clique em "Atualizar do PNCP" para baixar os dados.</p>'}<p id="pncpmsg" class="muted" role="status"></p>`}
function pncpLinkFromInput(){const ref=pncpParse($('pncpref').value);if(!ref){$('pncpmsg').textContent='Não reconheci o número. Cole o link da página da contratação no PNCP ou o nº de controle (CNPJ-1-sequencial/ano).';return}pncpSet(ref)}
function pncpSet(ref){const p=active;p.pncp=ref;p.pncpDados=null;(p.history??=[]).push(new Date().toISOString()+' — Contratação do PNCP vinculada: '+pncpLink(ref));save();pncpSection();pncpRefresh($('pncpbox').querySelector('button'))}
function pncpUnlink(){const p=active;if(!p?.pncp)return;(p.history??=[]).push(new Date().toISOString()+' — Contratação do PNCP desvinculada');delete p.pncp;delete p.pncpDados;save();pncpSection()}
async function pncpRefresh(btn){const p=active,r=p?.pncp;if(!r)return;const msg=()=>$('pncpmsg');if(btn)btn.disabled=true;msg()&&(msg().textContent='Consultando o PNCP…');
 try{const base=`/api/pncp/v1/orgaos/${r.cnpj}/compras/${r.ano}/${r.seq}`;const c=await pncpJson(`/api/consulta/v1/orgaos/${r.cnpj}/compras/${r.ano}/${r.seq}`);if(!c)throw Error('contratação não encontrada no PNCP');
  const [itensRaw,arqRaw,atasRaw]=await Promise.all([pncpJson(base+'/itens?pagina=1&tamanhoPagina=500').catch(()=>[]),pncpJson(base+'/arquivos').catch(()=>[]),pncpJson(base+'/atas').catch(()=>null)]);
  const all=Array.isArray(itensRaw)?itensRaw:[],itens=all.slice(0,200).map(i=>({n:i.numeroItem,descricao:String(i.descricao||'').slice(0,300),qtd:i.quantidade,unidade:i.unidadeMedida,estimado:Number.isFinite(i.valorUnitarioEstimado)?i.valorUnitarioEstimado:null,situacao:i.situacaoCompraItemNome||'',tem:!!i.temResultado}));
  const pend=itens.filter(i=>i.tem);for(let k=0;k<pend.length;k+=6)await Promise.all(pend.slice(k,k+6).map(async i=>{try{const rs=await pncpJson(base+'/itens/'+i.n+'/resultados');const x=Array.isArray(rs)?rs.find(y=>!y.dataCancelamento)||rs[0]:null;if(x)i.resultado={fornecedor:x.nomeRazaoSocialFornecedor||'',valor:Number.isFinite(x.valorUnitarioHomologado)?x.valorUnitarioHomologado:null,data:x.dataResultado||''}}catch{}}));
  for(const i of itens)delete i.tem;
  const okUrl=u=>typeof u==='string'&&u.startsWith(PNCP+'/')?u:'';
  const dados={atualizadoEm:new Date().toISOString(),controle:c.numeroControlePNCP||'',objeto:String(c.objetoCompra||'').slice(0,1500),situacao:c.situacaoCompraNome||'',modalidade:c.modalidadeNome||'',srp:!!c.srp,estimado:Number.isFinite(c.valorTotalEstimado)?c.valorTotalEstimado:null,homologado:Number.isFinite(c.valorTotalHomologado)?c.valorTotalHomologado:null,publicacao:c.dataPublicacaoPncp||'',abertura:c.dataAberturaProposta||'',encerramento:c.dataEncerramentoProposta||'',orgao:c.orgaoEntidade?.razaoSocial||'',unidade:c.unidadeOrgao?[c.unidadeOrgao.nomeUnidade,c.unidadeOrgao.municipioNome,c.unidadeOrgao.ufSigla].filter(Boolean).join(' • '):'',processo:c.processo||'',itensTotal:all.length,itens,
   arquivos:(Array.isArray(arqRaw)?arqRaw:[]).filter(a=>a.statusAtivo!==false&&okUrl(a.url)).map(a=>({titulo:a.titulo||'',tipo:a.tipoDocumentoNome||'Documento',url:okUrl(a.url),data:a.dataPublicacaoPncp||''})),
   atas:(Array.isArray(atasRaw?.data)?atasRaw.data:Array.isArray(atasRaw)?atasRaw:[]).map(a=>({numero:a.numeroAtaRegistroPreco||'',ano:a.anoAta||'',inicio:a.dataVigenciaInicio||'',fim:a.dataVigenciaFim||'',cancelada:!!a.cancelado}))};
  if(active!==p)return;const prevSit=p.pncpDados?.situacao;p.pncpDados=dados;if(prevSit&&prevSit!==dados.situacao)(p.history??=[]).push(new Date().toISOString()+' — PNCP: situação mudou de '+prevSit+' para '+dados.situacao);save();pncpSection();msg()&&(msg().textContent='Dados atualizados do PNCP.')}
 catch(e){if(btn)btn.disabled=false;msg()&&(msg().textContent='Falha ao consultar o PNCP: '+e.message+'. Tente de novo em instantes.')}}
async function pncpSearch(page){const q=$('pncpq').value.trim(),uf=$('pncpuf').value,out=$('pncpresults');if(!q){out.innerHTML='<p class="muted">Digite o que procurar.</p>';return}out.innerHTML='<p class="muted">Buscando no PNCP…</p>';
 try{const u=new URLSearchParams({q,tipos_documento:'edital',ordenacao:'-data',pagina:String(page),tam_pagina:'10'});if(uf)u.set('ufs',uf);const d=await pncpJson('/api/search/?'+u);const items=d?.items||[];
  out.innerHTML=(items.length?`<p class="muted">${d.total} resultado(s). Página ${page}.</p>`:'<p class="muted">Nada encontrado.</p>')+items.map(it=>{const ref=pncpParse(it.item_url);if(!ref)return'';return `<article class="pncpres"><strong>${esc(it.title)}</strong> <span class="muted">${esc(it.modalidade_licitacao_nome)} • ${esc(it.situacao_nome)}</span><p>${esc(String(it.description||'').slice(0,240))}</p><p class="muted">${esc(it.orgao_nome)} • ${esc(it.municipio_nome)}/${esc(it.uf)} • publicado em ${esc(fmtDate(it.data_publicacao_pncp))}</p><div class="row"><button onclick='pncpSet(${JSON.stringify(ref)})'>Vincular a este projeto</button><a href="${esc(pncpLink(ref))}" target="_blank" rel="noopener noreferrer">Abrir no PNCP</a></div></article>`}).join('')+(items.length===10?`<button class="secondary" onclick="pncpSearch(${page+1})">Mais resultados</button>`:'')}
 catch(e){out.innerHTML='<p class="muted">Falha na busca: '+esc(e.message)+'</p>'}}
// 5.6: busca de editais, atas e contratos semelhantes no PNCP, com documentos e preços homologados.
let pncpRun=0;
function pncpKind(url){const m=String(url||'').match(/^\/(compras|atas|contratos)\/(\d{14})\/(\d{4})\/(\d+)(?:\/(\d+))?$/);if(!m)return null;const [,t,cnpj,ano,a,b2]=m;if(t==='compras')return {t,cnpj,ano,seq:a,site:`${PNCP}/app/editais/${cnpj}/${ano}/${a}`,compra:{cnpj,ano,seq:a}};if(t==='atas')return {t,cnpj,ano,seq:b2,site:`${PNCP}/app/atas/${cnpj}/${ano}/${a}/${b2}`,compra:{cnpj,ano,seq:a}};return {t,cnpj,ano,seq:a,site:`${PNCP}/app/contratos/${cnpj}/${ano}/${a}`,compra:null}}
$('pncpform').addEventListener('submit',e=>{e.preventDefault();pncpFind(1)});
async function pncpFind(page){const run=++pncpRun,q=$('pncpterm').value.trim(),tipo=$('pncptipo').value,reg=$('pncpreg').value,st=$('pncpst').value,list=$('pncplist');if(!q)return;$('pncpstatus').textContent='Buscando no PNCP…';if(page===1)list.textContent='';
 try{const u=new URLSearchParams({q,tipos_documento:tipo,ordenacao:'-data',pagina:String(page),tam_pagina:'20'});if(reg)u.set('ufs',reg);if(st!=='todos')u.set('status',st);const d=await pncpJson('/api/search/?'+u);if(run!==pncpRun)return;const items=d?.items||[];
  $('pncpstatus').textContent=`${(d?.total??0).toLocaleString('pt-BR')} resultado(s) no PNCP. Mostrando ${Math.min(page*20,d?.total??0)}.`;
  const old=list.querySelector('.pncpmore');if(old)old.remove();
  for(const it of items){const k=pncpKind(it.item_url);if(!k)continue;const art=document.createElement('article');art.className='pncpres';
   const vig=it.data_fim_vigencia?` • vigência até ${esc(fmtDate(it.data_fim_vigencia))}`:'';const val=Number.isFinite(it.valor_global)&&it.valor_global>0?` • ${money(it.valor_global)}`:'';
   art.innerHTML=`<strong>${esc(it.title)}</strong> <span class="muted">${esc([it.modalidade_licitacao_nome,it.situacao_nome].filter(Boolean).join(' • '))}</span><p>${esc(String(it.description||'').slice(0,300))}</p><p class="muted">${esc(it.orgao_nome)} • ${esc(it.municipio_nome)}/${esc(it.uf)} • publicado em ${esc(fmtDate(it.data_publicacao_pncp))}${vig}${val}</p><div class="row"><a href="${esc(k.site)}" target="_blank" rel="noopener noreferrer">Abrir no PNCP</a><button class="secondary" data-a="docs">Documentos</button>${k.compra?'<button class="secondary" data-a="precos">Itens e preços homologados</button>':''}</div><div class="pncpdet"></div>`;
   const det=art.querySelector('.pncpdet');art.querySelector('[data-a=docs]').onclick=e=>pncpDocs(k,det,e.target);const pb=art.querySelector('[data-a=precos]');if(pb)pb.onclick=e=>pncpPrices(k,det,e.target,it);list.append(art)}
  if(items.length===20){const m=document.createElement('button');m.className='secondary pncpmore';m.textContent='Mais resultados';m.onclick=()=>pncpFind(page+1);list.append(m)}
  if(!items.length&&page===1)list.innerHTML='<p class="muted">Nada encontrado. Tente outros termos ou amplie a região.</p>'}
 catch(e){if(run===pncpRun)$('pncpstatus').textContent='Falha na busca: '+e.message}}
async function pncpDocs(k,det,btn){btn.disabled=true;det.innerHTML='<p class="muted">Buscando documentos…</p>';try{const path=k.t==='contratos'?`/api/pncp/v1/orgaos/${k.cnpj}/contratos/${k.ano}/${k.seq}/arquivos`:`/api/pncp/v1/orgaos/${k.compra.cnpj}/compras/${k.compra.ano}/${k.compra.seq}/arquivos`;const arq=(await pncpJson(path))||[];const ok=arq.filter(a=>a.statusAtivo!==false&&typeof a.url==='string'&&a.url.startsWith(PNCP+'/'));
 det.innerHTML='<h4>Documentos publicados</h4>'+(ok.map(a=>`<p><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.tipoDocumentoNome||'Documento')}: ${esc(a.titulo||'')}</a> <span class="muted">${esc(fmtDate(a.dataPublicacaoPncp))}</span></p>`).join('')||'<p class="muted">Nenhum documento publicado.</p>')+'<p class="muted">TR e ETP costumam vir como anexos do edital.</p>'}catch(e){det.innerHTML='<p class="muted">Falha: '+esc(e.message)+'</p>'}btn.disabled=false}
async function pncpPrices(k,det,btn,it){btn.disabled=true;det.innerHTML='<p class="muted">Buscando itens e resultados…</p>';const c=k.compra,base=`/api/pncp/v1/orgaos/${c.cnpj}/compras/${c.ano}/${c.seq}`,link=`${PNCP}/app/editais/${c.cnpj}/${c.ano}/${c.seq}`;
 try{const all=(await pncpJson(base+'/itens?pagina=1&tamanhoPagina=500'))||[];const itens=all.slice(0,150);const res={};const pend=itens.filter(i=>i.temResultado);for(let j=0;j<pend.length;j+=8)await Promise.all(pend.slice(j,j+8).map(async i=>{try{const rs=await pncpJson(base+'/itens/'+i.numeroItem+'/resultados');const x=Array.isArray(rs)?rs.find(y=>!y.dataCancelamento)||rs[0]:null;if(x)res[i.numeroItem]=x}catch{}}));
  const rows=itens.map(i=>{const r=res[i.numeroItem];return {item:i.numeroItem,descricao:String(i.descricao||''),qtd:i.quantidade,unidade:i.unidadeMedida||'',estimado:i.valorUnitarioEstimado,homologado:r?.valorUnitarioHomologado,fornecedor:r?.nomeRazaoSocialFornecedor||'',data:r?.dataResultado||'',situacao:i.situacaoCompraItemNome||''}});
  det.innerHTML=`<h4>Itens (${itens.length}${all.length>itens.length?' de '+all.length:''})</h4><input class="pncpfilter" placeholder="Filtrar itens por palavra"><div class="scroll" style="max-height:420px"><table><tr><th>Item</th><th>Descrição</th><th>Qtd.</th><th>Unid.</th><th>Valor unit. estimado</th><th>Valor unit. homologado</th><th>Fornecedor</th><th>Data do resultado</th></tr>${rows.map(r=>`<tr data-t="${esc(r.descricao.toLowerCase())}"><td>${esc(r.item)}</td><td>${esc(r.descricao.slice(0,250))}</td><td>${esc(r.qtd)}</td><td>${esc(r.unidade)}</td><td>${Number.isFinite(r.estimado)?money(r.estimado):''}</td><td>${Number.isFinite(r.homologado)?'<strong>'+money(r.homologado)+'</strong>':esc(r.situacao)}</td><td>${esc(r.fornecedor)}</td><td>${esc(fmtDate(r.data))}</td></tr>`).join('')}</table></div><div class="row"><button class="secondary" data-a="xls">Baixar Excel com fontes</button><span class="muted">Fonte: <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link)}</a></span></div>`;
  det.querySelector('.pncpfilter').oninput=e=>{const v=e.target.value.toLowerCase().trim();for(const tr of det.querySelectorAll('tr[data-t]'))tr.hidden=!!v&&!tr.dataset.t.includes(v)};
  det.querySelector('[data-a=xls]').onclick=()=>{const vis=rows.filter((r,ix)=>!det.querySelectorAll('tr[data-t]')[ix].hidden);const head=['Item','Descrição','Quantidade','Unidade','Valor unitário estimado (R$)','Valor unitário homologado (R$)','Fornecedor','Data do resultado','Órgão','Município/UF','Contratação','Link PNCP'];const data=vis.map(r=>[r.item,r.descricao,r.qtd,r.unidade,r.estimado??'',r.homologado??'',r.fornecedor,r.data?String(r.data).slice(0,10):'',it.orgao_nome||'',(it.municipio_nome||'')+'/'+(it.uf||''),it.title||'',link]);const blob=marketWorkbook({'Preços PNCP':[head,...data]});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='precos-pncp-'+c.cnpj+'-'+c.ano+'-'+c.seq+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}}
 catch(e){det.innerHTML='<p class="muted">Falha: '+esc(e.message)+'</p>'}btn.disabled=false}
function researchFor(id){go('pesquisa');const sel=$('marketproject');if(sel&&[...sel.options].some(o=>o.value===id))sel.value=id}
window.addEventListener('hashchange',route);route();
