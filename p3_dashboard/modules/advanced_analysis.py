# p3_dashboard/modules/advanced_analysis.py · Analisis no lineal avanzado, Atlas y Design Advisor
import math
from typing import Dict, Any, List
from p1_modelo.models.v0 import (
    simulate_v0,
    analytic_periodic_v0,
    analytic_b_crit_v0,
    analytic_outage_duration_v0,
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

    # Plano (b, a): z_Mmin[j][i], z_regime[j][i], z_preq[j][i], z_outage[j][i]
    z_mmin, z_reg_v0, z_preq, z_outage = [], [], [], []
    for av in a_vals:
        row_m, row_r, row_p, row_o = [], [], [], []
        for bv in bs:
            p_ba = dict(p, b=bv, a=av)
            _, m_min, _ = analytic_periodic_v0(p_ba)
            row_m.append(round(m_min, 4))
            reg = 2 if bv >= av else (0 if bv <= -av else 1)
            row_r.append(reg)
            row_p.append(round(max(0.0, mr - m_min), 4))
            row_o.append(round(analytic_outage_duration_v0(p_ba), 4))
        z_mmin.append(row_m)
        z_reg_v0.append(row_r)
        z_preq.append(row_p)
        z_outage.append(row_o)

    # Plano (b, K/Es) para v1: precalcula M_base(b) una sola vez por columna (20x mas rapido, identico matematicamente)
    m_base_by_b = [analytic_periodic_v0(dict(p, b=bv))[1] for bv in bs]
    z_reg_v1, z_msteady_v1, z_amp_v1 = [], [], []
    p_min = p.get("p_min", 0.0)
    for rv in ratios:
        K_val = rv * Es
        row_v1, row_ms, row_amp = [], [], []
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
            row_ms.append(round(m_steady_min, 4))
            row_amp.append(round(amp, 4))
        z_reg_v1.append(row_v1)
        z_msteady_v1.append(row_ms)
        z_amp_v1.append(row_amp)

    return {
        "b": bs,
        "a": a_vals,
        "ratio": ratios,
        "z_Mmin_ba": z_mmin,
        "z_regime_ba": z_reg_v0,
        "z_preq_ba": z_preq,
        "z_outage_ba": z_outage,
        "z_regime_v1": z_reg_v1,
        "z_Msteady_v1": z_msteady_v1,
        "z_amp_v1": z_amp_v1,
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

def _structural_height_delta(delta_b_cm: float, mode: str, d_m: float, s_obs_m: float) -> float | None:
    """Convierte incremento de despeje Δb [cm] a incremento estructural de altura Δh [cm] (LoS recta)."""
    if mode == "despeje":
        return None
    if mode == "ambas":
        return round(delta_b_cm, 2)
    if mode == "tx":
        return round(delta_b_cm * d_m / max(d_m - s_obs_m, 1e-6), 2)
    if mode == "rx":
        return round(delta_b_cm * d_m / max(s_obs_m, 1e-6), 2)
    return None


def pareto_front(candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Filtra el conjunto de candidatos dejando únicamente soluciones no dominadas en (delta_despeje_cm, p_req_dB)."""
    # Entre puntos con p_req == 0, conservar solo el menor delta_despeje_cm
    zero_p = [c for c in candidates if c["p_req_dB"] <= 1e-9]
    pos_p = [c for c in candidates if c["p_req_dB"] > 1e-9]
    pool = list(pos_p)
    if zero_p:
        pool.append(min(zero_p, key=lambda c: c["delta_despeje_cm"]))

    nd: List[Dict[str, Any]] = []
    for c in pool:
        dominated = False
        for o in pool:
            if o is c:
                continue
            if (
                o["delta_despeje_cm"] <= c["delta_despeje_cm"] + 1e-9
                and o["p_req_dB"] <= c["p_req_dB"] + 1e-9
                and (
                    o["delta_despeje_cm"] < c["delta_despeje_cm"] - 1e-9
                    or o["p_req_dB"] < c["p_req_dB"] - 1e-9
                )
            ):
                dominated = True
                break
        if not dominated:
            nd.append(c)
    nd.sort(key=lambda c: (c["delta_despeje_cm"], c["p_req_dB"]))
    return nd


def design_advisor(constraints: Dict[str, Any], base_params: Dict[str, float]) -> Dict[str, Any]:
    """HORIZON Design Advisor: diseño inverso sin redundancias, conversión estructural explícita y Pareto no dominado."""
    m_min_req = float(constraints.get("M_min_req", 0.0))
    mr_target = float(constraints.get("mr_target", 3.0))
    p_max_avail = float(constraints.get("p_max_avail", 8.0))
    max_osc_db = float(constraints.get("max_osc_db", 0.05))
    max_outage_s = float(constraints.get("max_outage_s", 0.0))
    geometry_mode = str(constraints.get("geometry_mode", "despeje") or "despeje")
    d_m = float(base_params.get("d_m", 200.0))
    s_obs_raw = constraints.get("s_obs_m", None)
    s_obs_m = float(s_obs_raw) if s_obs_raw is not None and str(s_obs_raw).strip() != "" else d_m * 0.5

    b_current = float(base_params.get("b", 0.25))
    a_val = float(base_params.get("a", 0.60))
    K_cur = float(base_params.get("K", 3.0))
    Es_cur = float(base_params.get("Es", 2.0))

    cost_per_m = constraints.get("cost_per_m", None)
    if cost_per_m is not None and str(cost_per_m).strip() != "":
        cost_per_m = float(cost_per_m)
    else:
        cost_per_m = None

    b_crit_v0 = analytic_b_crit_v0(base_params, m_min_req)
    b_crit_mr = analytic_b_crit_v0(base_params, mr_target)
    f1 = fresnel_radius(base_params.get("f_ghz", 26.0), d_m)
    b_ref_fresnel = a_val + 0.6 * f1

    sim_v0_cur = simulate_v0(base_params, n_steps=400, n_cycles=3, lens="piecewise")
    m_sin_apc = sim_v0_cur["M_min"]
    p_req_cur = max(0.0, mr_target - m_sin_apc)

    def _calc_cost(delta_h_cm: float | None, delta_b_cm: float) -> float | None:
        if cost_per_m is None:
            return None
        ref_cm = delta_h_cm if delta_h_cm is not None else delta_b_cm
        return round((ref_cm / 100.0) * cost_per_m, 2)

    alternatives: List[Dict[str, Any]] = []

    # A: Conservar geometría sin APC
    alt_a_ok = (m_sin_apc >= m_min_req) and (sim_v0_cur["outage_duration_s"] <= max_outage_s + 1e-6)
    alternatives.append({
        "id": "A_conservar_sin_apc",
        "estrategia": "Conservar geometría sin APC",
        "factible": alt_a_ok,
        "b_m": round(b_current, 4),
        "delta_despeje_cm": 0.0,
        "delta_altura_cm": _structural_height_delta(0.0, geometry_mode, d_m, s_obs_m),
        "delta_h_vs_actual_cm": 0.0,
        "p_req_dB": 0.0,
        "p_applied_dB": 0.0,
        "p_boost_dB": 0.0,
        "p_max_avail_dB": round(p_max_avail, 2),
        "K_Es": 0.0,
        "M_sin_apc_dB": round(m_sin_apc, 4),
        "M_final_dB": round(m_sin_apc, 4),
        "M_min_dB": round(m_sin_apc, 4),
        "osc_dB": 0.0,
        "estable": True,
        "estado_operativo": "Servicio disponible sin refuerzo" if m_sin_apc >= mr_target else ("Servicio disponible bajo objetivo" if m_sin_apc >= 0.0 else "Pérdida de servicio"),
        "costo_estimado": 0.0 if cost_per_m is not None else None,
        "nota": "Cumple el umbral mínimo sin refuerzo." if alt_a_ok else f"Mₘᵢₙ = {m_sin_apc:.2f} dB < {m_min_req:.2f} dB.",
    })

    # B: Conservar geometría con APC (K y Es actuales, p_max disponible)
    p_apc = dict(base_params, mr=mr_target, K=K_cur, Es=Es_cur, p_max=p_max_avail, p_min=0.0)
    sim_b = simulate_v1(p_apc, n_iter=200, p0=0.5)
    b_stable = (sim_b["amp_osc_db"] <= max_osc_db) and (not sim_b["flip_active"])
    alt_b_ok = (sim_b["M_steady_min"] >= m_min_req) and b_stable and (sim_b["target_met"])
    alternatives.append({
        "id": "B_conservar_con_apc",
        "estrategia": "Conservar geometría con APC",
        "factible": alt_b_ok,
        "b_m": round(b_current, 4),
        "delta_despeje_cm": 0.0,
        "delta_altura_cm": _structural_height_delta(0.0, geometry_mode, d_m, s_obs_m),
        "delta_h_vs_actual_cm": 0.0,
        "p_req_dB": round(p_req_cur, 3),
        "p_applied_dB": round(sim_b["p_final"], 3),
        "p_boost_dB": round(sim_b["p_final"], 3),
        "p_max_avail_dB": round(p_max_avail, 2),
        "K_Es": round(K_cur / Es_cur, 2),
        "M_sin_apc_dB": round(m_sin_apc, 4),
        "M_final_dB": round(sim_b["M_steady_min"], 4),
        "M_min_dB": round(sim_b["M_steady_min"], 4),
        "osc_dB": round(sim_b["amp_osc_db"], 5),
        "estable": b_stable,
        "estado_operativo": sim_b["estado_operativo"],
        "costo_estimado": 0.0 if cost_per_m is not None else None,
        "nota": (
            f"Alcanza mᵣ = {mr_target:.1f} dB con p = {sim_b['p_final']:.2f} dB."
            if alt_b_ok
            else f"{sim_b['estado_operativo']} (p req. = {p_req_cur:.2f} dB, pₘₐₓ = {p_max_avail:.1f} dB)."
        ),
    })

    # C: Aumentar despeje medio sin APC (solo si b_crit(mr) > b_current)
    b_needed = max(b_current, b_crit_mr) if not math.isnan(b_crit_mr) else float("nan")
    db_c_cm = (b_needed - b_current) * 100.0 if not math.isnan(b_needed) else 0.0
    if not math.isnan(b_needed) and db_c_cm > 1e-3 and b_needed <= 1.15:
        dh_c = _structural_height_delta(db_c_cm, geometry_mode, d_m, s_obs_m)
        alternatives.append({
            "id": "C_aumentar_despeje",
            "estrategia": "Aumentar despeje medio (sin APC)",
            "factible": True,
            "b_m": round(b_needed, 4),
            "delta_despeje_cm": round(db_c_cm, 2),
            "delta_altura_cm": dh_c,
            "delta_h_vs_actual_cm": dh_c if dh_c is not None else round(db_c_cm, 2),
            "p_req_dB": 0.0,
            "p_applied_dB": 0.0,
            "p_boost_dB": 0.0,
            "p_max_avail_dB": round(p_max_avail, 2),
            "K_Es": 0.0,
            "M_sin_apc_dB": round(mr_target, 4),
            "M_final_dB": round(mr_target, 4),
            "M_min_dB": round(mr_target, 4),
            "osc_dB": 0.0,
            "estable": True,
            "estado_operativo": "Servicio disponible sin refuerzo",
            "costo_estimado": _calc_cost(dh_c, db_c_cm),
            "nota": f"Requiere Δb = +{db_c_cm:.1f} cm" + (f" (Δh = +{dh_c:.1f} cm en modo {geometry_mode})." if dh_c is not None else " (sin conversión estructural)."),
        })

    # D: Ampliar p_max — SOLO si B falla por p_req > p_max_avail y p_req <= 18
    if (not alt_b_ok) and (p_req_cur > p_max_avail + 1e-6) and (p_req_cur <= 18.0):
        alternatives.append({
            "id": "D_ampliar_pmax",
            "estrategia": "Ampliar pₘₐₓ del transmisor",
            "factible": True,
            "b_m": round(b_current, 4),
            "delta_despeje_cm": 0.0,
            "delta_altura_cm": _structural_height_delta(0.0, geometry_mode, d_m, s_obs_m),
            "delta_h_vs_actual_cm": 0.0,
            "p_req_dB": round(p_req_cur, 3),
            "p_applied_dB": round(p_req_cur, 3),
            "p_boost_dB": round(p_req_cur, 3),
            "p_max_avail_dB": round(p_max_avail, 2),
            "K_Es": round(min(K_cur / Es_cur, 1.40), 2),
            "M_sin_apc_dB": round(m_sin_apc, 4),
            "M_final_dB": round(mr_target, 4),
            "M_min_dB": round(mr_target, 4),
            "osc_dB": 0.0,
            "estable": True,
            "estado_operativo": "Margen objetivo alcanzado mediante APC",
            "costo_estimado": "Sin estimar" if cost_per_m is not None else None,
            "nota": f"Requiere elevar pₘₐₓ al menos a {p_req_cur:.2f} dB (actual: {p_max_avail:.1f} dB).",
        })

    # E: Combinado (despeje mínimo Δb tal que p_req(b + Δb) <= p_max_avail) — SOLO si B falla
    if (not alt_b_ok) and (p_req_cur > p_max_avail + 1e-6):
        b_comb = analytic_b_crit_v0(base_params, mr_target - p_max_avail)
        if not math.isnan(b_comb) and b_comb > b_current + 1e-4 and b_comb <= 1.15:
            db_e_cm = (b_comb - b_current) * 100.0
            dh_e = _structural_height_delta(db_e_cm, geometry_mode, d_m, s_obs_m)
            _, m_v0_e, _ = analytic_periodic_v0(dict(base_params, b=b_comb))
            p_req_e = max(0.0, mr_target - m_v0_e)
            alternatives.append({
                "id": "E_combinado",
                "estrategia": "Combinado (despeje mínimo + APC)",
                "factible": True,
                "b_m": round(b_comb, 4),
                "delta_despeje_cm": round(db_e_cm, 2),
                "delta_altura_cm": dh_e,
                "delta_h_vs_actual_cm": dh_e if dh_e is not None else round(db_e_cm, 2),
                "p_req_dB": round(p_req_e, 3),
                "p_applied_dB": round(min(p_req_e, p_max_avail), 3),
                "p_boost_dB": round(min(p_req_e, p_max_avail), 3),
                "p_max_avail_dB": round(p_max_avail, 2),
                "K_Es": 1.40,
                "M_sin_apc_dB": round(m_v0_e, 4),
                "M_final_dB": round(mr_target, 4),
                "M_min_dB": round(mr_target, 4),
                "osc_dB": 0.0,
                "estable": True,
                "estado_operativo": "Margen objetivo alcanzado mediante APC",
                "costo_estimado": _calc_cost(dh_e, db_e_cm),
                "nota": f"Reduce el ajuste de despeje a Δb = +{db_e_cm:.1f} cm usando p = {p_req_e:.2f} dB ≤ pₘₐₓ.",
            })

    # Frente de Pareto no dominado en (delta_despeje_cm, p_req_dB)
    raw_pareto: List[Dict[str, Any]] = []
    b_max_sweep = max(a_val, b_current) + 0.05
    n_p = 45
    for i in range(n_p):
        bv = b_current + (b_max_sweep - b_current) * i / (n_p - 1)
        _, m0_b, _ = analytic_periodic_v0(dict(base_params, b=bv))
        preq_b = max(0.0, mr_target - m0_b)
        raw_pareto.append({
            "b_m": round(bv, 4),
            "delta_despeje_cm": round((bv - b_current) * 100.0, 2),
            "p_req_dB": round(preq_b, 4),
            "M_v0_dB": round(m0_b, 4),
            "feasible": preq_b <= p_max_avail + 1e-9,
            "saving_vs_a_cm": round((a_val - bv) * 100.0, 2),
        })
    nd_pareto = pareto_front(raw_pareto)

    any_feasible = any(alt["factible"] for alt in alternatives)
    recommended = next((alt["id"] for alt in alternatives if alt["factible"]), None)

    return {
        "any_feasible": any_feasible,
        "recommended_id": recommended,
        "mensaje_estado": (
            "Configuraciones factibles calculadas bajo los supuestos declarados."
            if any_feasible
            else "Ninguna configuración cumple las restricciones"
        ),
        "geometry_mode": geometry_mode,
        "s_obs_m": round(s_obs_m, 2),
        "aviso_metodologico": "Todas las recomendaciones son decisiones condicionadas al modelo HORIZON y sus supuestos declarados; no constituyen garantía de disponibilidad real en campo.",
        "referencias_altura": {
            "b_actual_m": round(b_current, 4),
            "frontera_contacto_a_m": round(a_val, 4),
            "b_crit_v0_m": round(b_crit_v0, 6) if not math.isnan(b_crit_v0) else None,
            "criterio_estatico_06F1_plus_a_m": round(b_ref_fresnel, 4),
            "F1_m": round(f1, 4),
        },
        "alternatives": alternatives,
        "pareto": nd_pareto,
    }
