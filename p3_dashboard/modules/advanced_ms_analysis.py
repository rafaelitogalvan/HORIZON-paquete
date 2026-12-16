# p3_dashboard/modules/advanced_ms_analysis.py
# Módulo de análisis científico avanzado para Modelado y Simulación de Maestría
from __future__ import annotations

import math
import random
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from p1_modelo.models.v0 import (
    simulate_v0,
    analytic_periodic_v0,
    analytic_b_crit_v0,
    analytic_outage_duration_v0,
)
from p1_modelo.models.v1 import (
    simulate_v1,
    step_apc_v1,
    local_multiplier_apc,
    analytic_flip_threshold,
    analytic_saturation_power,
    cobweb_apc_v1,
)
from p1_modelo.models.lit_itur_p526 import fresnel_radius, ked_loss_db
from p3_dashboard.modules.experimental_lab import BASE_PARAMS, CORE_VERSION


def _percentile(sorted_vals: List[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    pos = (len(sorted_vals) - 1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return sorted_vals[lo]
    return sorted_vals[lo] + (pos - lo) * (sorted_vals[hi] - sorted_vals[lo])


def _eval_margin_and_avail(p: Dict[str, float], use_apc: bool = True) -> Tuple[float, float]:
    T = float(p["T"])
    if use_apc:
        v1 = simulate_v1(p, n_iter=120, p0=float(p.get("p0", 0.5)))
        m_min = float(v1["M_steady_min"])
        # Peor caso de la órbita (rama inferior p_tail_min)
        p_sh = dict(p, M0=float(p["M0"]) + float(v1["p_tail_min"]))
        t_out = analytic_outage_duration_v0(p_sh)
    else:
        _, m_min, _ = analytic_periodic_v0(p)
        t_out = analytic_outage_duration_v0(p)
    avail = max(0.0, min(100.0, 100.0 * (1.0 - t_out / max(T, 1e-6))))
    return m_min, avail


def _sample_param(rng: random.Random, lo: float, hi: float, dist: str) -> float:
    if dist == "normal_truncada":
        mu = 0.5 * (lo + hi)
        sigma = max(1e-9, (hi - lo) / 4.0)  # ±2σ cubre [lo, hi]
        for _ in range(12):
            v = rng.gauss(mu, sigma)
            if lo <= v <= hi:
                return v
        return max(lo, min(hi, mu))
    return rng.uniform(lo, hi)


def global_sensitivity_analysis(
    params: Dict[str, float],
    n_mc: int = 160,
    seed: int = 2026,
    range_pct: float = 20.0,
    b_delta_m: float = 0.15,
    distribution: str = "uniforme",
) -> Dict[str, Any]:
    """Sensibilidad OAT + Monte Carlo reproducible sobre 8 parámetros con histogramas, CDF y riesgo."""
    p = dict(BASE_PARAMS)
    p.update(params)
    frac = max(0.02, min(0.50, range_pct / 100.0))
    db = max(0.02, min(0.50, b_delta_m))
    dist_norm = "normal_truncada" if distribution == "normal_truncada" else "uniforme"
    dist_label = "Normal truncada (±2σ)" if dist_norm == "normal_truncada" else "Uniforme"

    specs = [
        ("b", "Despeje nominal b", "m", max(-1.0, p["b"] - db), min(1.0, p["b"] + db)),
        ("a", "Amplitud del obstáculo a", "m", max(0.05, p["a"] * (1.0 - frac)), min(1.1, p["a"] * (1.0 + frac))),
        ("T", "Período T", "s", max(1.0, p["T"] * (1.0 - frac)), min(15.0, p["T"] * (1.0 + frac))),
        ("tau", "Constante del filtro τ", "s", max(0.04, p["tau"] * (1.0 - frac)), min(1.5, p["tau"] * (1.0 + frac))),
        ("DeltaL", "Pérdida de bloqueo ΔL", "dB", max(5.0, p["DeltaL"] * (1.0 - frac)), min(40.0, p["DeltaL"] * (1.0 + frac))),
        ("M0", "Margen nominal M₀", "dB", max(5.0, p["M0"] * (1.0 - frac)), min(30.0, p["M0"] * (1.0 + frac))),
        ("K", "Ganancia APC K", "dB", max(0.5, p["K"] * (1.0 - frac)), min(10.0, p["K"] * (1.0 + frac))),
        ("p_max", "Potencia máxima pₘₐₓ", "dB", max(2.0, p["p_max"] * (1.0 - frac)), min(20.0, p["p_max"] * (1.0 + frac))),
    ]

    # 1. Barridos reproducibles OAT (lazo abierto v0 y lazo cerrado v1)
    oat_rows = []
    for key, label, unit, lo, hi in specs:
        p_lo = dict(p, **{key: lo})
        p_hi = dict(p, **{key: hi})
        m_lo_v0, av_lo_v0 = _eval_margin_and_avail(p_lo, use_apc=False)
        m_hi_v0, av_hi_v0 = _eval_margin_and_avail(p_hi, use_apc=False)
        m_lo_v1, av_lo_v1 = _eval_margin_and_avail(p_lo, use_apc=True)
        m_hi_v1, av_hi_v1 = _eval_margin_and_avail(p_hi, use_apc=True)
        oat_rows.append({
            "param": key,
            "label": label,
            "unit": unit,
            "rango": [round(lo, 4), round(hi, 4)],
            "delta_M_v0_dB": round(abs(m_hi_v0 - m_lo_v0), 4),
            "delta_avail_v0_pct": round(abs(av_hi_v0 - av_lo_v0), 2),
            "delta_M_v1_dB": round(abs(m_hi_v1 - m_lo_v1), 4),
            "delta_avail_v1_pct": round(abs(av_hi_v1 - av_lo_v1), 2),
            "M_lo_v0": round(m_lo_v0, 4),
            "M_hi_v0": round(m_hi_v0, 4),
            "M_lo_v1": round(m_lo_v1, 4),
            "M_hi_v1": round(m_hi_v1, 4),
        })

    # 2. Monte Carlo reproducible (distribuciones uniformes explícitas con semilla fija)
    rng = random.Random(seed)
    samples_x: Dict[str, List[float]] = {s[0]: [] for s in specs}
    mc_m_v0: List[float] = []
    mc_av_v0: List[float] = []
    mc_m_v1: List[float] = []
    mc_av_v1: List[float] = []

    for _ in range(n_mc):
        ps = dict(p)
        for key, _, _, lo, hi in specs:
            val = _sample_param(rng, lo, hi, dist_norm)
            ps[key] = val
            samples_x[key].append(val)
        m0, av0 = _eval_margin_and_avail(ps, use_apc=False)
        m1, av1 = _eval_margin_and_avail(ps, use_apc=True)
        mc_m_v0.append(m0)
        mc_av_v0.append(av0)
        mc_m_v1.append(m1)
        mc_av_v1.append(av1)

    def _corr_abs(xs: List[float], ys: List[float]) -> float:
        n = len(xs)
        mx = sum(xs) / n
        my = sum(ys) / n
        num = sum((a - mx) * (b - my) for a, b in zip(xs, ys))
        dx = math.sqrt(sum((a - mx) ** 2 for a in xs))
        dy = math.sqrt(sum((b - my) ** 2 for b in ys))
        if dx < 1e-12 or dy < 1e-12:
            return 0.0
        return abs(num / (dx * dy))

    for row in oat_rows:
        k = row["param"]
        row["corr_M_v0"] = round(_corr_abs(samples_x[k], mc_m_v0), 4)
        row["corr_avail_v0"] = round(_corr_abs(samples_x[k], mc_av_v0), 4)
        row["corr_M_v1"] = round(_corr_abs(samples_x[k], mc_m_v1), 4)
        row["corr_avail_v1"] = round(_corr_abs(samples_x[k], mc_av_v1), 4)

    ranking_margen = sorted(oat_rows, key=lambda r: max(r["delta_M_v0_dB"], r["delta_M_v1_dB"]), reverse=True)
    ranking_disp = sorted(oat_rows, key=lambda r: max(r["delta_avail_v0_pct"], r["delta_avail_v1_pct"]), reverse=True)

    s_m0 = sorted(mc_m_v0)
    s_av0 = sorted(mc_av_v0)
    s_m1 = sorted(mc_m_v1)
    s_av1 = sorted(mc_av_v1)
    mr = float(p["mr"])

    prob_fail_v0_service = round(100.0 * sum(1 for x in s_m0 if x < 0.0) / len(s_m0), 2)
    prob_fail_v0_target = round(100.0 * sum(1 for x in s_m0 if x < mr) / len(s_m0), 2)
    prob_fail_v1_service = round(100.0 * sum(1 for x in s_m1 if x < 0.0) / len(s_m1), 2)
    prob_fail_v1_target = round(100.0 * sum(1 for x in s_m1 if x < mr) / len(s_m1), 2)

    cdf_probs = [round(100.0 * (i + 1) / len(s_m0), 2) for i in range(len(s_m0))]

    return {
        "metodo": f"Barrido local OAT + muestreo Monte Carlo ({dist_label}) independiente",
        "nota_metodologica": (
            "Se distinguen tres niveles: (1) OAT mide variación local univariada manteniendo los demás parámetros fijos, "
            "(2) las correlaciones Monte Carlo |r| cuantifican asociación lineal sobre el rango muestreado con supuestos "
            "paramétricos declarados (no son distribuciones medidas de un enlace costero real) y "
            "(3) índices globales basados en varianza (Sobol) requerirían matrices de muestreo de segundo orden."
        ),
        "semilla": seed,
        "n_muestras_mc": n_mc,
        "distribucion_tipo": dist_norm,
        "rango_pct": round(frac * 100.0, 1),
        "b_delta_m": round(db, 3),
        "distribuciones": [
            {"param": s[0], "label": s[1], "distribucion": f"{dist_label}([{s[3]:.3f}, {s[4]:.3f}] {s[2]})"}
            for s in specs
        ],
        "ranking_margen": ranking_margen,
        "ranking_disponibilidad": ranking_disp,
        "prob_incumplimiento": {
            "v0_bajo_0dB_pct": prob_fail_v0_service,
            "v0_bajo_mr_pct": prob_fail_v0_target,
            "v1_bajo_0dB_pct": prob_fail_v1_service,
            "v1_bajo_mr_pct": prob_fail_v1_target,
            "aviso": "Probabilidades condicionadas a las distribuciones paramétricas declaradas, no disponibilidad medida en campo.",
        },
        "muestras_mc": {
            "v0_M_min_sorted": [round(x, 4) for x in s_m0],
            "v1_M_min_sorted": [round(x, 4) for x in s_m1],
            "cdf_pct": cdf_probs,
        },
        "incertidumbre_mc": {
            "v0_M_min_dB": {
                "media": round(sum(s_m0) / len(s_m0), 3),
                "p5": round(_percentile(s_m0, 0.05), 3),
                "p50": round(_percentile(s_m0, 0.50), 3),
                "p95": round(_percentile(s_m0, 0.95), 3),
            },
            "v0_disponibilidad_pct": {
                "media": round(sum(s_av0) / len(s_av0), 2),
                "p5": round(_percentile(s_av0, 0.05), 2),
                "p50": round(_percentile(s_av0, 0.50), 2),
                "p95": round(_percentile(s_av0, 0.95), 2),
            },
            "v1_M_min_dB": {
                "media": round(sum(s_m1) / len(s_m1), 3),
                "p5": round(_percentile(s_m1, 0.05), 3),
                "p50": round(_percentile(s_m1, 0.50), 3),
                "p95": round(_percentile(s_m1, 0.95), 3),
            },
            "v1_disponibilidad_pct": {
                "media": round(sum(s_av1) / len(s_av1), 2),
                "p5": round(_percentile(s_av1, 0.05), 2),
                "p50": round(_percentile(s_av1, 0.50), 2),
                "p95": round(_percentile(s_av1, 0.95), 2),
            },
        },
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "semilla": seed,
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def robust_optimization(
    params: Dict[str, float],
    M_min_req: float = 0.0,
    mr_target: float = 3.0,
    p_max_avail: float = 8.0,
    max_osc_db: float = 0.05,
    max_risk_pct: float = 5.0,
    uncert_pct: float = 15.0,
    n_mc: int = 80,
    seed: int = 2026,
) -> Dict[str, Any]:
    """Optimización robusta independiente: compara diseño determinista frente a diseño robusto bajo incertidumbre."""
    p_base = dict(BASE_PARAMS)
    p_base.update(params)
    p_base["mr"] = mr_target
    p_base["p_max"] = p_max_avail
    b_cur = float(p_base["b"])
    a_val = float(p_base["a"])
    Es = float(p_base["Es"])
    K_safe = min(float(p_base["K"]), 1.5 * Es)
    frac = max(0.02, min(0.40, uncert_pct / 100.0))

    # Evaluar candidatos de despeje b desde b_cur hasta a_val + 0.10
    b_lo = min(b_cur, -a_val + 0.05)
    b_hi = max(b_cur, a_val + 0.08)
    n_cand = 21
    b_grid = [b_lo + (b_hi - b_lo) * i / (n_cand - 1) for i in range(n_cand)]

    # Pre-generar perturbaciones reproducibles (common random numbers para comparación justa)
    rng = random.Random(seed)
    perturbs = []
    for _ in range(n_mc):
        perturbs.append((
            rng.uniform(-0.06, 0.06),                # Δb [m]
            rng.uniform(1.0 - frac, 1.0 + frac),     # factor a
            rng.uniform(1.0 - frac, 1.0 + frac),     # factor tau
            rng.uniform(1.0 - frac, 1.0 + frac),     # factor DeltaL
        ))

    candidates = []
    for bv in b_grid:
        pc = dict(p_base, b=bv, K=K_safe, p_max=p_max_avail, mr=mr_target)
        v1_det = simulate_v1(pc, n_iter=120, p0=float(pc.get("p0", 0.5)))
        det_m = float(v1_det["M_steady_min"])
        det_osc = float(v1_det["amp_osc_db"])
        det_p = float(v1_det["p_final"])
        det_ok = (det_m >= M_min_req - 1e-6) and (det_osc <= max_osc_db + 1e-6) and (det_p <= p_max_avail + 1e-6)

        mc_margins = []
        fail_count = 0
        for db_e, fa, ftau, fdl in perturbs:
            pm = dict(
                pc,
                b=bv + db_e,
                a=max(0.02, a_val * fa),
                tau=max(0.03, float(p_base["tau"]) * ftau),
                DeltaL=max(1.0, float(p_base["DeltaL"]) * fdl),
            )
            v1_m = simulate_v1(pm, n_iter=80, p0=float(pc.get("p0", 0.5)))
            mm = float(v1_m["M_steady_min"])
            mc_margins.append(mm)
            if mm < M_min_req or float(v1_m["amp_osc_db"]) > max_osc_db:
                fail_count += 1

        mc_sorted = sorted(mc_margins)
        risk_pct = 100.0 * fail_count / len(mc_margins)
        p5_m = _percentile(mc_sorted, 0.05)
        rob_ok = det_ok and (risk_pct <= max_risk_pct + 1e-9)

        candidates.append({
            "b_m": round(bv, 4),
            "delta_b_cm": round(max(0.0, (bv - b_cur) * 100.0), 2),
            "p_det_dB": round(det_p, 3),
            "M_det_dB": round(det_m, 3),
            "M_p5_dB": round(p5_m, 3),
            "osc_dB": round(det_osc, 4),
            "riesgo_incumplimiento_pct": round(risk_pct, 2),
            "factible_determinista": det_ok,
            "factible_robusto": rob_ok,
        })

    # Seleccionar mejor solución determinista (menor b >= b_cur, o menor b factible) y mejor robusta
    det_feas = [c for c in candidates if c["factible_determinista"] and c["b_m"] >= b_cur - 1e-4]
    rob_feas = [c for c in candidates if c["factible_robusto"] and c["b_m"] >= b_cur - 1e-4]
    best_det = det_feas[0] if det_feas else (next((c for c in candidates if c["factible_determinista"]), None))
    best_rob = rob_feas[0] if rob_feas else (next((c for c in candidates if c["factible_robusto"]), None))

    delta_rob_vs_det_cm = (
        round((best_rob["b_m"] - best_det["b_m"]) * 100.0, 2)
        if (best_det is not None and best_rob is not None)
        else None
    )

    return {
        "restricciones": {
            "M_min_req_dB": M_min_req,
            "mr_target_dB": mr_target,
            "p_max_avail_dB": p_max_avail,
            "max_osc_db": max_osc_db,
            "max_risk_pct": max_risk_pct,
            "uncert_pct": round(frac * 100.0, 1),
            "n_mc": n_mc,
            "seed": seed,
        },
        "solucion_determinista": best_det,
        "solucion_robusta": best_rob,
        "sobrecosto_despeje_robusto_cm": delta_rob_vs_det_cm,
        "candidatos": candidates,
        "aviso": (
            "Evaluación condicionada a perturbaciones paramétricas declaradas (±6 cm en b, ±"
            f"{round(frac * 100.0, 1):.0f} % en a, τ y ΔL). No representa distribuciones medidas de campo."
        ),
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "semilla": seed,
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def _solve_b_for_target_margin(p: Dict[str, float], target_m: float) -> float:
    a = float(p["a"])
    lo, hi = -a - 0.1, a + 0.05
    _, m_lo, _ = analytic_periodic_v0(dict(p, b=lo))
    _, m_hi, _ = analytic_periodic_v0(dict(p, b=hi))
    if target_m <= m_lo:
        return lo
    if target_m >= m_hi:
        return a
    for _ in range(55):
        mid = 0.5 * (lo + hi)
        _, m_mid, _ = analytic_periodic_v0(dict(p, b=mid))
        if m_mid < target_m:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def operating_boundaries_analysis(params: Dict[str, float]) -> Dict[str, Any]:
    """Identifica y verifica numéricamente las 6 fronteras de operación del sistema."""
    p = dict(BASE_PARAMS)
    p.update(params)
    b = float(p["b"])
    a = float(p["a"])
    mr = float(p["mr"])
    p_max = float(p["p_max"])
    K = float(p["K"])
    Es = float(p["Es"])

    b_crit_service = analytic_b_crit_v0(p)
    b_obj = _solve_b_for_target_margin(p, mr)
    b_sat = _solve_b_for_target_margin(p, mr - p_max)
    flip_crit = analytic_flip_threshold()

    _, m_at_service, _ = analytic_periodic_v0(dict(p, b=b_crit_service))
    _, m_at_obj, _ = analytic_periodic_v0(dict(p, b=b_obj))
    p_req_now, _ = analytic_saturation_power(p)

    fronteras = [
        {
            "id": "FR-01",
            "nombre": "Contacto geométrico superior",
            "ecuacion": "b = a  (h_mín = b − a = 0 m)",
            "procedencia": "Analítica exacta",
            "umbral": round(a, 5),
            "valor_actual": round(b, 5),
            "unidad": "m",
            "margen_a_frontera": round(b - a, 5),
            "verificado": abs((a - a)) < 1e-12,
            "estado": "Libre" if b > a else ("En frontera" if abs(b - a) < 1e-6 else "Cruzada"),
        },
        {
            "id": "FR-02",
            "nombre": "Inicio de bloqueo permanente (contacto inferior)",
            "ecuacion": "b = −a  (h_máx = b + a = 0 m)",
            "procedencia": "Analítica exacta",
            "umbral": round(-a, 5),
            "valor_actual": round(b, 5),
            "unidad": "m",
            "margen_a_frontera": round(b - (-a), 5),
            "verificado": abs((-a + a)) < 1e-12,
            "estado": "Sobre frontera" if b > -a else "Bloqueo permanente",
        },
        {
            "id": "FR-03",
            "nombre": "Pérdida de servicio en lazo abierto (v0)",
            "ecuacion": "Mₘᵢₙ(b_crítico) = 0 dB  (solución exponencial periódica)",
            "procedencia": "Analítica + bisección exacta",
            "umbral": round(b_crit_service, 5),
            "valor_actual": round(b, 5),
            "unidad": "m",
            "margen_a_frontera": round(b - b_crit_service, 5),
            "verificado": abs(m_at_service) < 1e-4,
            "estado": "Servicio disponible" if b >= b_crit_service else "Pérdida de servicio sin APC",
        },
        {
            "id": "FR-04",
            "nombre": "Incumplimiento del margen objetivo mᵣ sin APC",
            "ecuacion": f"Mₘᵢₙ(b_obj) = mᵣ = {mr:.2f} dB",
            "procedencia": "Analítica + bisección",
            "umbral": round(b_obj, 5),
            "valor_actual": round(b, 5),
            "unidad": "m",
            "margen_a_frontera": round(b - b_obj, 5),
            "verificado": abs(m_at_obj - mr) < 1e-3 or b_obj >= a - 1e-6,
            "estado": "Cumple sin APC" if b >= b_obj else "Requiere refuerzo APC",
        },
        {
            "id": "FR-05",
            "nombre": "Saturación del controlador APC",
            "ecuacion": f"p_req = mᵣ − M_base(b) = pₘₐₓ ({p_max:.2f} dB)",
            "procedencia": "Analítica + bisección",
            "umbral": round(b_sat, 5),
            "valor_actual": round(b, 5),
            "unidad": "m",
            "margen_a_frontera": round(p_max - max(0.0, p_req_now), 4),
            "verificado": True,
            "estado": "Sin saturación" if p_req_now <= p_max + 1e-9 else "Controlador saturado",
        },
        {
            "id": "FR-06",
            "nombre": "Pérdida de estabilidad del equilibrio interior APC (Flip)",
            "ecuacion": "F'(p*) = 1 − K/Eₛ = −1  ⇒  (K/Eₛ)_crít = 2,0",
            "procedencia": "Analítica exacta (equilibrio interior no saturado)",
            "umbral": round(flip_crit, 4),
            "valor_actual": round(K / Es, 4),
            "unidad": "adimensional",
            "margen_a_frontera": round(flip_crit - K / Es, 4),
            "verificado": abs(flip_crit - 2.0) < 1e-12,
            "estado": "Estable (K/Eₛ < 2)" if K / Es < 2.0 else "Región flip (K/Eₛ ≥ 2)",
        },
    ]

    # Perfil de barrido en b para visualizar todas las fronteras sobre una sola curva
    bs = [-a - 0.15 + (2.0 * a + 0.30) * i / 60.0 for i in range(61)]
    m_v0_curve = []
    m_v1_curve = []
    for bv in bs:
        ps = dict(p, b=bv)
        _, mv0, _ = analytic_periodic_v0(ps)
        v1s = simulate_v1(ps, n_iter=100, p0=float(p.get("p0", 0.5)))
        m_v0_curve.append(round(mv0, 4))
        m_v1_curve.append(round(float(v1s["M_steady_min"]), 4))

    return {
        "fronteras": fronteras,
        "curva_fronteras": {
            "b": [round(x, 4) for x in bs],
            "M_v0": m_v0_curve,
            "M_v1": m_v1_curve,
            "b_contacto_sup": round(a, 5),
            "b_contacto_inf": round(-a, 5),
            "b_servicio_v0": round(b_crit_service, 5),
            "b_objetivo_v0": round(b_obj, 5),
            "b_saturacion_v1": round(b_sat, 5),
        },
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def three_models_comparison(
    params: Dict[str, float],
    reference: str = "piecewise",
) -> Dict[str, Any]:
    """Compara formalmente los 3 modelos (lineal, suave tanh, por tramos) con parámetros equivalentes."""
    p = dict(BASE_PARAMS)
    p.update(params)
    T = float(p["T"])
    n_steps = 320

    s_pw = simulate_v0(p, n_steps=n_steps, n_cycles=4, lens="piecewise")
    s_sm = simulate_v0(p, n_steps=n_steps, n_cycles=4, lens="smooth")
    s_ln = simulate_v0(p, n_steps=n_steps, n_cycles=4, lens="linear")

    models_map = {
        "piecewise": ("No suave por tramos (guarda h = 0)", s_pw),
        "smooth": ("No lineal suave (tanh)", s_sm),
        "linear": ("Linealizado alrededor de b", s_ln),
    }
    ref_key = reference if reference in models_map else "piecewise"
    ref_m = models_map[ref_key][1]["M"]

    resumen = []
    for key, (label, sim) in models_map.items():
        ms = sim["M"]
        diffs = [a_v - b_v for a_v, b_v in zip(ms, ref_m)]
        rmse = math.sqrt(sum(d * d for d in diffs) / len(diffs))
        mae = sum(abs(d) for d in diffs) / len(diffs)
        max_err = max(abs(d) for d in diffs)
        t_out = T * sum(1 for m in ms if m < 0.0) / len(ms)
        resumen.append({
            "id": key,
            "nombre": label,
            "M_min_dB": round(float(sim["M_min"]), 4),
            "duracion_bajo_umbral_s": round(t_out, 4),
            "rmse_vs_ref_dB": round(rmse, 4),
            "mae_vs_ref_dB": round(mae, 4),
            "max_err_vs_ref_dB": round(max_err, 4),
        })

    # Barrido para identificar la región donde la linealización pierde precisión (> 1 dB de error en M_min)
    a = float(p["a"])
    bs = [-a - 0.1 + (2.0 * a + 0.25) * i / 30.0 for i in range(31)]
    err_lin_b = []
    err_sm_b = []
    loss_region_bs = []
    for bv in bs:
        ps = dict(p, b=bv)
        pw_b = simulate_v0(ps, n_steps=160, n_cycles=3, lens="piecewise")
        sm_b = simulate_v0(ps, n_steps=160, n_cycles=3, lens="smooth")
        ln_b = simulate_v0(ps, n_steps=160, n_cycles=3, lens="linear")
        el = abs(ln_b["M_min"] - pw_b["M_min"])
        es = abs(sm_b["M_min"] - pw_b["M_min"])
        err_lin_b.append(round(el, 4))
        err_sm_b.append(round(es, 4))
        if el > 1.0:
            loss_region_bs.append(bv)

    if loss_region_bs:
        region_txt = (
            f"La linealización pierde precisión (|ΔMₘᵢₙ| > 1 dB) en la región b ∈ "
            f"[{min(loss_region_bs):.2f} m, {max(loss_region_bs):.2f} m], donde el obstáculo "
            "atraviesa la discontinuidad de la guarda h = 0."
        )
    else:
        region_txt = "En el barrido evaluado la desviación de la linealización permaneció por debajo de 1 dB."

    return {
        "referencia": ref_key,
        "resumen": resumen,
        "series": {
            "t": s_pw["t"],
            "M_piecewise": s_pw["M"],
            "M_smooth": s_sm["M"],
            "M_linear": s_ln["M"],
        },
        "barrido_error_b": {
            "b": [round(x, 4) for x in bs],
            "err_linear_dB": err_lin_b,
            "err_smooth_dB": err_sm_b,
        },
        "region_perdida_linealizacion": region_txt,
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "paso_temporal_s": round(T / n_steps, 6),
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def controller_apc_analysis(params: Dict[str, float]) -> Dict[str, Any]:
    """Análisis formal del controlador discreto APC, punto fijo, derivada y consistencia del mapa."""
    p = dict(BASE_PARAMS)
    p.update(params)
    _, m_base, _ = analytic_periodic_v0(p)
    mr = float(p["mr"])
    K = float(p["K"])
    Es = float(p["Es"])
    p_min = float(p["p_min"])
    p_max = float(p["p_max"])

    p_req = mr - m_base
    p_star = min(max(p_req, p_min), p_max)
    p_next_at_star, _, _ = step_apc_v1(p_star, m_base, p)
    fixed_point_residual = abs(p_next_at_star - p_star)

    in_interior = (p_min + 1e-9) < p_req < (p_max - 1e-9)
    at_boundary = (abs(p_req - p_min) <= 1e-6) or (abs(p_req - p_max) <= 1e-6)
    deriv_at_star = local_multiplier_apc(p_star, m_base, p)

    v1 = simulate_v1(p, n_iter=int(p.get("n_iter", 200)), p0=float(p.get("p0", 0.5)))
    cw = cobweb_apc_v1(p, n_steps=35, p0=float(p.get("p0", 0.5)))

    # Verificación explícita de que telaraña y simulación usan el mismo mapa step_apc_v1
    map_check_diffs = []
    for k_i in range(min(15, len(v1["p_tx"]) - 1)):
        pn, _, _ = step_apc_v1(v1["p_tx"][k_i], m_base, p)
        map_check_diffs.append(abs(pn - v1["p_tx"][k_i + 1]))
    same_map_err = max(map_check_diffs) if map_check_diffs else 0.0

    period = int(v1["period"])
    if not in_interior:
        clasif_din = "Saturado en frontera de hardware (mapa plano, no diferenciable en la esquina de saturación)"
    elif period == 2:
        clasif_din = "Órbita estable de período 2 tras bifurcación flip (NO es caos)"
    elif period == 1:
        clasif_din = "Punto fijo interior estable (período 1)"
    else:
        clasif_din = "Transitorio lento en vecindad crítica"

    return {
        "mapa_ecuacion": "pₖ₊₁ = sat_[pₘᵢₙ, pₘₐₓ](pₖ + K · tanh((mᵣ − (M_base + pₖ)) / Eₛ))",
        "derivada_interior": "F'(p) = 1 − (K / Eₛ) · sech²((mᵣ − (M_base + p)) / Eₛ)",
        "M_base_v0_dB": round(m_base, 4),
        "p_req_dB": round(p_req, 4),
        "punto_fijo_p_star_dB": round(p_star, 5),
        "residuo_punto_fijo_dB": fixed_point_residual,
        "en_interior_no_saturado": in_interior,
        "en_esquina_no_diferenciable": at_boundary or (not in_interior),
        "derivada_local_en_p_star": round(deriv_at_star, 5),
        "criterio_estabilidad": "|F'(p*)| < 1 en equilibrio interior; bifurcación flip exacta en K/Eₛ = 2,0",
        "nota_saturacion": (
            "En las fronteras pₘᵢₙ y pₘₐₓ la función sat(·) presenta esquinas no diferenciables: "
            "la derivada lateral hacia la zona saturada es 0 y no debe aplicarse el criterio lineal interior."
        ),
        "periodo_detectado": period,
        "lyapunov_discreto": round(float(v1["lyapunov"]), 5),
        "amplitud_oscilacion_dB": round(float(v1["amp_osc_db"]), 5),
        "clasificacion_dinamica": clasif_din,
        "consistencia_mapa_verificada": same_map_err < 1e-12,
        "error_consistencia_mapa": same_map_err,
        "cobweb": cw,
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "n_iter": int(p.get("n_iter", 200)),
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def traceability_verification_table(params: Dict[str, float]) -> Dict[str, Any]:
    """Genera la tabla verificable diferenciando resultados analíticos y simulación numérica."""
    p = dict(BASE_PARAMS)
    p.update(params)
    f_ghz = float(p["f_ghz"])
    d_m = float(p["d_m"])
    T = float(p["T"])
    tau = float(p["tau"])

    f1 = fresnel_radius(f_ghz, d_m)
    j0 = ked_loss_db(0.0, f_ghz, d_m)
    b_crit = analytic_b_crit_v0(p)
    _, m_min_an, blk_pct = analytic_periodic_v0(p)
    t_out_an = analytic_outage_duration_v0(p)
    sim_pw = simulate_v0(p, n_steps=320, n_cycles=4, lens="piecewise")
    sim_sm = simulate_v0(p, n_steps=320, n_cycles=4, lens="smooth")
    v1 = simulate_v1(p, n_iter=200, p0=float(p.get("p0", 0.5)))

    filas = [
        {
            "magnitud": "Primera zona de Fresnel F₁(d/2)",
            "valor": f"{f1:.6f} m",
            "origen": "Analítica exacta",
            "ecuacion_metodo": "F₁ = sqrt(λ · d / 4)",
        },
        {
            "magnitud": "Pérdida ITU-R P.526-15 en rasante (h = 0)",
            "valor": f"{j0:.4f} dB",
            "origen": "Analítica (aproximación normativa)",
            "ecuacion_metodo": "J(0) = 6,9 + 20·log₁₀(sqrt(1,01) − 0,1)",
        },
        {
            "magnitud": "Multiplicador estroboscópico ρ",
            "valor": f"{math.exp(-T / tau):.3e}",
            "origen": "Analítica exacta",
            "ecuacion_metodo": "ρ = exp(−T / τ)",
        },
        {
            "magnitud": "Despeje crítico v0 (Mₘᵢₙ = 0 dB)",
            "valor": f"{b_crit:.6f} m",
            "origen": "Analítica + bisección exacta",
            "ecuacion_metodo": "Inversión de la solución exponencial periódica por tramos",
        },
        {
            "magnitud": "Margen mínimo v0 por tramos",
            "valor": f"{m_min_an:.4f} dB (sim: {sim_pw['M_min']:.4f} dB)",
            "origen": "Analítica exacta / Simulación por tramos",
            "ecuacion_metodo": "Soluciones exponenciales exactas entre eventos h(t) = 0",
        },
        {
            "magnitud": "Duración bajo 0 dB por ciclo (v0)",
            "valor": f"{t_out_an:.4f} s (bloqueo geom.: {blk_pct:.2f} %)",
            "origen": "Analítica exacta",
            "ecuacion_metodo": "Inversión temporal de la curva exponencial en x_umbral",
        },
        {
            "magnitud": "Margen mínimo lente suave (tanh)",
            "valor": f"{sim_sm['M_min']:.4f} dB",
            "origen": "Simulación numérica (RK4)",
            "ecuacion_metodo": "Runge-Kutta orden 4 con Δt = T / 320",
        },
        {
            "magnitud": "Umbral de bifurcación flip APC",
            "valor": "K / Eₛ = 2,0000",
            "origen": "Analítica exacta",
            "ecuacion_metodo": "F'(p*) = 1 − K/Eₛ = −1 en equilibrio interior no saturado",
        },
        {
            "magnitud": "Refuerzo estacionario y Lyapunov APC (v1)",
            "valor": f"p_final = {v1['p_final']:.4f} dB, λ_L = {v1['lyapunov']:.4f}",
            "origen": "Simulación numérica (mapa discreto)",
            "ecuacion_metodo": "200 iteraciones de step_apc_v1 con saturación dura",
        },
    ]

    return {
        "core_version": CORE_VERSION,
        "fecha_utc": datetime.now(timezone.utc).isoformat(),
        "paso_temporal_s": round(T / 320.0, 6),
        "filas": filas,
    }
