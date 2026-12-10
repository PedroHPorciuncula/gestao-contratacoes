# Gera conversor-ligaduras.json (v6.7): em quantas palavras comuns do português e do inglês cada
# ligadura aparece entre cada par de vizinhos (1 ou 2 letras de cada lado; ^ e $ marcam início e fim).
# Fonte: listas de frequência do pacote wordfreq (pip install wordfreq). Uso:
#   python scripts/gerar_contexto_ligaduras.py > conversor-ligaduras.json
import json, re, sys
from wordfreq import top_n_list

LIGADURAS = ['ti', 'ft', 'tf', 'tt', 'fi', 'fl', 'ff', 'ffi', 'ffl']
palavras = set()
for lingua, n in (('pt', 200000), ('en', 80000)):
    palavras.update(w for w in top_n_list(lingua, n) if re.fullmatch(r'[a-zà-ÿ]+', w))
cont = {}
for w in palavras:
    W = '^' + w + '$'
    for L in LIGADURAS:
        for m in re.finditer('(?=' + L + ')', W):
            i, j = m.start(), m.start() + len(L)
            for k in (1, 2):
                chave = W[max(0, i - k):i] + '|' + L + '|' + W[j:j + k]
                cont[chave] = cont.get(chave, 0) + 1
saida = {k: v for k, v in sorted(cont.items()) if v >= 2}
sys.stdout.write(json.dumps({'versao': 1, 'ligaduras': LIGADURAS, 'contexto': saida}, ensure_ascii=False, separators=(',', ':')))
