# p3_dashboard/build_portable.py · Empaquetador portable offline de HORIZON RF Dynamics Studio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import p1_modelo  # noqa: F401
from p3_dashboard.modules.m5_versiones import list_registered_models

FRONTEND = ROOT / "p3_dashboard" / "frontend"
DATA_DIR = ROOT / "p3_dashboard" / "data"
LIT_DIR = ROOT / "p3_dashboard" / "literatura"
OUT_HTML = ROOT / "p3_dashboard" / "Radar_HORIZON_portable.html"

def build():
    html = (FRONTEND / "index.html").read_text(encoding="utf-8")
    css = (FRONTEND / "styles.css").read_text(encoding="utf-8")
    engine_js = (FRONTEND / "engine_client.js").read_text(encoding="utf-8")
    app_js = (FRONTEND / "app.js").read_text(encoding="utf-8")

    p3_data = {
        "identidad": json.loads((DATA_DIR / "identidad.json").read_text(encoding="utf-8")),
        "literatura": json.loads((DATA_DIR / "literatura.json").read_text(encoding="utf-8")),
        "metricas": json.loads((DATA_DIR / "metricas.json").read_text(encoding="utf-8")),
        "trl": json.loads((DATA_DIR / "trl.json").read_text(encoding="utf-8")),
        "bibtex": (LIT_DIR / "referencia.bib").read_text(encoding="utf-8"),
    }
    models = list_registered_models()

    embedded_script = (
        "<script>\n"
        f"window.__HORIZON_P3_DATA__ = {json.dumps(p3_data, ensure_ascii=False)};\n"
        f"window.__HORIZON_MODELS__ = {json.dumps(models, ensure_ascii=False)};\n"
        "</script>\n"
    )

    html = html.replace('<link rel="stylesheet" href="/assets/styles.css" />', f"<style>\n{css}\n</style>")
    html = html.replace(
        '<script src="/assets/engine_client.js"></script>',
        embedded_script + f"<script>\n{engine_js}\n</script>",
    )
    html = html.replace(
        '<script src="/assets/app.js"></script>',
        f"<script>\n{app_js}\n</script>",
    )

    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"[OK] Portable construido: {OUT_HTML} ({OUT_HTML.stat().st_size:,} bytes)")

if __name__ == "__main__":
    build()
