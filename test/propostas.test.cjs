const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const core = require('../propostas.js');

function harness() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://example.test/#projetos', runScripts: 'outside-only' });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.alert = message => { throw Error(message); };
  win.confirm = () => true;
  win.crypto.randomUUID = randomUUID;
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  win.URL.createObjectURL = () => 'blob:x';
  win.URL.revokeObjectURL = () => {};
  const saved = [];
  win.testSaved = saved;
  for (const f of ['app.js', 'project-import.js', 'propostas.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context);
  const run = code => vm.runInContext(code, context);
  run('user = {id: "test-user"}; listPrivate = async () => {}; enqueue = () => Promise.resolve(); const _s = save; save = function(){ window.testSaved.push(JSON.parse(JSON.stringify(active))); return _s(); };');
  return { dom, win, run, saved, $: id => win.document.getElementById(id) };
}

function newProject(h) {
  h.run('newProject()');
  return h.run('active.id');
}

function fill(h, values) {
  for (const [k, v] of Object.entries(values)) h.$('pf_' + k).value = v;
}

test('valida CNPJ pelos dígitos verificadores', () => {
  assert.equal(core.propCnpjValido('00.000.000/0001-91'), true);
  assert.equal(core.propCnpjValido('11.222.333/0001-81'), true);
  assert.equal(core.propCnpjValido('11.222.333/0001-82'), false);
  assert.equal(core.propCnpjValido('11111111111111'), false);
  assert.equal(core.propCnpjFmt('11222333000181'), '11.222.333/0001-81');
  assert.equal(core.propDocFmt('12345678901'), '***.456.789-**');
});

test('alertas: proposta antiga, validade vencida, sem valor e pedido sem resposta', () => {
  const hoje = '2026-12-03';
  assert.deepEqual(core.propAlertas({ situacao: 'recebida', cnpj: '11222333000181', valor: 10, data: '2026-11-30', validade: '2027-01-30' }, hoje), []);
  assert.match(core.propAlertas({ situacao: 'recebida', cnpj: '11222333000181', valor: 10, data: '2026-05-01' }, hoje).join(), /6 meses/);
  assert.match(core.propAlertas({ situacao: 'recebida', cnpj: '11222333000181', valor: 10, data: '2026-11-01', validade: '2026-12-01' }, hoje).join(), /Validade vencida/);
  assert.match(core.propAlertas({ situacao: 'recebida', valor: null, data: '2026-12-01' }, hoje).join(), /sem valor.*Sem CNPJ/);
  assert.match(core.propAlertas({ situacao: 'solicitada', solicitadaEm: '2026-11-01' }, hoje).join(), /10 dias/);
  assert.deepEqual(core.propAlertas({ situacao: 'sem_resposta', solicitadaEm: '2026-01-01' }, hoje), []);
});

test('resumo usa só propostas recebidas, por item e unidade', () => {
  const r = core.propResumo([
    { situacao: 'recebida', item: 'Papel A4', unidade: 'resma', valor: 30 },
    { situacao: 'recebida', item: 'Papel A4', unidade: 'resma', valor: 20 },
    { situacao: 'recebida', item: 'Papel A4', unidade: 'resma', valor: 25 },
    { situacao: 'desconsiderada', item: 'Papel A4', unidade: 'resma', valor: 1 },
    { situacao: 'recebida', item: 'Papel A4', unidade: 'caixa', valor: 200 }
  ]);
  assert.equal(r.length, 2);
  assert.deepEqual({ ...r[0] }, { item: 'Papel A4 (resma)', n: 3, media: 25, mediana: 25, min: 20, max: 30 });
  assert.equal(r[1].n, 1);
});

test('agrega fornecedores dos registros de preços por CNPJ', () => {
  const rows = [
    { niFornecedor: '11222333000181', nomeFornecedor: 'ALFA LTDA', precoUnitario: 10, estado: 'RJ', dataResultado: '2026-05-01T00:00:00', marca: 'x' },
    { niFornecedor: '11222333000181', nomeFornecedor: 'ALFA LTDA', precoUnitario: 14, estado: 'SP', dataResultado: '2026-08-01T00:00:00', marca: 'X' },
    { niFornecedor: '11222333000181', nomeFornecedor: 'ALFA LTDA', precoUnitario: 12, estado: 'RJ', dataResultado: '2026-02-01' },
    { niFornecedor: '00000000000191', nomeFornecedor: 'BETA SA', precoUnitario: null, estado: 'MG', dataResultado: '2026-09-01' },
    { niFornecedor: '', nomeFornecedor: '' }
  ];
  const f = core.fornAgregar(rows);
  assert.equal(f.length, 2);
  assert.equal(f[0].nome, 'ALFA LTDA');
  assert.equal(f[0].vendas, 3);
  assert.deepEqual(f[0].ufs, ['RJ', 'SP']);
  assert.deepEqual(f[0].marcas, ['X']);
  assert.equal(f[0].menor, 10);
  assert.equal(f[0].mediana, 12);
  assert.equal(f[0].ultima, '2026-08-01');
  assert.equal(f[1].menor, null);
});

test('ficha do projeto mostra a seção e grava, edita e remove propostas', () => {
  const h = harness(), id = newProject(h);
  h.run(`show('projeto', '${id}', false)`);
  assert.ok(h.$('propbox'), 'seção criada');
  assert.equal(h.$('quotes').nextElementSibling.id, 'propbox');
  // validações
  fill(h, { fornecedor: 'Alfa', item: 'Papel A4', cnpj: '11.222.333/0001-82', valor: '25' });
  h.run('propSalvar()');
  assert.match(h.$('pf_status').textContent, /CNPJ inválido/);
  fill(h, { cnpj: '11.222.333/0001-81', valor: '' });
  h.run('propSalvar()');
  assert.match(h.$('pf_status').textContent, /valor unitário/);
  fill(h, { valor: '25', link: 'http://inseguro' });
  h.run('propSalvar()');
  assert.match(h.$('pf_status').textContent, /https/);
  fill(h, { link: 'https://exemplo.gov.br/proposta.pdf', data: '2026-12-01', validade: '2027-01-30', qtd: '10', unidade: 'resma' });
  h.run('propSalvar()');
  let p = h.saved.at(-1);
  assert.equal(p.propostas.length, 1);
  assert.equal(p.propostas[0].cnpj, '11222333000181');
  assert.equal(p.propostas[0].valor, 25);
  assert.equal(p.propostas[0].situacao, 'recebida');
  assert.match(p.history.at(-1), /Proposta de fornecedor registrada: Alfa/);
  assert.match(h.$('proplist').textContent, /R\$\s?250,00/);
  // editar
  const pid = p.propostas[0].id;
  h.run(`propEditar('${pid}')`);
  assert.equal(h.$('pf_cnpj').value, '11.222.333/0001-81');
  h.$('pf_valor').value = '27.5';
  h.run('propSalvar()');
  p = h.saved.at(-1);
  assert.equal(p.propostas.length, 1);
  assert.equal(p.propostas[0].valor, 27.5);
  // situação inline e remoção
  h.run(`propSituacao('${pid}', 'desconsiderada')`);
  assert.equal(h.saved.at(-1).propostas[0].situacao, 'desconsiderada');
  h.run(`propRemover('${pid}')`);
  assert.equal(h.saved.at(-1).propostas.length, 0);
  assert.match(h.$('proplist').textContent, /Nenhuma proposta/);
});

test('texto digitado é escapado na lista', () => {
  const h = harness(), id = newProject(h);
  h.run(`show('projeto', '${id}', false)`);
  fill(h, { fornecedor: '<img src=x onerror=alert(1)>', item: 'Item', situacao: 'solicitada' });
  h.run('propSalvar()');
  assert.equal(h.$('proplist').querySelector('img'), null);
});

test('pesquisa de preços lista fornecedores e adiciona ao projeto como "A solicitar"', async () => {
  const h = harness(), id = newProject(h);
  h.win.fetch = async url => ({ status: 200, ok: true, json: async () => ({ razao_social: 'ALFA COMERCIO LTDA', descricao_situacao_cadastral: 'ATIVA', email: 'vendas@alfa.com.br', ddd_telefone_1: '2133334444', municipio: 'RIO DE JANEIRO', uf: 'RJ' }), url });
  h.run(`show('pesquisa', null, false); render();`);
  h.win.testItems = [
    { niFornecedor: '11222333000181', nomeFornecedor: 'ALFA LTDA', precoUnitario: 10, estado: 'RJ', dataResultado: '2026-05-01', descricaoItem: 'PAPEL A4', siglaUnidadeFornecimento: 'RESMA' },
    { niFornecedor: '11222333000181', nomeFornecedor: 'ALFA LTDA', precoUnitario: 12, estado: 'RJ', dataResultado: '2026-06-01', descricaoItem: 'PAPEL A4', siglaUnidadeFornecimento: 'RESMA' },
    { niFornecedor: '12345678901', nomeFornecedor: 'FULANO', precoUnitario: 11, estado: 'SP', dataResultado: '2026-06-01', descricaoItem: 'PAPEL A4', siglaUnidadeFornecimento: 'RESMA' }
  ];
  h.run(`marketState = {items: window.testItems.map(row => ({row, url: 'https://dadosabertos.compras.gov.br/x', page: 1, status: 'pendente', reason: ''})), uf: '', tipo: 'material', codigo: 461967, sources: []}; $('marketanalysis').hidden = false; marketRender();`);
  const box = h.$('fornbox');
  assert.ok(box && !box.hidden);
  assert.equal(box.querySelectorAll('tr[data-t]').length, 2);
  assert.match(box.textContent, /\*\*\*\.456\.789-\*\*/);
  assert.doesNotMatch(box.textContent, /12345678901/);
  // UF filter follows the existing filters
  h.$('marketorg').value = 'nada';
  h.$('marketorg').dispatchEvent(new h.win.Event('input'));
  assert.match(h.$('fornbox').textContent, /Nenhum fornecedor/);
  h.$('marketorg').value = '';
  h.$('marketorg').dispatchEvent(new h.win.Event('input'));
  // sem projeto escolhido
  const btn = () => h.$('fornbox').querySelector('tr[data-i="0"] button:last-child');
  await h.run('fornAdicionar(0, document.querySelector(\'#fornbox tr[data-i="0"] button:last-child\'))');
  assert.match(h.$('fornstatus').textContent, /projeto de destino/);
  h.$('marketproject').value = id;
  await h.run('fornAdicionar(0, document.querySelector(\'#fornbox tr[data-i="0"] button:last-child\'))');
  const p = h.saved.at(-1);
  assert.equal(p.propostas.length, 1);
  assert.equal(p.propostas[0].situacao, 'a_solicitar');
  assert.equal(p.propostas[0].fornecedor, 'ALFA COMERCIO LTDA');
  assert.match(p.propostas[0].contato, /vendas@alfa.com.br • \(21\) 3333-4444/);
  assert.equal(p.propostas[0].codigo, '461967');
  // duplicado
  await h.run('fornAdicionar(0, document.querySelector(\'#fornbox tr[data-i="0"] button:last-child\'))');
  assert.match(h.$('fornstatus').textContent, /já está/);
  assert.equal(h.run('projects[0].propostas.length'), 1);
  // limpar a pesquisa esconde o quadro
  h.run('clearMarket()');
  assert.equal(h.$('fornbox').hidden, true);
  void btn;
});

test('dados da Receita: mostra situação e alerta empresa inativa', async () => {
  const h = harness();
  h.win.fetch = async () => ({ status: 200, ok: true, json: async () => ({ razao_social: 'BETA LTDA', descricao_situacao_cadastral: 'BAIXADA', porte: 'MICRO EMPRESA' }) });
  h.run(`show('pesquisa', null, false)`);
  h.win.testItems = [{ niFornecedor: '00000000000191', nomeFornecedor: 'BETA', precoUnitario: 5, estado: 'DF', dataResultado: '2026-01-01', siglaUnidadeFornecimento: 'UN' }];
  h.run(`marketState = {items: window.testItems.map(row => ({row, url: '', page: 1, status: 'pendente', reason: ''})), uf: '', tipo: 'material', codigo: 1, sources: []}; marketRender();`);
  await h.run('fornDetalhe(0, document.querySelector(\'#fornbox tr[data-i="0"] button\'))');
  const det = h.$('fornbox').querySelector('tr.forndet');
  assert.match(det.textContent, /BAIXADA/);
  assert.ok(det.querySelector('.propwarn'));
});

test('pesquisa exige fonte para incluir preço sem unidade e mantém a decisão ao carregar PNCP', async () => {
  const h = harness(), id = newProject(h);
  h.run(`show('pesquisa', null, false);
    marketState = {
      items: [
        {row: {precoUnitario: 10, nomeUnidadeMedida: 'POSTO/MÊS'}, status: 'pendente', reason: ''},
        {row: {precoUnitario: 20, idCompra: '123456789012', nomeUnidadeMedida: null}, status: 'pendente', reason: ''},
        {row: {precoUnitario: 30, nomeUnidadeMedida: 'METRO QUADRADO'}, status: 'pendente', reason: ''},
        {row: {precoUnitario: null, nomeUnidadeMedida: 'POSTO/MÊS'}, status: 'pendente', reason: ''}
      ].map(it => ({...it, page: 1, url: 'https://dadosabertos.compras.gov.br/x'})),
      uf: '', tipo: 'servico', codigo: 24023, sources: []
    };
    marketUnitOptions();
    $('marketanalysis').hidden = false;
    marketRender();`);
  const seletor = i => h.$('marketresults').querySelectorAll('select')[i];
  const evento = (el, tipo, valor) => {
    el.value = valor;
    el.dispatchEvent(new h.win.Event(tipo));
  };
  const row = seletor(1).closest('tr');
  const [unidade, fonte] = row.querySelectorAll('input');
  assert.equal(seletor(1).options[1].disabled, true);
  assert.match(row.textContent, /Confirme a unidade/);
  evento(unidade, 'input', 'posto/mês');
  assert.equal(seletor(1).options[1].disabled, true);
  evento(fonte, 'input', 'Termo de referência, página 3');
  assert.equal(seletor(1).options[1].disabled, false);
  assert.equal(seletor(3).options[1].disabled, true);
  evento(seletor(0), 'change', 'incluir');
  evento(seletor(1), 'change', 'incluir');
  evento(seletor(2), 'change', 'incluir');
  assert.equal(h.$('marketsave').disabled, true);
  assert.match(h.$('marketstats').textContent, /unidades diferentes/);
  evento(h.$('marketunit'), 'input', 'POSTO/MES');
  assert.equal(h.$('marketsave').disabled, false);

  h.run(`marketCall = async () => ({links: {'123456789012': 'https://pncp.gov.br/app/editais/1'}});`);
  const atual = seletor(1);
  atual.focus();
  await h.run('marketPncp(marketRun)');
  assert.equal(seletor(1), atual);
  assert.equal(h.win.document.activeElement, atual);
  assert.equal(atual.value, 'incluir');
  assert.equal(atual.closest('tr').querySelector('[data-market-pncp]').textContent, 'PNCP');

  let confirmar;
  h.win.confirmarPesquisa = () => new Promise(resolve => { confirmar = resolve; });
  h.run('enqueue = () => window.confirmarPesquisa();');
  h.$('marketproject').value = id;
  const salvando = h.$('marketsave').onclick();
  await h.$('marketsave').onclick();
  assert.equal(h.$('marketsave').disabled, true);
  assert.match(h.$('marketsavestatus').textContent, /Salvando/);
  const pesquisa = h.saved.at(-1).pesquisas.at(-1);
  assert.equal(pesquisa.estatisticas.n, 2);
  assert.equal(pesquisa.estatisticas.median, 15);
  assert.equal(pesquisa.itens[1].unidade, 'posto/mês');
  assert.equal(pesquisa.itens[1].referenciaUnidade, 'Termo de referência, página 3');
  confirmar(false);
  await salvando;
  assert.match(h.$('marketsavestatus').textContent, /servidor não confirmou/);
  assert.equal(h.run('projects[0].pesquisas.length'), 0);

  const tentando = h.$('marketsave').onclick();
  confirmar(true);
  await tentando;
  assert.match(h.$('marketsavestatus').textContent, /Pesquisa salva no projeto/);
  assert.equal(h.run('projects[0].pesquisas.length'), 1);
});
