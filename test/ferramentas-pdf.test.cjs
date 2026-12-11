const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const JSZip = require('jszip');
const root = path.join(__dirname, '..');

// pdf.js falso: cada página tem o texto que o teste mandar ('' = página digitalizada).
function fakePdfjs(paginasTexto) {
  const pagina = texto => ({
    getTextContent: async () => ({ items: texto ? texto.split('\n').map((t, i) => ({ str: t, transform: [11, 0, 0, 11, 72, 760 - i * 14], width: t.length * 5, height: 11 })) : [] }),
    getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale, rotation: 0, convertToPdfPoint: (x, y) => [x / scale, 842 - y / scale] }),
    render: () => ({ promise: Promise.resolve() })
  });
  return { getDocument: () => ({ promise: Promise.resolve({ numPages: paginasTexto.length, getPage: async n => pagina(paginasTexto[n - 1]), destroy() {} }) }) };
}
// Tesseract falso: reconhece sempre as mesmas palavras.
const fakeTesseract = {
  createWorker: async (lang) => {
    assert.equal(lang, 'por');
    return {
      recognize: async () => ({ data: {
        text: 'Termo de Referência\nObjeto: aquisição de papel',
        blocks: [{ paragraphs: [{ lines: [
          { text: 'Termo de Referência', words: [{ text: 'Termo', bbox: { x0: 100, y0: 100, x1: 260, y1: 140 }, confidence: 95 }, { text: 'Referência', bbox: { x0: 300, y0: 100, x1: 520, y1: 140 }, confidence: 90 }] },
          { text: 'Objeto: aquisi-', words: [] }, { text: 'ção de papel ≥ 75g', words: [{ text: '≥', bbox: { x0: 10, y0: 200, x1: 30, y1: 230 }, confidence: 80 }] }
        ] }] }]
      } })
    };
  }
};

function harness({ paginasTexto = ['Texto da página'], semCdn = false } = {}) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"?:]+)(?:\?[^"]*)?"><\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''), { url: 'https://example.test/#pdf', runScripts: 'outside-only' });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.matchMedia = () => ({ matches: true });
  win.HTMLElement.prototype.scrollIntoView = () => {};
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  win.TextEncoder = TextEncoder;
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, set fillStyle(v) {} });
  win.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AA==';
  if (!win.Blob.prototype.arrayBuffer) win.Blob.prototype.arrayBuffer = function () { return new Promise(res => { const r = new win.FileReader(); r.onload = () => res(r.result); r.readAsArrayBuffer(this); }); };
  const blobs = [];
  win.URL.createObjectURL = b => { blobs.push(b); return 'blob:x'; }; win.URL.revokeObjectURL = () => {};
  const baixados = [];
  win.HTMLAnchorElement.prototype.click = function () { baixados.push(this.download); };
  const cdn = [];
  if (semCdn) {
    // CDN fora do ar: toda <script> injetada falha
    const ap = win.Node.prototype.appendChild;
    win.Node.prototype.appendChild = function (n) { if (n.tagName === 'SCRIPT') { cdn.push(n.src); setTimeout(() => n.onerror && n.onerror(new win.Event('error')), 0); return n; } return ap.call(this, n); };
  } else {
    // as mesmas bibliotecas que a CDN serve, carregadas no próprio "navegador" do teste
    vm.runInContext(fs.readFileSync(path.join(root, 'node_modules/pdf-lib/dist/pdf-lib.min.js'), 'utf8'), context);
    vm.runInContext(fs.readFileSync(path.join(root, 'node_modules/docx/dist/index.iife.js'), 'utf8'), context);
    win.pdfjsLib = fakePdfjs(paginasTexto);
    win.Tesseract = fakeTesseract;
  }
  for (const f of scripts) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context);
  return { win, doc: win.document, run: c => vm.runInContext(c, context), baixados, blobs, cdn };
}
// PDF real (criado com o pdf-lib do próprio navegador do teste); a largura identifica a página.
async function pdfReal(win, nome, larguras) {
  const d = await win.PDFLib.PDFDocument.create();
  for (const w of larguras) d.addPage(win.Array.of(w, 800));
  const bytes = await d.save();
  return new win.File([bytes], nome, { type: 'application/pdf' });
}
const larguras = async (win, bytes) => j((await win.PDFLib.PDFDocument.load(bytes)).getPages().map(p => Math.round(p.getWidth())));
const ultimo = h => h.win.ferramentasPDF.estado.resultados[0];
const j = x => JSON.parse(JSON.stringify(x));
const espera = () => new Promise(r => setTimeout(r, 0));

test('intervalos de páginas, divisão e nomes de arquivo', () => {
  const { win } = harness();
  const f = win.ferramentasPDF;
  assert.deepEqual(JSON.parse(JSON.stringify(f.interpretarIntervalos('1-3, 5; 8-fim', 10))), [[0, 1, 2], [4], [7, 8, 9]]);
  assert.deepEqual(JSON.parse(JSON.stringify(f.interpretarIntervalos('2 a 3, 9-', 10))), [[1, 2], [8, 9]]);
  assert.throws(() => f.interpretarIntervalos('1-20', 10), /total de 10/);
  assert.throws(() => f.interpretarIntervalos('5-2', 10), /antes da inicial/);
  assert.throws(() => f.interpretarIntervalos('abc', 10), /Não entendi/);
  assert.throws(() => f.interpretarIntervalos(' ', 10), /Informe as páginas/);
  assert.deepEqual(JSON.parse(JSON.stringify(f.dividirACada(5, 2))), [[0, 1], [2, 3], [4]]);
  assert.equal(f.descreverGrupo([4, 5, 6]), 'p5-7');
  assert.equal(f.nomeSaida('Edital 12/2026.PDF', 'p1-3'), 'Edital 12-2026 (p1-3).pdf');
  assert.equal(f.nomeSaida('tr.pdf', '', 'docx'), 'tr.docx');
});

test('organização: girar, mover, excluir e inverter', () => {
  const { win } = harness();
  const f = win.ferramentasPDF;
  let o = f.organizacaoInicial(3);
  assert.equal(f.foiAlterada(o, 3), false);
  o = f.girar(o, 1, -90); assert.equal(o[1].giro, 270);
  o = f.girarTodas(o, 90); assert.deepEqual(j(o.map(p => p.giro)), [90, 0, 90]);
  o = f.mover(o, 0, 2); assert.deepEqual(j(o.map(p => p.origem)), [1, 2, 0]);
  assert.deepEqual(j(f.mover(o, 0, -1).map(p => p.origem)), [1, 2, 0]);
  o = f.excluir(o, 1); assert.deepEqual(j(o.map(p => p.origem)), [1, 0]);
  assert.deepEqual(j(f.inverter(o).map(p => p.origem)), [0, 1]);
  assert.equal(f.foiAlterada(o, 3), true);
});

test('texto do PDF vira parágrafos (linhas, hífen, títulos e itens)', () => {
  const { win } = harness();
  const f = win.ferramentasPDF;
  const it = (str, x, y, h = 11) => ({ str, transform: [h, 0, 0, h, x, y], width: str.length * h * 0.5, height: h });
  const linhas = f.agruparLinhas([
    it('TERMO DE REFERÊNCIA', 200, 780, 16),
    it('O objeto é a contra-', 72, 740), it('tação de serviço', 72, 726), it('contínuo.', 165, 726.5),
    it('1. Da vigência', 72, 690), it('O prazo é de 12 meses.', 72, 676), it('', 0, 0)
  ]);
  assert.equal(linhas.length, 5);
  assert.equal(linhas[2].texto, 'tação de serviço contínuo.');
  const p = JSON.parse(JSON.stringify(f.linhasParaParagrafos(linhas)));
  assert.deepEqual(p, [
    { texto: 'TERMO DE REFERÊNCIA', titulo: true },
    { texto: 'O objeto é a contratação de serviço contínuo.', titulo: false },
    { texto: '1. Da vigência', titulo: false },
    { texto: 'O prazo é de 12 meses.', titulo: false }
  ]);
  const L = (text, x0, y0, x1) => ({ text, bbox: { x0, y0, x1, y1: y0 + 30 } });
  assert.deepEqual(j(f.paragrafosDoOcr({ blocks: [{ paragraphs: [{ lines: [
    L('ANEXO I', 700, 100, 900), L('O fornecedor deverá entregar os itens no prazo de', 150, 180, 1500), L('dez dias, sem custo adicional.', 150, 225, 900), L('2. Da garantia', 150, 300, 500)
  ] }] }] })), [
    { texto: 'ANEXO I', titulo: true },
    { texto: 'O fornecedor deverá entregar os itens no prazo de dez dias, sem custo adicional.', titulo: false },
    { texto: '2. Da garantia', titulo: false }
  ]);
  assert.equal(f.paraWinAnsi('Ação “ok” — ≥ 5\u00ad'), 'Ação “ok” — ? 5');
  assert.match(f.traduzirErro(new Error('Input document to `PDFDocument.load` is encrypted')), /senha/);
  assert.match(f.traduzirErro(new Error('Failed to parse PDF document (line:0 col:0 offset=0): No PDF header found')), /não parece ser um PDF/);
});

test('aba Ferramentas de PDF aparece no menu e avisa que nada é enviado', () => {
  const { doc, run } = harness();
  run("show('pdf',null,false)");
  const el = doc.getElementById('extra');
  assert.equal(el.hidden, false);
  assert.ok(doc.querySelector('#tabs a[data-tab="pdf"]').classList.contains('on'));
  assert.match(el.textContent, /não saem do seu computador/);
  assert.match(el.textContent, /não existe link de download que expira em 5 minutos/);
  assert.equal(el.querySelectorAll('[data-ferramenta]').length, 5);
  assert.match(doc.querySelector('#tabs').textContent, /PDF para Markdown\s*Ferramentas de PDF/);
});

test('juntar: ordem ajustável e download imediato', async () => {
  const h = harness(); const { win, doc, run, baixados } = h;
  run("show('pdf',null,false)");
  const f = win.ferramentasPDF;
  await f.adicionar([await pdfReal(win, 'a.pdf', [300, 301]), await pdfReal(win, 'b.pdf', [400]), new win.File(['x'], 'nota.txt')]);
  assert.match(doc.getElementById('pdftStatus').textContent, /nota\.txt: escolha um arquivo PDF/);
  assert.equal(f.estado.arquivos.length, 2);
  doc.querySelector('[data-acao="descer"][data-i="0"]').click();          // b.pdf primeiro
  await f.executar();
  assert.deepEqual(baixados, ['b (juntado).pdf']);
  assert.deepEqual(await larguras(win, ultimo(h).bytes), [400, 300, 301]);
  assert.match(doc.getElementById('pdftResultados').textContent, /3 páginas/);
});

test('dividir por intervalos, a cada N e extrair páginas', async () => {
  const h = harness(); const { win, doc, run, baixados } = h;
  run("show('pdf',null,false)");
  doc.querySelector('[data-ferramenta="dividir"]').click();
  await win.ferramentasPDF.adicionar([await pdfReal(win, 'edital.pdf', [301, 302, 303, 304, 305])]);
  doc.getElementById('pdftIntervalos').value = '1-2, 4-fim';
  await win.ferramentasPDF.executar();
  const r = win.ferramentasPDF.estado.resultados;
  assert.deepEqual(j(r.map(x => x.nome)), ['edital (p1-2).pdf', 'edital (p4-5).pdf']);
  assert.deepEqual(baixados, [], 'vários arquivos: download pelos botões');
  assert.deepEqual(await larguras(win, r[1].bytes), [304, 305]);
  doc.querySelector('[data-acao="baixar"]').click();
  assert.deepEqual(baixados, ['edital (p1-2).pdf']);
  doc.querySelector('input[name="pdftModo"][value="extrair"]').checked = true;
  doc.getElementById('pdftIntervalos').value = '5, 1';
  await win.ferramentasPDF.executar();
  assert.deepEqual(await larguras(win, ultimo(h).bytes), [305, 301]);
  doc.querySelector('input[name="pdftModo"][value="cada"]').checked = true;
  doc.getElementById('pdftCada').value = '2';
  await win.ferramentasPDF.executar();
  assert.equal(win.ferramentasPDF.estado.resultados.length, 3 + 1 + 2);
  doc.getElementById('pdftIntervalos').value = '9';
  doc.querySelector('input[name="pdftModo"][value="intervalos"]').checked = true;
  await win.ferramentasPDF.executar();
  assert.match(doc.getElementById('pdftStatus').textContent, /passa do total de 5/);
});

test('girar e reordenar páginas com miniaturas', async () => {
  const h = harness({ paginasTexto: ['a', 'b', 'c'] }); const { win, doc, run, baixados } = h;
  run("show('pdf',null,false)");
  doc.querySelector('[data-ferramenta="organizar"]').click();
  await win.ferramentasPDF.adicionar([await pdfReal(win, 'tr.pdf', [301, 302, 303])]);
  assert.equal(doc.querySelectorAll('.pdft-pagina img').length, 3);
  doc.querySelector('[data-acao="g+"][data-i="0"]').click();
  doc.querySelector('[data-acao="dir"][data-i="0"]').click();          // 302, 301(90°), 303
  doc.querySelector('[data-acao="excluir"][data-i="2"]').click();      // 302, 301
  assert.match(doc.querySelector('.pdft-pagina[data-i="1"] figcaption').textContent, /Pág\. 1 · girada à direita/);
  await win.ferramentasPDF.executar();
  assert.deepEqual(baixados, ['tr (organizado).pdf']);
  const d = await win.PDFLib.PDFDocument.load(ultimo(h).bytes);
  assert.deepEqual(j(d.getPages().map(p => [Math.round(p.getWidth()), p.getRotation().angle])), [[302, 0], [301, 90]]);
});

test('OCR: escreve o texto reconhecido no PDF só nas páginas sem texto', async () => {
  const h = harness({ paginasTexto: ['', 'Esta página já tem texto suficiente'] }); const { win, doc, run, baixados } = h;
  run("show('pdf',null,false)");
  doc.querySelector('[data-ferramenta="ocr"]').click();
  await win.ferramentasPDF.adicionar([await pdfReal(win, 'escaneado.pdf', [595, 595])]);
  doc.getElementById('pdftOcrTxt').checked = true;
  await win.ferramentasPDF.executar();
  assert.match(doc.getElementById('pdftStatus').textContent, /1 página\(s\) reconhecida\(s\), 1 já tinham texto/);
  const [pdf, txt] = win.ferramentasPDF.estado.resultados;
  assert.deepEqual([pdf.nome, txt.nome], ['escaneado (OCR).pdf', 'escaneado (OCR).txt']);
  assert.deepEqual(baixados, []);
  const P = win.PDFLib, d = await P.PDFDocument.load(pdf.bytes);
  const conteudo = pg => { const c = pg.node.Contents(); if (!c) return ''; const lista = c instanceof P.PDFArray ? c.asArray() : [c]; return lista.map(r => Buffer.from(P.decodePDFRawStream(r instanceof P.PDFRef ? d.context.lookup(r) : r).decode()).toString('latin1')).join('\n'); };
  const hex = s => '<' + Buffer.from(s, 'latin1').toString('hex').toUpperCase() + '>';
  const c1 = conteudo(d.getPage(0));
  assert.ok(c1.includes(hex('Termo')) && c1.includes(hex('Referência')), 'palavras gravadas na página 1');
  assert.ok(c1.includes(hex('?')), 'caractere fora da fonte vira ?');
  assert.ok(!conteudo(d.getPage(1)).includes(hex('Termo')), 'página com texto não recebe OCR');
  const texto = new TextDecoder().decode(txt.bytes);
  assert.match(texto, /--- Página 1 ---\n\nTermo de Referência Objeto: aquisição de papel ≥ 75g/);
  assert.match(texto, /--- Página 2 ---\n\nEsta página já tem texto suficiente/);
});

test('PDF para Word: gera .docx com o texto e OCR nas páginas digitalizadas', async () => {
  const h = harness({ paginasTexto: ['CONTRATO Nº 12/2026\nCláusula primeira do objeto', ''] }); const { win, doc, run, baixados } = h;
  run("show('pdf',null,false)");
  doc.querySelector('[data-ferramenta="word"]').click();
  await win.ferramentasPDF.adicionar([await pdfReal(win, 'contrato.pdf', [595, 595])]);
  await win.ferramentasPDF.executar();
  assert.deepEqual(baixados, ['contrato.docx']);
  assert.match(doc.getElementById('pdftResultados').textContent, /2 pág\. \(1 com OCR\)/);
  const zip = await JSZip.loadAsync(Buffer.from(ultimo(h).bytes));
  const xml = await zip.file('word/document.xml').async('string');
  assert.match(xml, /<w:b\/>.*CONTRATO Nº 12\/2026/s);
  assert.match(xml, /Cláusula primeira do objeto/);
  assert.match(xml, /pageBreakBefore/);
  assert.match(xml, /Termo de Referência Objeto: aquisição de papel/);
});

test('sem CDN: a ferramenta avisa e o resto do site segue funcionando', async () => {
  const h = harness({ semCdn: true }); const { win, doc, run } = h;
  run("show('pdf',null,false)");
  await win.ferramentasPDF.adicionar([new win.File([new Uint8Array(100)], 'a.pdf', { type: 'application/pdf' })]);
  assert.match(doc.getElementById('pdftStatus').textContent, /Não foi possível baixar a biblioteca pdf-lib.*restante do site continua/);
  assert.deepEqual(h.cdn, ['https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js']);
  run("show('conversor',null,false)");
  assert.match(doc.getElementById('extra').textContent, /PDF para Markdown/);
  await espera();
});
