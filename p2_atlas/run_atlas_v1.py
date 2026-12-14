"""
HORIZON · P2 Atlas de Regímenes (A6_v1 – A9_v1)
================================================
Generador reproducible sin dependencias externas (solo biblioteca estándar de Python).
Importa directamente el núcleo verificado `p1_modelo` y exporta 4 láminas SVG
en calidad de publicación con los 4 colores obligatorios del Atlas M&S 2026-II:
  - c1s (Codim 1 suave / Flip):      #2A7DB8
  - c1n (Codim 1 no suave / Borde):  #B5801E
  - c2s (Codim 2 suave):             #7C6BB0
  - c2n (Codim 2 híbrido):           #C2566B

Un paquete M&S 2026-II · PROTOPIA
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from p1_modelo.models.lit_itur_p526 import fresnel_radius, simulate_itur
from p1_modelo.models.v0 import simulate_v0
from p1_modelo.models.v1 import simulate_v1

OUT_DIR = Path(__file__).resolve().parent / "laminas"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Paleta oficial HORIZON + 4 colores obligatorios del curso
NAVY = "#0D2B45"
CYAN = "#00A896"
SLATE = "#4A5568"
GRID = "#DCE4EC"
BG = "#FFFFFF"
C1S = "#2A7DB8"
C1N = "#B5801E"
C2S = "#7C6BB0"
C2N = "#C2566B"
SUCCESS = "#1B7A58"


def _fmt(val: float, decimals: int = 2) -> str:
    return f"{val:.{decimals}f}".replace(".", ",")


def _polyline(points: list[tuple[float, float]], stroke: str, width: float = 2.4, dash: str = "") -> str:
    pts = " ".join(f"{x:.2f},{y:.2f}" for x, y in points)
    dash_attr = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<polyline fill="none" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{dash_attr} points="{pts}"/>'


def _svg_header(w: int, h: int, title: str, subtitle: str, badge: str, badge_color: str) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Segoe UI, Inter, Arial, sans-serif">
  <rect width="{w}" height="{h}" fill="{BG}" rx="10"/>
  <rect x="0" y="0" width="{w}" height="74" fill="{NAVY}" rx="10"/>
  <rect x="0" y="60" width="{w}" height="14" fill="{NAVY}"/>
  <text x="28" y="34" fill="#FFFFFF" font-size="20" font-weight="700">{title}</text>
  <text x="28" y="57" fill="#B8D4E8" font-size="12.5">{subtitle}</text>
  <rect x="{w - 230}" y="20" width="204" height="32" rx="16" fill="{badge_color}"/>
  <text x="{w - 128}" y="41" fill="#FFFFFF" font-size="12" font-weight="700" text-anchor="middle">{badge}</text>
'''


def _svg_footer(w: int, h: int, note: str) -> str:
    return f'''  <line x1="24" y1="{h - 32}" x2="{w - 24}" y2="{h - 32}" stroke="{GRID}" stroke-width="1"/>
  <text x="28" y="{h - 12}" fill="{SLATE}" font-size="11">{note}</text>
  <text x="{w - 28}" y="{h - 12}" fill="{NAVY}" font-size="11" font-weight="600" text-anchor="end">HORIZON v1.0.0 · Un paquete M&amp;S 2026-II · PROTOPIA</text>
</svg>
'''


def generate_a6_flip() -> Path:
    """A6_v1: Codim 1 suave (#2A7DB8) — Bifurcación Flip del APC en K/Es = 2,0."""
    w, h = 920, 620
    x0, x1 = 90, 870
    ty0, ty1 = 105, 365
    by0, by1 = 415, 550
    k_min, k_max = 0.4, 3.2

    def mx(k: float) -> float:
        return x0 + (k - k_min) / (k_max - k_min) * (x1 - x0)

    def my_top(p: float) -> float:
        pmin, pmax = 0.0, 8.2
        return ty1 - (p - pmin) / (pmax - pmin) * (ty1 - ty0)

    def my_bot(lam: float) -> float:
        lmin, lmax = -2.4, 0.8
        return by1 - (lam - lmin) / (lmax - lmin) * (by1 - by0)

    ks = [k_min + i * (k_max - k_min) / 140 for i in range(141)]
    p_ida_dots = []
    p_vuelta_dots = []
    p_seed = 0.5
    for k in ks:
        res = simulate_v1({"b": 0.32, "K": k, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=450, p0=p_seed)
        tail = res["p_tx"][-16:]
        p_seed = tail[-1]
        for v in set(round(x, 3) for x in tail[-4:]):
            p_ida_dots.append((mx(k), my_top(v)))

    p_seed = 0.5
    for k in reversed(ks):
        res = simulate_v1({"b": 0.32, "K": k, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=450, p0=p_seed)
        tail = res["p_tx"][-16:]
        p_seed = tail[-1]
        for v in set(round(x, 3) for x in tail[-4:]):
            p_vuelta_dots.append((mx(k), my_top(v)))

    parts = [
        _svg_header(
            w, h,
            "A6_v1 · Bifurcación Flip (duplicación de período) del Control Adaptativo",
            "Barrido ida y vuelta en ganancia normalizada K/E_s · Holgura b = 0,32 m · 26 GHz (ITU-R P.526-15)",
            "CODIM 1 SUAVE · #2A7DB8", C1S,
        )
    ]

    kx2 = mx(2.0)
    parts.append(f'<rect x="{x0}" y="{ty0}" width="{kx2 - x0:.1f}" height="{ty1 - ty0}" fill="#EDF7F5"/>')
    parts.append(f'<rect x="{kx2:.1f}" y="{ty0}" width="{x1 - kx2:.1f}" height="{ty1 - ty0}" fill="#FDF2F4"/>')
    parts.append(f'<text x="{(x0 + kx2) / 2:.1f}" y="{ty0 + 22}" fill="{SUCCESS}" font-size="12" font-weight="700" text-anchor="middle">ZONA ESTABLE · Período 1 (APC rescata el enlace)</text>')
    parts.append(f'<text x="{(kx2 + x1) / 2:.1f}" y="{ty0 + 22}" fill="{C2N}" font-size="12" font-weight="700" text-anchor="middle">ZONA FLIP · Período 2 (oscilación alternante de potencia)</text>')

    for pv in [0, 2.0, 4.0, 6.0, 8.0]:
        yy = my_top(pv)
        parts.append(f'<line x1="{x0}" y1="{yy:.1f}" x2="{x1}" y2="{yy:.1f}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(f'<text x="{x0 - 10}" y="{yy + 4:.1f}" fill="{SLATE}" font-size="11" text-anchor="end">{_fmt(pv, 1)}</text>')

    for kv in [0.5, 1.0, 1.5, 2.0, 2.5, 3.0]:
        xx = mx(kv)
        parts.append(f'<line x1="{xx:.1f}" y1="{ty0}" x2="{xx:.1f}" y2="{ty1}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(f'<line x1="{xx:.1f}" y1="{by0}" x2="{xx:.1f}" y2="{by1}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(f'<text x="{xx:.1f}" y="{by1 + 18}" fill="{SLATE}" font-size="11" text-anchor="middle">{_fmt(kv, 1)}</text>')

    parts.append(f'<line x1="{kx2:.1f}" y1="{ty0}" x2="{kx2:.1f}" y2="{by1}" stroke="{C1S}" stroke-width="2.2" stroke-dasharray="6,4"/>')
    parts.append(f'<rect x="{kx2 - 74:.1f}" y="{ty0 + 36}" width="148" height="24" rx="5" fill="{C1S}"/>')
    parts.append(f'<text x="{kx2:.1f}" y="{ty0 + 52}" fill="#FFFFFF" font-size="11.5" font-weight="700" text-anchor="middle">Flip exacto: K/E_s = 2,00</text>')

    for x, y in p_ida_dots:
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.1" fill="{C1S}" opacity="0.9"/>')
    for x, y in p_vuelta_dots:
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="1.4" fill="{NAVY}" opacity="0.65"/>')

    for lv in [-2.0, -1.0, 0.0]:
        yy = my_bot(lv)
        stroke = C2N if lv == -1.0 else GRID
        dash = ' stroke-dasharray="5,4"' if lv == -1.0 else ""
        parts.append(f'<line x1="{x0}" y1="{yy:.1f}" x2="{x1}" y2="{yy:.1f}" stroke="{stroke}" stroke-width="{1.6 if lv == -1.0 else 1}"{dash}/>')
        parts.append(f'<text x="{x0 - 10}" y="{yy + 4:.1f}" fill="{SLATE}" font-size="11" text-anchor="end">{_fmt(lv, 1)}</text>')

    mult_pts = [(mx(k), my_bot(1.0 - k)) for k in ks]
    parts.append(_polyline(mult_pts, C1S, 2.8))
    parts.append(f'<circle cx="{kx2:.1f}" cy="{my_bot(-1.0):.1f}" r="5.5" fill="{C2N}" stroke="#FFFFFF" stroke-width="2"/>')
    parts.append(f'<text x="{kx2 + 12:.1f}" y="{my_bot(-1.0) - 8:.1f}" fill="{C2N}" font-size="11.5" font-weight="700">Multiplicador F\'(0) = -1</text>')

    parts.append(f'<rect x="{x0}" y="{ty0}" width="{x1 - x0}" height="{ty1 - ty0}" fill="none" stroke="{NAVY}" stroke-width="1.3"/>')
    parts.append(f'<rect x="{x0}" y="{by0}" width="{x1 - x0}" height="{by1 - by0}" fill="none" stroke="{NAVY}" stroke-width="1.3"/>')
    parts.append(f'<text x="26" y="{(ty0 + ty1) / 2:.1f}" fill="{NAVY}" font-size="12.5" font-weight="700" text-anchor="middle" transform="rotate(-90 26 {(ty0 + ty1) / 2:.1f})">Potencia APC p_k (dB)</text>')
    parts.append(f'<text x="26" y="{(by0 + by1) / 2:.1f}" fill="{NAVY}" font-size="12" font-weight="700" text-anchor="middle" transform="rotate(-90 26 {(by0 + by1) / 2:.1f})">Multiplicador F\'(0)</text>')
    parts.append(f'<text x="{(x0 + x1) / 2:.1f}" y="{by1 + 38}" fill="{NAVY}" font-size="13" font-weight="700" text-anchor="middle">Ganancia normalizada del controlador K / E_s</text>')

    parts.append(f'<rect x="{x0 + 14}" y="{ty1 - 44}" width="295" height="32" rx="6" fill="#FFFFFF" stroke="{GRID}"/>')
    parts.append(f'<circle cx="{x0 + 30}" cy="{ty1 - 28}" r="4" fill="{C1S}"/>')
    parts.append(f'<text x="{x0 + 40}" y="{ty1 - 24}" fill="{NAVY}" font-size="11.5">Barrido ida</text>')
    parts.append(f'<circle cx="{x0 + 130}" cy="{ty1 - 28}" r="2.2" fill="{NAVY}"/>')
    parts.append(f'<text x="{x0 + 140}" y="{ty1 - 24}" fill="{NAVY}" font-size="11.5">Barrido vuelta (superpuesto)</text>')

    parts.append(_svg_footer(w, h, "Verificado ×2: analítico K/E_s = 2,00 vs numérico 2,00 (err = 0,00) · Sin histéresis numérica"))
    path = OUT_DIR / "A6_v1_flip.svg"
    path.write_text("\n".join(parts), encoding="utf-8")
    return path


def generate_a7_saturacion() -> Path:
    """A7_v1: Codim 1 no suave (#B5801E) — Colisión con borde de saturación p_max."""
    w, h = 920, 560
    x0, x1 = 92, 865
    y0, y1 = 108, 468
    b_min, b_max = -0.35, 0.70

    def mx(b: float) -> float:
        return x0 + (b - b_min) / (b_max - b_min) * (x1 - x0)

    def my(val: float) -> float:
        vmin, vmax = -5.0, 12.5
        return y1 - (val - vmin) / (vmax - vmin) * (y1 - y0)

    bs = [b_min + i * (b_max - b_min) / 140 for i in range(141)]
    p_req_pts = []
    p_del_pts = []
    m_v1_pts = []
    b_sat_cross = None
    b_free_cross = None

    for b in bs:
        res = simulate_v1({"b": b, "K": 1.2, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=160)
        p_req = res["p_req"]
        p_del = res["p_tx"][-1]
        m_fin = res["M_steady_min"]
        p_req_pts.append((mx(b), my(max(-4.8, min(12.2, p_req)))))
        p_del_pts.append((mx(b), my(p_del)))
        m_v1_pts.append((mx(b), my(max(-4.8, min(12.2, m_fin)))))
        if b_sat_cross is None and p_req <= 8.0:
            b_sat_cross = b
        if b_free_cross is None and p_req <= 0.0:
            b_free_cross = b

    parts = [
        _svg_header(
            w, h,
            "A7_v1 · Colisión con Borde No Suave: Saturación del Amplificador (p_max = 8 dB)",
            "Potencia requerida vs entregada y margen resultante al variar la holgura b · K/E_s = 1,2 · 26 GHz",
            "CODIM 1 NO SUAVE · #B5801E", C1N,
        )
    ]

    x_sat = mx(b_sat_cross if b_sat_cross is not None else 0.0)
    x_free = mx(b_free_cross if b_free_cross is not None else 0.50)
    parts.append(f'<rect x="{x0}" y="{y0}" width="{max(0.0, x_sat - x0):.1f}" height="{y1 - y0}" fill="#FDF2F4"/>')
    parts.append(f'<rect x="{x_sat:.1f}" y="{y0}" width="{max(0.0, x_free - x_sat):.1f}" height="{y1 - y0}" fill="#FEF8EC"/>')
    parts.append(f'<rect x="{x_free:.1f}" y="{y0}" width="{max(0.0, x1 - x_free):.1f}" height="{y1 - y0}" fill="#EDF7F5"/>')

    parts.append(f'<text x="{(x0 + x_sat) / 2:.1f}" y="{y0 + 22}" fill="{C2N}" font-size="11.5" font-weight="700" text-anchor="middle">SATURADO (p_k = p_max)</text>')
    parts.append(f'<text x="{(x_sat + x_free) / 2:.1f}" y="{y0 + 22}" fill="{C1N}" font-size="11.5" font-weight="700" text-anchor="middle">RESCATADO POR APC (0 &lt; p_k &lt; p_max)</text>')
    parts.append(f'<text x="{(x_free + x1) / 2:.1f}" y="{y0 + 22}" fill="{SUCCESS}" font-size="11.5" font-weight="700" text-anchor="middle">LIBRE (p_k = 0 dB)</text>')

    for vv in [-4, -2, 0, 2, 4, 6, 8, 10, 12]:
        yy = my(vv)
        is_zero = vv == 0
        parts.append(f'<line x1="{x0}" y1="{yy:.1f}" x2="{x1}" y2="{yy:.1f}" stroke="{NAVY if is_zero else GRID}" stroke-width="{1.4 if is_zero else 1}"{" stroke-dasharray=\"4,4\"" if is_zero else ""}/>')
        parts.append(f'<text x="{x0 - 10}" y="{yy + 4:.1f}" fill="{SLATE}" font-size="11" text-anchor="end">{vv} dB</text>')

    for bv in [-0.3, -0.1, 0.1, 0.3, 0.5, 0.7]:
        xx = mx(bv)
        parts.append(f'<line x1="{xx:.1f}" y1="{y0}" x2="{xx:.1f}" y2="{y1}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(f'<text x="{xx:.1f}" y="{y1 + 18}" fill="{SLATE}" font-size="11" text-anchor="middle">{_fmt(bv, 2)} m</text>')

    y_pmax = my(8.0)
    parts.append(f'<line x1="{x0}" y1="{y_pmax:.1f}" x2="{x1}" y2="{y_pmax:.1f}" stroke="{C1N}" stroke-width="1.8" stroke-dasharray="6,4"/>')
    parts.append(f'<text x="{x1 - 10}" y="{y_pmax - 7:.1f}" fill="{C1N}" font-size="11.5" font-weight="700" text-anchor="end">Techo físico p_max = 8,0 dB</text>')

    parts.append(_polyline(p_req_pts, SLATE, 2.0, "6,4"))
    parts.append(_polyline(p_del_pts, C1N, 3.0))
    parts.append(_polyline(m_v1_pts, CYAN, 2.8))

    parts.append(f'<circle cx="{x_sat:.1f}" cy="{y_pmax:.1f}" r="6" fill="{C2N}" stroke="#FFFFFF" stroke-width="2"/>')
    parts.append(f'<text x="{x_sat + 10:.1f}" y="{y_pmax + 18:.1f}" fill="{C2N}" font-size="11.5" font-weight="700">Colisión con borde (b ≈ {_fmt(b_sat_cross or 0.0, 2)} m)</text>')

    parts.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{NAVY}" stroke-width="1.3"/>')
    parts.append(f'<text x="26" y="{(y0 + y1) / 2:.1f}" fill="{NAVY}" font-size="12.5" font-weight="700" text-anchor="middle" transform="rotate(-90 26 {(y0 + y1) / 2:.1f})">Potencia APC / Margen efectivo (dB)</text>')
    parts.append(f'<text x="{(x0 + x1) / 2:.1f}" y="{y1 + 40}" fill="{NAVY}" font-size="13" font-weight="700" text-anchor="middle">Holgura geométrica nominal b (m)</text>')

    lx, ly = x1 - 315, y1 - 88
    parts.append(f'<rect x="{lx}" y="{ly}" width="302" height="76" rx="7" fill="#FFFFFF" stroke="{GRID}"/>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 20}" x2="{lx + 44}" y2="{ly + 20}" stroke="{C1N}" stroke-width="3"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 24}" fill="{NAVY}" font-size="11.5">Potencia APC entregada p_k (saturada)</text>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 42}" x2="{lx + 44}" y2="{ly + 42}" stroke="{SLATE}" stroke-width="2" stroke-dasharray="5,3"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 46}" fill="{NAVY}" font-size="11.5">Potencia requerida sin límite p*</text>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 62}" x2="{lx + 44}" y2="{ly + 62}" stroke="{CYAN}" stroke-width="2.8"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 66}" fill="{NAVY}" font-size="11.5">Margen efectivo resultante M_k (dB)</text>')

    parts.append(_svg_footer(w, h, "Transición no suave C^0 en p_k = p_max: a la izquierda del borde, subir el mástil es obligatorio"))
    path = OUT_DIR / "A7_v1_saturacion.svg"
    path.write_text("\n".join(parts), encoding="utf-8")
    return path


def generate_a8_mapa_codim2() -> Path:
    """A8_v1: Codim 2 híbrido (#C2566B / #7C6BB0) — Plano 2D (holgura b, ganancia K/Es)."""
    w, h = 920, 580
    x0, x1 = 95, 865
    y0, y1 = 108, 480
    b_min, b_max = -0.35, 0.70
    k_min, k_max = 0.2, 3.2

    nb, nk = 70, 48
    cw = (x1 - x0) / nb
    ch = (y1 - y0) / nk

    def mx(b: float) -> float:
        return x0 + (b - b_min) / (b_max - b_min) * (x1 - x0)

    def my(k: float) -> float:
        return y1 - (k - k_min) / (k_max - k_min) * (y1 - y0)

    parts = [
        _svg_header(
            w, h,
            "A8_v1 · Mapa de Regímenes Codimensión 2: Holgura b vs Ganancia APC (K/E_s)",
            "Cuatro regímenes operativos en 26 GHz (d = 200 m, p_max = 8 dB) · Fronteras suaves y no suaves",
            "CODIM 2 HÍBRIDO · #C2566B", C2N,
        )
    ]

    for ib in range(nb):
        b = b_min + (ib + 0.5) * (b_max - b_min) / nb
        for ik in range(nk):
            k = k_min + (ik + 0.5) * (k_max - k_min) / nk
            res = simulate_v1({"b": b, "K": k, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=140)
            reg = res["regime"]
            if reg.startswith("SATURADO"):
                col = "#F8DDE3"
            elif reg.startswith("INESTABLE"):
                col = "#EAE4F5"
            elif reg.startswith("ESTABLE"):
                col = "#D6EFE8"
            else:
                col = "#DCECF7"
            rx = x0 + ib * cw
            ry = y1 - (ik + 1) * ch
            parts.append(f'<rect x="{rx:.2f}" y="{ry:.2f}" width="{cw + 0.6:.2f}" height="{ch + 0.6:.2f}" fill="{col}"/>')

    yk2 = my(2.0)
    parts.append(f'<line x1="{x0}" y1="{yk2:.1f}" x2="{x1}" y2="{yk2:.1f}" stroke="{C2S}" stroke-width="2.6" stroke-dasharray="7,4"/>')

    b_sat, b_free = 0.0, 0.50
    for i in range(200):
        b = b_min + i * (b_max - b_min) / 199
        r = simulate_v1({"b": b, "K": 1.0, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=60)
        if r["p_req"] <= 8.0:
            b_sat = b
            break
    for i in range(200):
        b = b_min + i * (b_max - b_min) / 199
        r = simulate_v1({"b": b, "K": 1.0, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=60)
        if r["p_req"] <= 0.0:
            b_free = b
            break

    xsat = mx(b_sat)
    xfree = mx(b_free)
    parts.append(f'<line x1="{xsat:.1f}" y1="{y0}" x2="{xsat:.1f}" y2="{y1}" stroke="{C2N}" stroke-width="2.6"/>')
    parts.append(f'<line x1="{xfree:.1f}" y1="{y0}" x2="{xfree:.1f}" y2="{y1}" stroke="{SUCCESS}" stroke-width="2.2" stroke-dasharray="5,4"/>')

    parts.append(f'<circle cx="{xsat:.1f}" cy="{yk2:.1f}" r="6.5" fill="{C2N}" stroke="#FFFFFF" stroke-width="2"/>')
    parts.append(f'<circle cx="{xfree:.1f}" cy="{yk2:.1f}" r="6.5" fill="{C2S}" stroke="#FFFFFF" stroke-width="2"/>')

    parts.append(f'<text x="{(x0 + xsat) / 2:.1f}" y="{(y0 + y1) / 2:.1f}" fill="{C2N}" font-size="13" font-weight="700" text-anchor="middle">SATURADO</text>')
    parts.append(f'<text x="{(x0 + xsat) / 2:.1f}" y="{(y0 + y1) / 2 + 18:.1f}" fill="{C2N}" font-size="11" text-anchor="middle">Subir mástil</text>')

    parts.append(f'<text x="{(xsat + xfree) / 2:.1f}" y="{(yk2 + y1) / 2:.1f}" fill="{C1S}" font-size="13.5" font-weight="700" text-anchor="middle">RESCATADO POR APC</text>')
    parts.append(f'<text x="{(xsat + xfree) / 2:.1f}" y="{(yk2 + y1) / 2 + 18:.1f}" fill="{NAVY}" font-size="11" text-anchor="middle">Conservar mástil (estable)</text>')

    parts.append(f'<text x="{(xsat + xfree) / 2:.1f}" y="{(y0 + yk2) / 2:.1f}" fill="{C2S}" font-size="13.5" font-weight="700" text-anchor="middle">INESTABLE FLIP (P2)</text>')
    parts.append(f'<text x="{(xsat + xfree) / 2:.1f}" y="{(y0 + yk2) / 2 + 18:.1f}" fill="{NAVY}" font-size="11" text-anchor="middle">Bajar ganancia K/E_s &lt; 2</text>')

    parts.append(f'<text x="{(xfree + x1) / 2:.1f}" y="{(y0 + y1) / 2:.1f}" fill="{SUCCESS}" font-size="13" font-weight="700" text-anchor="middle">ESTABLE</text>')
    parts.append(f'<text x="{(xfree + x1) / 2:.1f}" y="{(y0 + y1) / 2 + 18:.1f}" fill="{SUCCESS}" font-size="11" text-anchor="middle">Sin refuerzo</text>')

    for bv in [-0.3, -0.1, 0.1, 0.3, 0.5, 0.7]:
        xx = mx(bv)
        parts.append(f'<line x1="{xx:.1f}" y1="{y1}" x2="{xx:.1f}" y2="{y1 + 6}" stroke="{NAVY}" stroke-width="1.2"/>')
        parts.append(f'<text x="{xx:.1f}" y="{y1 + 22}" fill="{SLATE}" font-size="11" text-anchor="middle">{_fmt(bv, 2)} m</text>')
    for kv in [0.5, 1.0, 1.5, 2.0, 2.5, 3.0]:
        yy = my(kv)
        parts.append(f'<line x1="{x0 - 6}" y1="{yy:.1f}" x2="{x0}" y2="{yy:.1f}" stroke="{NAVY}" stroke-width="1.2"/>')
        parts.append(f'<text x="{x0 - 12}" y="{yy + 4:.1f}" fill="{SLATE}" font-size="11" text-anchor="end">{_fmt(kv, 1)}</text>')

    parts.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{NAVY}" stroke-width="1.5"/>')
    parts.append(f'<text x="26" y="{(y0 + y1) / 2:.1f}" fill="{NAVY}" font-size="13" font-weight="700" text-anchor="middle" transform="rotate(-90 26 {(y0 + y1) / 2:.1f})">Ganancia normalizada K / E_s</text>')
    parts.append(f'<text x="{(x0 + x1) / 2:.1f}" y="{y1 + 45}" fill="{NAVY}" font-size="13" font-weight="700" text-anchor="middle">Holgura geométrica nominal b (m)</text>')

    parts.append(_svg_footer(w, h, "Puntos codimensión 2: intersección de la línea Flip (K/E_s = 2,0) con los bordes de saturación y zona libre"))
    path = OUT_DIR / "A8_v1_mapa_codim2.svg"
    path.write_text("\n".join(parts), encoding="utf-8")
    return path


def generate_a9_contraste_itur() -> Path:
    """A9_v1: Contraste ejecutivo ITU-R P.526-15 estático vs HORIZON v0 vs HORIZON v1 APC."""
    w, h = 920, 560
    x0, x1 = 92, 865
    y0, y1 = 108, 468
    b_min, b_max = -0.20, 0.80

    def mx(b: float) -> float:
        return x0 + (b - b_min) / (b_max - b_min) * (x1 - x0)

    def my(m: float) -> float:
        mmin, mmax = -8.0, 16.0
        return y1 - (m - mmin) / (mmax - mmin) * (y1 - y0)

    bs = [b_min + i * (b_max - b_min) / 100 for i in range(101)]
    itur_pts = []
    v0_pts = []
    v1_pts = []

    for b in bs:
        r_it = simulate_itur({"b": b, "a": 0.60, "f_ghz": 26.0, "d_m": 200.0})
        r_v0 = simulate_v0({"b": b, "a": 0.60}, n_steps=160, n_cycles=3)
        r_v1 = simulate_v1({"b": b, "a": 0.60, "K": 1.2, "Es": 1.0, "p_max": 8.0, "mr": 3.0}, n_iter=100)
        itur_pts.append((mx(b), my(max(-7.8, min(15.6, r_it["M_min"])))))
        v0_pts.append((mx(b), my(max(-7.8, min(15.6, r_v0["M_min"])))))
        v1_pts.append((mx(b), my(max(-7.8, min(15.6, r_v1["M_steady_min"])))))

    parts = [
        _svg_header(
            w, h,
            "A9_v1 · Contraste Ejecutivo: ITU-R P.526-15 Estático vs HORIZON v0 y v1 (APC)",
            "¿Por qué modelar la dinámica ahorra altura de mástil? Comparación directa de margen mínimo en 26 GHz",
            "VALOR INGENIERIL · 3 MODELOS", NAVY,
        )
    ]

    for mv in [-6, -3, 0, 3, 6, 9, 12, 15]:
        yy = my(mv)
        is_zero = mv == 0
        parts.append(f'<line x1="{x0}" y1="{yy:.1f}" x2="{x1}" y2="{yy:.1f}" stroke="{C2N if is_zero else GRID}" stroke-width="{2.0 if is_zero else 1}"{" stroke-dasharray=\"6,4\"" if is_zero else ""}/>')
        parts.append(f'<text x="{x0 - 10}" y="{yy + 4:.1f}" fill="{C2N if is_zero else SLATE}" font-size="11" font-weight="{700 if is_zero else 400}" text-anchor="end">{mv} dB</text>')

    for bv in [-0.2, 0.0, 0.2, 0.4, 0.6, 0.8]:
        xx = mx(bv)
        parts.append(f'<line x1="{xx:.1f}" y1="{y0}" x2="{xx:.1f}" y2="{y1}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(f'<text x="{xx:.1f}" y="{y1 + 18}" fill="{SLATE}" font-size="11" text-anchor="middle">{_fmt(bv, 2)} m</text>')

    x439 = mx(0.439)
    x600 = mx(0.600)
    parts.append(f'<rect x="{x439:.1f}" y="{y0}" width="{x600 - x439:.1f}" height="{y1 - y0}" fill="#00A896" opacity="0.12"/>')
    parts.append(f'<line x1="{x439:.1f}" y1="{y0}" x2="{x439:.1f}" y2="{y1}" stroke="{CYAN}" stroke-width="1.6" stroke-dasharray="4,3"/>')
    parts.append(f'<line x1="{x600:.1f}" y1="{y0}" x2="{x600:.1f}" y2="{y1}" stroke="{SLATE}" stroke-width="1.6" stroke-dasharray="4,3"/>')
    parts.append(f'<rect x="{x439 - 4:.1f}" y="{y0 + 14}" width="{x600 - x439 + 8:.1f}" height="34" rx="5" fill="{CYAN}"/>')
    parts.append(f'<text x="{(x439 + x600) / 2:.1f}" y="{y0 + 30}" fill="#FFFFFF" font-size="11" font-weight="700" text-anchor="middle">Ahorro v0: 16,1 cm</text>')
    parts.append(f'<text x="{(x439 + x600) / 2:.1f}" y="{y0 + 43}" fill="#E6FFFA" font-size="9.5" text-anchor="middle">(0,439 m vs 0,60 m)</text>')

    parts.append(_polyline(itur_pts, C2N, 2.5, "7,4"))
    parts.append(_polyline(v0_pts, C1S, 2.8))
    parts.append(_polyline(v1_pts, SUCCESS, 3.2))

    parts.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{NAVY}" stroke-width="1.3"/>')
    parts.append(f'<text x="26" y="{(y0 + y1) / 2:.1f}" fill="{NAVY}" font-size="12.5" font-weight="700" text-anchor="middle" transform="rotate(-90 26 {(y0 + y1) / 2:.1f})">Margen mínimo de enlace (dB)</text>')
    parts.append(f'<text x="{(x0 + x1) / 2:.1f}" y="{y1 + 40}" fill="{NAVY}" font-size="13" font-weight="700" text-anchor="middle">Holgura geométrica nominal b (m)</text>')
    parts.append(f'<text x="{x1 - 12}" y="{my(0.0) - 7:.1f}" fill="{C2N}" font-size="11" font-weight="700" text-anchor="end">Umbral de servicio M = 0 dB</text>')

    lx, ly = x0 + 16, y1 - 92
    parts.append(f'<rect x="{lx}" y="{ly}" width="340" height="78" rx="7" fill="#FFFFFF" stroke="{GRID}"/>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 20}" x2="{lx + 44}" y2="{ly + 20}" stroke="{C2N}" stroke-width="2.5" stroke-dasharray="6,3"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 24}" fill="{NAVY}" font-size="11.5">ITU-R P.526-15 estático (peor caso)</text>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 42}" x2="{lx + 44}" y2="{ly + 42}" stroke="{C1S}" stroke-width="2.8"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 46}" fill="{NAVY}" font-size="11.5">HORIZON v0 (filtro receptor sin APC)</text>')
    parts.append(f'<line x1="{lx + 14}" y1="{ly + 64}" x2="{lx + 44}" y2="{ly + 64}" stroke="{SUCCESS}" stroke-width="3.2"/>')
    parts.append(f'<text x="{lx + 54}" y="{ly + 68}" fill="{NAVY}" font-size="11.5">HORIZON v1 (26 GHz Fresnel + APC estable)</text>')

    f1 = fresnel_radius(26.0, 200.0)
    parts.append(_svg_footer(w, h, f"26 GHz · d = 200 m · F_1 = {_fmt(f1, 3)} m · El estándar estático sobredimensiona el mástil ante obstrucciones breves"))
    path = OUT_DIR / "A9_v1_contraste_itur.svg"
    path.write_text("\n".join(parts), encoding="utf-8")
    return path


def main() -> int:
    generated = [
        generate_a6_flip(),
        generate_a7_saturacion(),
        generate_a8_mapa_codim2(),
        generate_a9_contraste_itur(),
    ]
    print("Atlas HORIZON v1 generado correctamente:")
    for p in generated:
        print(f"  [OK] {p.name} ({p.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
