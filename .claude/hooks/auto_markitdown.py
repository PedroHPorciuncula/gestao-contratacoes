#!/usr/bin/env python3
"""Hook UserPromptSubmit: quando a mensagem cita um documento (PDF, DOCX, XLSX,
PPTX...), converte-o em Markdown com scripts/to_md.py ANTES do Claude responder
e avisa o Claude para ler o .md (ou usar o agente markitdown) em vez do original.
Nunca bloqueia a mensagem: qualquer erro é ignorado."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

EXTS = r"pdf|docx?|xlsx?|pptx|odt|rtf|epub|msg"
# @"caminho com espaço.pdf", "caminho.pdf", @caminho.pdf ou /caminho/absoluto.pdf
PADROES = [
    rf'@?"([^"\n]+\.(?:{EXTS}))"',
    rf"@?'([^'\n]+\.(?:{EXTS}))'",
    rf"(?:^|\s)@?((?:/|~/|\./)?[^\s\"'@]+\.(?:{EXTS}))(?=[\s,.;:)]|$)",
]


def main():
    try:
        dados = json.load(sys.stdin)
    except Exception:
        return
    prompt = dados.get("prompt") or ""
    projeto = Path(os.environ.get("CLAUDE_PROJECT_DIR") or dados.get("cwd") or ".")
    script = projeto / "scripts" / "to_md.py"
    if not script.exists():
        return

    arquivos = []
    for padrao in PADROES:
        for m in re.finditer(padrao, prompt, re.IGNORECASE | re.MULTILINE):
            p = Path(os.path.expanduser(m.group(1)))
            if not p.is_absolute():
                p = projeto / p
            if p.is_file() and p not in arquivos:
                arquivos.append(p)
    if not arquivos:
        return

    r = subprocess.run([sys.executable, str(script), *map(str, arquivos)],
                       cwd=projeto, capture_output=True, text=True, timeout=110)
    linhas = [l for l in (r.stdout + r.stderr).splitlines() if l.strip()]
    if not linhas:
        return
    contexto = (
        "Documento(s) citado(s) nesta mensagem já convertido(s) para Markdown com markitdown:\n"
        + "\n".join(linhas)
        + "\n\nNÃO abra o arquivo original. Para perguntas pontuais ou documentos grandes "
        "(mais de ~8 mil tokens), delegue ao agente `markitdown` passando o caminho do .md e a "
        "pergunta. Para documentos pequenos, leia o .md diretamente. Só consulte o original "
        "(páginas específicas) para conferir algo que a conversão possa ter estragado, como tabelas."
    )
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "UserPromptSubmit", "additionalContext": contexto}}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
