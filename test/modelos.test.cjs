const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');

function harness() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://example.test/#modelos', runScripts: 'outside-only' });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.matchMedia = () => ({ matches: true });
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  for (const f of ['legislacao.js', 'app.js', 'project-import.js', 'propostas.js', 'modelos.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context);
  return { win, doc: win.document, run: c => vm.runInContext(c, context) };
}

test('cada modelo aponta para fonte oficial e tem categoria válida', () => {
  const { win } = harness();
  const orgs = new Set(win.MODELOS_ORGAOS.map(o => o.id)), tipos = new Set(win.MODELOS_TIPOS.map(t => t.id));
  const urls = new Set();
  for (const m of win.MODELOS) {
    assert.ok(orgs.has(m.org), m.titulo); assert.ok(tipos.has(m.tipo), m.titulo);
    for (const u of [m.url, m.rel, m.pagina].filter(Boolean)) assert.match(u, /^https:\/\/(pge\.rj\.gov\.br|www\.gov\.br\/agu)\//, m.titulo);
    assert.ok(!urls.has(m.url), 'link repetido: ' + m.url); urls.add(m.url);
    if (m.tipo !== 'portal') { assert.ok(m.versao, m.titulo); assert.ok(m.pagina, m.titulo); }
  }
  assert.ok(win.MODELOS.some(m => m.org === 'rj' && m.tipo === 'edital'));
  assert.ok(win.MODELOS.some(m => m.org === 'agu' && m.tipo === 'contrato'));
});

test('aba Modelos abre e filtra por órgão, tipo e busca sem acento', () => {
  const { doc, run } = harness();
  run("show('modelos',null,false)");
  const el = doc.getElementById('extra');
  assert.equal(el.hidden, false);
  const count = () => el.querySelectorAll('.mditem').length;
  const total = count(); assert.ok(total > 50);
  el.querySelector('.mdchip[data-o="agu"]').click();
  assert.ok(count() < total); assert.ok(![...el.querySelectorAll('.mditem a')].some(a => a.href.includes('pge.rj')));
  const q = el.querySelector('#mdq'); q.value = 'mao de obra repactuacao'; q.dispatchEvent(new doc.defaultView.Event('input'));
  assert.equal(count(), 0);
  el.querySelector('.mdchip[data-o=""]').click();
  assert.equal(count(), 1); assert.match(el.querySelector('.mditem h4').textContent, /repactuação/);
  q.value = ''; q.dispatchEvent(new doc.defaultView.Event('input'));
  const t = el.querySelector('#mdtipo'); t.value = 'ata'; t.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(count(), 2);
  assert.ok(doc.querySelector('#tabs a[data-tab="modelos"]').classList.contains('on'));
});

test('as outras abas continuam funcionando', () => {
  const { doc, run } = harness();
  run("show('legislacao',null,false)");
  assert.match(doc.getElementById('extra').textContent, /Legislação/);
  run("show('kanban',null,false)");
  assert.ok(doc.getElementById('extra').querySelector('.pool'));
});
