const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');

// Worker falso: devolve o "markdown" que o teste mandar, sem Pyodide.
function fakeWorker(respostas) {
  return class {
    constructor(url, opts) { this.url = url; this.opts = opts; this.constructor.ultimo = this; }
    postMessage(msg) {
      const r = respostas(msg);
      setTimeout(() => { this.onmessage({ data: { tipo: 'progresso', texto: 'Instalando o markitdown…' } }); this.onmessage({ data: { id: msg.id, ...r } }); }, 0);
    }
  };
}

function harness(respostas) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"?:]+)(?:\?[^"]*)?"><\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''), { url: 'https://example.test/#conversor', runScripts: 'outside-only' });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.matchMedia = () => ({ matches: true });
  win.HTMLElement.prototype.scrollIntoView = () => {};
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  win.ConversorWorker = fakeWorker(respostas || (() => ({ tipo: 'resultado', markdown: '# Edital\n\n\n\nTexto   \n| a | b |\n', paginas: 1, segundos: 0.42 })));
  if (!win.Blob.prototype.arrayBuffer) win.Blob.prototype.arrayBuffer = function () { return new Promise(res => { const r = new win.FileReader(); r.onload = () => res(r.result); r.readAsArrayBuffer(this); }); };
  win.URL.createObjectURL = () => 'blob:x'; win.URL.revokeObjectURL = () => {};
  const baixados = [];
  win.HTMLAnchorElement.prototype.click = function () { baixados.push(this.download); };
  for (const f of scripts) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context);
  return { win, doc: win.document, run: c => vm.runInContext(c, context), baixados };
}
const pdf = (win, nome, kb = 10) => new win.File([new Uint8Array(kb * 1024)], nome, { type: 'application/pdf' });

test('funções auxiliares do conversor', () => {
  const { win } = harness();
  const c = win.conversorPDF;
  assert.equal(c.nomeMd('Edital 12/2026.PDF'), 'Edital 12-2026.md');
  assert.equal(c.nomeMd(''), 'documento.md');
  assert.equal(c.estimarTokens('abcdefgh'), 2);
  assert.equal(c.pareceEscaneado('', 3), true);
  assert.equal(c.pareceEscaneado('|  |  |\n---', 1), true);
  assert.equal(c.pareceEscaneado('x'.repeat(500), 2), false);
  assert.equal(c.limpar('a  \r\n\n\n\nb'), 'a\n\nb\n');
  assert.match(c.traduzirErro('PDFPasswordIncorrect'), /senha/);
  assert.match(c.traduzirErro('Failed to fetch'), /bibliotecas/);
  assert.match(c.juntar([{ nome: 'a.pdf', markdown: 'x' }, { nome: 'b.pdf', markdown: 'y' }]), /^# a\.pdf\n\nx\n\n---\n\n# b\.pdf\n\ny\n$/);
});

test('aba PDF para Markdown converte, mostra números e baixa o .md', async () => {
  const { win, doc, run, baixados } = harness();
  run("show('conversor',null,false)");
  const el = doc.getElementById('extra');
  assert.equal(el.hidden, false);
  assert.match(el.textContent, /O PDF não sai do seu computador/);
  assert.ok(doc.querySelector('#tabs a[data-tab="conversor"]').classList.contains('on'));
  await win.conversorPDF.adicionar([pdf(win, 'edital.pdf')]);
  const item = el.querySelector('.pdfmd-item');
  assert.match(item.textContent, /1 página\(s\)/);
  assert.match(item.textContent, /≈ \d+ tokens/);
  assert.match(item.querySelector('pre').textContent, /^# Edital\n\nTexto\n/);
  item.querySelector('[data-acao="baixar"]').click();
  assert.deepEqual(baixados, ['edital.md']);
  assert.match(doc.getElementById('pdfmdStatus').textContent, /concluída/);
});

test('o worker é aberto como módulo e recebe os bytes do PDF', async () => {
  let recebido;
  const { win } = harness(msg => { recebido = msg; return { tipo: 'resultado', markdown: 'texto '.repeat(100), paginas: 1, segundos: 1 }; });
  await win.conversorPDF.adicionar([pdf(win, 'a.pdf', 2)]);
  assert.equal(recebido.tipo, 'converter');
  assert.equal(recebido.bytes.length, 2048);
  assert.match(win.ConversorWorker.ultimo.url, /^conversor-worker\.js\?v=/);
  assert.deepEqual({ ...win.ConversorWorker.ultimo.opts }, { type: 'module' });
});

test('avisa PDF digitalizado, recusa arquivo não PDF e traduz erros', async () => {
  const { win, doc, run } = harness(msg => msg.nome === 'senha.pdf' ? { tipo: 'erro', mensagem: 'PDFPasswordIncorrect' } : { tipo: 'resultado', markdown: '', paginas: 4, segundos: 0.1 });
  run("show('conversor',null,false)");
  await win.conversorPDF.adicionar([pdf(win, 'escaneado.pdf'), pdf(win, 'senha.pdf'), new win.File(['x'], 'planilha.xlsx')]);
  const txt = doc.getElementById('extra').textContent;
  assert.match(txt, /parece ser digitalizado/);
  assert.match(txt, /protegido por senha/);
  assert.match(txt, /Escolha um arquivo PDF/);
});

test('"Usar nas Consultas de IA" leva o texto ao campo de trechos e abre a aba', async () => {
  const { win, doc, run } = harness();
  run("show('conversor',null,false)");
  await win.conversorPDF.adicionar([pdf(win, 'tr.pdf')]);
  const campo = doc.getElementById('detail61');
  assert.ok(campo, 'campo de trechos das Consultas de IA existe');
  campo.value = 'Trecho anterior';
  doc.querySelector('[data-acao="ia"]').click();
  assert.match(campo.value, /^Trecho anterior\n\nDocumento: tr\.pdf \(convertido em Markdown\)\n\n# Edital/);
  assert.equal(doc.getElementById('geminitest').hidden, false);
  assert.equal(doc.getElementById('extra').hidden, true);
});

test('vários PDFs: botão para baixar todos juntos', async () => {
  const { win, doc, run, baixados } = harness();
  run("show('conversor',null,false)");
  await win.conversorPDF.adicionar([pdf(win, 'a.pdf'), pdf(win, 'b.pdf')]);
  doc.querySelector('[data-acao="todos"]').click();
  assert.deepEqual(baixados, ['documentos-convertidos.md']);
});
