# Conversor PDF -> Markdown (v6.7). Roda no navegador (Pyodide), carregado por conversor-worker.js.
# Também roda em Python comum, para testes: python conversor_pdf.py arquivo.pdf
#
# O que faz além do markitdown:
# 1) Ligaduras sem Unicode: alguns PDFs (Word, SEI/wkhtmltopdf) desenham "ti", "ft", "tf"... com um
#    glifo único que não tem correspondência Unicode; o pdfminer escreveria "(cid:61)". Aqui cada glifo
#    desses vira um caractere de uso privado (U+F0000 em diante) e a lista de pistas (fonte, código e
#    largura comparada às letras da mesma fonte) volta junto; a escolha da ligadura é feita em
#    conversor-limpeza.js, pelo contexto das palavras.
# 2) Tabelas com bordas: extraídas célula a célula pelo pdfplumber (find_tables), em vez de deduzidas pela
#    posição das palavras. Páginas são separadas por \f, para a limpeza de cabeçalho e rodapé repetidos.
import io, re
from collections import Counter, defaultdict

LIGADURAS = ['ti', 'ft', 'tf', 'tt', 'fi', 'fl', 'ff', 'ffi', 'ffl', 'fj', 'th']
PUA = 0xF0000

_marcas = {}       # (fonte, cid) -> caractere de uso privado
_info = {}         # caractere -> {'fonte','cid','larguras':[]}


def _instalar_gancho():
    from pdfminer.layout import LTChar
    from pdfminer.converter import PDFLayoutAnalyzer
    if getattr(PDFLayoutAnalyzer, '_gancho_ligaduras', False):
        return

    def handle_undefined_char(self, font, cid):
        chave = (getattr(font, 'fontname', '?'), cid)
        c = _marcas.get(chave)
        if c is None:
            c = chr(PUA + len(_marcas))
            _marcas[chave] = c
            _info[c] = {'fonte': chave[0], 'cid': cid}
        return c

    PDFLayoutAnalyzer.handle_undefined_char = handle_undefined_char
    PDFLayoutAnalyzer._gancho_ligaduras = True


def _pistas_de_largura(paginas_chars):
    """Para cada marca, quanto a largura do glifo se afasta da soma das letras de cada ligadura
    candidata, na mesma fonte (em milésimos do corpo). Ligaduras costumam ter quase a soma exata."""
    larg = defaultdict(Counter)
    for chars in paginas_chars:
        for ch in chars:
            t, s = ch.get('text', ''), ch.get('size') or 0
            if len(t) == 1 and s:
                larg[(ch.get('fontname'), t)][round(ch.get('adv', ch.get('width', 0)) / s * 1000)] += 1
    def w(fonte, letra):
        c = larg.get((fonte, letra))
        return c.most_common(1)[0][0] if c else None
    pistas = {}
    for c, inf in _info.items():
        lig = w(inf['fonte'], c)
        if lig is None:
            continue
        dif = {}
        for L in LIGADURAS:
            partes = [w(inf['fonte'], x) for x in L]
            if all(p is not None for p in partes):
                dif[L] = abs(lig - sum(partes))
        pistas[c] = {'cid': inf['cid'], 'fonte': inf['fonte'], 'dif': dif}
    for c, inf in _info.items():
        pistas.setdefault(c, {'cid': inf['cid'], 'fonte': inf['fonte'], 'dif': {}})
    return pistas


def _celula(v):
    v = re.sub(r'\s+', ' ', (v or '')).strip()
    return v.replace('|', '\\|')


def tabela_md(linhas):
    linhas = [[_celula(c) for c in l] for l in linhas]
    linhas = [l for l in linhas if any(l)]
    if not linhas:
        return ''
    n = max(len(l) for l in linhas)
    linhas = [l + [''] * (n - len(l)) for l in linhas]
    fmt = lambda l: '| ' + ' | '.join(l) + ' |'
    return '\n'.join([fmt(linhas[0]), '| ' + ' | '.join(['---'] * n) + ' |'] + [fmt(l) for l in linhas[1:]])


def _tabelas_validas(page):
    try:
        ts = page.find_tables()
    except Exception:
        return []
    ok = []
    for t in ts:
        dados = t.extract()
        if len(dados) >= 2 and max(len(l) for l in dados) >= 2:
            ok.append((t.bbox, dados))
    return sorted(ok, key=lambda x: x[0][1])


def _texto(regiao):
    try:
        return (regiao.extract_text() or '').strip()
    except Exception:
        return ''


def paginas_com_tabelas(pdf, tabelas_por_pagina=None):
    """Texto de cada página, com as tabelas com bordas no lugar certo, em Markdown."""
    saida = []
    for n, page in enumerate(pdf.pages):
        tabelas = tabelas_por_pagina[n] if tabelas_por_pagina else _tabelas_validas(page)
        partes, topo = [], page.bbox[1]
        x0, _, x1, base = page.bbox
        for bbox, dados in tabelas:
            if bbox[1] > topo:
                partes.append(_texto(page.crop((x0, topo, x1, bbox[1]), strict=False)))
            partes.append(tabela_md(dados))
            topo = max(topo, bbox[3])
        if base > topo:
            partes.append(_texto(page.crop((x0, topo, x1, base), strict=False)))
        saida.append('\n\n'.join(p for p in partes if p))
    return saida


def converter_bytes(b, markitdown=None):
    """Devolve {'markdown', 'paginas', 'ligaduras'}: páginas separadas por \\f e, em 'ligaduras',
    as pistas de cada glifo sem Unicode (ver conversor-limpeza.js)."""
    import pdfplumber
    _instalar_gancho()
    _marcas.clear(); _info.clear()
    with pdfplumber.open(io.BytesIO(b)) as pdf:
        n = len(pdf.pages)
        tabelas = [_tabelas_validas(page) for page in pdf.pages]
        if any(tabelas) or markitdown is None:
            paginas = paginas_com_tabelas(pdf, tabelas)
            md = '\n\f\n'.join(paginas)
        else:
            md = None
        chars = [p.chars for p in pdf.pages]
        pistas = _pistas_de_largura(chars)
    if md is None:
        from markitdown import StreamInfo
        r = markitdown.convert_stream(io.BytesIO(b), stream_info=StreamInfo(extension='.pdf', mimetype='application/pdf'))
        md = r.markdown or ''
        # o pdfminer já separa páginas por \f; marcas novas podem ter surgido nessa passada
        for c, inf in _info.items():
            pistas.setdefault(c, {'cid': inf['cid'], 'fonte': inf['fonte'], 'dif': {}})
    # Glifos que não viraram marca (ex.: outra biblioteca escreveu "(cid:N)"): ficam como estão.
    return {'markdown': md, 'paginas': n, 'ligaduras': pistas}


if __name__ == '__main__':
    import sys, json
    r = converter_bytes(open(sys.argv[1], 'rb').read())
    sys.stdout.write(json.dumps(r, ensure_ascii=False))
