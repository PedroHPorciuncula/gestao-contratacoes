(() => {
  const original = {show, moduleView, renderProject};
  const actions = '<button data-new>＋ Novo projeto</button> <button class="secondary" data-sheet>Importar planilha</button>';
  document.querySelector('.acoes-cadastro').innerHTML = actions;
  const today = () => new Date().toLocaleDateString('sv-SE');
  const days = p => p.deadline ? (Date.parse(p.deadline)-Date.parse(today()))/86400000 : Infinity;
  const pending = p => pct(p)<100;
  const filters = {
    Todos:()=>true, 'Em andamento':pending, Vencidos:p=>pending(p)&&days(p)<0,
    'Próximos 7 dias':p=>pending(p)&&days(p)>=0&&days(p)<=7,
    'Prioridade alta ou crítica':p=>pending(p)&&['Alta','Crítica'].includes(p.prioridade)
  };
  let filter='Todos', selected='resumo', current;
  const due=p=>p.deadline?esc(p.deadline.split('-').reverse().join('/')):'Sem prazo';
  function handoff(p){
    const r=p.mapaTramitacao?.at(-1);
    if(!r)return 'Tramitação sem registro';
    if(r.encerrado)return 'Tramitação encerrada';
    return esc([r.unidade||mapaContratacao.areas[r.area]?.[1],r.documento].filter(Boolean).join(' · '));
  }
  const bar=n=>`<div class="trilho"><i style="width:${n}%"></i></div>`;
  const title=p=>`<small>${esc(p.number||'Sem número')} · ${esc(stageOf(p).nome)}</small><h2>${esc(p.name)}</h2>`;
  const status=p=>`<p><b>Próxima providência</b> · ${esc(phaseInfo(p,p.phase).doing[0]||phaseInfo(p,p.phase).next||'Sem tarefa pendente nesta fase')}</p><p>${handoff(p)}</p>${resumoAreasProjeto(p)}<p class="${filters.Vencidos(p)?'atrasado':''}">Prazo · ${due(p)} &nbsp; ${pct(p)}% das tarefas concluídas</p>${bar(pct(p))}`;
  function dashboard(){
    const queue=projects.filter(pending).sort((a,b)=>days(a)-days(b)).slice(0,6);
    $('extra').innerHTML=`<div class="painel6">
      <div class="capa"><small>${new Date().toLocaleDateString('pt-BR',{dateStyle:'full'})}</small><h1>Visão geral</h1><p>Acompanhe os prazos e as próximas entregas das contratações.</p><div class="row">${actions}</div></div>
      <div class="indicadores">${['Em andamento','Vencidos','Prioridade alta ou crítica'].map(k=>`<button data-filter="${k}">${k}<strong>${projects.filter(filters[k]).length}</strong></button>`).join('')}</div>
      <div class="colunas6"><article><h2>Próximas entregas</h2>${queue.map(p=>{
        const f=phaseInfo(p,p.phase);
        return `<button class="entrega" data-open="${esc(p.id)}"><span><b>${esc(p.name)}</b><small>${esc(f.doing[0]||f.next||stageOf(p).nome)}</small></span><span class="${filters.Vencidos(p)?'atrasado':''}">${due(p)}</span></button>`
      }).join('')||'<p>Nenhuma entrega pendente.</p>'}<button class="secondary" data-filter="Todos">Ver todos os projetos →</button></article>
      <article><h2>Projetos por fase</h2>${phases.map((s,i)=>{
        const n=projects.filter(p=>p.phase===i).length;
        return `<p>${esc(s)} <b style="float:right">${n}</b></p>${bar(100*n/(projects.length||1))}`
      }).join('')}<p class="muted">Total de projetos · ${projects.length}</p></article></div></div>`;
  }
  const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  render=function(){
    marketProjects();
    const q=normalize($('search').value.trim());
    const list=projects.filter(p=>filters[filter](p)&&normalize([p.name,p.number,p.areaTecnica,p.areaRequisitante,p.responsible].join(' ')).includes(q));
    $('filtrosCarteira').innerHTML=Object.keys(filters).map(k=>`<button aria-pressed="${k===filter}" class="${k===filter?'':'secondary'}" data-filter="${k}">${k}</button>`).join('');
    $('totalCarteira').textContent=`Exibindo ${list.length} de ${projects.length}`;
    $('projects').innerHTML=list.map(p=>`<article>${title(p)}${status(p)}<p>${esc([p.prioridade&&'Prioridade '+p.prioridade,p.complexidade&&'Complexidade '+p.complexidade].filter(Boolean).join(' · '))}</p><button data-open="${esc(p.id)}">Abrir projeto →</button></article>`).join('')||'<p>Nenhum projeto encontrado.</p>';
    if($('extra').querySelector('.painel6'))dashboard();
    if(active&&$('cabFicha')&&!$('editor').hidden){
      $('cabFicha').innerHTML=title(active);
      $('resFicha').innerHTML=status(active);
    }
  };
  moduleView=function(mode){
    if(mode!=='dashboard')return original.moduleView(mode);
    $('extra').hidden=false;
    dashboard();
  };
  const menu=open=>{
    $('tabs').classList.toggle('aberto',open);
    $('menuMobile').setAttribute('aria-expanded',String(open));
  };
  $('menuMobile').onclick=()=>menu(!$('tabs').classList.contains('aberto'));
  $('tabs').addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});
  show=function(...args){
    original.show(...args);
    menu(false);
    for(const a of document.querySelectorAll('#tabs a')){
      a.classList.contains('on')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
      if(a.classList.contains('on'))a.closest('details')?.setAttribute('open','');
    }
  };
  renderProject=function(id){
    original.renderProject(id);
    if(current!==id)selected='resumo';
    current=id;
    const p=projects.find(x=>x.id===id), ed=$('editor'), row=ed.firstElementChild;
    const labels={resumo:'Resumo',dados:'Cadastro',tarefas:'Tarefas',tempo:'Cronograma',precos:'Preços',documentos:'Documentos',assistente:'Assistente',historico:'Histórico'};
    const panels={}, nav=document.createElement('div');
    nav.className='abas6 row';
    for(const key of Object.keys(labels))panels[key]=document.createElement('div');
    const map=row.lastElementChild;
    const schedule=ed.querySelector('.cg-ficha');
    let group='dados';
    for(const node of [...ed.children].slice(1)){
      if(node===schedule)continue;
      group=node.dataset.bloco||group;
      panels[group].append(node);
    }
    panels.precos.prepend(row.querySelector('[data-pesquisar]'));
    row.querySelector('h2').remove();
    row.insertAdjacentHTML('afterend',`<div id="cabFicha">${title(p)}</div>`);
    panels.resumo.id='resFicha';
    panels.resumo.innerHTML=status(p);
    ed.append(nav);
    function select(key){
      selected=key;
      for(const k of Object.keys(labels)){
        panels[k].hidden=k!==key;
        nav.querySelector('[data-page="'+k+'"]').setAttribute('aria-pressed',String(k===key));
      }
      if(key==='tempo')cronogramaDaFicha(panels.tempo,p);
    }
    for(const [key,label] of Object.entries(labels)){
      const b=document.createElement('button');
      b.className='secondary'; b.textContent=label; b.dataset.page=key;
      b.onclick=()=>select(key);
      nav.append(b); ed.append(panels[key]);
      if(key==='tempo'){map.textContent='Tramitação ↗';nav.append(map)}
    }
    select(selected);
  };
  const dialog=document.createElement('dialog');
  dialog.className='novo6';
  document.body.append(dialog);
  dialog.innerHTML=`<form><h2>Novo projeto</h2><label>Processo *<input name="number" required></label>
    <label>Objeto *<input name="name" required></label><div class="grid">
    ${camposAreasProjeto.map(([k,n])=>`<label>${n}<input name="${k}"></label>`).join('')}
    <label>Responsável<input name="responsible"></label><label>Tipo de objeto<select name="kind"><option>Serviços</option><option>Bens</option><option>Obras</option><option>Outros</option></select></label>
    <label>Regime<input name="regime" value="Lei 14.133/2021"></label><label>Etapa inicial<select name="etapa">${stageOptions({phase:0})}</select></label>
    <label>Início<input type="date" name="start"></label><label>Prazo<input type="date" name="deadline"></label></div>
    <p role="alert"></p><div class="row"><button type="submit">Criar projeto</button><button type="button" class="secondary">Cancelar</button></div></form>`;
  const form=dialog.querySelector('form'), error=form.querySelector('[role=alert]');
  form.querySelector('[type=button]').onclick=()=>dialog.close();
  form.onsubmit=async e=>{
    e.preventDefault();
    const d=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
    if(!projectSheet.processKey(d.number)||!d.name)return error.textContent='Informe o processo e o objeto.';
    if(projects.some(p=>projectSheet.processKey(p.number)===projectSheet.processKey(d.number)))return error.textContent='Este processo já está cadastrado.';
    if(d.deadline&&d.start>d.deadline)return error.textContent='O prazo deve ser igual ou posterior ao início.';
    d.phase=stages.find(s=>s.key===d.etapa).fase;
    dialog.close(); form.reset(); error.textContent='';
    await newProject(d);
  };
  const sheet=$('sheetpanel'), close=document.createElement('button');
  close.textContent='Fechar importação';close.className='secondary';
  close.onclick=()=>{sheet.hidden=true;document.querySelector('.acoes-cadastro [data-sheet]').focus()};
  sheet.append(close);
  $('app').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-new'))dialog.showModal();
    if(b.hasAttribute('data-sheet')){
      go('projetos');sheet.hidden=false;sheet.tabIndex=-1;sheet.focus();sheet.scrollIntoView({block:'start'});
    }
    if(b.dataset.open)openProject(b.dataset.open);
    if(b.dataset.filter){
      filter=b.dataset.filter;
      if($('view-projetos').hidden){$('search').value='';go('projetos')}
      render();
    }
  });
  const sair=logout;
  logout=async function(){
    await sair();
    if(!user){
      form.reset();error.textContent='';sheet.hidden=true;
      $('search').value='';filter='Todos';current=null;render();
    }
  };
  render();route();
})();
