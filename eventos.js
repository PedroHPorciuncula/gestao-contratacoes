// Versão 6.3 · calendário de eventos por projeto.
// Eventos ficam em projeto.eventos = [{ id, titulo, tipo, data, etapa, ponto, hora, obs }].
// Um evento pode ter data fixa ou acompanhar o início/fim de uma etapa do cronograma do projeto:
// nesse caso a data é recalculada sempre que o cronograma muda (usa a data realizada, se houver).
// O calendário do projeto também mostra os marcos do cronograma e o prazo do projeto.
// Os eventos aparecem no Cronograma geral (marcadores) e na aba Calendário.
(() => {
  if (typeof cronograma === 'undefined') return;
  const c = cronograma;
  const TIPOS = ['Reunião', 'Sessão pública', 'Prazo', 'Vistoria', 'Entrega de documento', 'Audiência ou consulta pública', 'Outro'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const e = esc;
  const iso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && c.dataNum(v) !== null ? v : '';
  const hojeIso = () => c.dataIso(c.hoje());
  const nomeEtapa = (chave, plano) => (plano?.semEstudos && chave === 'tr') ? 'Termo de Referência'
    : c.extras[chave] || (typeof stages !== 'undefined' && stages.find(s => s.key === chave)?.nome) || chave;
  const atividadesDe = p => (p?.cronograma?.atividades || []).filter(a => a.chave !== 'margem');

  // Data efetiva de um evento (fixa ou vinculada a uma etapa).
  function dataDoEvento(p, ev) {
    if (ev.etapa) {
      const a = atividadesDe(p).find(x => x.chave === ev.etapa);
      if (a) {
        const d = ev.ponto === 'fim' ? (a.realFim || a.fim) : (a.realInicio || a.inicio);
        if (iso(d)) return d;
      }
    }
    return iso(ev.data);
  }

  // Tudo o que entra no calendário de um projeto, já com data resolvida.
  function itensDoProjeto(p, { marcos = true } = {}) {
    const itens = [];
    for (const ev of p?.eventos || []) {
      const data = dataDoEvento(p, ev);
      if (data) itens.push({ data, titulo: ev.titulo, tipo: ev.tipo || 'Outro', hora: ev.hora || '', origem: 'evento', ev, p,
        vinculo: ev.etapa ? (ev.ponto === 'fim' ? 'Fim de ' : 'Início de ') + nomeEtapa(ev.etapa, p.cronograma) : '' });
    }
    if (marcos) {
      for (const a of atividadesDe(p)) {
        if (!c.marcos[a.chave]) continue;
        const data = ['pregao', 'sessao', 'disputa'].includes(a.chave) ? a.inicio : a.fim;
        if (iso(data)) itens.push({ data, titulo: c.marcos[a.chave], tipo: 'Marco do cronograma', origem: 'marco', p });
      }
      if (iso(p?.deadline)) itens.push({ data: p.deadline, titulo: 'Prazo do projeto', tipo: 'Prazo do projeto', origem: 'prazo', p });
    }
    return itens.sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
  }
  window.eventosProjeto = p => itensDoProjeto(p, { marcos: false });

  const classe = it => it.origem === 'evento' ? 'ev63-evento' : it.origem === 'marco' ? 'ev63-marco' : 'ev63-prazo';

  // Grade mensal reutilizada pela ficha e pela aba Calendário.
  function grade(ano, mes, itens, comProjeto) {
    const primeiro = new Date(Date.UTC(ano, mes, 1));
    const vazio = (primeiro.getUTCDay() + 6) % 7;
    const dias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    const hoje = hojeIso();
    const porDia = {};
    for (const it of itens) (porDia[it.data] ??= []).push(it);
    let html = `<div class="ev63-grade" role="table" aria-label="Calendário de ${MESES[mes]} de ${ano}">` +
      SEMANA.map(d => `<div class="ev63-sem" role="columnheader">${d}</div>`).join('') +
      '<div class="ev63-dia ev63-fora"></div>'.repeat(vazio);
    for (let d = 1; d <= dias; d++) {
      const data = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const lista = porDia[data] || [];
      html += `<div class="ev63-dia${data === hoje ? ' ev63-hoje' : ''}" role="cell"><b>${d}</b>` +
        lista.slice(0, 3).map(it => `<span class="ev63-chip ${classe(it)}" title="${e((comProjeto ? it.p.name + ' · ' : '') + it.titulo)}">${e((it.hora ? it.hora + ' ' : '') + (comProjeto ? it.p.name + ' · ' : '') + it.titulo)}</span>`).join('') +
        (lista.length > 3 ? `<span class="ev63-mais">+${lista.length - 3}</span>` : '') + '</div>';
    }
    return html + '</div>';
  }
  const navegacao = (ano, mes) => `<div class="row ev63-nav"><button type="button" class="secondary" data-mes="-1" aria-label="Mês anterior">‹</button><strong>${MESES[mes][0].toUpperCase() + MESES[mes].slice(1)} de ${ano}</strong><button type="button" class="secondary" data-mes="1" aria-label="Próximo mês">›</button><button type="button" class="secondary" data-mes="0">Hoje</button></div>`;
  const legenda = '<div class="ev63-legenda"><span class="ev63-evento">Evento</span><span class="ev63-marco">Marco do cronograma</span><span class="ev63-prazo">Prazo do projeto</span></div>';
  const mover = (estado, passo) => {
    if (!passo) { const h = new Date(); estado.ano = h.getFullYear(); estado.mes = h.getMonth(); return; }
    estado.mes += passo;
    if (estado.mes < 0) { estado.mes = 11; estado.ano--; }
    if (estado.mes > 11) { estado.mes = 0; estado.ano++; }
  };

  // ---------- Calendário dentro da ficha ----------
  const estadoFicha = { ano: new Date().getFullYear(), mes: new Date().getMonth(), id: null, editando: null };

  function formulario(p) {
    const ats = atividadesDe(p);
    const ev = estadoFicha.editando ? (p.eventos || []).find(x => x.id === estadoFicha.editando) : null;
    const vinculado = !!ev?.etapa && ats.length;
    return `<form class="ev63-form" ${ev ? '' : 'hidden'}>
      <div class="grade63">
        <label class="f63 largo"><span>O que é o evento *</span><input name="titulo" maxlength="200" required value="${e(ev?.titulo || '')}" placeholder="Ex.: Reunião com a área técnica"></label>
        <label class="f63"><span>Tipo</span><select name="tipo">${TIPOS.map(t => `<option ${t === (ev?.tipo || 'Reunião') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="f63"><span>Hora (opcional)</span><input name="hora" type="time" value="${e(ev?.hora || '')}"></label>
      </div>
      <p class="pergunta63">Quando?</p>
      <div class="escolha63">
        <label><input type="radio" name="modo" value="fixa" ${vinculado ? '' : 'checked'}> Data fixa</label>
        <label><input type="radio" name="modo" value="etapa" ${vinculado ? 'checked' : ''} ${ats.length ? '' : 'disabled'}> Acompanha uma etapa do cronograma${ats.length ? '' : ' (monte o cronograma primeiro)'}</label>
      </div>
      <div class="grade63" data-modo="fixa" ${vinculado ? 'hidden' : ''}><label class="f63"><span>Data</span><input name="data" type="date" value="${e(ev?.data || '')}"></label></div>
      <div class="grade63" data-modo="etapa" ${vinculado ? '' : 'hidden'}>
        <label class="f63"><span>Etapa</span><select name="etapa">${ats.map(a => `<option value="${e(a.chave)}" ${a.chave === ev?.etapa ? 'selected' : ''}>${e(nomeEtapa(a.chave, p.cronograma))}</option>`).join('')}</select></label>
        <label class="f63"><span>Momento</span><select name="ponto"><option value="inicio" ${ev?.ponto !== 'fim' ? 'selected' : ''}>No início da etapa</option><option value="fim" ${ev?.ponto === 'fim' ? 'selected' : ''}>No fim da etapa</option></select></label>
      </div>
      <p class="muted ev63-previa" data-previa></p>
      <label class="f63"><span>Observação (opcional)</span><textarea name="obs" maxlength="1000" style="min-height:50px">${e(ev?.obs || '')}</textarea></label>
      <div class="row" style="margin-top:8px"><button type="submit">${ev ? 'Salvar alterações' : 'Registrar evento'}</button><button type="button" class="secondary" data-cancelar>Cancelar</button></div>
      <p role="status" class="muted" data-status></p>
    </form>`;
  }

  function listaFicha(p) {
    const hoje = hojeIso();
    const itens = itensDoProjeto(p);
    const proximos = itens.filter(it => it.data >= hoje);
    const passados = itens.filter(it => it.data < hoje && it.origem === 'evento');
    const linha = it => `<li class="${classe(it)}"><span class="ev63-data">${c.dataBr(it.data)}${it.hora ? ' · ' + e(it.hora) : ''}</span>
      <span class="ev63-txt"><b>${e(it.titulo)}</b><small>${e(it.tipo)}${it.vinculo ? ' · acompanha: ' + e(it.vinculo) : ''}${it.ev?.obs ? ' · ' + e(it.ev.obs) : ''}</small></span>
      ${it.origem === 'evento' ? `<span class="ev63-acoes"><button type="button" class="secondary" data-editar-ev="${e(it.ev.id)}">Editar</button><button type="button" class="secondary" data-remover-ev="${e(it.ev.id)}">Remover</button></span>` : ''}</li>`;
    return (proximos.length ? `<ul class="ev63-lista">${proximos.map(linha).join('')}</ul>` : '<p class="muted">Nenhum evento ou marco daqui para frente.</p>') +
      (passados.length ? `<details class="dobra63"><summary>Eventos passados (${passados.length})</summary><ul class="ev63-lista">${passados.reverse().map(linha).join('')}</ul></details>` : '');
  }

  function desenharFicha(caixa, p) {
    if (estadoFicha.id !== p.id) { estadoFicha.id = p.id; estadoFicha.editando = null; mover(estadoFicha, 0); }
    caixa.innerHTML = `<div class="row topo63"><h3 style="margin:0 auto 0 0">Calendário do projeto</h3><button type="button" data-novo-ev>＋ Novo evento</button></div>
      <p class="muted">Reuniões, sessões, prazos e outros compromissos deste processo. Um evento pode acompanhar uma etapa do cronograma: se as datas do cronograma mudarem, ele muda junto. Os eventos também aparecem no Cronograma geral e na aba Calendário.</p>
      ${formulario(p)}
      ${navegacao(estadoFicha.ano, estadoFicha.mes)}${legenda}
      ${grade(estadoFicha.ano, estadoFicha.mes, itensDoProjeto(p), false)}
      <h3>Próximos</h3>${listaFicha(p)}`;
    const form = caixa.querySelector('.ev63-form');
    const previa = () => {
      const modo = form.modo.value;
      const data = modo === 'etapa' ? dataDoEvento(p, { etapa: form.etapa.value, ponto: form.ponto.value }) : iso(form.data.value);
      form.querySelector('[data-previa]').textContent = data ? 'Data do evento: ' + c.dataBr(data) + (modo === 'etapa' ? ' (segue o cronograma)' : '') : '';
    };
    form.addEventListener('change', () => {
      for (const bloco of form.querySelectorAll('[data-modo]')) bloco.hidden = bloco.dataset.modo !== form.modo.value;
      previa();
    });
    previa();
    caixa.querySelector('[data-novo-ev]').onclick = () => {
      if (estadoFicha.editando) { estadoFicha.editando = null; desenharFicha(caixa, p); caixa.querySelector('.ev63-form').hidden = false; }
      else form.hidden = !form.hidden;
      caixa.querySelector('.ev63-form [name=titulo]')?.focus();
    };
    form.querySelector('[data-cancelar]').onclick = () => { estadoFicha.editando = null; desenharFicha(caixa, p); };
    form.onsubmit = ev => {
      ev.preventDefault();
      const status = form.querySelector('[data-status]');
      const titulo = form.titulo.value.trim();
      const modo = form.modo.value;
      const dados = { titulo, tipo: TIPOS.includes(form.tipo.value) ? form.tipo.value : 'Outro', hora: /^\d{2}:\d{2}$/.test(form.hora.value) ? form.hora.value : '', obs: form.obs.value.trim() };
      if (!titulo) { status.textContent = 'Informe o que é o evento.'; return; }
      if (modo === 'etapa') {
        dados.etapa = form.etapa.value; dados.ponto = form.ponto.value === 'fim' ? 'fim' : 'inicio';
        dados.data = dataDoEvento(p, { etapa: dados.etapa, ponto: dados.ponto });
        if (!dados.data) { status.textContent = 'Esta etapa ainda não tem data no cronograma.'; return; }
      } else {
        dados.data = iso(form.data.value); dados.etapa = ''; dados.ponto = '';
        if (!dados.data) { status.textContent = 'Informe a data do evento.'; return; }
      }
      p.eventos ??= [];
      const existente = estadoFicha.editando && p.eventos.find(x => x.id === estadoFicha.editando);
      if (existente) Object.assign(existente, dados);
      else p.eventos.push({ id: crypto.randomUUID(), ...dados });
      (p.history ??= []).push(new Date().toISOString() + ' — Evento ' + (existente ? 'alterado' : 'registrado') + ': ' + titulo + ' (' + c.dataBr(dados.data) + ')');
      estadoFicha.editando = null;
      salvar(p);
      const [a, m] = dados.data.split('-').map(Number); estadoFicha.ano = a; estadoFicha.mes = m - 1;
      atualizarFicha(p);
    };
    caixa.onclick = evt => {
      const b = evt.target.closest('button'); if (!b) return;
      if (b.dataset.mes !== undefined) { mover(estadoFicha, Number(b.dataset.mes)); desenharFicha(caixa, p); }
      if (b.dataset.editarEv) { estadoFicha.editando = b.dataset.editarEv; desenharFicha(caixa, p); caixa.querySelector('.ev63-form').scrollIntoView({ block: 'nearest' }); }
      if (b.dataset.removerEv) {
        const alvo = (p.eventos || []).find(x => x.id === b.dataset.removerEv); if (!alvo) return;
        if (!confirm('Remover o evento "' + alvo.titulo + '"?')) return;
        p.eventos = p.eventos.filter(x => x !== alvo);
        (p.history ??= []).push(new Date().toISOString() + ' — Evento removido: ' + alvo.titulo);
        salvar(p); atualizarFicha(p);
      }
    };
  }
  function salvar(p) { const anterior = active; active = p; save(); active = anterior; }
  function atualizarFicha(p) {
    const caixa = $('calendario63');
    if (caixa) desenharFicha(caixa, p);
    // Redesenha a linha do tempo da ficha para mostrar o novo marcador.
    const tempo = caixa?.parentElement?.querySelector('.cg')?.parentElement;
    if (tempo && typeof cronogramaDaFicha === 'function') cronogramaDaFicha(tempo, p);
  }

  const fichaAnterior = renderProject;
  renderProject = function (id) {
    fichaAnterior(id);
    const ed = $('editor'), p = projects.find(x => x.id === id);
    if (!ed || ed.hidden || !p) return;
    try {
      const destino = $('andamento63') || ed.querySelector('.cg')?.parentElement?.parentElement;
      if (!destino) return;
      const caixa = document.createElement('section');
      caixa.id = 'calendario63'; caixa.className = 'ev63';
      const tarefas = [...destino.querySelectorAll(':scope > h3')].find(h => /Tarefas/.test(h.textContent));
      tarefas ? tarefas.before(caixa) : destino.append(caixa);
      desenharFicha(caixa, p);
    } catch (erro) { console.error('Calendário do projeto: não exibido.', erro); }
  };

  // ---------- Aba Calendário (todos os projetos) ----------
  const estadoGeral = { ano: new Date().getFullYear(), mes: new Date().getMonth(), mostrar: 'tudo' };
  function calendarioGeral(el) {
    const filtros = { tudo: 'Eventos, marcos e prazos', eventos: 'Só eventos', prazos: 'Só prazos dos projetos' };
    const itens = projects.flatMap(p => itensDoProjeto(p)).filter(it =>
      estadoGeral.mostrar === 'tudo' || (estadoGeral.mostrar === 'eventos' ? it.origem === 'evento' : it.origem === 'prazo'));
    const doMes = itens.filter(it => it.data.startsWith(`${estadoGeral.ano}-${String(estadoGeral.mes + 1).padStart(2, '0')}`))
      .sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
    el.innerHTML = `<h2>Calendário</h2><div class="ev63 ev63-geral">
      <div class="row ev63-filtros">${Object.entries(filtros).map(([k, t]) => `<button type="button" data-mostrar="${k}" class="${k === estadoGeral.mostrar ? '' : 'secondary'}" aria-pressed="${k === estadoGeral.mostrar}">${t}</button>`).join('')}</div>
      ${navegacao(estadoGeral.ano, estadoGeral.mes)}${legenda}
      ${grade(estadoGeral.ano, estadoGeral.mes, itens, true)}
      <h3>Neste mês</h3>${doMes.length ? `<ul class="ev63-lista">${doMes.map(it => `<li class="${classe(it)}"><span class="ev63-data">${c.dataBr(it.data)}${it.hora ? ' · ' + e(it.hora) : ''}</span>
        <span class="ev63-txt"><b>${e(it.titulo)}</b><small>${e(it.p.name)} · ${e(it.p.number || 'sem processo')} · ${e(it.tipo)}</small></span>
        <span class="ev63-acoes"><button type="button" class="secondary" data-open="${e(it.p.id)}">Abrir projeto</button></span></li>`).join('')}</ul>` : '<p class="muted">Nada neste mês.</p>'}
      <p class="muted">Para incluir um evento, abra o projeto e use a aba Andamento.</p></div>`;
    el.querySelector('.ev63-geral').onclick = evt => {
      const b = evt.target.closest('button'); if (!b) return;
      if (b.dataset.mes !== undefined) { mover(estadoGeral, Number(b.dataset.mes)); calendarioGeral(el); }
      if (b.dataset.mostrar) { estadoGeral.mostrar = b.dataset.mostrar; calendarioGeral(el); }
    };
  }
  const vistaAnterior = moduleView;
  moduleView = function (modo) {
    if (modo !== 'calendar') return vistaAnterior(modo);
    const el = $('extra');
    el.hidden = false;
    $('editor').hidden = true;
    calendarioGeral(el);
  };
  if (location.hash === '#calendario' && typeof route === 'function') route();
})();
