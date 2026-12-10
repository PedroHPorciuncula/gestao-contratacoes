/* ---- Conversor PDF → Markdown: roda o markitdown (Microsoft, Python) dentro do navegador, via Pyodide ----
   O PDF não sai do computador: só as bibliotecas são baixadas (jsDelivr e PyPI) e ficam no cache do navegador. */
/* Precisa ser carregado como "module worker" (new Worker(url, {type: 'module'})): a partir da
   versão 314 o Pyodide não roda mais em worker clássico. */
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const PACOTES_PYODIDE = ['micropip', 'cryptography', 'pillow', 'charset-normalizer', 'beautifulsoup4', 'requests'];
/* Versões fixas, conferidas em 10/12/2026. Instaladas sem dependências: o "magika" (detector de tipo
   de arquivo, depende do onnxruntime, que não roda no navegador) é substituído por um módulo vazio,
   pois aqui o tipo já é sempre PDF. */
const PACOTES_PYPI = ['markitdown==0.1.10', 'pdfminer.six==20260107', 'pdfplumber==0.11.11', 'markdownify==1.2.4', 'defusedxml==0.7.1'];

const PREPARO = `
import io, sys, types, logging, micropip
await micropip.install(${JSON.stringify(PACOTES_PYPI)}, deps=False)
_m = types.ModuleType('magika')
class _SemPalpite:
    status = 'indisponivel'
class Magika:
    def identify_stream(self, s):
        return _SemPalpite()
_m.Magika = Magika
sys.modules['magika'] = _m
logging.getLogger('pdfminer').setLevel(logging.ERROR)
logging.getLogger('pdfplumber').setLevel(logging.ERROR)
from markitdown import MarkItDown, StreamInfo
from pdfminer.pdfpage import PDFPage
_conversor = MarkItDown(enable_plugins=False)
def converter_pdf(dados):
    b = bytes(dados.to_py())
    try:
        paginas = sum(1 for _ in PDFPage.get_pages(io.BytesIO(b)))
    except Exception:
        paginas = 0
    r = _conversor.convert_stream(io.BytesIO(b), stream_info=StreamInfo(extension='.pdf', mimetype='application/pdf'))
    return {'markdown': r.markdown or '', 'paginas': paginas}
`;

let preparo = null;
function avisar(texto) { postMessage({ tipo: 'progresso', texto }); }
function preparar() {
  if (!preparo) preparo = (async () => {
    avisar('Baixando o Python do navegador (Pyodide)…');
    const py = await loadPyodide({ indexURL: PYODIDE_URL });
    avisar('Carregando bibliotecas de apoio…');
    await py.loadPackage(PACOTES_PYODIDE, { messageCallback: () => {} });
    avisar('Instalando o markitdown…');
    await py.runPythonAsync(PREPARO);
    return py;
  })();
  preparo.catch(() => { preparo = null; });
  return preparo;
}

onmessage = async (e) => {
  const { id, tipo, bytes } = e.data || {};
  try {
    const py = await preparar();
    if (tipo === 'preparar') return postMessage({ id, tipo: 'pronto' });
    const inicio = Date.now();
    const fn = py.globals.get('converter_pdf');
    const res = fn(bytes);
    const obj = res.toJs({ dict_converter: Object.fromEntries });
    res.destroy(); fn.destroy();
    postMessage({ id, tipo: 'resultado', markdown: obj.markdown, paginas: obj.paginas, segundos: (Date.now() - inicio) / 1000 });
  } catch (err) {
    postMessage({ id, tipo: 'erro', mensagem: String((err && err.message) || err) });
  }
};
