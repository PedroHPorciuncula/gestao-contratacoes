/* ---- 6.10: Ferramentas de PDF (juntar, dividir, organizar páginas, OCR e PDF para Word) ----
   Tudo roda no navegador. Os arquivos não são enviados a nenhum servidor nem guardados: ficam só
   na memória desta aba enquanto ela estiver aberta. As bibliotecas (todas gratuitas) são baixadas
   só quando a ferramenta é usada pela primeira vez, do jsDelivr, com o unpkg como reserva:
     pdf-lib (juntar, dividir, girar, reordenar e gravar o texto do OCR no PDF),
     pdf.js (miniaturas, leitura do texto e imagem das páginas para o OCR),
     Tesseract.js com o idioma português (OCR) e docx (gerar o .docx).
   Se a CDN falhar, só a ferramenta avisa; o resto do site continua funcionando. */
(function () {
  const LIMITE_MB = 100;              // por arquivo (tudo fica na memória do navegador)
  const LIMITE_PAGINAS_OCR = 300;     // OCR é lento (alguns segundos por página)
  const MIN_TEXTO_PAGINA = 20;        // abaixo disso a página é tratada como imagem (sem texto)
  const CDNS = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'];
  const V = { pdflib: '1.17.1', pdfjs: '6.5.438', tesseract: '7.0.0', tesseractCore: '7.0.0', docx: '9.16.2' };
  const FERRAMENTAS = [
    ['juntar', 'Juntar PDFs'],
    ['dividir', 'Dividir PDF'],
    ['organizar', 'Girar e reordenar páginas'],
    ['ocr', 'OCR (PDF digitalizado)'],
    ['word', 'PDF para Word']
  ];

  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Number(n || 0).toLocaleString('pt-BR');
  const kb = bytes => Math.max(1, Math.round((bytes || 0) / 1024));
  const tamanho = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB' : num(kb(bytes)) + ' KB';

  /* ================= funções puras (testadas) ================= */

  // "1-3, 5, 8-" → [[0,1,2],[4],[7,8,9]] (índices a partir de 0). "fim" ou "-" no fim = última página.
  function interpretarIntervalos(texto, total) {
    const partes = String(texto || '').split(/[,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!partes.length) throw new Error('Informe as páginas, por exemplo: 1-3, 5, 8-fim.');
    return partes.map(p => {
      const m = p.match(/^(\d+|início|inicio)?\s*(?:(-|a|até|ate)\s*(\d+|fim|última|ultima)?)?$/);
      if (!m || (!m[1] && !m[2])) throw new Error(`Não entendi "${p}". Use números e hífen, por exemplo: 1-3, 5, 8-fim.`);
      const ini = !m[1] || /^in/.test(m[1]) ? 1 : Number(m[1]);
      const fim = !m[2] ? ini : (!m[3] || /^(fim|últ|ult)/.test(m[3]) ? total : Number(m[3]));
      if (ini < 1 || fim < 1 || ini > total || fim > total) throw new Error(`O intervalo "${p}" passa do total de ${total} página(s).`);
      if (fim < ini) throw new Error(`No intervalo "${p}" a página final vem antes da inicial.`);
      return Array.from({ length: fim - ini + 1 }, (_, i) => ini - 1 + i);
    });
  }
  function dividirACada(total, n) {
    n = Math.floor(Number(n));
    if (!(n >= 1)) throw new Error('Informe de quantas em quantas páginas dividir.');
    const grupos = [];
    for (let i = 0; i < total; i += n) grupos.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
    return grupos;
  }
  const descreverGrupo = g => g.length === 1 ? 'p' + (g[0] + 1) : 'p' + (g[0] + 1) + '-' + (g[g.length - 1] + 1);
  function nomeSaida(nome, sufixo, ext) {
    const base = String(nome || 'documento').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'documento';
    return base + (sufixo ? ' (' + sufixo + ')' : '') + '.' + (ext || 'pdf');
  }

  // Organização das páginas: lista de {origem (índice no PDF), giro (0/90/180/270)}.
  const organizacaoInicial = total => Array.from({ length: total }, (_, i) => ({ origem: i, giro: 0 }));
  function girar(lista, i, delta) { return lista.map((p, k) => k === i ? { ...p, giro: ((p.giro + delta) % 360 + 360) % 360 } : p); }
  const girarTodas = (lista, delta) => lista.map((p, i) => girar(lista, i, delta)[i]);
  function mover(lista, i, destino) {
    if (destino < 0 || destino >= lista.length || destino === i) return lista.slice();
    const nova = lista.slice(); const [p] = nova.splice(i, 1); nova.splice(destino, 0, p); return nova;
  }
  const excluir = (lista, i) => lista.filter((_, k) => k !== i);
  const inverter = lista => lista.slice().reverse();
  const foiAlterada = (lista, total) => lista.length !== total || lista.some((p, i) => p.origem !== i || p.giro);

  // Texto do pdf.js (itens com str e transform) → linhas ordenadas de cima para baixo.
  function agruparLinhas(itens) {
    const validos = (itens || []).filter(it => it && typeof it.str === 'string' && it.str.trim() && it.transform);
    const pedacos = validos.map(it => ({ texto: it.str, x: it.transform[4], y: it.transform[5], altura: Math.abs(it.height || it.transform[3] || 0) || 10, largura: it.width || 0 }));
    pedacos.sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas = [];
    for (const p of pedacos) {
      const l = linhas[linhas.length - 1];
      if (l && Math.abs(l.y - p.y) <= Math.max(2, Math.min(l.altura, p.altura) * 0.5)) l.pedacos.push(p);
      else linhas.push({ y: p.y, altura: p.altura, pedacos: [p] });
    }
    return linhas.map(l => {
      l.pedacos.sort((a, b) => a.x - b.x);
      let texto = '', fimAnterior = null;
      for (const p of l.pedacos) {
        if (fimAnterior !== null && !/\s$/.test(texto) && !/^\s/.test(p.texto) && p.x - fimAnterior > p.altura * 0.15) texto += ' ';
        texto += p.texto; fimAnterior = p.x + p.largura;
      }
      return { texto: texto.replace(/\s+/g, ' ').trim(), y: l.y, x: l.pedacos[0].x, fim: fimAnterior, altura: Math.max(...l.pedacos.map(p => p.altura)) };
    }).filter(l => l.texto);
  }
  const mediana = v => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  // Linhas → parágrafos. Quebra quando o espaço entre linhas cresce, quando a fonte muda de tamanho
  // ou quando a linha começa com marcador de lista/artigo. Hífen de fim de linha é desfeito.
  function linhasParaParagrafos(linhas) {
    if (!linhas || !linhas.length) return [];
    const corpo = mediana(linhas.map(l => l.altura)) || 10;
    const passos = []; for (let i = 1; i < linhas.length; i++) { const d = linhas[i - 1].y - linhas[i].y; if (d > 0) passos.push(d); }
    const passo = mediana(passos) || corpo * 1.2;
    // linha que termina bem antes da margem direita costuma fechar o parágrafo
    const fins = linhas.filter(l => l.altura < corpo * 1.25 && l.fim).map(l => l.fim).sort((a, b) => a - b);
    const margem = fins.length >= 2 ? fins[Math.floor((fins.length - 1) * 0.9)] : Infinity;
    const minX = Math.min(...linhas.map(l => l.x));
    const inicioItem = /^(?:[-•●▪–]\s|\(?[a-z]\)\s|\d+(?:\.\d+)*[.)]?\s|(?:art|§)\.?\s*\d|[IVXLC]+\s*[-–.]\s|cl[áa]usula\b|par[áa]grafo\b)/i;
    const paragrafos = []; let atual = null;
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i], ant = linhas[i - 1];
      const titulo = l.altura >= corpo * 1.25 || (l.texto.length <= 90 && l.texto === l.texto.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(l.texto));
      const novo = !atual || !ant || (ant.y - l.y) > passo * 1.45 || (ant.y - l.y) < 0 || titulo !== atual.titulo ||
        Math.abs(l.altura - ant.altura) > corpo * 0.2 || inicioItem.test(l.texto) || (ant.fim && ant.fim < margem - corpo * 3 && (/[.:;!?)]$/.test(ant.texto) || ant.fim - ant.x < (margem - minX) * 0.7)) || (/[.:;]$/.test(ant.texto) && l.x - ant.x > corpo * 0.8);
      if (novo) { atual = { texto: l.texto, titulo }; paragrafos.push(atual); continue; }
      if (/[A-Za-zÀ-ÿ]-$/.test(atual.texto) && /^[a-zà-ÿ]/.test(l.texto)) atual.texto = atual.texto.slice(0, -1) + l.texto;
      else atual.texto += ' ' + l.texto;
    }
    return paragrafos;
  }
  // Resultado do Tesseract → parágrafos. Usa as linhas com posição (mesma regra do texto do PDF);
  // sem posições, usa os parágrafos que o próprio Tesseract detectou.
  function paragrafosDoOcr(dados) {
    const linhas = [];
    for (const b of (dados && dados.blocks) || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
      const t = String(l.text || '').replace(/\s+/g, ' ').trim(), bb = l.bbox;
      if (t && bb) linhas.push({ texto: t, y: -bb.y1, x: bb.x0, fim: bb.x1, altura: Math.max(1, bb.y1 - bb.y0) });
    }
    if (linhas.length) return linhasParaParagrafos(linhas);
    const saida = [];
    for (const b of (dados && dados.blocks) || []) for (const p of b.paragraphs || []) {
      const linhas = (p.lines || []).map(l => String(l.text || '').trim()).filter(Boolean);
      let texto = '';
      for (const l of linhas) texto = /[A-Za-zÀ-ÿ]-$/.test(texto) && /^[a-zà-ÿ]/.test(l) ? texto.slice(0, -1) + l : (texto ? texto + ' ' + l : l);
      if (texto) saida.push({ texto, titulo: false });
    }
    if (!saida.length && dados && dados.text) for (const t of String(dados.text).split(/\n\s*\n/)) { const x = t.replace(/\s*\n\s*/g, ' ').trim(); if (x) saida.push({ texto: x, titulo: false }); }
    return saida;
  }
  // A fonte padrão do PDF (Helvetica) só codifica o conjunto WinAnsi (Latin-1 e alguns sinais).
  const EXTRA_WINANSI = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
  function paraWinAnsi(s) {
    return String(s || '').normalize('NFC').replace(/\u00ad/g, '').replace(/[\u0000-\u001f]/g, ' ').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, c => EXTRA_WINANSI.includes(c) ? c : '?');
  }
  function traduzirErro(err) {
    const m = String((err && err.message) || err || '');
    if (err && err.amigavel) return m;
    if (/encrypt|password|senha/i.test(m)) return 'O PDF está protegido por senha ou criptografado. Gere uma cópia sem proteção e tente de novo.';
    if (/No PDF header|Failed to parse|Invalid PDF|InvalidPDF|is not a PDF|parse/i.test(m)) return 'O arquivo não parece ser um PDF válido ou está corrompido.';
    if (/out of memory|Array buffer allocation|RangeError/i.test(m)) return 'Faltou memória no navegador. Feche outras abas ou divida o PDF em partes menores.';
    return 'Não foi possível concluir: ' + m.slice(0, 300);
  }
  const erroAmigavel = msg => Object.assign(new Error(msg), { amigavel: true });

  /* ================= carregador preguiçoso das bibliotecas ================= */
  const carregadas = {};
  function carregarScript(url) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      const t = setTimeout(() => { s.remove(); rej(new Error('tempo esgotado: ' + url)); }, 60000);
      s.src = url; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = () => { clearTimeout(t); res(); };
      s.onerror = () => { clearTimeout(t); s.remove(); rej(new Error('falha ao baixar ' + url)); };
      document.head.appendChild(s);
    });
  }
  const NOMES_BIB = { pdflib: 'pdf-lib', pdfjs: 'pdf.js', tesseract: 'Tesseract.js (OCR)', docx: 'docx (Word)' };
  async function porCdn(nome, tentar) {
    let ultimo;
    for (const base of CDNS) { try { return await tentar(base); } catch (err) { ultimo = err; } }
    console.warn('[ferramentas-pdf]', nome, ultimo);
    throw erroAmigavel(`Não foi possível baixar a biblioteca ${NOMES_BIB[nome]}. Verifique a internet; a rede do órgão pode estar bloqueando cdn.jsdelivr.net e unpkg.com. O restante do site continua funcionando normalmente.`);
  }
  function bib(nome) {
    if (carregadas[nome]) return carregadas[nome];
    const p = (async () => {
      const w = window;
      if (nome === 'pdflib') return w.PDFLib || porCdn(nome, async base => { await carregarScript(`${base}pdf-lib@${V.pdflib}/dist/pdf-lib.min.js`); if (!w.PDFLib) throw new Error('PDFLib ausente'); return w.PDFLib; });
      if (nome === 'docx') return w.docx || porCdn(nome, async base => { await carregarScript(`${base}docx@${V.docx}/dist/index.iife.js`); if (!w.docx) throw new Error('docx ausente'); return w.docx; });
      if (nome === 'tesseract') return w.Tesseract ? { T: w.Tesseract, base: CDNS[0] } : porCdn(nome, async base => { await carregarScript(`${base}tesseract.js@${V.tesseract}/dist/tesseract.min.js`); if (!w.Tesseract) throw new Error('Tesseract ausente'); return { T: w.Tesseract, base }; });
      if (nome === 'pdfjs') return w.pdfjsLib || porCdn(nome, async base => {
        const raiz = `${base}pdfjs-dist@${V.pdfjs}/legacy/build/`;
        const lib = await import(raiz + 'pdf.min.mjs');
        lib.GlobalWorkerOptions.workerSrc = raiz + 'pdf.worker.min.mjs';
        return lib;
      });
      throw new Error('biblioteca desconhecida: ' + nome);
    })();
    carregadas[nome] = p;
    p.catch(() => { if (carregadas[nome] === p) delete carregadas[nome]; });   // permite tentar de novo
    return p;
  }

  /* ================= operações ================= */
  async function abrirPdfLib(bytes) {
    const { PDFDocument } = await bib('pdflib');
    return PDFDocument.load(bytes, { updateMetadata: false });
  }
  async function salvar(doc) { return doc.save({ useObjectStreams: true }); }

  async function juntarPdfs(lista) {
    const { PDFDocument } = await bib('pdflib');
    const saida = await PDFDocument.create();
    for (const item of lista) {
      let doc;
      try { doc = await PDFDocument.load(item.bytes, { updateMetadata: false }); }
      catch (err) { throw erroAmigavel(item.nome + ': ' + traduzirErro(err)); }
      const paginas = await saida.copyPages(doc, doc.getPageIndices());
      paginas.forEach(p => saida.addPage(p));
    }
    return salvar(saida);
  }
  async function extrairGrupos(bytes, grupos) {
    const { PDFDocument } = await bib('pdflib');
    const origem = await abrirPdfLib(bytes);
    const saidas = [];
    for (const g of grupos) {
      const d = await PDFDocument.create();
      (await d.copyPages(origem, g)).forEach(p => d.addPage(p));
      saidas.push(await salvar(d));
    }
    return saidas;
  }
  async function organizarPdf(bytes, lista) {
    const { PDFDocument, degrees } = await bib('pdflib');
    if (!lista.length) throw erroAmigavel('Todas as páginas foram excluídas. Mantenha ao menos uma.');
    const origem = await abrirPdfLib(bytes);
    const d = await PDFDocument.create();
    const copias = await d.copyPages(origem, lista.map(p => p.origem));
    copias.forEach((pg, i) => {
      if (lista[i].giro) pg.setRotation(degrees((((pg.getRotation().angle || 0) + lista[i].giro) % 360 + 360) % 360));
      d.addPage(pg);
    });
    return salvar(d);
  }

  // pdf.js: abre o documento a partir de uma cópia (o pdf.js transfere o buffer para o worker).
  async function abrirPdfJs(bytes) {
    const lib = await bib('pdfjs');
    return lib.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
  }
  async function textoDaPagina(pagina) {
    const c = await pagina.getTextContent();
    return agruparLinhas(c.items);
  }
  async function imagemDaPagina(pagina, larguraAlvo) {
    const base = pagina.getViewport({ scale: 1 });
    const escala = Math.min(4.2, Math.max(1, larguraAlvo / base.width));
    const viewport = pagina.getViewport({ scale: escala });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pagina.render({ canvasContext: ctx, canvas, viewport }).promise;
    return { canvas, viewport };
  }
  let ocrWorker = null;
  async function obterOcr(progresso) {
    if (ocrWorker) return ocrWorker;
    const { T, base } = await bib('tesseract');
    const opcoes = { logger: m => { if (m && m.status && /load|initializ|download/i.test(m.status)) progresso?.('Preparando o OCR em português (só na primeira vez)…'); } };
    if (!base.includes('jsdelivr')) Object.assign(opcoes, {
      workerPath: `${base}tesseract.js@${V.tesseract}/dist/worker.min.js`,
      corePath: `${base}tesseract.js-core@${V.tesseractCore}`,
      langPath: `${base}@tesseract.js-data/por/4.0.0_best_int`
    });
    try { ocrWorker = await T.createWorker('por', 1, opcoes); }
    catch (err) { console.warn('[ferramentas-pdf] OCR', err); throw erroAmigavel('Não foi possível preparar o OCR (bibliotecas ou dicionário de português não baixaram). Verifique a internet e tente de novo.'); }
    return ocrWorker;
  }
  async function reconhecer(canvas, progresso) {
    const w = await obterOcr(progresso);
    const r = await w.recognize(canvas, {}, { text: true, blocks: true });
    return r.data || {};
  }

  // OCR: mantém a página original e escreve por cima o texto reconhecido, invisível
  // (o PDF fica pesquisável e copiável, sem perder qualidade nem crescer muito).
  async function ocrPdf(bytes, { todas = false, progresso } = {}) {
    const { StandardFonts, degrees } = await bib('pdflib');
    const pdfjs = await abrirPdfJs(bytes);
    if (pdfjs.numPages > LIMITE_PAGINAS_OCR) throw erroAmigavel(`O PDF tem ${num(pdfjs.numPages)} páginas. Para o OCR, divida em partes de até ${LIMITE_PAGINAS_OCR} páginas.`);
    const doc = await abrirPdfLib(bytes);
    const fonte = await doc.embedFont(StandardFonts.Helvetica);
    const paginasPdf = doc.getPages();
    const textos = []; let feitas = 0, puladas = 0;
    for (let n = 1; n <= pdfjs.numPages; n++) {
      const pag = await pdfjs.getPage(n);
      const linhas = await textoDaPagina(pag);
      const jaTem = linhas.reduce((s, l) => s + l.texto.length, 0) >= MIN_TEXTO_PAGINA;
      if (jaTem && !todas) { puladas++; textos.push(linhasParaParagrafos(linhas)); continue; }
      progresso?.(`Reconhecendo o texto da página ${n} de ${pdfjs.numPages}…`);
      const { canvas, viewport } = await imagemDaPagina(pag, 2480);
      const dados = await reconhecer(canvas, progresso);
      const alvo = paginasPdf[n - 1], giro = (viewport.rotation || 0) % 360;
      for (const b of dados.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) {
        const texto = paraWinAnsi(w.text).trim(); const bb = w.bbox;
        if (!texto || !bb || (w.confidence ?? 100) < 15) continue;
        const [x, y] = viewport.convertToPdfPoint(bb.x0, bb.y1);
        const [x2, y2] = viewport.convertToPdfPoint(bb.x1, bb.y0);
        const larg = giro % 180 ? Math.abs(y2 - y) : Math.abs(x2 - x), alt = giro % 180 ? Math.abs(x2 - x) : Math.abs(y2 - y);
        const base = fonte.widthOfTextAtSize(texto, 1) || 1;
        const tam = Math.max(1, Math.min(alt * 1.6, larg / base));
        try { alvo.drawText(texto, { x, y, size: tam, font: fonte, opacity: 0, rotate: degrees(giro) }); } catch { /* caractere fora da fonte: ignora a palavra */ }
      }
      textos.push(paragrafosDoOcr(dados)); feitas++;
      canvas.width = canvas.height = 0;
    }
    pdfjs.destroy?.();
    const pdf = await salvar(doc);
    return { pdf, textos, feitas, puladas, paginas: pdfjs.numPages };
  }

  // PDF → Word: texto das páginas com texto; OCR nas páginas digitalizadas (se marcado).
  async function pdfParaWord(bytes, { ocr = true, nome = 'documento.pdf', progresso } = {}) {
    const D = await bib('docx');
    const pdfjs = await abrirPdfJs(bytes);
    const paginas = []; let comOcr = 0, semTexto = 0;
    for (let n = 1; n <= pdfjs.numPages; n++) {
      progresso?.(`Lendo a página ${n} de ${pdfjs.numPages}…`);
      const pag = await pdfjs.getPage(n);
      const linhas = await textoDaPagina(pag);
      if (linhas.reduce((s, l) => s + l.texto.length, 0) >= MIN_TEXTO_PAGINA) { paginas.push(linhasParaParagrafos(linhas)); continue; }
      if (!ocr) { semTexto++; paginas.push([]); continue; }
      progresso?.(`Página ${n} de ${pdfjs.numPages} sem texto: reconhecendo com OCR…`);
      const { canvas } = await imagemDaPagina(pag, 2480);
      paginas.push(paragrafosDoOcr(await reconhecer(canvas, progresso))); comOcr++;
      canvas.width = canvas.height = 0;
    }
    pdfjs.destroy?.();
    const docx = await montarDocx(D, paginas, nome);
    return { docx, paginas: paginas.length, comOcr, semTexto };
  }
  async function montarDocx(D, paginas, nome) {
    const filhos = [];
    paginas.forEach((pars, i) => {
      const lista = pars.length ? pars : [{ texto: '', titulo: false }];
      lista.forEach((p, k) => filhos.push(new D.Paragraph({
        pageBreakBefore: i > 0 && k === 0,
        spacing: { after: 120 },
        children: [new D.TextRun({ text: p.texto, bold: !!p.titulo })]
      })));
    });
    const doc = new D.Document({
      creator: 'Gestão de Contratações Públicas',
      title: String(nome).replace(/\.pdf$/i, ''),
      styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
      sections: [{ children: filhos }]
    });
    return new Uint8Array(await D.Packer.toArrayBuffer(doc));
  }

  /* ================= tela ================= */
  const estado = { ferramenta: 'juntar', arquivos: [], org: null, resultados: [], status: '', ocupado: false };
  let seq = 0;

  function baixar(r) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([r.bytes], { type: r.tipo }));
    a.download = r.nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function entregar(lista, aviso) {
    // download imediato quando há um único arquivo; com vários, ficam os botões (o navegador
    // costuma bloquear vários downloads automáticos de uma vez).
    const novos = lista.map(r => ({ id: 'r' + (++seq), ...r }));
    estado.resultados.unshift(...novos);
    if (novos.length === 1) baixar(novos[0]);
    status(aviso || (novos.length === 1 ? 'Pronto. O download de ' + novos[0].nome + ' começou.' : `Pronto: ${novos.length} arquivos. Use os botões abaixo para baixar.`));
    desenharResultados();
  }
  const raiz = () => document.getElementById('pdftools');
  function status(t) { estado.status = t || ''; const s = document.getElementById('pdftStatus'); if (s) s.textContent = estado.status; }

  function render(alvo) {
    alvo.innerHTML = `<section id="pdftools">
<div class="hero61"><small>INSTRUÇÃO · FERRAMENTAS</small><h1>Ferramentas de PDF</h1><p>Juntar, dividir, girar e reordenar páginas, OCR em português para PDF digitalizado e conversão para Word.</p></div>
<div class="notice61"><b>Os arquivos não saem do seu computador.</b> Tudo é feito dentro do navegador: nada é enviado a servidor nem fica guardado. Por isso não existe link de download que expira em 5 minutos: o arquivo pronto é baixado na hora. Ao fechar ou recarregar a página, tudo some da memória. Na primeira vez, cada ferramenta baixa as suas bibliotecas gratuitas (o OCR baixa cerca de 8 MB, uma vez só; depois fica no cache).</div>
<div class="pdft-ferramentas" role="tablist" aria-label="Ferramenta">${FERRAMENTAS.map(([id, nome]) => `<button type="button" role="tab" data-ferramenta="${id}" aria-selected="${estado.ferramenta === id}" class="${estado.ferramenta === id ? '' : 'secondary'}">${nome}</button>`).join('')}</div>
<div id="pdftPainel" class="pdft-painel"></div>
<p id="pdftStatus" role="status" aria-live="polite">${e(estado.status)}</p>
<div id="pdftResultados"></div>
<p class="muted">Confira sempre o arquivo gerado. O OCR e a conversão para Word reconhecem o texto, mas não reproduzem a diagramação exata (colunas, tabelas e notas podem sair fora de ordem). Observe as regras de sigilo e a LGPD ao compartilhar documentos.</p></section>`;
    const s = alvo.querySelector('#pdftools');
    s.onclick = clique; s.onchange = mudanca;
    s.addEventListener('dragstart', arrastarInicio); s.addEventListener('dragover', ev => { if (ev.target.closest?.('.pdft-pagina')) ev.preventDefault(); }); s.addEventListener('drop', soltar);
    desenharPainel(); desenharResultados();
  }

  function seletor(multiplo, rotulo) {
    return `<label for="pdftArquivos">${rotulo}</label><input id="pdftArquivos" type="file" ${multiplo ? 'multiple' : ''} accept=".pdf,application/pdf">`;
  }
  function listaArquivos() {
    if (!estado.arquivos.length) return '';
    const total = estado.arquivos.reduce((s, a) => s + a.bytes.length, 0);
    return `<ol class="pdft-arquivos">${estado.arquivos.map((a, i) => `<li><span>${e(a.nome)} <small class="muted">${tamanho(a.bytes.length)}${a.paginas ? ' · ' + num(a.paginas) + ' pág.' : ''}</small></span>
<span class="pdft-mini">${estado.ferramenta === 'juntar' ? `<button type="button" class="secondary" data-acao="subir" data-i="${i}" aria-label="Subir ${e(a.nome)}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="secondary" data-acao="descer" data-i="${i}" aria-label="Descer ${e(a.nome)}" ${i < estado.arquivos.length - 1 ? '' : 'disabled'}>↓</button>` : ''}<button type="button" class="secondary" data-acao="tirar" data-i="${i}" aria-label="Retirar ${e(a.nome)}">Retirar</button></span></li>`).join('')}</ol>
${estado.arquivos.length > 1 ? `<p class="muted">${estado.arquivos.length} arquivos · ${tamanho(total)}</p>` : ''}`;
  }

  function desenharPainel() {
    const p = document.getElementById('pdftPainel'); if (!p) return;
    const f = estado.ferramenta, a = estado.arquivos[0], oc = estado.ocupado ? 'disabled' : '';
    if (f === 'juntar') p.innerHTML = `<h2>Juntar PDFs</h2>${seletor(true, 'Escolha dois ou mais PDFs (pode escolher de novo para acrescentar)')}${listaArquivos()}
<p class="muted">A ordem da lista é a ordem do arquivo final. Use ↑ e ↓ para ajustar.</p><div class="row"><button type="button" data-acao="executar" ${oc} ${estado.arquivos.length < 2 ? 'disabled' : ''}>Juntar e baixar</button></div>`;
    if (f === 'dividir') p.innerHTML = `<h2>Dividir PDF</h2>${seletor(false, 'Escolha o PDF')}${listaArquivos()}
${a ? `<fieldset class="pdft-opcoes"><legend>Como dividir</legend>
<label><input type="radio" name="pdftModo" value="intervalos" checked> Por intervalos: cada intervalo vira um arquivo</label>
<label><input type="radio" name="pdftModo" value="extrair"> Extrair páginas: um único arquivo só com as páginas escolhidas</label>
<label for="pdftIntervalos">Páginas (de 1 a ${num(a.paginas)})</label><input id="pdftIntervalos" placeholder="Ex.: 1-3, 5, 8-fim" value="1-${a.paginas}">
<label><input type="radio" name="pdftModo" value="cada"> A cada <input id="pdftCada" type="number" min="1" value="1" class="pdft-n" aria-label="Número de páginas por arquivo"> página(s) por arquivo</label></fieldset>
<div class="row"><button type="button" data-acao="executar" ${oc}>Dividir</button></div>` : ''}`;
    if (f === 'organizar') p.innerHTML = `<h2>Girar e reordenar páginas</h2>${seletor(false, 'Escolha o PDF')}${listaArquivos()}
${a && estado.org ? `<div class="row"><button type="button" class="secondary" data-acao="girar-todas" data-delta="-90">⟲ Girar todas à esquerda</button><button type="button" class="secondary" data-acao="girar-todas" data-delta="90">⟳ Girar todas à direita</button><button type="button" class="secondary" data-acao="inverter">Inverter a ordem</button><button type="button" class="secondary" data-acao="restaurar">Desfazer tudo</button></div>
<p class="muted">Arraste as miniaturas ou use as setas para mudar a ordem. ${num(estado.org.length)} de ${num(a.paginas)} página(s) no arquivo final.</p>
<div class="pdft-paginas">${estado.org.map((pg, i) => `<figure class="pdft-pagina" draggable="true" data-i="${i}"><div class="pdft-mini-img" style="transform:rotate(${pg.giro}deg)">${a.miniaturas?.[pg.origem] ? `<img alt="" src="${a.miniaturas[pg.origem]}">` : `<span>${pg.origem + 1}</span>`}</div>
<figcaption>Pág. ${pg.origem + 1}${pg.giro ? ' · ' + ({ 90: 'girada à direita', 180: 'de cabeça para baixo', 270: 'girada à esquerda' })[pg.giro] : ''}</figcaption><div class="pdft-mini"><button type="button" class="secondary" data-acao="esq" data-i="${i}" aria-label="Mover a página ${pg.origem + 1} para trás" ${i ? '' : 'disabled'}>←</button><button type="button" class="secondary" data-acao="g-" data-i="${i}" aria-label="Girar a página ${pg.origem + 1} à esquerda">⟲</button><button type="button" class="secondary" data-acao="g+" data-i="${i}" aria-label="Girar a página ${pg.origem + 1} à direita">⟳</button><button type="button" class="secondary" data-acao="dir" data-i="${i}" aria-label="Mover a página ${pg.origem + 1} para a frente" ${i < estado.org.length - 1 ? '' : 'disabled'}>→</button><button type="button" class="secondary" data-acao="excluir" data-i="${i}" aria-label="Excluir a página ${pg.origem + 1}">✕</button></div></figure>`).join('')}</div>
<div class="row"><button type="button" data-acao="executar" ${oc}>Salvar e baixar</button></div>` : ''}`;
    if (f === 'ocr') p.innerHTML = `<h2>OCR para PDF digitalizado</h2><p>Reconhece o texto (em português) das páginas que são só imagem e devolve o mesmo PDF, agora pesquisável e com texto copiável. A aparência das páginas não muda.</p>${seletor(false, 'Escolha o PDF digitalizado')}${listaArquivos()}
${a ? `<fieldset class="pdft-opcoes"><legend>Páginas</legend><label><input type="radio" name="pdftOcrTodas" value="nao" checked> Só as páginas sem texto (recomendado)</label><label><input type="radio" name="pdftOcrTodas" value="sim"> Todas as páginas</label>
<label><input type="checkbox" id="pdftOcrTxt"> Baixar também o texto reconhecido (.txt)</label></fieldset>
<p class="muted">Leva alguns segundos por página. Mantenha esta aba aberta até terminar.</p><div class="row"><button type="button" data-acao="executar" ${oc}>Fazer OCR</button></div>` : ''}`;
    if (f === 'word') p.innerHTML = `<h2>PDF para Word (.docx)</h2><p>Gera um documento Word editável com o texto do PDF, em parágrafos e uma página do Word para cada página do PDF.</p>${seletor(false, 'Escolha o PDF')}${listaArquivos()}
${a ? `<fieldset class="pdft-opcoes"><legend>Opções</legend><label><input type="checkbox" id="pdftWordOcr" checked> Fazer OCR em português nas páginas digitalizadas (sem texto)</label></fieldset>
<p class="muted">O Word sai com o texto, sem imagens e sem a diagramação original. Títulos em caixa alta ou fonte maior saem em negrito.</p><div class="row"><button type="button" data-acao="executar" ${oc}>Converter para Word</button></div>` : ''}`;
    const inp = p.querySelector('#pdftArquivos');
    if (inp) inp.onchange = ev => { ev.stopPropagation(); const fs = [...ev.target.files]; ev.target.value = ''; adicionar(fs); };
  }

  function desenharResultados() {
    const box = document.getElementById('pdftResultados'); if (!box) return;
    box.innerHTML = estado.resultados.length ? `<h3>Arquivos gerados nesta sessão</h3><ul class="pdft-resultados">${estado.resultados.map(r => `<li><span>${e(r.nome)} <small class="muted">${tamanho(r.bytes.length)}${r.detalhe ? ' · ' + e(r.detalhe) : ''}</small></span><span class="pdft-mini"><button type="button" data-acao="baixar" data-id="${r.id}">Baixar</button><button type="button" class="secondary" data-acao="descartar" data-id="${r.id}">Descartar</button></span></li>`).join('')}</ul>
${estado.resultados.length > 1 ? `<div class="row"><button type="button" class="secondary" data-acao="descartar-todos">Descartar todos</button></div>` : ''}` : '';
  }

  async function lerArquivo(f) {
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') throw erroAmigavel(f.name + ': escolha um arquivo PDF.');
    if (f.size > LIMITE_MB * 1048576) throw erroAmigavel(`${f.name}: o arquivo tem mais de ${LIMITE_MB} MB.`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    let paginas = 0;
    try { paginas = (await abrirPdfLib(bytes)).getPageCount(); }
    catch (err) { throw erroAmigavel(f.name + ': ' + traduzirErro(err)); }
    return { nome: f.name, bytes, paginas };
  }
  async function adicionar(arquivos) {
    if (!arquivos.length) return;
    status('Lendo ' + (arquivos.length > 1 ? arquivos.length + ' arquivos' : arquivos[0].name) + '…');
    const erros = [], lidos = [];
    for (const f of arquivos) { try { lidos.push(await lerArquivo(f)); } catch (err) { erros.push(traduzirErro(err)); } }
    if (estado.ferramenta === 'juntar') estado.arquivos.push(...lidos);
    else if (lidos.length) { estado.arquivos = [lidos[0]]; estado.org = organizacaoInicial(lidos[0].paginas); }
    status(erros.join(' ') || '');
    desenharPainel();
    if (estado.ferramenta === 'organizar' && lidos.length) await gerarMiniaturas(estado.arquivos[0]);
  }
  async function gerarMiniaturas(a) {
    if (a.miniaturas) return;
    a.miniaturas = {};
    let doc;
    try { doc = await abrirPdfJs(a.bytes); }
    catch (err) { console.warn('[ferramentas-pdf] miniaturas', err); status('Miniaturas indisponíveis (a biblioteca pdf.js não carregou). Dá para organizar pelos números das páginas.'); return; }
    const limite = Math.min(doc.numPages, 400);
    for (let n = 1; n <= limite; n++) {
      if (estado.arquivos[0] !== a) break;
      try {
        const pag = await doc.getPage(n);
        const { canvas } = await imagemDaPagina(pag, 150);
        a.miniaturas[n - 1] = canvas.toDataURL('image/jpeg', 0.7);
        canvas.width = canvas.height = 0;
        if (n % 8 === 0 || n === limite) desenharPainel();
      } catch (err) { console.warn('[ferramentas-pdf] miniatura', n, err); }
    }
    doc.destroy?.();
  }

  async function executar() {
    const f = estado.ferramenta, a = estado.arquivos[0], p = raiz();
    if (!a || estado.ocupado) return;
    estado.ocupado = true;
    const botao = p.querySelector('[data-acao="executar"]'); if (botao) botao.disabled = true;
    const inicio = Date.now();
    const segs = () => ((Date.now() - inicio) / 1000).toFixed(1).replace('.', ',') + ' s';
    try {
      if (f === 'juntar') {
        status('Juntando…');
        const bytes = await juntarPdfs(estado.arquivos);
        const paginas = estado.arquivos.reduce((s, x) => s + x.paginas, 0);
        entregar([{ nome: nomeSaida(a.nome, 'juntado'), bytes, tipo: 'application/pdf', detalhe: `${estado.arquivos.length} arquivos, ${num(paginas)} páginas` }]);
      }
      if (f === 'dividir') {
        const modo = (p.querySelector('input[name="pdftModo"]:checked') || {}).value || 'intervalos';
        let grupos = modo === 'cada' ? dividirACada(a.paginas, p.querySelector('#pdftCada').value) : interpretarIntervalos(p.querySelector('#pdftIntervalos').value, a.paginas);
        if (modo === 'extrair') grupos = [grupos.flat()];
        status('Dividindo…');
        const saidas = await extrairGrupos(a.bytes, grupos);
        entregar(saidas.map((bytes, i) => ({ nome: nomeSaida(a.nome, modo === 'extrair' ? 'páginas extraídas' : descreverGrupo(grupos[i])), bytes, tipo: 'application/pdf', detalhe: num(grupos[i].length) + ' pág.' })));
      }
      if (f === 'organizar') {
        status('Salvando…');
        const bytes = await organizarPdf(a.bytes, estado.org);
        entregar([{ nome: nomeSaida(a.nome, 'organizado'), bytes, tipo: 'application/pdf', detalhe: num(estado.org.length) + ' pág.' }]);
      }
      if (f === 'ocr') {
        const todas = (p.querySelector('input[name="pdftOcrTodas"]:checked') || {}).value === 'sim';
        const txt = p.querySelector('#pdftOcrTxt')?.checked;
        status('Preparando o OCR…');
        const r = await ocrPdf(a.bytes, { todas, progresso: status });
        const saida = [{ nome: nomeSaida(a.nome, 'OCR'), bytes: r.pdf, tipo: 'application/pdf', detalhe: `OCR em ${num(r.feitas)} de ${num(r.paginas)} pág.` }];
        if (txt) saida.push({ nome: nomeSaida(a.nome, 'OCR', 'txt'), bytes: new TextEncoder().encode(r.textos.map((ps, i) => `--- Página ${i + 1} ---\n\n` + ps.map(x => x.texto).join('\n\n')).join('\n\n') + '\n'), tipo: 'text/plain;charset=utf-8' });
        entregar(saida, r.feitas
          ? `OCR concluído em ${segs()}: ${num(r.feitas)} página(s) reconhecida(s)${r.puladas ? `, ${num(r.puladas)} já tinham texto` : ''}.${saida.length > 1 ? ' Use os botões abaixo para baixar.' : ' O download começou.'}`
          : 'Todas as páginas já tinham texto; nada a reconhecer. Se o texto estiver ruim, marque "Todas as páginas".');
      }
      if (f === 'word') {
        const ocr = !!p.querySelector('#pdftWordOcr')?.checked;
        const r = await pdfParaWord(a.bytes, { ocr, nome: a.nome, progresso: status });
        entregar([{ nome: nomeSaida(a.nome, '', 'docx'), bytes: r.docx, tipo: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', detalhe: num(r.paginas) + ' pág.' + (r.comOcr ? ` (${num(r.comOcr)} com OCR)` : '') }],
          `Word gerado em ${segs()}. O download começou.` + (r.semTexto ? ` ${num(r.semTexto)} página(s) sem texto ficaram em branco: marque o OCR para reconhecê-las.` : ''));
      }
    } catch (err) {
      console.warn('[ferramentas-pdf]', err);
      status(traduzirErro(err));
    } finally {
      estado.ocupado = false;
      if (botao && botao.isConnected) botao.disabled = false;
    }
  }

  let arrastando = null;
  function arrastarInicio(ev) { const fig = ev.target.closest?.('.pdft-pagina'); if (fig) { arrastando = Number(fig.dataset.i); ev.dataTransfer?.setData('text/plain', fig.dataset.i); } }
  function soltar(ev) {
    const fig = ev.target.closest?.('.pdft-pagina'); if (!fig || arrastando === null) return;
    ev.preventDefault(); estado.org = mover(estado.org, arrastando, Number(fig.dataset.i)); arrastando = null; desenharPainel();
  }
  function mudanca(ev) {
    if (ev.target.id === 'pdftIntervalos' || ev.target.id === 'pdftCada') {
      const v = ev.target.id === 'pdftCada' ? 'cada' : 'intervalos';
      const r = raiz().querySelector(`input[name="pdftModo"][value="${v}"]`); if (r && !raiz().querySelector('input[name="pdftModo"][value="extrair"]:checked')) r.checked = true;
    }
  }
  function clique(ev) {
    const t = ev.target.closest('button'); if (!t) return;
    if (t.dataset.ferramenta) {
      if (estado.ocupado) return;
      const antes = estado.ferramenta; estado.ferramenta = t.dataset.ferramenta;
      if (antes === 'juntar' || estado.ferramenta === 'juntar') estado.arquivos = estado.arquivos.slice(0, estado.ferramenta === 'juntar' ? Infinity : 1);
      if (estado.arquivos[0]) estado.org = organizacaoInicial(estado.arquivos[0].paginas); else estado.org = null;
      raiz().querySelectorAll('[data-ferramenta]').forEach(b => { const on = b === t; b.className = on ? '' : 'secondary'; b.setAttribute('aria-selected', on); });
      status(''); desenharPainel();
      if (estado.ferramenta === 'organizar' && estado.arquivos[0]) gerarMiniaturas(estado.arquivos[0]);
      return;
    }
    const i = Number(t.dataset.i), ac = t.dataset.acao;
    const r = estado.resultados.find(x => x.id === t.dataset.id);
    switch (ac) {
      case 'executar': return executar();
      case 'tirar': estado.arquivos.splice(i, 1); if (!estado.arquivos.length) estado.org = null; return desenharPainel();
      case 'subir': case 'descer': { const d = ac === 'subir' ? i - 1 : i + 1; const [x] = estado.arquivos.splice(i, 1); estado.arquivos.splice(d, 0, x); return desenharPainel(); }
      case 'g-': case 'g+': estado.org = girar(estado.org, i, ac === 'g+' ? 90 : -90); return desenharPainel();
      case 'esq': case 'dir': estado.org = mover(estado.org, i, ac === 'esq' ? i - 1 : i + 1); return desenharPainel();
      case 'excluir': estado.org = excluir(estado.org, i); return desenharPainel();
      case 'girar-todas': estado.org = girarTodas(estado.org, Number(t.dataset.delta)); return desenharPainel();
      case 'inverter': estado.org = inverter(estado.org); return desenharPainel();
      case 'restaurar': estado.org = organizacaoInicial(estado.arquivos[0].paginas); return desenharPainel();
      case 'baixar': return r && baixar(r);
      case 'descartar': estado.resultados.splice(estado.resultados.indexOf(r), 1); return desenharResultados();
      case 'descartar-todos': estado.resultados.length = 0; return desenharResultados();
    }
  }

  window.ferramentasPDF = {
    interpretarIntervalos, dividirACada, descreverGrupo, nomeSaida, organizacaoInicial, girar, girarTodas, mover, excluir, inverter, foiAlterada,
    agruparLinhas, linhasParaParagrafos, paragrafosDoOcr, paraWinAnsi, traduzirErro,
    juntarPdfs, extrairGrupos, organizarPdf, ocrPdf, pdfParaWord, montarDocx, bib, adicionar, executar, render, estado, versoes: V
  };

  /* ---------- aba ---------- */
  if (typeof tabModes === 'object' && typeof moduleView === 'function') {
    tabModes.pdf = 'pdftools';
    const _ftModuleView = moduleView;
    moduleView = function (mode) {
      if (mode !== 'pdftools') return _ftModuleView(mode);
      const alvo = $('extra'); alvo.hidden = false; $('editor').hidden = true; alvo.onclick = alvo.onchange = null; render(alvo);
    };
    // link direto (…/#pdf): o app.js resolve o endereço antes deste arquivo registrar a aba
    if (typeof route === 'function' && location.hash === '#pdf') route();
  }
})();
