const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const F = require('../fluxos.js');
const g = require('../mapa-geral.js');

function harness() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://example.test/#mapa', runScripts: 'outside-only', pretendToBeVisual: true });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.matchMedia = () => ({ matches: true });
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  for (const f of ['legislacao.js', 'app.js', 'cronograma.js', 'mapa.js', 'fluxos.js', 'mapa-geral.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context);
  return { win, doc: win.document, run: c => vm.runInContext(c, context) };
}

test('fluxos.js: toda etapa de procedimento existe no catálogo e tem área e fase válidas', () => {
  for (const [id, proc] of Object.entries(F.procedimentos)) {
    assert.ok(proc.nome && proc.base && proc.etapas.length > 5, id);
    for (const item of proc.etapas) {
      const etapa = F.etapas[item.replace(/\?$/, '')];
      assert.ok(etapa, `${id}: etapa ${item} não existe`);
      assert.ok(F.areas[etapa.area], `${item}: área ${etapa.area}`);
      assert.ok(F.fases[etapa.fase], `${item}: fase ${etapa.fase}`);
      assert.ok(etapa.base && etapa.leigo && etapa.documentos.length, item);
    }
  }
  for (const [, ids] of F.colunasGerais) for (const id of ids) assert.ok(F.areas[id], id);
  for (const [a, b] of F.ligacoesGerais) assert.ok(F.areas[a] && F.areas[b], a + b);
  assert.ok(F.procedimentos.credenciamento);
  // nomes genéricos: nenhuma sigla de setor real nas áreas do mapa
  assert.doesNotMatch(JSON.stringify(F.areas), /DCLC|NUPEMC|ASSJUR|COPLO|DPGERJ|DPERJ|Defensoria/);
});

test('cada chave do quadro de andamento cai em alguma etapa de cada procedimento', () => {
  const kanban = ['dod', 'etp', 'tr', 'pesquisa', 'reserva', 'minuta', 'juridico', 'publicacao', 'esclarecimento', 'pregao', 'propostas', 'habilitacao', 'recurso', 'adjudicacao', 'homologacao', 'empenho', 'assinaturas'];
  for (const proc of Object.keys(F.procedimentos)) for (const k of kanban) {
    assert.ok(g.casarEtapa(proc, k).etapa, `${proc}: ${k}`);
  }
});

test('identifica o procedimento pelo cadastro', () => {
  assert.equal(g.procedimentoDe({ modalidade: 'Credenciamento de peritos' }).id, 'credenciamento');
  assert.equal(g.procedimentoDe({ regime: 'Adesão à ata de registro de preços' }).id, 'adesao');
  assert.equal(g.procedimentoDe({ cronograma: { fluxo: 'dispensaEletronica' } }).id, 'dispensa');
  assert.equal(g.procedimentoDe({ modalidade: 'Inexigibilidade' }).id, 'inexigibilidade');
  assert.equal(g.procedimentoDe({ modalidade: 'Concorrência' }).id, 'concorrencia');
  const semInfo = g.procedimentoDe({});
  assert.equal(semInfo.id, 'pregao'); assert.equal(semInfo.aproximado, true);
});

test('localiza pela tramitação, com área genérica, dias e alertas', () => {
  const hoje = Date.parse('2026-12-10') / 86400000;
  const p = { name: 'X', modalidade: 'Pregão', etapa: 'dod', deadline: '2026-12-01',
    mapaTramitacao: [{ area: 'nupemc', etapa: 'pesquisa', entrada: '2026-11-01' }, { area: 'assjur', etapa: 'juridico', entrada: '2026-11-10', situacao: 'retorno' }] };
  const l = g.localizar(p, hoje);
  assert.equal(l.area, 'juridico'); assert.equal(l.etapa.id, 'juridico'); assert.equal(l.dias, 30);
  assert.equal(l.proxima.id, 'publicacao');
  assert.ok(l.alertas.some(a => /vencido/.test(a))); assert.ok(l.alertas.some(a => /Devolvido/.test(a)));
  assert.ok(l.alertas.some(a => /acima da referência/.test(a)));
  const medias = g.mediasPorArea([p]);
  assert.deepEqual(medias.planejamento, { media: 9, n: 1 });
  const semReg = g.localizar({ modalidade: 'Credenciamento', etapa: 'publicacao' }, hoje);
  assert.equal(semReg.etapa.id, 'publicacaoChamamento'); assert.equal(semReg.area, 'licitacoes');
});

test('tela: mapa geral, clique na área, procedimento, passo a passo e tramitação', () => {
  const { doc, run, win } = harness();
  run(`projects.push({id:'a1',name:'Mobiliário',number:'P-1',modalidade:'Pregão',phase:1,etapa:'juridico',responsible:'Ana',status:tasks.map(t=>t.map(()=>'todo')),quotes:[],history:[],pncpDados:{estimado:480000}},
    {id:'a2',name:'Peritos',number:'P-2',modalidade:'Credenciamento',phase:2,etapa:'publicacao',status:tasks.map(t=>t.map(()=>'todo')),quotes:[],history:[]})`);
  run("show('mapa',null,false)");
  const el = doc.getElementById('extra');
  assert.ok(el.querySelector('.mg-dia'));
  assert.equal(el.querySelectorAll('.mg-col').length, 5);
  const jur = el.querySelector('[data-k="juridico"]');
  assert.equal(jur.querySelector('.mg-cont').textContent, '1');
  jur.click();
  assert.match(el.querySelector('.mg-det').textContent, /Mobiliário/);
  assert.match(el.querySelector('.mg-det').textContent, /R\$\s?480\.000/);
  el.querySelector('[data-aba="credenciamento"]').click();
  assert.match(el.querySelector('.mg-lede').textContent, /Credenciamento/);
  assert.equal(el.querySelector('[data-k="publicacaoChamamento"] .mg-cont').textContent, '1');
  el.querySelector('[data-sim]').click();
  assert.match(el.querySelector('.mg-cap').textContent, /Passo 1 de/);
  el.querySelector('[data-passo="1"]').click();
  assert.match(el.querySelector('.mg-cap').textContent, /Passo 2 de/);
  el.querySelector('[data-camada="atencao"]').click();
  assert.ok(el.querySelector('.mg-dia.mg-c-atencao'));
  el.querySelector('[data-aba="geral"]').click();
  el.querySelector('[data-k="juridico"]').click();
  el.querySelector('[data-tramitar="a1"]').click();
  assert.ok(doc.getElementById('mp-alvo').querySelector('.mp'));
  assert.equal(doc.getElementById('mp-alvo').querySelector('[data-projeto]').value, 'a1');
  el.querySelector('[data-aba="geral"]').click();
  el.querySelector('[data-exemplo]').click();
  assert.ok(el.querySelectorAll('.mg-cont').length >= 4);
  assert.equal(win.document.querySelectorAll('.mg-n').length > 8, true);
});
