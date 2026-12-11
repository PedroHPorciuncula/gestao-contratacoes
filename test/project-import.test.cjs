const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { JSDOM } = require('jsdom');
const Excel = require('exceljs');
const root = path.join(__dirname, '..');
const sheetCore = require('../project-import.js');

function database() {
  const db = { rows: [], writes: 0, mode: '', readsFail: false };
  db.from = () => {
    const query = { filters: [], ids: null, payload: null, offset: 0, last: Infinity,
      select() { return this; },
      eq(key, value) { this.filters.push([key, value]); return this; },
      order() { return this; },
      range(offset, last) { this.offset = offset; this.last = last; return this; },
      in(key, values) { this.ids = [key, values]; return this; },
      insert(payload) { this.payload = payload; return this; },
      then(resolve, reject) {
        return Promise.resolve().then(async () => {
          if (this.payload) {
            db.writes++;
            if (db.mode === 'reject') return { error: { message: 'Gravação recusada' } };
            if (db.wait) await db.wait;
            if (this.payload.some(row => db.rows.some(saved => saved.id === row.id))) return { error: { message: 'ID já cadastrado' } };
            const saved = JSON.parse(JSON.stringify(this.payload));
            db.rows.push(...saved);
            if (db.mode === 'disconnect') throw Error('Conexão interrompida');
            return { data: saved, error: null };
          }
          if (db.readsFail) throw Error('Consulta indisponível');
          const data = db.rows.filter(row => this.filters.every(([key, value]) => row[key] === value) && (!this.ids || this.ids[1].includes(row[this.ids[0]]))).sort((a, b) => a.id.localeCompare(b.id));
          return { data: data.slice(this.offset, this.last + 1), error: null };
        }).then(resolve, reject);
      }
    };
    return query;
  };
  return db;
}

function harness() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://example.test/#projetos', runScripts: 'outside-only' });
  const context = dom.getInternalVMContext(), win = dom.window;
  win.scrollTo = () => {};
  win.alert = message => { throw Error(message); };
  win.confirm = () => true;
  win.Date = Date;
  win.crypto.randomUUID = randomUUID;
  win.ExcelJS = Excel;
  win.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) };
  vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'project-import.js'), 'utf8'), context);
  const run = code => vm.runInContext(code, context);
  const db = database();
  win.testDatabase = db;
  run('user = {id: "test-user"}; client = window.testDatabase;');
  const core = sheetCore, config = run('sheetConfig()');
  const workbook = () => core.template(Excel, config);
  const setImport = rows => {
    win.testRows = rows;
    run('sheetImport = {uid: user.id, file: "teste.xlsx", rows: window.testRows, uncertain: false}; renderSheetPreview();');
  };
  return { dom, win, run, db, core, config, workbook, setImport };
}

function values(number = 'SEI-000001/2026', object = 'Aquisição de materiais') {
  return [number, object, 'Bens', 'Planejamento', 'ETP', 'Equipe de compras', '02/12/2026', '18/12/2026', 'Lei 14.133/2021', 'Dados de teste', ''];
}

test('o modelo vazio tem instruções e listas, sem cadastrar o exemplo', async () => {
  const h = harness(), wb = h.workbook();
  assert.equal(wb.worksheets.length, 3);
  assert.equal(wb.getWorksheet('Contratações').getCell('A2').numFmt, '@');
  assert.equal(wb.getWorksheet('Contratações').getCell('C2').dataValidation.type, 'list');
  assert.throws(() => h.core.parse(wb, [], h.config), /vazia/);
  const raw = await wb.xlsx.writeBuffer();
  const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  h.core.checkArchive(buffer);
  const restored = new Excel.Workbook();
  await restored.xlsx.load(raw);
  assert.equal(restored.getWorksheet('Contratações').getCell('A2').numFmt, '@');
  assert.equal(restored.getWorksheet('Contratações').getCell('E501').dataValidation.type, 'list');
});

test('ida e volta em XLSX preserva zeros, datas e campos do projeto', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  const loaded = new Excel.Workbook();
  await loaded.xlsx.load(await wb.xlsx.writeBuffer());
  const [row] = h.core.parse(loaded, [], h.config);
  assert.equal(row.errors.length, 0);
  assert.equal(row.project.number, 'SEI-000001/2026');
  assert.equal(row.project.start, '2026-12-02');
  assert.equal(row.project.etapa, 'etp');
  assert.ok(row.project.status.flat().every(value => value === 'todo'));
  assert.equal(row.project.quotes.length, 0);
});

test('somente Processo e Objeto são obrigatórios; etapa pode determinar a fase', () => {
  const h = harness(), wb = new Excel.Workbook(), sheet = wb.addWorksheet('Contratações');
  sheet.addRows([['Objeto', 'Processo', 'Etapa'], ['Teste', '0002', 'Homologação'], ['Outro', '0003', '']]);
  const rows = h.core.parse(wb, [], h.config);
  assert.equal(rows[0].project.phase, 2);
  assert.equal(rows[0].project.etapa, 'homologacao');
  assert.equal(rows[1].project.phase, 0);
  assert.equal(rows[1].project.kind, 'Serviços');
});

test('sinaliza todas as ocorrências de processos repetidos e os já cadastrados', () => {
  const h = harness(), wb = h.workbook(), sheet = wb.getWorksheet('Contratações');
  sheet.getRow(2).values = values('SEI-0001/2026');
  sheet.getRow(3).values = values('sei 0001 2026');
  sheet.getRow(4).values = values('0002/2026');
  const rows = h.core.parse(wb, [{ number: '0002-2026' }], h.config);
  assert.match(rows[0].errors.join(' '), /repetido/);
  assert.match(rows[1].errors.join(' '), /repetido/);
  assert.match(rows[2].errors.join(' '), /já cadastrado/);
});

test('recusa fórmulas mesmo com resultado armazenado e números de processo numéricos', () => {
  const h = harness(), wb = h.workbook(), sheet = wb.getWorksheet('Contratações');
  sheet.getRow(2).values = values();
  sheet.getCell('B2').value = { formula: '1+1', result: 2 };
  sheet.getRow(3).values = values(123);
  const rows = h.core.parse(wb, [], h.config);
  assert.match(rows[0].errors.join(' '), /Fórmulas/);
  assert.match(rows[1].errors.join(' '), /texto/);
});

test('valida datas reais, prazo e compatibilidade da etapa com a fase', () => {
  const h = harness();
  assert.throws(() => h.core.dateValue('31/02/2026'), /inválida/);
  assert.equal(h.core.dateValue('29/02/2024'), '2024-02-29');
  assert.equal(h.core.dateValue(new Date('2026-12-02T00:00:00Z')), '2026-12-02');
  const wb = h.workbook(), sheet = wb.getWorksheet('Contratações');
  sheet.getRow(2).values = values();
  sheet.getCell('H2').value = '01/12/2026';
  sheet.getRow(3).values = values('0003');
  sheet.getCell('E3').value = 'Homologação';
  const rows = h.core.parse(wb, [], h.config);
  assert.match(rows[0].errors.join(' '), /anterior/);
  assert.match(rows[1].errors.join(' '), /não pertence/);
});

test('vincula PNCP sem baixar dados nem marcar tarefas concluídas', () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  wb.getWorksheet('Contratações').getCell('K2').value = '42414284000102-1-000134/2026';
  const [row] = h.core.parse(wb, [], h.config);
  assert.equal(row.project.pncp.seq, '134');
  assert.equal(row.project.pncpDados, undefined);
  assert.ok(row.project.status.flat().every(value => value === 'todo'));
});

test('recusa cabeçalho ausente, coluna extra preenchida e mais de 500 linhas', () => {
  const h = harness(), wb = new Excel.Workbook(), sheet = wb.addWorksheet('Contratações');
  sheet.addRow(['Objeto']);
  assert.throws(() => h.core.parse(wb, [], h.config), /Processo/);
  sheet.getRow(1).values = h.core.headers;
  sheet.getRow(2).values = values();
  sheet.getCell(2,h.core.headers.length+1).value = 'não deve ser ignorado';
  assert.match(h.core.parse(wb, [], h.config)[0].errors.join(' '), /sem cabeçalho/);
  sheet.getCell(2,h.core.headers.length+1).value = null;
  for (let i = 3; i <= 502; i++) sheet.getRow(i).values = values(String(i));
  assert.throws(() => h.core.parse(wb, [], h.config), /500/);
});

test('a prévia não envia dados e escapa conteúdo da planilha', () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values('001', '<img src=x onerror=alert(1)>');
  h.setImport(h.core.parse(wb, [], h.config));
  assert.equal(h.db.writes, 0);
  assert.equal(h.win.document.querySelectorAll('#sheetpreview img').length, 0);
  assert.match(h.win.document.getElementById('sheetpreview').textContent, /<img/);
});

test('cadastro confirma o servidor, inclui apenas linhas válidas e respeita o proprietário', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  wb.getWorksheet('Contratações').getRow(3).values = values('0002', '');
  h.setImport(h.core.parse(wb, [], h.config));
  await h.win.confirmProjectImport();
  assert.equal(h.db.rows.length, 1);
  assert.equal(h.db.rows[0].owner, 'test-user');
  assert.equal(h.run('projects.length'), 1);
  assert.equal(h.run('sheetImport.rows[0].saved'), true);
  assert.equal(h.run('sheetImport.rows[1].saved'), undefined);
  assert.match(h.win.document.getElementById('sheetstatus').textContent, /confirmada/);
});

test('revalida processos da nuvem antes do insert, inclusive além da primeira página', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values('NOVO-0001');
  h.setImport(h.core.parse(wb, [], h.config));
  h.db.rows = Array.from({ length: 501 }, (_, i) => ({ id: String(i).padStart(4, '0'), process: i === 500 ? 'NOVO/0001' : 'antigo-' + i, owner: 'test-user' }));
  await h.win.confirmProjectImport();
  assert.equal(h.db.writes, 0);
  assert.match(h.run('sheetImport.rows[0].errors.join(" ")'), /já cadastrado/);
});

test('perda de conexão depois de gravar é reconciliada sem novo insert', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  h.setImport(h.core.parse(wb, [], h.config));
  h.db.mode = 'disconnect';
  await h.win.confirmProjectImport();
  assert.equal(h.run('projects.length'), 0);
  assert.equal(h.run('sheetImport.uncertain'), true);
  assert.equal(h.win.document.getElementById('sheetfile').disabled, true);
  h.win.resetProjectImport();
  assert.ok(h.run('sheetImport'));
  h.db.mode = '';
  await h.win.confirmProjectImport();
  assert.equal(h.run('sheetImport.uncertain'), false);
  assert.equal(h.run('projects.length'), 1);
  assert.equal(h.db.writes, 1);
  assert.equal(h.db.rows.length, 1);
});

test('falha sem gravação permite tentar de novo com os mesmos IDs após verificar', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  h.setImport(h.core.parse(wb, [], h.config));
  h.db.mode = 'reject';
  await h.win.confirmProjectImport();
  const id = h.run('sheetImport.rows[0].project.id');
  assert.equal(h.run('projects.length'), 0);
  h.db.mode = '';
  await h.win.confirmProjectImport();
  assert.equal(h.db.writes, 1);
  await h.win.confirmProjectImport();
  assert.equal(h.db.rows.length, 1);
  assert.equal(h.db.rows[0].id, id);
});

test('duplo clique não cria dois lotes, e o salvamento não aparece antes da confirmação', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  h.setImport(h.core.parse(wb, [], h.config));
  let release;
  h.db.wait = new Promise(resolve => { release = resolve; });
  const operation = h.win.confirmProjectImport();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.run('projects.length'), 0);
  await h.win.confirmProjectImport();
  assert.equal(h.db.writes, 1);
  release();
  await operation;
  assert.equal(h.db.rows.length, 1);
  assert.equal(h.run('pending'), 0);
});

test('uma falha de leitura e uma troca de usuário não enviam dados', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  h.setImport(h.core.parse(wb, [], h.config));
  h.db.readsFail = true;
  await h.win.confirmProjectImport();
  assert.equal(h.db.writes, 0);
  h.db.readsFail = false;
  h.run('user = {id: "outro-usuario"}');
  await h.win.confirmProjectImport();
  assert.equal(h.db.writes, 0);
});

test('arquivo corrompido é recusado antes de descompactar', () => {
  const h = harness();
  assert.throws(() => h.core.checkArchive(new ArrayBuffer(30)), /inválido/);
});

test('fluxo completo lê um arquivo XLSX, apresenta a prévia e cadastra após confirmar', async () => {
  const h = harness(), wb = h.workbook();
  wb.getWorksheet('Contratações').getRow(2).values = values();
  const raw = await wb.xlsx.writeBuffer();
  const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  await h.win.readProjectSheet({ files: [{ name: 'contratacoes.xlsx', size: raw.byteLength, arrayBuffer: async () => buffer }] });
  assert.equal(h.db.writes, 0);
  assert.equal(h.run('sheetImport.rows.length'), 1);
  assert.equal(h.run('sheetImport.rows[0].errors.length'), 0);
  assert.match(h.win.document.getElementById('sheetstatus').textContent, /Nenhum registro foi enviado/);
  await h.win.confirmProjectImport();
  assert.equal(h.db.rows.length, 1);
});

test('recusa extensão e tamanho inválidos sem enviar o arquivo', async () => {
  const h = harness();
  await h.win.readProjectSheet({ files: [{ name: 'arquivo.csv', size: 100 }] });
  assert.match(h.win.document.getElementById('sheetstatus').textContent, /xlsx/);
  await h.win.readProjectSheet({ files: [{ name: 'arquivo.xlsx', size: 6 * 1024 * 1024 }] });
  assert.match(h.win.document.getElementById('sheetstatus').textContent, /5 MB/);
  assert.equal(h.db.writes, 0);
});

test('importa as duas áreas e aceita o modelo anterior sem essas colunas', () => {
  const h = harness(), wb = h.workbook(), sheet = wb.getWorksheet('Contratações');
  sheet.getRow(2).values = values();
  sheet.getCell('L2').value = 'Logística';
  sheet.getCell('M2').value = 'Engenharia';
  const p = h.core.parse(wb, [], h.config)[0].project;
  assert.equal(p.areaRequisitante, 'Logística');
  assert.equal(p.areaTecnica, 'Engenharia');
  for (const cell of ['L1','M1','L2','M2']) sheet.getCell(cell).value = null;
  assert.equal(h.core.parse(wb, [], h.config)[0].project.areaTecnica, '');
});

test('o modelo usa as modalidades do mapa e aceita a coluna antiga de regime', () => {
  const h = harness();
  h.config.modalidades = require('../mapa.js').modalidades;
  const wb = h.workbook(), sheet = wb.getWorksheet('Contratações');
  assert.equal(sheet.getCell('N501').dataValidation.type, 'list');
  sheet.getRow(2).values = values();
  sheet.getCell('N2').value = 'inexigibilidade';
  const read = () => h.core.parse(wb, [], h.config)[0];
  assert.equal(read().project.modalidade, 'Inexigibilidade');
  assert.equal(read().project.regime, 'Lei 14.133/2021');
  sheet.getCell('N2').value = 'Lei 14.133/2021';
  assert.match(read().errors.join(' '), /inválida/);
  sheet.getCell('N2').value = sheet.getCell('N1').value = null;
  sheet.getCell('I1').value = 'Regime jurídico / modalidade';
  sheet.getCell('I2').value = 'Pregão eletrônico';
  assert.equal(read().project.regime, 'Pregão eletrônico');
});

test('distingue regime, modalidade e fluxo sem alterar registros divergentes', () => {
  const m = require('../mapa.js');
  assert.equal(m.classificacao({regime:'Lei 14.133/2021'}).nome,'Não informada');
  assert.equal(m.classificacao({cronograma:{fluxo:'dispensaEletronica'}}).forma,'Contratação direta');
  assert.equal(m.classificacao({modalidade:'Dispensa',cronograma:{fluxo:'dispensa'}}).conflito,false);
  assert.equal(m.rito({modalidade:'Concorrência'}),'concorrencia');
  assert.equal(m.rito({modalidade:'Diálogo competitivo'}),'');
  assert.equal(m.classificacao({modalidade:'Leilão'}).nome,'Não informada');
  assert.deepEqual(m.modalidades,['Pregão','Concorrência','Dispensa','Inexigibilidade']);
  const p = {modalidade:'Concorrência',cronograma:{fluxo:'pregao'},pncpDados:{modalidade:'Inexigibilidade'}};
  assert.equal(m.classificacao(p).nome,'Inexigibilidade');
  assert.equal(m.classificacao(p).conflito,true);
  assert.equal(m.rito(p),'pregao');
});
