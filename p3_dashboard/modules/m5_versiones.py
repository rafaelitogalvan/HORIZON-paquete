# p3_dashboard/modules/m5_versiones.py · Comparador modular de versiones (M5 · Incremento I2)
from typing import Dict, Any, List
import p1_modelo  # noqa: F401
from p1_modelo.registry import REGISTRY, get_model, list_models
from p1_modelo.models.v0 import simulate_v0, analytic_periodic_v0
from p1_modelo.models.v1 import simulate_v1
from p1_modelo.models.lit_itur_p526 import simulate_itur

COMMON_METRIC_KEYS = ("M_min", "outage_pct")

def list_registered_models() -> List[Dict[str, Any]]:
    """Lista dinamicamente todos los modelos del registro M0 sin listas fijas."""
    out = []
    for mid in list_models():
        mv = get_model(mid)
        out.append({
            "id": mv.id,
            "semver": mv.semver,
            "nombre": mv.nombre,
            "ecuaciones": mv.ecuaciones,
            "supuestos": mv.supuestos,
            "cambios": mv.cambios,
            "fuente": mv.fuente,
            "params": {
                k: {"default": v[0], "unit": v[1], "min": v[2], "max": v[3]}
                for k, v in mv.params.items()
            },
        })
    return out

def _run_common_trajectory(model_id: str, params: Dict[str, float]) -> Dict[str, Any]:
    """Ejecuta un modelo registrado y proyecta sus salidas a variables fisicamente equivalentes:
    tiempo t [s], holgura h(t) [m] y margen efectivo M(t) [dB] sobre un ciclo T.
    """
    mv = get_model(model_id)
    merged = {k: v[0] for k, v in mv.params.items()}
    for k, val in params.items():
        if k in merged:
            merged[k] = float(val)

    raw = mv.simulate(merged)

    # Normalizar salida a serie temporal comparable M(t) [dB] en un ciclo T
    if "t" in raw and "M" in raw:
        t_arr = list(raw["t"])
        m_arr = list(raw["M"])
        h_arr = list(raw.get("h", []))
        m_min = float(raw.get("M_min", min(m_arr)))
        outage_pct = float(raw.get("outage_pct", 100.0 * sum(1 for m in m_arr if m < 0.0) / len(m_arr)))
        decision = str(raw.get("decision", ""))
    elif model_id == "v1" or ("M_steady_min" in raw and "p_final" in raw):
        # Para v1 (APC ciclo a ciclo): reconstruimos M_v1(t) = M_v0(t) + p_applied en el ciclo estacionario
        p_applied = float(raw["p_final"])
        base = simulate_v0(merged, n_steps=400, n_cycles=3, lens="piecewise")
        t_arr = list(base["t"])
        h_arr = list(base["h"])
        m_arr = [m + p_applied for m in base["M"]]
        m_min = min(m_arr)
        outage_pct = 100.0 * sum(1 for m in m_arr if m < 0.0) / len(m_arr)
        decision = str(raw.get("regime", ""))
    else:
        raise ValueError(f"El modelo '{model_id}' no expone una salida comparable (t, M) ni (M_steady_min, p_final).")

    return {
        "id": mv.id,
        "semver": mv.semver,
        "nombre": mv.nombre,
        "fuente": mv.fuente,
        "params_used": merged,
        "t": t_arr,
        "h": h_arr,
        "M": m_arr,
        "M_min": m_min,
        "outage_pct": outage_pct,
        "decision": decision,
        "raw_summary": {k: v for k, v in raw.items() if not isinstance(v, list)},
    }

def _interp_linear(xs: List[float], ys: List[float], xq: float) -> float:
    if xq <= xs[0]:
        return ys[0]
    if xq >= xs[-1]:
        return ys[-1]
    lo, hi = 0, len(xs) - 1
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if xs[mid] <= xq:
            lo = mid
        else:
            hi = mid
    if xs[hi] == xs[lo]:
        return ys[lo]
    alpha = (xq - xs[lo]) / (xs[hi] - xs[lo])
    return ys[lo] + alpha * (ys[hi] - ys[lo])

def compare_versions(model_a: str, model_b: str, params: Dict[str, float]) -> Dict[str, Any]:
    """Compara dos versiones registradas A y B sobre la misma malla temporal comun."""
    res_a = _run_common_trajectory(model_a, params)
    res_b = _run_common_trajectory(model_b, params)

    # Evaluar diferencia en malla comun (si son identicos, usa exactamente los mismos nodos)
    if len(res_a["t"]) == len(res_b["t"]) and all(abs(x - y) < 1e-15 for x, y in zip(res_a["t"], res_b["t"])):
        t_common = res_a["t"]
        m_a = res_a["M"]
        m_b = res_b["M"]
    else:
        t_common = res_a["t"]
        m_a = res_a["M"]
        m_b = [_interp_linear(res_b["t"], res_b["M"], tq) for tq in t_common]

    diff_series = [mb - ma for ma, mb in zip(m_a, m_b)]
    max_abs_diff = max(abs(d) for d in diff_series)
    rms_diff = (sum(d * d for d in diff_series) / len(diff_series)) ** 0.5
    delta_m_min = res_b["M_min"] - res_a["M_min"]
    delta_outage = res_b["outage_pct"] - res_a["outage_pct"]

    return {
        "model_a": res_a,
        "model_b": res_b,
        "t_common": t_common,
        "M_a_common": m_a,
        "M_b_common": m_b,
        "diff_M_dB": diff_series,
        "max_abs_diff_dB": max_abs_diff,
        "rms_diff_dB": rms_diff,
        "delta_M_min_dB": delta_m_min,
        "delta_outage_pct": delta_outage,
        "identity_check_pass": max_abs_diff < 1e-12 if model_a == model_b else None,
    }
