# p3_dashboard/modules/scientific_validation.py
# Panel de validación matemática independiente (12 pruebas + documentación ITU-R P.526-15)
from __future__ import annotations

import csv
import io
import math
from typing import Any, Dict, List

from p1_modelo.models.lit_itur_p526 import C_LIGHT, fresnel_radius, ked_loss_db, simulate_itur
from p1_modelo.models.v0 import simulate_v0, holgura, analytic_periodic_v0
from p1_modelo.models.v1 import simulate_v1
from p3_dashboard.modules.m5_versiones import compare_versions
from p3_dashboard.modules.advanced_analysis import design_advisor


def run_scientific_validation(params: Dict[str, float]) -> Dict[str, Any]:
    """Ejecuta las 12 pruebas independientes de validación matemática sobre HORIZON-Core."""
    f_ghz = float(params.get("f_ghz", 26.0))
    d_m = float(params.get("d_m", 200.0))
    b = float(params.get("b", 0.439))
    a = float(params.get("a", 0.60))
    T = float(params.get("T", 4.0))
    tau = float(params.get("tau", 0.25))
    DeltaL = float(params.get("DeltaL", 20.0))
    M0 = float(params.get("M0", 15.0))

    pruebas: List[Dict[str, Any]] = []

    # 1. Longitud de onda lambda = c / f
    lam_ref = C_LIGHT / (f_ghz * 1e9)
    lam_calc = 299792458.0 / (f_ghz * 1e9)
    err1 = abs(lam_calc - lam_ref)
    pruebas.append({
        "id": "VAL-01",
        "nombre": "Longitud de onda λ = c / f",
        "estado": "APROBADA" if err1 < 1e-12 else "FALLIDA",
        "valor_esperado": f"{lam_ref * 1000:.6f} mm",
        "valor_calculado": f"{lam_calc * 1000:.6f} mm",
        "error": f"{err1:.2e} m",
        "tolerancia": "1e-12 m",
        "formula": "λ = c / f, con c = 299 792 458 m/s",
        "detalle": f"Evaluado a f = {f_ghz:.2f} GHz.",
    })

    # 2. Primera zona de Fresnel en el punto medio
    f1_ref = math.sqrt(lam_ref * (d_m / 2.0) * (d_m / 2.0) / d_m)
    f1_calc = fresnel_radius(f_ghz, d_m)
    err2 = abs(f1_calc - f1_ref)
    pruebas.append({
        "id": "VAL-02",
        "nombre": "Primera zona de Fresnel F₁(d/2)",
        "estado": "APROBADA" if err2 < 1e-12 else "FALLIDA",
        "valor_esperado": f"{f1_ref:.6f} m",
        "valor_calculado": f"{f1_calc:.6f} m",
        "error": f"{err2:.2e} m",
        "tolerancia": "1e-12 m",
        "formula": "F₁(s) = sqrt(λ · s · (d − s) / d)",
        "detalle": f"A 26 GHz y 200 m la referencia teórica es 0,759290 m (0,6·F₁ = {0.6 * f1_calc:.4f} m).",
    })

    # 3. Signos del despeje h(t) y altura relativa del obstáculo
    h_los = 8.0
    h_t0 = holgura(0.0, params)
    h_half = holgura(T / 2.0, params)
    obs_top_t0 = h_los - h_t0
    obs_top_half = h_los - h_half
    sign_ok = (abs(h_t0 - (b + a)) < 1e-12) and (abs(h_half - (b - a)) < 1e-12) and (
        (h_half < 0.0 and obs_top_half > h_los) or (h_half >= 0.0 and obs_top_half <= h_los)
    )
    pruebas.append({
        "id": "VAL-03",
        "nombre": "Signos del despeje y altura relativa del obstáculo",
        "estado": "APROBADA" if sign_ok else "FALLIDA",
        "valor_esperado": f"h(0)={b+a:.3f} m, h(T/2)={b-a:.3f} m",
        "valor_calculado": f"h(0)={h_t0:.3f} m, h(T/2)={h_half:.3f} m",
        "error": f"{max(abs(h_t0-(b+a)), abs(h_half-(b-a))):.2e} m",
        "tolerancia": "1e-12 m",
        "formula": "h(t) = b + a·cos(2πt/T); y_obs(t) = H_LoS − h(t)",
        "detalle": "h > 0 indica trayectoria libre (obstáculo bajo LoS); h < 0 indica obstrucción (obstáculo sobre LoS).",
    })

    # 4. Instantes de contacto analíticos cuando existen (|b| <= a y a > 0)
    if a > 1e-12 and abs(b) <= a:
        t_c1 = (T / (2.0 * math.pi)) * math.acos(max(-1.0, min(1.0, -b / a)))
        t_c2 = T - t_c1
        sim_v0 = simulate_v0(params, n_steps=320, n_cycles=4, lens="piecewise")
        crossings = sim_v0["guard_crossings"]
        if abs(b) < a - 1e-9 and len(crossings) >= 2:
            err4 = max(abs(crossings[0][0] - t_c1), abs(crossings[1][0] - t_c2))
            est4 = "APROBADA" if err4 < 1e-9 else "FALLIDA"
            calc4 = f"{crossings[0][0]:.6f} s, {crossings[1][0]:.6f} s"
        else:
            err4 = abs(holgura(t_c1, params))
            est4 = "APROBADA" if err4 < 1e-12 else "FALLIDA"
            calc4 = f"tangencia en {t_c1:.6f} s (h={err4:.2e})"
        pruebas.append({
            "id": "VAL-04",
            "nombre": "Instantes analíticos de contacto h(t) = 0",
            "estado": est4,
            "valor_esperado": f"{t_c1:.6f} s, {t_c2:.6f} s",
            "valor_calculado": calc4,
            "error": f"{err4:.2e} s",
            "tolerancia": "1e-9 s",
            "formula": "t_c = (T / 2π) · arccos(−b / a)",
            "detalle": "Contraste entre la fórmula cerrada y los eventos detectados en simulate_v0.",
        })
    else:
        pruebas.append({
            "id": "VAL-04",
            "nombre": "Instantes analíticos de contacto h(t) = 0",
            "estado": "NO_APLICA",
            "valor_esperado": "Sin cruce real (|b| > a o a = 0)",
            "valor_calculado": "No existen cruces reales",
            "error": "—",
            "tolerancia": "—",
            "formula": "Requiere |b| <= a y a > 0",
            "detalle": "En la configuración actual la trayectoria permanece completamente libre o bloqueada.",
        })

    # 5. Los 5 regímenes geométricos: b > a, b = a, -a < b < a, b = -a, b < -a
    a_ref = max(a, 0.2)
    _, m_gt, blk_gt = analytic_periodic_v0(dict(params, b=a_ref + 0.1, a=a_ref))
    _, m_eq, blk_eq = analytic_periodic_v0(dict(params, b=a_ref, a=a_ref))
    _, m_in, blk_in = analytic_periodic_v0(dict(params, b=0.0, a=a_ref))
    _, m_meq, blk_meq = analytic_periodic_v0(dict(params, b=-a_ref, a=a_ref))
    _, m_lt, blk_lt = analytic_periodic_v0(dict(params, b=-a_ref - 0.1, a=a_ref))
    cases_ok = (
        abs(blk_gt) < 1e-9
        and abs(blk_eq) < 1e-9
        and (49.0 < blk_in < 51.0)
        and abs(blk_meq - 100.0) < 1e-9
        and abs(blk_lt - 100.0) < 1e-9
        and abs(m_gt - (M0 - float(params.get("Aa", 0.0)))) < 1e-9
        and abs(m_lt - (M0 - DeltaL - float(params.get("Aa", 0.0)))) < 1e-9
    )
    pruebas.append({
        "id": "VAL-05",
        "nombre": "Casos geométricos b > a, b = a, −a < b < a, b = −a, b < −a",
        "estado": "APROBADA" if cases_ok else "FALLIDA",
        "valor_esperado": "Bloqueo: 0 %, 0 %, 50 %, 100 %, 100 %",
        "valor_calculado": f"{blk_gt:.1f} %, {blk_eq:.1f} %, {blk_in:.1f} %, {blk_meq:.1f} %, {blk_lt:.1f} %",
        "error": "0,00e+00" if cases_ok else "desviación detectada",
        "tolerancia": "1e-9",
        "formula": "Fronteras geométricas exactas en b = +a y b = −a",
        "detalle": "Verifica continuidad de fronteras y transición de 0 % a 100 % de bloqueo.",
    })

    # 6. Amplitud cero (a = 0)
    sim_a0_free = simulate_v0(dict(params, b=0.3, a=0.0), n_steps=160, n_cycles=3, lens="piecewise")
    sim_a0_blk = simulate_v0(dict(params, b=-0.3, a=0.0), n_steps=160, n_cycles=3, lens="piecewise")
    aa = float(params.get("Aa", 0.0))
    err6 = max(abs(sim_a0_free["M_min"] - (M0 - aa)), abs(sim_a0_blk["M_min"] - (M0 - DeltaL - aa)))
    pruebas.append({
        "id": "VAL-06",
        "nombre": "Caso límite amplitud cero (a = 0)",
        "estado": "APROBADA" if err6 < 1e-9 else "FALLIDA",
        "valor_esperado": f"Libre={M0-aa:.2f} dB, Bloq={M0-DeltaL-aa:.2f} dB",
        "valor_calculado": f"Libre={sim_a0_free['M_min']:.2f} dB, Bloq={sim_a0_blk['M_min']:.2f} dB",
        "error": f"{err6:.2e} dB",
        "tolerancia": "1e-9 dB",
        "formula": "h(t) = b constante => M(t) = M₀ − Aₐ (si b ≥ 0) o M₀ − ΔL − Aₐ (si b < 0)",
        "detalle": "Comprueba que la ausencia de movimiento del obstáculo elimina eventos espurios.",
    })

    # 7. Solución exacta del filtro de primer orden para entrada constante
    r_lin = 10.0 ** (-DeltaL / 10.0)
    x_an_1tau = r_lin + (1.0 - r_lin) * math.exp(-1.0)
    sim_step = simulate_v0(dict(params, b=-1.0, a=0.0, T=tau), n_steps=100, n_cycles=1, x0=1.0, lens="piecewise")
    x_num_1tau = sim_step["x"][-1]
    err7 = abs(x_num_1tau - x_an_1tau)
    pruebas.append({
        "id": "VAL-07",
        "nombre": "Solución del filtro de primer orden con entrada constante",
        "estado": "APROBADA" if err7 < 1e-12 else "FALLIDA",
        "valor_esperado": f"x(τ) = {x_an_1tau:.8f}",
        "valor_calculado": f"x(τ) = {x_num_1tau:.8f}",
        "error": f"{err7:.2e}",
        "tolerancia": "1e-12",
        "formula": "x(t) = u + (x₀ − u)·exp(−t / τ)",
        "detalle": "Evaluado desde x₀ = 1 hasta t = τ con entrada constante u = 10^(−ΔL/10).",
    })

    # 8. Convergencia numérica al reducir paso temporal (dt vs dt/2 en lente suave RK4)
    s_dt = simulate_v0(params, n_steps=200, n_cycles=4, lens="smooth")
    s_dt2 = simulate_v0(params, n_steps=400, n_cycles=4, lens="smooth")
    err8 = abs(s_dt["M_min"] - s_dt2["M_min"])
    pruebas.append({
        "id": "VAL-08",
        "nombre": "Convergencia numérica al reducir el paso temporal (Δt vs Δt/2)",
        "estado": "APROBADA" if err8 < 1e-4 else "FALLIDA",
        "valor_esperado": "|Mₘᵢₙ(Δt) − Mₘᵢₙ(Δt/2)| < 1e-4 dB",
        "valor_calculado": f"ΔMₘᵢₙ = {err8:.2e} dB",
        "error": f"{err8:.2e} dB",
        "tolerancia": "1e-4 dB",
        "formula": "RK4 sobre lente suave tanh con n = 200 y n = 400 pasos por ciclo",
        "detalle": "Confirma estabilidad e independencia del paso temporal de integración.",
    })

    # 9. Saturación del controlador APC
    p_sat = dict(params, b=0.0, a=0.60, K=2.5, Es=2.0, p_max=5.0, mr=3.0)
    v1_sat = simulate_v1(p_sat, n_iter=200, p0=0.5)
    sat_ok = bool(v1_sat["saturated"]) and abs(v1_sat["p_final"] - 5.0) < 1e-9 and (v1_sat["M_final"] > 0.0)
    pruebas.append({
        "id": "VAL-09",
        "nombre": "Saturación dura del controlador APC (b = 0 m, pₘₐₓ = 5 dB)",
        "estado": "APROBADA" if sat_ok else "FALLIDA",
        "valor_esperado": "p_final = 5,000 dB, saturado = Sí, M_final > 0 dB",
        "valor_calculado": f"p_final = {v1_sat['p_final']:.3f} dB, M_final = {v1_sat['M_final']:.4f} dB",
        "error": f"{abs(v1_sat['p_final'] - 5.0):.2e} dB",
        "tolerancia": "1e-9 dB",
        "formula": "pₖ₊₁ = min(max(p_raw, pₘᵢₙ), pₘₐₓ)",
        "detalle": "Distingue incumplimiento del margen objetivo (3 dB) de pérdida total de servicio (0 dB).",
    })

    # 10. Comparación de un modelo consigo mismo (A = B)
    cmp_self = compare_versions("v0", "v0", params)
    err10 = float(cmp_self["max_abs_diff_dB"])
    pruebas.append({
        "id": "VAL-10",
        "nombre": "Consistencia de comparación de un modelo consigo mismo (A = B)",
        "estado": "APROBADA" if err10 < 1e-12 else "FALLIDA",
        "valor_esperado": "máx|ΔM| = 0,00e+00 dB",
        "valor_calculado": f"máx|ΔM| = {err10:.2e} dB",
        "error": f"{err10:.2e} dB",
        "tolerancia": "1e-12 dB",
        "formula": "M_A(t) − M_B(t) = 0 para A = B = v0",
        "detalle": "Verifica que el comparador no introduce sesgos ni desfases artificiales.",
    })

    # 11. Consistencia entre resultados mostrados y exportados (round-trip CSV)
    sim_exp = simulate_v0(params, n_steps=100, n_cycles=4, lens="piecewise")
    buf = io.StringIO()
    cw = csv.writer(buf)
    cw.writerow(["t_s", "M_dB"])
    for t_v, m_v in zip(sim_exp["t"], sim_exp["M"]):
        cw.writerow([f"{t_v:.8f}", f"{m_v:.8f}"])
    buf.seek(0)
    rows = list(csv.DictReader(buf))
    m_reloaded = [float(r["M_dB"]) for r in rows]
    err11 = max(abs(a_v - b_v) for a_v, b_v in zip(sim_exp["M"], m_reloaded))
    pruebas.append({
        "id": "VAL-11",
        "nombre": "Consistencia entre serie calculada y serie exportada CSV",
        "estado": "APROBADA" if err11 < 1e-7 else "FALLIDA",
        "valor_esperado": "máx|M_ui − M_csv| < 1e-7 dB",
        "valor_calculado": f"{err11:.2e} dB ({len(rows)} muestras)",
        "error": f"{err11:.2e} dB",
        "tolerancia": "1e-7 dB",
        "formula": "Serialización y relectura de arreglos numéricos exactos",
        "detalle": "Asegura fidelidad numérica de la exportación reproducible.",
    })

    # 12. Casos límite de optimización (sin refuerzo vs techo insuficiente)
    adv_free = design_advisor({"M_min_req": 0.0, "mr_target": 3.0, "p_max_avail": 8.0, "geometry_mode": "despeje"}, dict(params, b=0.70))
    adv_tight = design_advisor({"M_min_req": 0.0, "mr_target": 3.0, "p_max_avail": 2.0, "geometry_mode": "despeje"}, dict(params, b=0.00))
    opt_ok = (len(adv_free["alternatives"]) >= 1) and (adv_free["alternatives"][0]["factible"] is True) and (
        any((not alt["factible"]) for alt in adv_tight["alternatives"])
    )
    pruebas.append({
        "id": "VAL-12",
        "nombre": "Casos límite del módulo de optimización",
        "estado": "APROBADA" if opt_ok else "FALLIDA",
        "valor_esperado": "b=0,70 factible sin refuerzo; b=0,00 con pₘₐₓ=2 dB detecta infactibilidad",
        "valor_calculado": f"Libre factible={adv_free['alternatives'][0]['factible']}, Restringido infactible={any(not x['factible'] for x in adv_tight['alternatives'])}",
        "error": "0" if opt_ok else "inconsistencia",
        "tolerancia": "exacto",
        "formula": "Verificación de factibilidad y dominancia en design_advisor",
        "detalle": "Comprueba que el optimizador no inventa soluciones cuando pₘₐₓ es insuficiente.",
    })

    aprobadas = sum(1 for x in pruebas if x["estado"] == "APROBADA")
    fallidas = sum(1 for x in pruebas if x["estado"] == "FALLIDA")
    no_aplica = sum(1 for x in pruebas if x["estado"] == "NO_APLICA")

    # Documentación estructurada ITU-R P.526-15 vs ΔL fija vs tanh suave
    j0 = ked_loss_db(0.0, f_ghz, d_m)
    difraccion_doc = {
        "norma": "Recomendación ITU-R P.526-15 (2019), Propagation by diffraction",
        "ecuaciones": [
            "F₁(s) = sqrt(λ · s · (d − s) / d)",
            "ν = −√2 · h / F₁  (convención HORIZON: h > 0 despeje libre, h < 0 obstrucción)",
            "J(ν) = 6,9 + 20·log₁₀(sqrt((ν − 0,1)² + 1) + ν − 0,1) dB para ν > −0,78 (0 dB si ν ≤ −0,78)",
        ],
        "verificacion_grazing": f"En h = 0 (ν = 0): J(0) = {j0:.4f} dB (valor teórico oficial ≈ 6,03 dB).",
        "supuestos": [
            "Obstáculo delgado idealizado como filo de cuchillo único.",
            "Evaluación estática instantánea sin memoria temporal del receptor.",
            "Criterio clásico de diseño: despeje mínimo 0,6·F₁ para aproximar 0 dB de pérdida.",
        ],
        "distincion_perdidas": [
            {
                "modelo": "ITU-R P.526-15 (difracción física)",
                "formulacion": "Pérdida continua J(ν(t)) derivada de geometría Fresnel. Margen: M(t) = M₀ − J(ν(t)) − Aₐ.",
                "uso": "Referencia estática de propagación. Nunca se suma encima de ΔL.",
            },
            {
                "modelo": "Modelo semilla v0 por tramos (guarda h = 0)",
                "formulacion": "Escalón binario de pérdida fija ΔL en potencia lineal u(h) ∈ {10^(−ΔL/10), 1} filtrado por τ.",
                "uso": "Captura inercia temporal del receptor y eventos exactos de entrada/salida de bloqueo.",
            },
            {
                "modelo": "Aproximación suave (tanh)",
                "formulacion": "Transición continua u_ε(h) = r + (1 − r)·0,5·(1 + tanh(h / ε)) filtrada por τ.",
                "uso": "Permite estudiar regularización suave y verificar convergencia hacia el modelo por tramos cuando ε → 0.",
            },
        ],
        "regla_no_doble_conteo": "HORIZON separa los modelos en versiones independientes del registro (v0, v1, lit-ITUR-P526) y nunca acumula J(ν) junto con ΔL en la misma trayectoria.",
    }

    return {
        "resumen": {
            "total": len(pruebas),
            "aprobadas": aprobadas,
            "fallidas": fallidas,
            "no_aplica": no_aplica,
        },
        "pruebas": pruebas,
        "difraccion_doc": difraccion_doc,
    }
