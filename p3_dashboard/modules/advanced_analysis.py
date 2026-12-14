# p3_dashboard/modules/advanced_analysis.py · Analisis no lineal avanzado, Atlas y Design Advisor
import math
from typing import Dict, Any, List
from p1_modelo.models.v0 import (
    simulate_v0,
    analytic_periodic_v0,
    analytic_b_crit_v0,
    stroboscopic_return_map_v0,
    stroboscopic_multiplier,
)
from p1_modelo.models.v1 import simulate_v1, cobweb_apc_v1, local_multiplier_apc
from p1_modelo.models.lit_itur_p526 import simulate_itur, fresnel_radius, ked_loss_db

def three_lenses_v0(p: Dict[str, float], n_steps: int = 320) -> Dict[str, Any]:
    """Ejecuta los 3 lentes del modelo semilla v0 (lineal, suave tanh, por tramos con guarda)."""
    pw = simulate_v0(p, n_steps=n_steps, n_cycles=3, lens="piecewise")
    sm = simulate_v0(p, n_steps=n_steps, n_cycles=3, lens="smooth")
    ln = simulate_v0(p, n_steps=n_steps, n_cycles=3, lens="linear")
    it = simulate_itur(p, n_steps=n_steps)
    return {
        "piecewise": pw,
        "smooth": sm,
        "linear": ln,
        "itur": it,
    }

def continuation_sweep_b(p: Dict[str, float], n_pts: int = 93) -> Dict[str, Any]:
    """Barrido de ida y vuelta en b in [-1.15, 1.15] (Atlas A1 suave y A2 no suave)."""
    bs = [-1.15 + 2.30 * i / (n_pts - 1) for i in range(n_pts)]
    pw_fwd, pw_rev, pw_outage = [], [], []
    sm_fwd, sm_rev = [], []

    x_f = 0.01
    for bv in bs:
        res = simulate_v0(dict(p, b=bv), n_steps=160, n_cycles=3, lens="piecewise", x0=x_f)
        pw_fwd.append(res["M_min"])
        pw_outage.append(res["outage_pct"])
        x_f = res["x"][-1]

    x_r = 1.0
    for bv in reversed(bs):
        res = simulate_v0(dict(p, b=bv), n_steps=160, n_cycles=3, lens="piecewise", x0=x_r)
        pw_rev.append(res["M_min"])
        x_r = res["x"][-1]
    pw_rev.reverse()

    # Lente suave (cada 2 puntos para velocidad interactiva)
    bs_sm = bs[::2]
    xs_f = 0.01
    for bv in bs_sm:
        res = simulate_v0(dict(p, b=bv), n_steps=120, n_cycles=3, lens="smooth", x0=xs_f)
        sm_fwd.append(res["M_min"])
        xs_f = res["x"][-1]
    xs_r = 1.0
    for bv in reversed(bs_sm):
        res = simulate_v0(dict(p, b=bv), n_steps=120, n_cycles=3, lens="smooth", x0=xs_r)
        sm_rev.append(res["M_min"])
        xs_r = res["x"][-1]
    sm_rev.reverse()

    max_hyst_pw = max(abs(a - b) for a, b in zip(pw_fwd, pw_rev))
    max_hyst_sm = max(abs(a - b) for a, b in zip(sm_fwd, sm_rev))
    return {
        "b": bs,
        "pw_fwd": pw_fwd,
        "pw_rev": pw_rev,
        "pw_outage_pct": pw_outage,
        "b_smooth": bs_sm,
        "sm_fwd": sm_fwd,
        "sm_rev": sm_rev,
        "max_hysteresis_pw_dB": max_hyst_pw,
        "max_hysteresis_sm_dB": max_hyst_sm,
        "a": p.get("a", 0.60),
        "b_crit": analytic_b_crit_v0(p, 0.0),
    }

def bifurcation_flip_sweep(p: Dict[str, float], n_pts: int = 81) -> Dict[str, Any]:
    """Diagrama de bifurcacion flip de v1 barriendo ratio K/Es in [0.4, 3.2]."""
    Es = p.get("Es", 2.0)
    ratios = [0.4 + 2.8 * i / (n_pts - 1) for i in range(n_pts)]
    p_upper, p_lower, m_min_arr, lyap_arr, periods = [], [], [], [], []
    for ratio in ratios:
        res = simulate_v1(dict(p, K=ratio * Es), n_iter=180, p0=0.5)
        p_upper.append(res["p_tail_max"])
        p_lower.append(res["p_tail_min"])
        m_min_arr.append(res["M_steady_min"])
        lyap_arr.append(res["lyapunov"])
        periods.append(res["period"])
    return {
        "ratio": ratios,
        "p_upper": p_upper,
        "p_lower": p_lower,
        "M_steady_min": m_min_arr,
        "lyapunov": lyap_arr,
        "periods": periods,
        "flip_crit": 2.0,
        "p_max": p.get("p_max", 12.0),
    }

def codim2_maps(p: Dict[str, float], nb: int = 41, ny: int = 29) -> Dict[str, Any]:
    """Mapas codimension 2: (1) plano (b, a) de v0 con M_min, regimen y p_req; (2) plano (b, K/Es) de v1."""
    bs = [-1.0 + 2.0 * i / (nb - 1) for i in range(nb)]
    a_vals = [0.05 + 0.85 * j / (ny - 1) for j in range(ny)]
    ratios = [0.5 + 2.5 * j / (ny - 1) for j in range(ny)]
    mr = p.get("mr", 3.0)
    Es = p.get("Es", 2.0)
    p_max = p.get("p_max", 12.0)

    # Plano (b, a): z_Mmin[j][i], z_regime[j][i], z_preq[j][i]
    z_mmin, z_reg_v0, z_preq = [], [], []
    for av in a_vals:
        row_m, row_r, row_p = [], [], []
        for bv in bs:
            _, m_min, _ = analytic_periodic_v0(dict(p, b=bv, a=av))
            row_m.append(round(m_min, 4))
            reg = 2 if bv >= av else (0 if bv <= -av else 1)
            row_r.append(reg)
            row_p.append(round(max(0.0, mr - m_min), 4))
        z_mmin.append(row_m)
        z_reg_v0.append(row_r)
        z_preq.append(row_p)

    # Plano (b, K/Es) para v1: precalcula M_base(b) una sola vez por columna (20x mas rapido, identico matematicamente)
    m_base_by_b = [analytic_periodic_v0(dict(p, b=bv))[1] for bv in bs]
    z_reg_v1 = []
    p_min = p.get("p_min", 0.0)
    for rv in ratios:
        K_val = rv * Es
        row_v1 = []
        for idx_b, bv in enumerate(bs):
            M_base = m_base_by_b[idx_b]
            p_req = mr - M_base
            pk = min(max(0.5, p_min), p_max)
            tail = []
            for it in range(75):
                ek = mr - (M_base + pk)
                pk = min(max(pk + K_val * math.tanh(ek / Es), p_min), p_max)
                if it >= 55:
                    tail.append(pk)
            amp = max(tail) - min(tail)
            m_steady_min = M_base + min(tail)
            sat_up = p_req > p_max + 1e-9
            sat_lo = p_req < p_min - 1e-9
            flip = (not sat_up) and (not sat_lo) and (rv > 2.0) and (amp > 1e-4)
            if sat_up and m_steady_min < 0.0:
                code = 0
            elif sat_up:
                code = 1
            elif flip:
                code = 2
            elif M_base >= mr:
                code = 4
            else:
                code = 3
            row_v1.append(code)
        z_reg_v1.append(row_v1)

    return {
        "b": bs,
        "a": a_vals,
        "ratio": ratios,
        "z_Mmin_ba": z_mmin,
        "z_regime_ba": z_reg_v0,
        "z_preq_ba": z_preq,
        "z_regime_v1": z_reg_v1,
        "p_max": p_max,
    }

def sensitivity_analysis(p: Dict[str, float]) -> Dict[str, Any]:
    """Sensibilidad local (+-15%) sobre parametros clave de v0/v1 y sensibilidad Fresnel a f y d."""
    base_v1 = simulate_v1(p, n_iter=160, p0=0.5)
    base_m = base_v1["M_steady_min"]
    keys = ["b", "a", "T", "tau", "DeltaL", "K", "Es", "p_max"]
    sens = []
    for k in keys:
        v0_val = float(p.get(k, 1.0))
        delta = 0.15 * abs(v0_val) if abs(v0_val) > 1e-6 else 0.05
        m_hi = simulate_v1(dict(p, **{k: v0_val + delta}), n_iter=160, p0=0.5)["M_steady_min"]
        m_lo = simulate_v1(dict(p, **{k: max(1e-3, v0_val - delta) if k not in ("b",) else v0_val - delta}), n_iter=160, p0=0.5)["M_steady_min"]
        sens.append({
            "param": k,
            "base": v0_val,
            "M_low": round(m_lo, 4),
            "M_high": round(m_hi, 4),
            "span_dB": round(abs(m_hi - m_lo), 4),
        })
    sens.sort(key=lambda r: r["span_dB"], reverse=True)

    # Sensibilidad Fresnel a frecuencia y distancia
    freqs = [6.0, 11.0, 18.0, 26.0, 38.0, 60.0]
    dists = [100.0, 200.0, 500.0, 1000.0, 2000.0]
    f_curve = [{"f_ghz": f, "F1_m": round(fresnel_radius(f, p.get("d_m", 200.0)), 4), "c60_m": round(0.6 * fresnel_radius(f, p.get("d_m", 200.0)), 4)} for f in freqs]
    d_curve = [{"d_m": d, "F1_m": round(fresnel_radius(p.get("f_ghz", 26.0), d), 4), "c60_m": round(0.6 * fresnel_radius(p.get("f_ghz", 26.0), d), 4)} for d in dists]
    return {"base_M_steady_min": base_m, "tornado": sens, "fresnel_vs_f": f_curve, "fresnel_vs_d": d_curve}

def design_advisor(constraints: Dict[str, Any], base_params: Dict[str, float]) -> Dict[str, Any]:
    """HORIZON Design Advisor: diseno inverso, frontera de factibilidad y frente de Pareto.
    El costo por metro es opcional y aportado por el usuario (nunca inventado).
    """
    m_min_req = float(constraints.get("M_min_req", 0.0))
    mr_target = float(constraints.get("mr_target", 3.0))
    p_max_avail = float(constraints.get("p_max_avail", 8.0))
    max_osc_db = float(constraints.get("max_osc_db", 0.05))
    max_outage_s = float(constraints.get("max_outage_s", 0.0))
    b_current = float(base_params.get("b", 0.25))
    a_val = float(base_params.get("a", 0.60))
    cost_per_m = constraints.get("cost_per_m", None)
    if cost_per_m is not None and str(cost_per_m).strip() != "":
        cost_per_m = float(cost_per_m)
    else:
        cost_per_m = None

    b_crit_v0 = analytic_b_crit_v0(base_params, m_min_req)
    b_crit_mr = analytic_b_crit_v0(base_params, mr_target)
    f1 = fresnel_radius(base_params.get("f_ghz", 26.0), base_params.get("d_m", 200.0))
    b_ref_fresnel = a_val + 0.6 * f1

    # Evaluar 4 alternativas claras + frente de Pareto en (b, p_max)
    alternatives = []

    # Alt 1: Conservar geometria actual (solo filtro v0, sin APC)
    sim_v0_cur = simulate_v0(base_params, n_steps=400, n_cycles=3, lens="piecewise")
    alt1_ok = (sim_v0_cur["M_min"] >= m_min_req) and (sim_v0_cur["outage_duration_s"] <= max_outage_s + 1e-6)
    alternatives.append({
        "id": "conservar_v0",
        "estrategia": "Conservar geometria actual (solo filtro v0)",
        "factible": alt1_ok,
        "b_m": round(b_current, 4),
        "delta_h_vs_actual_cm": 0.0,
        "p_boost_dB": 0.0,
        "K_Es": 0.0,
        "M_min_dB": round(sim_v0_cur["M_min"], 4),
        "osc_dB": 0.0,
        "costo_estimado": 0.0 if cost_per_m is not None else "No declarado por usuario",
        "nota": "Cumple sin obra civil ni APC." if alt1_ok else f"Insuficiente: M_min = {sim_v0_cur['M_min']:.2f} dB < {m_min_req:.2f} dB.",
    })

    # Alt 2: Modificar altura del mastil (sin APC) para cumplir mr_target en v0
    b_needed = max(b_current, b_crit_mr) if not math.isnan(b_crit_mr) else float("nan")
    alt2_ok = not math.isnan(b_needed) and b_needed <= 1.15
    dh_cm = (b_needed - b_current) * 100.0 if alt2_ok else 0.0
    alternatives.append({
        "id": "modificar_altura",
        "estrategia": "Modificar altura de mastil (solo filtro v0)",
        "factible": alt2_ok,
        "b_m": round(b_needed, 4) if alt2_ok else None,
        "delta_h_vs_actual_cm": round(dh_cm, 2) if alt2_ok else None,
        "p_boost_dB": 0.0,
        "K_Es": 0.0,
        "M_min_dB": round(mr_target, 4) if alt2_ok else None,
        "osc_dB": 0.0,
        "costo_estimado": round((dh_cm / 100.0) * cost_per_m, 2) if (alt2_ok and cost_per_m is not None) else "No declarado por usuario",
        "nota": (
            f"Requiere elevar {dh_cm:.1f} cm respecto a b actual (aun ahorra {(b_ref_fresnel - b_needed)*100:.1f} cm frente al criterio estatico 0.6*F1)."
            if alt2_ok else "No factible dentro del rango de despeje modelado."
        ),
    })

    # Alt 3: Conservar geometria + Ajustar APC estable (K/Es = 1.4 < 2.0) con p_max disponible
    p_apc = dict(base_params, mr=mr_target, Es=2.0, K=2.8, p_max=p_max_avail, p_min=0.0)
    sim_apc = simulate_v1(p_apc, n_iter=200, p0=0.5)
    alt3_ok = (
        (sim_apc["M_steady_min"] >= m_min_req)
        and (sim_apc["amp_osc_db"] <= max_osc_db)
        and (not sim_apc["flip_active"])
    )
    alternatives.append({
        "id": "ajustar_apc",
        "estrategia": "Conservar geometria + Ajustar APC (K/Es = 1.40)",
        "factible": alt3_ok,
        "b_m": round(b_current, 4),
        "delta_h_vs_actual_cm": 0.0,
        "p_boost_dB": round(sim_apc["p_final"], 3),
        "K_Es": 1.40,
        "M_min_dB": round(sim_apc["M_steady_min"], 4),
        "osc_dB": round(sim_apc["amp_osc_db"], 5),
        "costo_estimado": 0.0 if cost_per_m is not None else "No declarado por usuario",
        "nota": (
            f"Factible con refuerzo p* = {sim_apc['p_final']:.2f} dB (sin obra civil, regimen: {sim_apc['regime_code']})."
            if alt3_ok else f"No factible con p_max = {p_max_avail:.1f} dB (deficit objetivo = {sim_apc['deficit_target_db']:.2f} dB, M_min = {sim_apc['M_steady_min']:.2f} dB)."
        ),
    })

    # Alt 4: Aumentar refuerzo disponible p_max (hasta 18 dB) manteniendo b_current
    p_req_cur = max(0.0, mr_target - sim_v0_cur["M_min"])
    alt4_ok = p_req_cur <= 18.0
    alternatives.append({
        "id": "aumentar_pmax",
        "estrategia": "Conservar geometria + Ampliar techo p_max del amplificador",
        "factible": alt4_ok,
        "b_m": round(b_current, 4),
        "delta_h_vs_actual_cm": 0.0,
        "p_boost_dB": round(p_req_cur, 3),
        "K_Es": 1.40,
        "M_min_dB": round(mr_target, 4) if alt4_ok else None,
        "osc_dB": 0.0,
        "costo_estimado": "Depende del hardware PA (no inventado)",
        "nota": (
            f"Requiere p_max >= {p_req_cur:.2f} dB para sostener mr = {mr_target:.1f} dB sin subir mastil."
            if alt4_ok else f"Excede techo fisico modelado (p_req = {p_req_cur:.2f} dB > 18 dB)."
        ),
    })

    # Frente de Pareto: barrido de b in [-0.20, a_val] calculando p_req minima para sostener mr_target
    pareto = []
    n_p = 35
    for i in range(n_p):
        bv = -0.20 + (a_val + 0.20) * i / (n_p - 1)
        _, m0_b, _ = analytic_periodic_v0(dict(base_params, b=bv))
        preq_b = max(0.0, mr_target - m0_b)
        feasible_b = preq_b <= p_max_avail
        pareto.append({
            "b_m": round(bv, 4),
            "p_req_dB": round(preq_b, 4),
            "M_v0_dB": round(m0_b, 4),
            "feasible": feasible_b,
            "saving_vs_a_cm": round((a_val - bv) * 100.0, 2),
        })

    any_feasible = any(alt["factible"] for alt in alternatives)
    recommended = next((alt["id"] for alt in alternatives if alt["factible"]), None)

    return {
        "any_feasible": any_feasible,
        "recommended_id": recommended,
        "aviso_metodologico": "Todas las recomendaciones son decisiones condicionadas al modelo HORIZON y sus supuestos declarados; no constituyen garantia de disponibilidad real en campo.",
        "referencias_altura": {
            "b_actual_m": round(b_current, 4),
            "frontera_contacto_a_m": round(a_val, 4),
            "b_crit_v0_m": round(b_crit_v0, 6) if not math.isnan(b_crit_v0) else None,
            "criterio_estatico_06F1_plus_a_m": round(b_ref_fresnel, 4),
            "F1_m": round(f1, 4),
        },
        "alternatives": alternatives,
        "pareto": pareto,
    }
