#!/usr/bin/env python3
"""Converte documentos (PDF, DOCX, XLSX, PPTX, HTML, CSV, MSG...) em Markdown
enxuto com o markitdown, para que o Claude leia gastando menos tokens.

Uso:
  python3 scripts/to_md.py ARQUIVO_OU_PASTA [...] [--out .md-cache] [--force]

Para cada arquivo grava <out>/<caminho>.md (reaproveita se o .md for mais novo
que o original) e imprime uma linha: caminho do .md, tamanho e tokens estimados.
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

EXTS = {".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".html", ".htm",
        ".csv", ".json", ".xml", ".msg", ".epub", ".rtf", ".txt", ".odt"}


def load_markitdown():
    try:
        from markitdown import MarkItDown
    except ImportError:
        print("markitdown não encontrado; instalando...", file=sys.stderr)
        subprocess.run([sys.executable, "-m", "pip", "install", "-q",
                        "markitdown[pdf,docx,pptx,xlsx,xls,outlook]"], check=True)
        from markitdown import MarkItDown
    return MarkItDown()


def compact(md: str) -> str:
    """Remove o que só gasta token: imagens embutidas, espaços e linhas vazias."""
    md = re.sub(r"!\[[^\]]*\]\(data:[^)]*\)", "[imagem]", md)  # imagens base64
    md = re.sub(r"(?m)^\|(.*)\|$",                              # células de tabela
                lambda m: "|" + "|".join(c.strip() for c in m.group(1).split("|")) + "|", md)
    md = re.sub(r"(?<=\|)(NaN|nan|None|Unnamed: \d+)(?=\|)", "", md)  # lixo de planilha
    md = re.sub(r"[ \t]+\n", "\n", md)                           # espaço no fim da linha
    md = re.sub(r"[ \t]{2,}", " ", md)                           # espaços repetidos
    md = re.sub(r"\n{3,}", "\n\n", md)                           # linhas vazias repetidas
    return md.strip() + "\n"


def iter_files(paths):
    for p in map(Path, paths):
        if p.is_dir():
            yield from sorted(f for f in p.rglob("*") if f.suffix.lower() in EXTS and ".md-cache" not in f.parts)
        elif p.exists():
            yield p
        else:
            print(f"ERRO  {p}: não existe", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--out", default=".md-cache", help="pasta de saída (padrão: .md-cache)")
    ap.add_argument("--force", action="store_true", help="reconverte mesmo se houver cache")
    args = ap.parse_args()

    out_root = Path(args.out)
    md_conv = None
    for src in iter_files(args.paths):
        full = src.resolve()
        try:
            rel = full.relative_to(Path.cwd())
        except ValueError:
            rel = Path(*full.parts[1:])  # fora do projeto: espelha o caminho absoluto
        dst = out_root / rel.with_name(rel.name + ".md")
        if not args.force and dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            status = "cache"
        else:
            md_conv = md_conv or load_markitdown()
            try:
                text = compact(md_conv.convert(str(src)).text_content)
            except Exception as e:  # noqa: BLE001
                print(f"ERRO  {src}: {e}", file=sys.stderr)
                continue
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_text(text, encoding="utf-8")
            status = "ok"
        chars = len(dst.read_text(encoding="utf-8"))
        print(f"{status:5} {dst}  ({chars} caracteres, ~{chars // 4} tokens; original {src.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
