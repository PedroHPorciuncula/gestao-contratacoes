# Instruções para o Claude

## Leitura de documentos (economia de tokens)

Para ler PDF, DOCX, XLSX, XLS, PPTX, MSG, EPUB ou HTML/CSV grandes, **não abra o
arquivo bruto**. Use uma das opções:

- **Agente `markitdown`** (preferido quando só preciso de parte da informação):
  delegue com o caminho e a pergunta, ex.: "extraia valores e prazos de
  `docs/edital.pdf`". Ele converte, lê e devolve só o necessário.
- **Conversão direta** (quando preciso do texto todo):
  `python3 scripts/to_md.py ARQUIVO_OU_PASTA` e depois leio o `.md` gerado em
  `.md-cache/` (ignorado pelo git; reaproveitado enquanto o original não mudar).

**Automático:** o hook `.claude/hooks/auto_markitdown.py` (configurado em
`.claude/settings.json`) converte qualquer documento citado na mensagem do
usuário antes da resposta e informa o caminho do `.md` gerado. Siga essa
indicação em vez de abrir o original.
