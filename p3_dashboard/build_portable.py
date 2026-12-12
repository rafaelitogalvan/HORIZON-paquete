"""
HORIZON · Generador de versión portable de 1 archivo (Radar_HORIZON_v1.1.html)
Inyecta los módulos reales (`core/registry.js` + `models/*.js`) dentro de `index.html`
para que el usuario pueda abrir el Dashboard desde Descargas con 1 clic, manteniendo
la arquitectura 100 % modular dentro del repositorio `p3_dashboard/`.
"""

from pathlib import Path

BASE = Path(__file__).resolve().parent
HTML = (BASE / "index.html").read_text(encoding="utf-8")

SCRIPTS = [
    "./core/registry.js",
    "./models/lit_itur_p526.js",
    "./models/v0.js",
    "./models/v1.js",
]

out = HTML
for rel in SCRIPTS:
    js_path = (BASE / rel.replace("./", "")).resolve()
    js_code = js_path.read_text(encoding="utf-8")
    tag = f'<script src="{rel}"></script>'
    assert tag in out, f"No se encontró la etiqueta {tag}"
    out = out.replace(tag, f"<script>\n/* --- INLINED: {rel} --- */\n{js_code}\n</script>")

dest = Path.home() / "Downloads" / "Radar_HORIZON_v1.1.html"
dest.write_text(out, encoding="utf-8")
print(f"[OK] Portable generado: {dest} ({dest.stat().st_size} bytes)")
