/* ---- 6.6: Conversor PDF → Markdown (markitdown da Microsoft, rodando no navegador) ----
   6.7: tabelas com bordas célula a célula, ligaduras sem Unicode reconstruídas e rodapés repetidos
   removidos (conversor_pdf.py no worker + conversor-limpeza.js aqui).
   A conversão acontece num Web Worker (conversor-worker.js) com Pyodide. O PDF não é enviado a
   nenhum servidor: só as bibliotecas são baixadas (jsDelivr e PyPI) na primeira vez e ficam em cache.
   O resultado pode ser baixado (.md), copiado ou levado ao campo de trechos das Consultas de IA. */
(function () {
  const LIMITE_MB = 50;            // por arquivo (a conversão usa a memória do navegador)
  const LIMITE_GEMINI = 20000;     // mesmo teto do botão "Enviar ao Gemini" (central.js)
  const PREVIA = 4000;             // caracteres mostrados na prévia
  const resultados = [];           // {id,nome,kb,estado,markdown,paginas,segundos,erro}
  let worker = null, fila = Promise.resolve(), seq = 0, statusTexto = '', preparado = false;

  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Number(n || 0).toLocaleString('pt-BR');

  /* ---------- funções puras (testadas) ---------- */
  function nomeMd(nome) {
    const base = String(nome || 'documento').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'documento';
    return base + '.md';
  }
  // Estimativa grosseira (≈ 4 caracteres por token em português). Serve só para comparar.
  const estimarTokens = texto => Math.ceil(String(texto || '').length / 4);
  // Texto "útil" por página: tira espaços e marcas de tabela. Abaixo de ~80 por página, o PDF é
  // quase certamente digitalizado (imagem) e o markitdown não faz OCR.
  function pareceEscaneado(markdown, paginas) {
    const util = String(markdown || '').replace(/[\s|\-:#*_]/g, '').length;
    if (!util) return true;
    return paginas > 0 && util / paginas < 80;
  }
  function limpar(markdown) {
    return String(markdown || '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  function traduzirErro(msg) {
    const m = String(msg || '');
    if (/password|encrypt|PDFPasswordIncorrect/i.test(m)) return 'O PDF está protegido por senha. Remova a proteção (ou gere um PDF sem senha) e tente de novo.';
    if (/fetch|network|load|importScripts|import|Failed to/i.test(m)) return 'Não foi possível baixar as bibliotecas do conversor. Verifique a internet; se estiver na rede do órgão, ela pode bloquear cdn.jsdelivr.net ou pypi.org.';
    if (/limit exceeded|ResourceLimit/i.test(m)) return 'O PDF passou do limite de texto do markitdown (cerca de 2 milhões de caracteres). Divida o arquivo e converta por partes.';
    if (/not.*pdf|PDFSyntaxError|No \/Root|EOF/i.test(m)) return 'O arquivo não parece ser um PDF válido ou está corrompido.';
    return 'Falha na conversão: ' + m.slice(0, 300);
  }
  function juntar(lista) {
    return lista.map(r => '# ' + r.nome + '\n\n' + r.markdown.trim()).join('\n\n---\n\n') + '\n';
  }

  /* ---------- limpeza (6.7) ---------- */
  let tabelaLig = null;
  async function tabelaLigaduras() {
    if (tabelaLig) return tabelaLig;
    try { const r = await fetch('conversor-ligaduras.json?v=6.7'); if (r.ok) tabelaLig = await r.json(); } catch { /* sem a tabela, usa só o vocabulário do próprio documento */ }
    return tabelaLig;
  }
  async function posProcessar(d) {
    const L = window.conversorLimpeza;
    if (!L) return { markdown: limpar(d.markdown), trocas: {} };
    const precisa = Object.keys(d.ligaduras || {}).length || /\(cid:\d+\)/.test(d.markdown || '');
    const r = L.limparConversao(d.markdown || '', d.ligaduras || {}, precisa ? await tabelaLigaduras() : null);
    return { markdown: limpar(r.markdown), trocas: r.trocas };
  }
  function resumoLigaduras(trocas) {
    const tipos = [...new Set(Object.values(trocas || {}))];
    return tipos.length ? `Ligaduras do PDF sem texto reconstruídas pelo contexto (${tipos.join(', ')}). Confira nomes próprios e siglas.` : '';
  }

  /* ---------- worker ---------- */
  function abrirWorker() {
    if (worker) return worker;
    const W = window.ConversorWorker || Worker;
    worker = new W('conversor-worker.js?v=6.7', { type: 'module' });
    worker.pendentes = new Map();
    worker.onmessage = ev => {
      const d = ev.data || {};
      if (d.tipo === 'progresso') return status(d.texto);
      const p = worker.pendentes.get(d.id); if (!p) return;
      worker.pendentes.delete(d.id);
      d.tipo === 'erro' ? p.rej(new Error(d.mensagem)) : p.res(d);
    };
    worker.onerror = ev => {
      const msg = (ev && ev.message) || 'Failed to load conversor-worker';
      for (const p of worker.pendentes.values()) p.rej(new Error(msg));
      worker.pendentes.clear(); worker = null;
    };
    return worker;
  }
  function pedir(msg, transfer) {
    const w = abrirWorker(), id = ++seq;
    return new Promise((res, rej) => { w.pendentes.set(id, { res, rej }); w.postMessage({ ...msg, id }, transfer || []); });
  }

  /* ---------- tela ---------- */
  const el = () => document.getElementById('pdfmd');
  function status(t) { statusTexto = t || ''; const s = document.getElementById('pdfmdStatus'); if (s) s.textContent = statusTexto; }

  function cartao(r) {
    if (r.estado === 'fila') return `<article class="pdfmd-item"><h3>${e(r.nome)}</h3><p class="muted">Na fila · ${num(r.kb)} KB</p></article>`;
    if (r.estado === 'convertendo') return `<article class="pdfmd-item"><h3>${e(r.nome)}</h3><p class="muted">Convertendo… · ${num(r.kb)} KB</p></article>`;
    if (r.estado === 'erro') return `<article class="pdfmd-item erro"><h3>${e(r.nome)}</h3><p>${e(r.erro)}</p><button class="secondary" data-acao="remover" data-id="${r.id}">Remover da lista</button></article>`;
    const kbMd = Math.max(1, Math.round(new Blob([r.markdown]).size / 1024));
    const escaneado = pareceEscaneado(r.markdown, r.paginas);
    const grande = r.markdown.length > LIMITE_GEMINI;
    return `<article class="pdfmd-item" data-id="${r.id}"><h3>${e(r.nome)}</h3>
<p class="pdfmd-numeros">${r.paginas ? num(r.paginas) + ' página(s) · ' : ''}${num(r.markdown.length)} caracteres · ≈ ${num(estimarTokens(r.markdown))} tokens · PDF ${num(r.kb)} KB → Markdown ${num(kbMd)} KB · ${String(r.segundos ?? 0).replace('.', ',')} s</p>
${escaneado ? `<p class="notice61"><b>Pouco ou nenhum texto encontrado.</b> Este PDF parece ser digitalizado (imagem). O markitdown não faz OCR: gere antes um PDF pesquisável (por exemplo, com o reconhecimento de texto do Adobe Acrobat ou do próprio SEI) e converta de novo.</p>` : ''}
${r.ligaduras ? `<p class="muted">${e(r.ligaduras)}</p>` : ''}
${grande ? `<p class="muted">O texto passa de ${num(LIMITE_GEMINI)} caracteres, o limite de uma consulta ao Gemini aqui no site. Para o Gemini, leve só os trechos necessários; para outra IA, use o arquivo .md inteiro.</p>` : ''}
<div class="row"><button data-acao="baixar" data-id="${r.id}">Baixar .md</button><button class="secondary" data-acao="copiar" data-id="${r.id}">Copiar texto</button><button class="secondary" data-acao="ia" data-id="${r.id}">Usar nas Consultas de IA</button><button class="secondary" data-acao="remover" data-id="${r.id}">Remover da lista</button></div>
<details><summary>Prévia do Markdown${r.markdown.length > PREVIA ? ' (início)' : ''}</summary><pre class="pdfmd-previa">${e(r.markdown.slice(0, PREVIA))}${r.markdown.length > PREVIA ? '\n…' : ''}</pre></details></article>`;
  }

  function lista() {
    const box = document.getElementById('pdfmdLista'); if (!box) return;
    const prontos = resultados.filter(r => r.estado === 'pronto');
    box.innerHTML = resultados.slice().reverse().map(cartao).join('') +
      (prontos.length > 1 ? `<div class="row"><button class="secondary" data-acao="todos">Baixar todos em um único .md (${prontos.length})</button><button class="secondary" data-acao="limpar">Limpar lista</button></div>` : '');
  }

  function render(alvo) {
    alvo.innerHTML = `<section id="pdfmd">
<div class="hero61"><small>INSTRUÇÃO · FERRAMENTAS</small><h1>PDF para Markdown</h1><p>Converte PDFs em texto Markdown com o markitdown, da Microsoft. O resultado é mais leve para a IA: gasta menos tokens e preserva títulos, listas e tabelas.</p></div>
<div class="notice61"><b>O PDF não sai do seu computador.</b> A conversão roda dentro do navegador. Na primeira vez são baixados cerca de 10 MB de bibliotecas (Python no navegador e markitdown), o que leva de 10 a 30 segundos; depois ficam no cache. PDFs digitalizados (imagem) não têm texto e precisam de OCR antes.</div>
<label for="pdfmdArquivos">Escolha um ou mais PDFs (até ${LIMITE_MB} MB cada)</label>
<input id="pdfmdArquivos" type="file" multiple accept=".pdf,application/pdf">
<p id="pdfmdStatus" role="status" aria-live="polite">${e(statusTexto)}</p>
<div id="pdfmdLista"></div>
<p class="muted">Confira sempre o texto convertido antes de usar: colunas, notas de rodapé e tabelas complexas podem sair fora de ordem. Antes de enviar a uma IA, observe as regras de sigilo e a LGPD (veja o guia nas Consultas de IA).</p></section>`;
    alvo.querySelector('#pdfmdArquivos').onchange = ev => { adicionar([...ev.target.files]); ev.target.value = ''; };
    alvo.querySelector('#pdfmd').onclick = clique;
    lista();
  }

  function adicionar(arquivos) {
    for (const f of arquivos) {
      const r = { id: 'r' + (++seq), nome: f.name, kb: Math.max(1, Math.round(f.size / 1024)), estado: 'fila' };
      resultados.push(r);
      if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { r.estado = 'erro'; r.erro = 'Escolha um arquivo PDF.'; continue; }
      if (f.size > LIMITE_MB * 1024 * 1024) { r.estado = 'erro'; r.erro = `O arquivo tem mais de ${LIMITE_MB} MB. Divida o PDF e converta por partes.`; continue; }
      fila = fila.then(() => converter(r, f));
    }
    lista();
    return fila;
  }

  async function converter(r, arquivo) {
    if (!resultados.includes(r)) return;
    r.estado = 'convertendo'; lista();
    if (!preparado) status('Preparando o conversor (só na primeira vez)…');
    try {
      const bytes = new Uint8Array(await arquivo.arrayBuffer());
      const d = await pedir({ tipo: 'converter', nome: r.nome, bytes }, [bytes.buffer]);
      preparado = true;
      const pos = await posProcessar(d);
      Object.assign(r, { estado: 'pronto', markdown: pos.markdown, ligaduras: resumoLigaduras(pos.trocas), paginas: d.paginas || 0, segundos: Math.round((d.segundos || 0) * 10) / 10 });
      status('Conversão concluída: ' + r.nome);
    } catch (err) {
      r.estado = 'erro'; r.erro = traduzirErro(err.message); status('');
    }
    lista();
  }

  function baixar(nome, texto) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/markdown;charset=utf-8' }));
    a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function usarNaIA(r) {
    const campo = document.getElementById('detail61');
    if (!campo) { status('As Consultas de IA ainda não carregaram. Use "Copiar texto" e cole no campo de trechos.'); return false; }
    const bloco = 'Documento: ' + r.nome + ' (convertido em Markdown)\n\n' + r.markdown.trim();
    campo.value = campo.value.trim() ? campo.value.trim() + '\n\n' + bloco : bloco;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    if (typeof go === 'function') go('assistentes');
    setTimeout(() => { campo.scrollIntoView?.({ block: 'center' }); campo.focus?.(); }, 0);
    return true;
  }

  async function clique(ev) {
    const b = ev.target.closest('button[data-acao]'); if (!b) return;
    const r = resultados.find(x => x.id === b.dataset.id);
    switch (b.dataset.acao) {
      case 'baixar': return baixar(nomeMd(r.nome), r.markdown);
      case 'copiar':
        try { await navigator.clipboard.writeText(r.markdown); status('Texto copiado: ' + r.nome); }
        catch { status('Não foi possível copiar automaticamente. Use "Baixar .md".'); }
        return;
      case 'ia': return usarNaIA(r);
      case 'remover': resultados.splice(resultados.indexOf(r), 1); return lista();
      case 'todos': return baixar('documentos-convertidos.md', juntar(resultados.filter(x => x.estado === 'pronto')));
      case 'limpar': for (let i = resultados.length - 1; i >= 0; i--) if (resultados[i].estado !== 'convertendo' && resultados[i].estado !== 'fila') resultados.splice(i, 1); return lista();
    }
  }

  window.conversorPDF = { nomeMd, estimarTokens, pareceEscaneado, limpar, posProcessar, resumoLigaduras, traduzirErro, juntar, adicionar, resultados, render, usarNaIA };

  /* ---------- aba ---------- */
  if (typeof tabModes === 'object' && typeof moduleView === 'function') {
    tabModes.conversor = 'pdfmd';
    const _cvModuleView = moduleView;
    moduleView = function (mode) {
      if (mode !== 'pdfmd') return _cvModuleView(mode);
      const alvo = $('extra'); alvo.hidden = false; $('editor').hidden = true; alvo.onclick = alvo.onchange = null; render(alvo);
    };
  }
})();
