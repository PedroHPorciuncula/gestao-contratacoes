/* ---- 6.7: limpeza do Markdown gerado pelo conversor de PDF (funções puras, testadas) ----
   1) Ligaduras sem Unicode ("So(cid:27)ware", "corpora(cid:61)va"): cada glifo é resolvido UMA vez para
      o documento inteiro, somando o que dizem todas as palavras em que aparece: (a) as palavras do próprio
      documento escritas sem o defeito, (b) uma tabela de contexto de letras tirada de palavras comuns do
      português e do inglês (conversor-ligaduras.json) e (c) a largura do glifo na fonte, quando o worker
      a informa. O mesmo código pode ser "ti" numa fonte e "ft" em outra; por isso a chave é fonte+código.
   2) Cabeçalho e rodapé que se repetem em todas as páginas ("Termo de Referência ... pg. 3").
   3) Tabelas partidas na quebra de página, com o cabeçalho repetido: viram uma só.
   4) Espaços repetidos (texto justificado) fora das tabelas. */
(function (raiz) {
  const PUA_INI = 0xF0000, PUA_FIM = 0xFFFFD;
  const LIGADURAS_PADRAO = ['ti', 'ft', 'tf', 'tt', 'fi', 'fl', 'ff', 'ffi', 'ffl'];
  const LETRA = /[\p{L}\p{M}]/u;

  const ehMarca = ch => { const c = ch.codePointAt(0); return c >= PUA_INI && c <= PUA_FIM; };

  /* "(cid:N)" escrito por extratores antigos vira marca também (sem pista de largura). */
  function normalizarCids(texto, pistas) {
    const mapa = {}; let prox = PUA_FIM;
    const out = String(texto).replace(/\(cid:(\d+)\)/g, (_, n) => {
      if (!mapa[n]) { mapa[n] = String.fromCodePoint(prox--); pistas[mapa[n]] = { cid: Number(n), fonte: '', dif: {} }; }
      return mapa[n];
    });
    return out;
  }

  /* Palavras = sequências de letras e marcas. Devolve [{inicio, fim, texto}] só das que têm marca. */
  function palavras(texto) {
    const lista = []; const chars = Array.from(texto); let i = 0, pos = 0;
    while (i < chars.length) {
      const c = chars[i];
      if (LETRA.test(c) || ehMarca(c)) {
        const ini = i; while (i < chars.length && (LETRA.test(chars[i]) || ehMarca(chars[i]))) i++;
        lista.push(chars.slice(ini, i));
      } else i++;
    }
    return lista;
  }

  function corrigirLigaduras(texto, pistasEntrada, tabela) {
    const pistas = Object.assign({}, pistasEntrada || {});
    texto = normalizarCids(String(texto || ''), pistas);
    const marcas = Object.keys(pistas).filter(m => texto.includes(m));
    if (!marcas.length) return { texto, trocas: {} };
    const ctx = (tabela && tabela.contexto) || {};
    const ligs = (tabela && tabela.ligaduras) || LIGADURAS_PADRAO;
    const todas = palavras(texto);
    // vocabulário do próprio documento: palavras sem marca, em minúsculas
    const vocab = new Set();
    for (const p of todas) if (!p.some(ehMarca)) vocab.add(p.join('').toLowerCase());
    const comMarca = todas.filter(p => p.some(ehMarca)).map(p => p.map(c => c.toLowerCase()));
    // candidatas por marca: a largura (quando há) descarta as que não cabem no glifo
    const cand = {};
    for (const m of marcas) {
      const dif = (pistas[m] && pistas[m].dif) || {};
      const comDif = ligs.filter(L => typeof dif[L] === 'number');
      if (comDif.length) {
        const min = Math.min(...comDif.map(L => dif[L]));
        cand[m] = comDif.filter(L => dif[L] <= min + 60);
      } else cand[m] = ligs.slice();
    }
    const escolha = {};
    for (const m of marcas) escolha[m] = cand[m].includes('ti') ? 'ti' : cand[m][0];
    const pontuar = (m) => {
      const placar = {};
      for (const L of cand[m]) placar[L] = 0;
      for (const p of comMarca) {
        p.forEach((c, i) => {
          if (c !== m) return;
          const esq2 = esquerda(p, i, 2), dir2 = direita(p, i, 2);
          // probabilidade de cada ligadura dado o contexto: usa 2 letras de cada lado quando há
          // dados; senão, 1 letra (palavras raras não devem favorecer a ligadura mais comum, "ti")
          const n2 = cand[m].map(L => ctx[esq2 + '|' + L + '|' + dir2] || 0);
          const n1 = cand[m].map(L => ctx[esq2.slice(-1) + '|' + L + '|' + dir2.slice(0, 1)] || 0);
          const soma = v => v.reduce((a, b) => a + b, 0);
          const base = soma(n2) ? n2 : soma(n1) ? n1 : null;
          cand[m].forEach((L, q) => {
            let s = base ? Math.log((base[q] + 0.1) / (soma(base) + 0.1 * base.length)) : 0;
            const palavra = p.map((x, j) => j === i ? L : (ehMarca(x) ? escolha[x] : x)).join('');
            if (vocab.has(palavra)) s += 8;
            placar[L] += s;
          });
        });
      }
      return placar;
    };
    function esquerda(p, i, k) {
      let s = ''; for (let j = i - 1; j >= 0 && s.length < k; j--) s = (ehMarca(p[j]) ? escolha[p[j]] : p[j]) + s;
      if (s.length < k) s = '^' + s;
      return s.slice(-k);
    }
    function direita(p, i, k) {
      let s = ''; for (let j = i + 1; j < p.length && s.length < k; j++) s += ehMarca(p[j]) ? escolha[p[j]] : p[j];
      if (s.length < k) s += '$';
      return s.slice(0, k);
    }
    for (let volta = 0; volta < 2; volta++) {
      for (const m of marcas) {
        const placar = pontuar(m); const dif = (pistas[m] && pistas[m].dif) || {};
        let melhor = escolha[m], pts = -Infinity;
        for (const L of cand[m]) {
          const v = placar[L] - 0.02 * (dif[L] || 0);
          if (v > pts) { pts = v; melhor = L; }
        }
        escolha[m] = melhor;
      }
    }
    // maiúsculas: "Ar(ti)ficial" fica minúsculo; em PALAVRA TODA MAIÚSCULA, maiúsculo
    const chars = Array.from(texto);
    const out = chars.map((c, i) => {
      if (!ehMarca(c) || !escolha[c]) return c;
      const ant = chars[i - 1] || '', seg = chars[i + 1] || '';
      const maiusc = /\p{Lu}/u.test(ant) && (/\p{Lu}/u.test(seg) || !LETRA.test(seg)) && /\p{Lu}/u.test(chars[i - 2] || '');
      return maiusc ? escolha[c].toUpperCase() : escolha[c];
    }).join('');
    const trocas = {};
    for (const m of marcas) trocas[(pistas[m].fonte ? pistas[m].fonte + ' ' : '') + 'cid ' + pistas[m].cid] = escolha[m];
    return { texto: out, trocas };
  }

  /* ---------- cabeçalho e rodapé repetidos ---------- */
  const chaveLinha = l => l.trim().replace(/\s+/g, ' ').replace(/\d+/g, '#').toLowerCase();
  const PAGINACAO = /\b(p[áa]g(ina)?|pg|fls?|folha|page)\.?\s*#/i;

  function removerCabecalhosRodapes(texto) {
    const paginas = String(texto).split('\f');
    if (paginas.length >= 3) {
      const BORDA = 3, conta = new Map();
      const bordas = paginas.map(p => {
        const linhas = p.split('\n'); const idx = [];
        const cheias = linhas.map((l, i) => l.trim() ? i : -1).filter(i => i >= 0);
        idx.push(...cheias.slice(0, BORDA), ...cheias.slice(-BORDA));
        return { linhas, idx: [...new Set(idx)] };
      });
      for (const b of bordas) for (const k of new Set(b.idx.map(i => chaveLinha(b.linhas[i])))) conta.set(k, (conta.get(k) || 0) + 1);
      // no documento todo, a linha aparece no máximo ~1 vez por página (senão é texto, ex.: "Item #.#")
      const total = new Map();
      for (const b of bordas) for (const l of b.linhas) if (l.trim()) { const k = chaveLinha(l); total.set(k, (total.get(k) || 0) + 1); }
      const minimo = Math.max(3, Math.ceil(paginas.length * 0.5));
      const repetidas = new Set([...conta].filter(([k, n]) => n >= minimo && total.get(k) <= paginas.length * 1.2 && k.length >= 4 && !k.startsWith('|')).map(([k]) => k));
      return bordas.map(b => b.linhas.filter((l, i) => !(b.idx.includes(i) && repetidas.has(chaveLinha(l)))).join('\n')).join('\f');
    }
    // sem separação de páginas: só linhas com cara de paginação que se repetem
    const linhas = String(texto).split('\n'); const conta = new Map();
    for (const l of linhas) { const k = chaveLinha(l); if (PAGINACAO.test(k)) conta.set(k, (conta.get(k) || 0) + 1); }
    return linhas.filter(l => !((conta.get(chaveLinha(l)) || 0) >= 3)).join('\n');
  }

  /* ---------- tabelas partidas entre páginas ---------- */
  const ehLinhaTabela = l => /^\s*\|.*\|\s*$/.test(l);
  const ehSeparador = l => /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l);
  const colunas = l => l.trim().slice(1, -1).split(/(?<!\\)\|/).length;
  const normalizar = l => l.trim().replace(/\s+/g, ' ');

  function juntarTabelas(texto) {
    const L = String(texto).split('\n'); const out = [];
    let cabecalho = null; // linha de cabeçalho da última tabela aberta em out
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      const abreTabela = ehLinhaTabela(l) && ehSeparador(L[i + 1] || '');
      if (abreTabela && cabecalho && colunas(l) === colunas(cabecalho)) {
        // entre a tabela anterior e esta só há linhas vazias e uma quebra de página?
        let j = out.length - 1, quebra = false;
        while (j >= 0 && !out[j].replace(/\f/g, '').trim()) { if (out[j].includes('\f')) quebra = true; j--; }
        if (j >= 0 && ehLinhaTabela(out[j]) && quebra) {
          out.length = j + 1; i++;                                   // pula o separador
          if (normalizar(l) !== normalizar(cabecalho)) out.push(l);  // sem cabeçalho repetido: a linha é dado
          continue;
        }
      }
      if (abreTabela) cabecalho = l;
      out.push(l);
    }
    return out.join('\n');
  }

  /* Quebra de página: no meio de um parágrafo vira quebra de linha simples; nos demais casos, linha em branco. */
  function juntarPaginas(texto) {
    return String(texto).replace(/[ \t]*\n*[ \t]*\f[ \t]*\n*/g, (m, pos, s) => {
      const antes = s.slice(0, pos).split('\n').pop() || '';
      const depois = s.slice(pos + m.length).split('\n')[0] || '';
      const corrida = antes.trim() && depois.trim() && !ehLinhaTabela(antes) && !ehLinhaTabela(depois) &&
        !/[.:;!?]$/.test(antes.trim()) && !/^#/.test(depois);
      return corrida ? '\n' : '\n\n';
    });
  }

  function espacos(texto) {
    return String(texto).split('\n').map(l => ehLinhaTabela(l) ? l : l.replace(/(\S)[ \t]{2,}(?=\S)/g, '$1 ')).join('\n');
  }

  /* Tudo junto, na ordem certa. Devolve {markdown, trocas}. */
  function limparConversao(markdown, pistas, tabela) {
    const lig = corrigirLigaduras(markdown, pistas, tabela);
    let t = removerCabecalhosRodapes(lig.texto);
    t = juntarTabelas(t);
    t = juntarPaginas(espacos(t));
    return { markdown: t, trocas: lig.trocas };
  }

  const api = { corrigirLigaduras, removerCabecalhosRodapes, juntarTabelas, juntarPaginas, espacos, limparConversao, LIGADURAS_PADRAO };
  if (typeof module === 'object' && module.exports) module.exports = api;
  raiz.conversorLimpeza = api;
})(typeof window !== 'undefined' ? window : globalThis);
