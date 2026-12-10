const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../conversor-limpeza.js');
const tabela = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'conversor-ligaduras.json'), 'utf8'));

test('ligaduras "(cid:N)" resolvidas pelo contexto, mesmo sem pista de largura', () => {
  const md = 'sob o modelo de So(cid:27)ware as a Service, Inteligência Ar(cid:42)ficial Genera(cid:42)va, ' +
    'mensageria corpora(cid:61)va, suas respec(cid:61)vas unidades, quan(cid:61)ta(cid:61)vos es(cid:61)mados, ' +
    'MuleSo(cid:83) Anypoint Pla(cid:90)orm, Agen(cid:90)orce, por(cid:90)ólio, serviços con(cid:95)nuados, tarefas repe(cid:61)(cid:61)vas.';
  const r = C.corrigirLigaduras(md, {}, tabela);
  assert.equal(r.texto, 'sob o modelo de Software as a Service, Inteligência Artificial Generativa, ' +
    'mensageria corporativa, suas respectivas unidades, quantitativos estimados, ' +
    'MuleSoft Anypoint Platform, Agentforce, portfólio, serviços continuados, tarefas repetitivas.');
  assert.deepEqual(r.trocas, { 'cid 27': 'ft', 'cid 42': 'ti', 'cid 61': 'ti', 'cid 83': 'ft', 'cid 90': 'tf', 'cid 95': 'ti' });
});

test('ligaduras do worker: chave é fonte+código e a largura descarta candidatas', () => {
  const A = String.fromCodePoint(0xF0000), B = String.fromCodePoint(0xF0001);
  const pistas = {
    [A]: { cid: 61, fonte: 'X+Calibri', dif: { ti: 12, ft: 137, tf: 137, tt: 185, fi: 36, fl: 36, ff: 89 } },
    [B]: { cid: 61, fonte: 'Y+Calibri-Bold', dif: { ti: 85, ft: 40, tf: 40, tt: 88, fi: 133, fl: 133, ff: 8 } },
  };
  const r = C.corrigirLigaduras(`garan${A}a e o so${B}ware; Microso${B}`, pistas, tabela);
  assert.equal(r.texto, 'garantia e o software; Microsoft');
  assert.deepEqual(r.trocas, { 'X+Calibri cid 61': 'ti', 'Y+Calibri-Bold cid 61': 'ft' });
});

test('vocabulário do próprio documento desempata', () => {
  const r = C.corrigirLigaduras('Plataforma Zorflux e depois Zor(cid:7)ux de novo.', {}, tabela);
  assert.equal(r.texto, 'Plataforma Zorflux e depois Zorflux de novo.');
});

test('texto sem ligaduras não muda', () => {
  assert.deepEqual(C.corrigirLigaduras('Nada a corrigir.', {}, tabela), { texto: 'Nada a corrigir.', trocas: {} });
});

const pagina = (n, corpo) => `DIRETORIA DE GESTÃO\n${corpo}\nTermo de Referência 2297886   SEI E-20/001.001705/2026 / pg. ${n}`;

test('cabeçalho e rodapé repetidos em todas as páginas saem', () => {
  const t = [pagina(1, 'Primeira página.'), pagina(2, 'Segunda página.'), pagina(3, 'Terceira página.')].join('\n\f\n');
  const r = C.removerCabecalhosRodapes(t);
  assert.doesNotMatch(r, /pg\.|DIRETORIA/);
  assert.match(r, /Primeira página\.[\s\S]*Segunda página\.[\s\S]*Terceira página\./);
  // linhas parecidas que aparecem várias vezes por página são texto, não rodapé
  const itens = n => `Item ${n}.1 do edital.\nItem ${n}.2 do edital.\nItem ${n}.3 do edital.\nRodapé pg. ${n}`;
  assert.equal(C.removerCabecalhosRodapes([1, 2, 3].map(itens).join('\f')), [1, 2, 3].map(n => `Item ${n}.1 do edital.\nItem ${n}.2 do edital.\nItem ${n}.3 do edital.`).join('\f'));
  // sem \f: só linhas com cara de paginação, repetidas 3+ vezes
  const s = C.removerCabecalhosRodapes('a\nDoc X pg. 1\nb\nDoc X pg. 2\nc\nDoc X pg. 3\nItem 1\nItem 1\nItem 1');
  assert.equal(s, 'a\nb\nc\nItem 1\nItem 1\nItem 1');
  // poucas páginas: nada sai
  assert.equal(C.removerCabecalhosRodapes('x\nrodapé 1\n\fy\nrodapé 2'), 'x\nrodapé 1\n\fy\nrodapé 2');
});

test('tabela partida na quebra de página vira uma só', () => {
  const cab = '| Item | Descrição | Valor |\n| --- | --- | --- |';
  const t = `${cab}\n| 1 | A | R$ 1,00 |\n\n\f\n${cab}\n| 2 | B | R$ 2,00 |\n\nTexto.\n\n${cab}\n| 9 | Z | R$ 9,00 |`;
  assert.equal(C.juntarTabelas(t), `${cab}\n| 1 | A | R$ 1,00 |\n| 2 | B | R$ 2,00 |\n\nTexto.\n\n${cab}\n| 9 | Z | R$ 9,00 |`);
  // continuação sem cabeçalho repetido: a primeira linha é dado
  const u = `${cab}\n| 1 | A | R$ 1,00 |\n\f\n| 2 | B | R$ 2,00 |\n| --- | --- | --- |\n| 3 | C | R$ 3,00 |`;
  assert.equal(C.juntarTabelas(u), `${cab}\n| 1 | A | R$ 1,00 |\n| 2 | B | R$ 2,00 |\n| 3 | C | R$ 3,00 |`);
  // tabelas na mesma página, com número de colunas diferente: ficam separadas
  const v = `${cab}\n| 1 | A | R$ 1,00 |\n\f\n| X | Y |\n| --- | --- |\n| 1 | 2 |`;
  assert.equal(C.juntarTabelas(v), v);
});

test('quebra de página no meio do parágrafo e espaços de texto justificado', () => {
  assert.equal(C.juntarPaginas('por meio do Despacho SEI nº\n\n\f\n2204631, exarado'), 'por meio do Despacho SEI nº\n2204631, exarado');
  assert.equal(C.juntarPaginas('Fim da seção.\n\f\n2. Outra'), 'Fim da seção.\n\n2. Outra');
  assert.equal(C.espacos('O  objeto  da   presente\n| a  | b |'), 'O objeto da presente\n| a  | b |');
});

test('limparConversao junta tudo', () => {
  const cab = '| Item | Valor |\n| --- | --- |';
  const md = [pagina(1, `1.2. Quan(cid:61)ta(cid:61)vos:\n\n${cab}\n| 1 | R$ 1,00 |`), pagina(2, `${cab}\n| 2 | R$ 2,00 |\n\nO  texto con(cid:61)nua`), pagina(3, 'e termina aqui.')].join('\n\f\n');
  const r = C.limparConversao(md, {}, tabela);
  assert.equal(r.markdown.trim(), `1.2. Quantitativos:\n\n${cab}\n| 1 | R$ 1,00 |\n| 2 | R$ 2,00 |\n\nO texto continua\ne termina aqui.`);
});
