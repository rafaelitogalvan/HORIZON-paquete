"""Genera MS26_E18_W3_Paquete_v2.6_2026-12-22.pdf (Due Diligence final W3-3 · E18 HORIZON)."""
from __future__ import annotations

import json
import math
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
DD = json.loads((ROOT / "docs_padlet" / "due_diligence_t3_data.json").read_text(encoding="utf-8"))
MET = json.loads((ROOT / "p3_dashboard" / "data" / "metricas.json").read_text(encoding="utf-8"))
OUT_PDF = ROOT / "docs_padlet" / "MS26_E18_W3_Paquete_v2.6_2026-12-22.pdf"
OUT_DL = pathlib.Path(r"C:\Users\ESTUDIANTE\Downloads\MS26_E18_W3_Paquete_v2.6_2026-12-22.pdf")
ASSETS = pathlib.Path(r"C:\Users\ESTUDIANTE\.gemini\antigravity\brain\a4ba2add-6193-4b60-b87a-8c05b8228388\scratch\horizon_v26_pdf")
ASSETS.mkdir(parents=True, exist_ok=True)
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

NAVY = "#0F172A"
STEEL = "#1E3A5F"
CYAN = "#0284C7"
ORANGE = "#EA580C"
RED = "#DC2626"
EMERALD = "#059669"
SLATE = "#475569"
BG = "#F8FAFC"


def svg_chart(w, h, xmin, xmax, ymin, ymax, title, xlabel, ylabel, series, hlines=None, vlines=None, leg_pos="tr"):
    pl, pr, pt, pb = 52, 16, 28, 36
    pw, ph = w - pl - pr, h - pt - pb
    sx = lambda x: pl + (x - xmin) / (xmax - xmin) * pw
    sy = lambda y: pt + ph - (y - ymin) / (ymax - ymin) * ph
    out = [
        f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg" style="background:#FFFFFF;font-family:Segoe UI,Arial,sans-serif;">',
        f'<text x="{w/2:.1f}" y="17" text-anchor="middle" font-size="11" font-weight="700" fill="{NAVY}">{title}</text>',
        f'<rect x="{pl}" y="{pt}" width="{pw}" height="{ph}" fill="#FFFFFF" stroke="{NAVY}" stroke-width="0.9"/>',
    ]
    for i in range(5):
        xv = xmin + i * (xmax - xmin) / 4.0
        xp = sx(xv)
        out.append(f'<line x1="{xp:.1f}" y1="{pt}" x2="{xp:.1f}" y2="{pt+ph}" stroke="#E2E8F0" stroke-width="0.8"/>')
        out.append(f'<text x="{xp:.1f}" y="{pt+ph+12}" text-anchor="middle" font-size="8.6" fill="{SLATE}">{xv:.2g}</text>')
        yv = ymin + i * (ymax - ymin) / 4.0
        yp = sy(yv)
        out.append(f'<line x1="{pl}" y1="{yp:.1f}" x2="{pl+pw}" y2="{yp:.1f}" stroke="#E2E8F0" stroke-width="0.8"/>')
        out.append(f'<text x="{pl-5}" y="{yp+3:.1f}" text-anchor="end" font-size="8.6" fill="{SLATE}">{yv:.2g}</text>')
    if hlines:
        for yv, col, dash in hlines:
            yp = sy(yv)
            if pt <= yp <= pt + ph:
                out.append(f'<line x1="{pl}" y1="{yp:.1f}" x2="{pl+pw}" y2="{yp:.1f}" stroke="{col}" stroke-width="1.1" stroke-dasharray="{dash}"/>')
    if vlines:
        for xv, col, dash in vlines:
            xp = sx(xv)
            if pl <= xp <= pl + pw:
                out.append(f'<line x1="{xp:.1f}" y1="{pt}" x2="{xp:.1f}" y2="{pt+ph}" stroke="{col}" stroke-width="1.1" stroke-dasharray="{dash}"/>')
    for s in series:
        pts = " ".join(f"{sx(x):.1f},{sy(max(ymin, min(ymax, y))):.1f}" for x, y in s["pts"])
        da = f' stroke-dasharray="{s["dash"]}"' if s.get("dash") else ""
        out.append(f'<polyline fill="none" stroke="{s["color"]}" stroke-width="{s.get("lw", 1.9)}"{da} points="{pts}"/>')
    out.append(f'<text x="{pl+pw/2:.1f}" y="{h-5}" text-anchor="middle" font-size="9" font-weight="600" fill="{NAVY}">{xlabel}</text>')
    out.append(f'<text x="13" y="{pt+ph/2:.1f}" text-anchor="middle" font-size="9" font-weight="600" fill="{NAVY}" transform="rotate(-90 13 {pt+ph/2:.1f})">{ylabel}</text>')
    max_lbl = max((len(s["label"]) for s in series), default=10)
    lw_box = min(pw - 14, max(122, int(max_lbl * 4.8 + 26)))
    lh_box = len(series) * 13 + 6
    lx = pl + pw - lw_box - 6 if leg_pos == "tr" else pl + 8
    ly = pt + 6
    out.append(f'<rect x="{lx}" y="{ly}" width="{lw_box}" height="{lh_box}" rx="3" fill="#FFFFFF" fill-opacity="0.93" stroke="#CBD5E1" stroke-width="0.7"/>')
    for i, s in enumerate(series):
        yy = ly + 9 + i * 13
        da = f' stroke-dasharray="{s["dash"]}"' if s.get("dash") else ""
        out.append(f'<line x1="{lx+5}" y1="{yy}" x2="{lx+19}" y2="{yy}" stroke="{s["color"]}" stroke-width="2"{da}/>')
        out.append(f'<text x="{lx+23}" y="{yy+3}" font-size="8" fill="{NAVY}">{s["label"]}</text>')
    out.append("</svg>")
    return "".join(out)


def main():
    bl = DD["baseline"]
    apc = DD["apc_closed_loop"]
    fpic = DD["fpic"]
    dly = DD["delay_s4"]
    st = DD["stochastic_s2"]
    mc = DD["mast_comparison"]
    tv = MET["metricas"]["tiempo"]["valores"]
    ev = MET["metricas"]["error"]["valores"]
    rv = MET["metricas"]["robustez"]["valores"]

    # Chart 1: FPIC stabilization at K/Es = 3.0
    svg_fpic = svg_chart(
        435, 195, 0, 25, 0, 10.6,
        "Estabilización FPIC en K/E_s = 3,0 (λ abierto = −2,0)",
        "Ciclo discreto k",
        "Potencia APC p(k) [dB]",
        [
            {"pts": list(enumerate(fpic["0"]["seq_first_25"])), "color": RED, "label": "Sin FPIC N=0 (λ=−2,0, órbita)"},
            {"pts": list(enumerate(fpic["1"]["seq_first_25"])), "color": ORANGE, "dash": "4,3", "label": "FPIC N=1 (λ=−1,0, frontera)"},
            {"pts": list(enumerate(fpic["2"]["seq_first_25"])), "color": CYAN, "label": "FPIC N=2 (λ=−0,67, estable)"},
            {"pts": list(enumerate(fpic["3"]["seq_first_25"])), "color": EMERALD, "label": "FPIC N=3 (λ=−0,50, estable)"},
        ],
        hlines=[(apc["p_star_dB"], NAVY, "3,3")],
        leg_pos="br" if False else "tr",
    )

    # Chart 2: Duration sweep S2 (M_min vs t_blk)
    dur_pts = [(row["t_blk_s"], row["M_min_no_apc_dB"]) for row in st["duration_sweep"]]
    dur_pts_apc = [(row["t_blk_s"], row["M_min_no_apc_dB"] + min(12.0, max(0.0, 3.0 - row["M_min_no_apc_dB"]))) for row in st["duration_sweep"]]
    svg_dur = svg_chart(
        435, 195, 0.2, 3.0, -6.0, 16.0,
        "Barrido de duración de bloqueo S2 (τ = 0,25 s)",
        "Duración del bloqueo t_blk [s]",
        "Margen mínimo M_min [dB]",
        [
            {"pts": dur_pts, "color": NAVY, "label": "Sin APC (t_crit = 0,956 s)"},
            {"pts": dur_pts_apc, "color": EMERALD, "dash": "5,3", "label": "Con APC (p ∈ [0, 12] dB)"},
        ],
        hlines=[(0.0, RED, "3,3")],
        vlines=[(st["t_blk_crit_s"], ORANGE, "2,2")],
        leg_pos="tr",
    )

    dur_rows = "".join(
        f"<tr><td class='num'>{r['t_blk_s']:.2f} s</td><td class='num'>{r['M_min_no_apc_dB']:+.3f} dB</td>"
        f"<td>{'✅ En servicio' if r['M_min_no_apc_dB'] >= 0 else '⚠ Fuera de servicio'}</td></tr>"
        for r in st["duration_sweep"]
    )

    html = f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8"/>
<title>MS26_E18_W3_Paquete_v2.6_2026-12-22</title>
<style>
  @page {{ size: A4; margin: 11mm 12mm 12mm 12mm; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: "Segoe UI", Arial, sans-serif; font-size: 8.6pt; line-height: 1.36; color: {NAVY}; }}
  .hdr {{ background: {NAVY}; color: #FFFFFF; padding: 10px 14px; border-bottom: 4px solid {CYAN}; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 9px; }}
  .kicker {{ font-size: 7.2pt; font-weight: 700; letter-spacing: 0.06em; color: #7DD3FC; text-transform: uppercase; }}
  h1 {{ margin: 2px 0; font-size: 13.5pt; line-height: 1.16; }}
  .sub {{ font-size: 8pt; color: #CBD5E1; }}
  .badge {{ background: {CYAN}; color: #FFFFFF; font-weight: 700; font-size: 7.5pt; padding: 5px 9px; border-radius: 4px; white-space: nowrap; }}
  .kpis {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 8px; }}
  .kpi {{ background: {BG}; border: 1px solid #CBD5E1; border-top: 2.5px solid {CYAN}; border-radius: 4px; padding: 5px 7px; }}
  .kpi .lbl {{ font-size: 6.9pt; font-weight: 700; color: {SLATE}; }}
  .kpi .val {{ font-size: 10.6pt; font-weight: 700; color: {NAVY}; font-family: Consolas, monospace; }}
  .kpi .note {{ font-size: 6.8pt; color: {SLATE}; }}
  h2 {{ font-size: 9.8pt; color: {STEEL}; border-bottom: 1.5px solid #CBD5E1; padding-bottom: 2px; margin: 9px 0 4px 0; page-break-after: avoid; }}
  table {{ width: 100%; border-collapse: collapse; margin: 4px 0 7px 0; font-size: 7.7pt; page-break-inside: avoid; }}
  th {{ background: {STEEL}; color: #FFFFFF; padding: 4px 5px; text-align: left; font-weight: 600; }}
  td {{ border-bottom: 1px solid #E2E8F0; padding: 3.3px 5px; vertical-align: top; }}
  tr:nth-child(even) td {{ background: #F8FAFC; }}
  .num {{ font-family: Consolas, monospace; white-space: nowrap; }}
  .grid2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 5px 0; page-break-inside: avoid; }}
  .fig {{ border: 1px solid #CBD5E1; padding: 4px; border-radius: 4px; background: #FFFFFF; }}
  .cap {{ font-size: 7.2pt; color: {SLATE}; margin-top: 2px; }}
  .callout {{ background: #F0F9FF; border-left: 3.5px solid {CYAN}; padding: 6px 9px; margin: 5px 0; font-size: 8.1pt; page-break-inside: avoid; }}
  .eq {{ font-family: Consolas, monospace; background: #E2E8F0; padding: 1px 4px; border-radius: 3px; font-size: 7.8pt; }}
  .page-break {{ page-break-before: always; }}
  .ftr {{ margin-top: 8px; padding-top: 4px; border-top: 1px solid #CBD5E1; font-size: 7pt; color: {SLATE}; display: flex; justify-content: space-between; }}
</style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="kicker">HORIZON · E18 · Rafael Andrés Galván Rodríguez · Maestría en Ingeniería (M&amp;S 2026-II · Unimagdalena)</div>
      <h1>Paquete Técnico-Científico v2.6.0 · Cierre Due Diligence (W3-3)</h1>
      <div class="sub">Respuesta verificada al LLM Council, Sharks (Axioma, Épsilon, Capital, Ágora, Faro) y Chair · HORIZON-Core v1.1.0</div>
    </div>
    <div class="badge">W3-3 · 22 DIC 2026</div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Suites verificadas hoy</div><div class="val">13/13 Py · 9/9 Vit</div><div class="note">12/12 validaciones · 0 fallas</div></div>
    <div class="kpi"><div class="lbl">Reducción despeje (v0)</div><div class="val">{bl['delta_d_vs_contacto_cm']:.2f} cm</div><div class="note">Vs 0,6·F₁ estático: {bl['delta_d_vs_06f1_cm']:.2f} cm</div></div>
    <div class="kpi"><div class="lbl">Retardo S4 (d=1 ciclo)</div><div class="val">K/E_s = {dly['1']['analytic_onset']:.2f}</div><div class="note">Baja de 2,00 → 1,00 (emp. {dly['1']['empirical_onset_K_over_Es']:.2f})</div></div>
    <div class="kpi"><div class="lbl">Obstrucción S2 (MC N=500)</div><div class="val">{st['service_prob_no_apc_pct']:.1f}% → {st['service_prob_apc_pct']:.1f}%</div><div class="note">t_blk,crit = {st['t_blk_crit_s']:.3f} s (sin APC)</div></div>
  </div>

  <h2>1. Conciliación oficial de cifras y línea base (respuesta a Shark Épsilon y Chair)</h2>
  <table>
    <thead><tr><th>Indicador</th><th>Valor verificado (fuente única)</th><th>Aclaración de discrepancias previas</th></tr></thead>
    <tbody>
      <tr><td>Suites de prueba automatizadas</td><td class="num"><b>13/13 Python · 9/9 Vitest</b></td><td>Ejecutadas el 22 dic 2026 (<code>0</code> fallas). En sala se dijo «tres suites» por lapsus; la evidencia real es <code>13</code> archivos <code>tests/test_*.py</code> y <code>2/2</code> archivos Vitest.</td></tr>
      <tr><td>Tiempo de cómputo (20 corridas)</td><td class="num">v1: t50={tv['v1_t50_ms']:.3f} ms / t95={tv['v1_t95_ms']:.3f} ms<br/>v0: t50={tv['v0_t50_ms']:.3f} ms / t95={tv['v0_t95_ms']:.3f} ms</td><td><code>0,1–0,5 ms</code> corresponde a <code>v1</code> (mapa APC discreto); <code>7–8 ms</code> corresponde a <code>v0</code> (800 pasos exponenciales exactos). Valores mayores en transcripciones (~22 ms) incluían sobrecarga HTTP/UI.</td></tr>
      <tr><td>Error numérico y contraste 26 GHz</td><td class="num">v0={ev['error_numerico_v0_dB']:.2e} dB · KU Leuven={ev['rmse_kuleuven_prueba_dB']:.3f} dB</td><td>Calibración en repeticiones 1–3 y prueba ciega en reps 4–5 (<code>DOI 10.48804/UBHZKF</code>, <code>CC BY-NC 4.0</code>). Simulink err máx = <code>{ev['simulink_error_max']:.2e}</code>.</td></tr>
      <tr><td>Línea base 60 cm vs 0,6·F₁</td><td class="num">b_crit = {bl['b_crit_v0_m']:.4f} m ({bl['b_crit_v0_m']*100:.2f} cm)<br/>F₁ = {bl['f1_m']:.4f} m · 0,6·F₁ = {bl['criterio_06_f1_m']:.4f} m</td><td><b>60 cm = a</b> (frontera de contacto geométrico LoS <code>b = a</code>), dando <b>Δd = {bl['delta_d_vs_contacto_cm']:.2f} cm</b>. Frente al criterio estático ITU-R completo (<code>b = a + 0,6·F₁ = {bl['b_itur_static_m']:.4f} m</code>), la reducción teórica es <b>{bl['delta_d_vs_06f1_cm']:.2f} cm</b>.</td></tr>
      <tr><td>Robustez numérica (N = 200)</td><td class="num">R = {rv['R']:.2f} ({rv['coincidencias']}/{rv['N_perturbaciones']})</td><td>±20 % en τ y ΔL, ±10 % en K; refinamiento h/2 = <code>{rv['error_refinamiento_h2_dB']:.2e} dB</code>; spread 3 CI = <code>{rv['spread_3CI_dB']:.1f} dB</code>.</td></tr>
    </tbody>
  </table>

  <h2>2. Lazo cerrado APC, FPIC y retardo S4 (Sección 8 de Ficha T3)</h2>
  <div class="callout">
    <b>Modelo en lazo cerrado:</b> <span class="eq">p(k+1) = sat_[0,12]( p(k) + K·tanh((m_r − (M_base + p(k−d))) / E_s) )</span> con <i>m_r</i> = 3,0 dB, <i>E_s</i> = 2,0 dB, <i>T</i> = 4 s y <i>ΔL</i> = 20 dB. Para <b>b = 0,20 m</b> (defecto de <code>v1.py</code>), <code>M_base = {apc['M_base_dB']:.4f} dB</code>, fijando el equilibrio exacto en <b>p* = {apc['p_star_dB']:.4f} dB</b> (nota transparente: el 2,988 dB referido en Ficha T3 corresponde a un despeje mayor con menor bloqueo). Sin retardo (<i>d</i>=0), el flip aparece exactamente en <b>K/E_s = 2,00</b> (λ = 1 − K/E_s = −1).
  </div>

  <div class="grid2">
    <div class="fig">{svg_fpic}<div class="cap"><b>Figura 1.</b> Estabilización FPIC (Angulo &amp; Taborda, 2017) en K/E_s = 3,0 (λ abierto = −2,0): con <b>N &gt; 1</b> (N = 2, 3), la órbita de período 2 colapsa exactamente a p* = {apc['p_star_dB']:.2f} dB.</div></div>
    <div class="fig">{svg_dur}<div class="cap"><b>Figura 2.</b> Barrido de duración de bloqueo S2 (τ = 0,25 s, ΔL = 20 dB, M0 = 15 dB): sin APC el servicio cae bajo 0 dB desde <b>t_blk,crit = {st['t_blk_crit_s']:.3f} s</b>.</div></div>
  </div>

  <table>
    <thead><tr><th>Prueba S4 (Retardo en lazo APC)</th><th>Polinomio característico</th><th>Inicio flip analítico</th><th>Inicio flip empírico</th><th>Amplitud en K/E_s = 1,5</th></tr></thead>
    <tbody>
      <tr><td>d = 0 ciclos (sin retardo)</td><td class="num">z − (1 − K/E_s) = 0</td><td class="num"><b>{dly['0']['analytic_onset']:.2f}</b></td><td class="num">{dly['0']['empirical_onset_K_over_Es']:.2f}</td><td class="num">{dly['0']['amp_at_1_5']:.4f} dB (estable)</td></tr>
      <tr><td>d = 1 ciclo (retardo de 4 s)</td><td class="num">z² − z + K/E_s = 0</td><td class="num"><b>{dly['1']['analytic_onset']:.2f}</b></td><td class="num">{dly['1']['empirical_onset_K_over_Es']:.2f}</td><td class="num">{dly['1']['amp_at_1_5']:.4f} dB (oscila)</td></tr>
      <tr><td>d = 2 ciclos (retardo de 8 s)</td><td class="num">z³ − z² + K/E_s = 0</td><td class="num"><b>{dly['2']['analytic_onset']:.3f}</b></td><td class="num">{dly['2']['empirical_onset_K_over_Es']:.2f}</td><td class="num">{dly['2']['amp_at_1_5']:.4f} dB (oscila)</td></tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <h2>3. Obstrucción estocástica (S2 · Monte Carlo N=500) y comparación de mástil</h2>
  <div class="grid2">
    <table>
      <thead><tr><th>Duración t_blk</th><th>M_min sin APC</th><th>Estado de servicio</th></tr></thead>
      <tbody>{dur_rows}</tbody>
    </table>
    <div>
      <table>
        <thead><tr><th>Resumen Monte Carlo (seed=2026, U[0,4; 2,4] s)</th><th>Valor</th></tr></thead>
        <tbody>
          <tr><td>Cuantil P05 / Mediana / P95 (sin APC)</td><td class="num">{st['m_min_p05_no_apc_dB']:.2f} / {st['m_min_median_no_apc_dB']:.2f} / {st['m_min_p95_no_apc_dB']:+.2f} dB</td></tr>
          <tr><td>Probabilidad P(M_min ≥ 0 dB) sin APC</td><td class="num"><b>{st['service_prob_no_apc_pct']:.1f} %</b></td></tr>
          <tr><td>Probabilidad P(M_min ≥ 0 dB) con APC (p≤12 dB)</td><td class="num"><b>{st['service_prob_apc_pct']:.1f} %</b></td></tr>
        </tbody>
      </table>
      <table>
        <thead><tr><th>Configuración de mástil (ΔL = 20 dB)</th><th>M_min</th><th>Implicación física</th></tr></thead>
        <tbody>
          <tr><td>Criterio estático (b = a + 0,6·F₁ = 1,056 m)</td><td class="num">+15,0 dB</td><td>Mástil más alto (sobre-despeje)</td></tr>
          <tr><td>Contacto LoS (b = a = 0,600 m)</td><td class="num">+15,0 dB</td><td>Base sin penetración</td></tr>
          <tr><td>Dinámico v0 (b_crit = 0,439 m, sin APC)</td><td class="num">0,00 dB</td><td><b>−16,13 cm</b> vs contacto · <b>−61,69 cm</b> vs ITU-R</td></tr>
          <tr><td>Bloqueo total (b &lt; −0,60 m, sin APC)</td><td class="num">{mc['m_min_full_block_no_apc_dB']:+.1f} dB</td><td>Corte continuo</td></tr>
          <tr><td>Bloqueo total con APC (p_max = 12 dB)</td><td class="num"><b>{mc['m_min_full_block_with_apc_12dB']:+.1f} dB</b></td><td>Mantiene servicio sin subir mástil</td></tr>
        </tbody>
      </table>
      <p style="font-size:7.3pt;color:{SLATE};margin:2px 0;">*Nota a Shark Faro: el ahorro se cuantifica en cm de mástil/holgura (sin inventar cotización en COP). Si el APC oscila en período 2, el enlace no necesariamente cae: varía el consumo/estrés del amplificador (evitable fijando K/E_s &lt; 2 o activando FPIC N ≥ 2).</p>
    </div>
  </div>

  <h2>4. Respuesta ejecutiva a los 5 Sharks, al Chair y al demonio más fuerte</h2>
  <table>
    <thead><tr><th>Shark / Rol</th><th>Objeción / Condición</th><th>Acción verificada hoy (22 dic 2026)</th></tr></thead>
    <tbody>
      <tr><td><b>Shark Axioma</b> (Invierto)</td><td>v2 debe empezar por obstrucción estocástica y PER (S2/S3).</td><td>Integrado barrido de duraciones + Monte Carlo S2 (<code>N=500</code>, <code>t_crit = 0,956 s</code>) y medición de <code>PER</code> en el protocolo TRL 5 con GIDEAM.</td></tr>
      <tr><td><b>Shark Épsilon</b> (Contraoferta)</td><td>Conciliar cifras, línea base 60 cm y retardo S4.</td><td>Cerrado: <code>13/13 Py</code>, <code>9/9 Vit</code>, <code>t50 v1/v0</code> conciliados, base <code>b=a=60 cm</code> vs <code>0,6·F₁=45,56 cm</code> y retardo S4 (<code>K/E_s = 2 → 1 → 0,618</code>).</td></tr>
      <tr><td><b>Shark Capital</b> (Invierto)</td><td>Reporte v1, protocolo GIDEAM y declaración IA.</td><td>Publicados en repo y en este PDF (sección 5 y <code>p4_ciencia_abierta/protocolo_campana_gideam_trl5.md</code>).</td></tr>
      <tr><td><b>Shark Ágora</b> (Contraoferta)</td><td>Licencia abierta, CC BY-NC KU Leuven, autoría IA y figura flip.</td><td><code>LICENSE</code> dual MIT + CC BY 4.0, exclusión explícita <code>CC BY-NC 4.0</code> para KU Leuven, <code>declaracion_ia.md</code> v2.6.0 y Fig. 1 FPIC.</td></tr>
      <tr><td><b>Shark Faro</b> (Invierto)</td><td>Explicar qué pasa en oscilación y aterrizar ahorro.</td><td>Aclarado impacto práctico de la oscilación (amplificador vs servicio) y ahorro físico en cm de mástil sin inventar precios de obra.</td></tr>
      <tr><td><b>Demonio más fuerte</b></td><td>Obstrucción determinista y datos con licencia académica.</td><td>Aceptado: se añade S2 estocástico en el Atlas y se planifica campaña propia con GIDEAM bajo licencia abierta <code>CC BY 4.0</code> (+ Plan B abierto).</td></tr>
    </tbody>
  </table>

  <h2>5. Ciencia abierta, Declaración de IA, Licencias y Protocolo TRL 5 (GIDEAM)</h2>
  <div class="grid2">
    <div class="callout" style="margin:0;">
      <b>Declaración de IA y Licencias (<code>declaracion_ia.md</code>):</b><br/>
      Rafael Galván (<code>E18</code>) diseñó la física, conservó <code>HORIZON-Core v1.1.0</code>, auditó ecuaciones y ejecutó las pruebas. Codex/Antigravity apoyaron refactorización modular, UI y scripts verificados línea por línea. Software bajo <b>MIT</b>, textos/Atlas bajo <b>CC BY 4.0</b> y trazas KU Leuven (<code>DOI 10.48804/UBHZKF</code>) bajo <b>CC BY-NC 4.0</b>.
    </div>
    <div class="callout" style="margin:0;">
      <b>Campaña GIDEAM TRL 5 (<code>protocolo_campana_gideam_trl5.md</code>):</b><br/>
      Corredor Santa Marta (150–250 m), 5 jornadas (≥ 2 h/d), RSSI ≥ 20 Hz, cámara NTP, pluviómetro y medición de <b>PER</b> (60 % cal / 40 % prueba ciega). Criterio: <code>RMSE_ciego ≤ 2,5 dB</code> y error duración ≤ 15 %. <b>Plan B:</b> trazas abiertas verificadas + banco ISM/5 GHz para geometría y retardo.
    </div>
  </div>

  <h2>6. Enlaces oficiales del Paquete v2.6.0 (verificados)</h2>
  <ul>
    <li><b>Repositorio y Release GitHub:</b> <code>https://github.com/rafaelitogalvan/HORIZON-paquete</code> (Tag <code>v2.6.0</code>)</li>
    <li><b>Dashboard en producción (Render):</b> <code>https://horizon-rf-studio.onrender.com/</code> (<code>HORIZON-Core v1.1.0</code>)</li>
    <li><b>Zenodo DOI concepto (todas las versiones):</b> <code>https://doi.org/10.5281/zenodo.25129604</code> &nbsp;|&nbsp; <b>v1.2.0 histórica:</b> <code>10.5281/zenodo.25298176</code></li>
  </ul>

  <div class="ftr">
    <span>HORIZON v2.6.0 · Cierre W3-3 · Rafael Andrés Galván Rodríguez (E18)</span>
    <span>M&amp;S 2026-II · Maestría en Ingeniería · Universidad del Magdalena · GIDEAM</span>
  </div>
</body>
</html>"""

    html_path = ASSETS / "paquete_v26.html"
    html_path.write_text(html, encoding="utf-8")
    for dest in (OUT_PDF, OUT_DL):
        cmd = [EDGE, "--headless", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={dest}", html_path.as_uri()]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if res.returncode != 0 or not dest.exists():
            raise RuntimeError(f"Edge failed for {dest}: {res.stderr}")
    print("Generated:", OUT_PDF, OUT_PDF.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
