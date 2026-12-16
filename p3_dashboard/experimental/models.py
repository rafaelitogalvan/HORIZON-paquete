# p3_dashboard/experimental/models.py · Modelos de contraste experimental 26 GHz (KU Leuven)
from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple

from p1_modelo.models.v0 import _advance_exp
from p3_dashboard.experimental.kuleuven import (
    load_activity01_cache,
    movmean_matlab,
    nelder_mead_matlab,
)


def _predict_gaussian(t_arr: List[float], tc: float, amp: float, sigma: float) -> List[float]:
    inv_s2 = 1.0 / max(sigma * sigma, 1e-9)
    return [-amp * math.exp(-0.5 * ((ti - tc) ** 2) * inv_s2) for ti in t_arr]


def _predict_horizon_filter(
    t_arr: List[float], tc: float, delta_l: float, tau: float, duration: float
) -> List[float]:
    """Filtro HORIZON ante un evento único:
    u(t) = r en [tc - D/2, tc + D/2] y 1 fuera; evolución exponencial exacta por tramos (_advance_exp).
    """
    r = 10.0 ** (-delta_l / 10.0)
    t_in = tc - 0.5 * duration
    t_out = tc + 0.5 * duration
    x = 1.0
    out: List[float] = []
    t_prev = t_arr[0]
    for idx, t_cur in enumerate(t_arr):
        if idx > 0:
            # Segmentar [t_prev, t_cur] en los cruces exactos t_in y t_out
            pts = [t_prev]
            if t_prev < t_in < t_cur:
                pts.append(t_in)
            if t_prev < t_out < t_cur:
                pts.append(t_out)
            pts.append(t_cur)
            for j in range(len(pts) - 1):
                ta, tb = pts[j], pts[j + 1]
                tm = 0.5 * (ta + tb)
                is_blk = t_in <= tm <= t_out
                x = _advance_exp(ta, tb, x, is_blk, r, tau)
        out.append(10.0 * math.log10(max(x, 1e-15)))
        t_prev = t_cur
    return out


def predict_series(model_id: str, t_arr: List[float], tc: float, params: Dict[str, float]) -> List[float]:
    if model_id == "gaussiano":
        return _predict_gaussian(
            t_arr,
            tc,
            float(params.get("A", 9.33338)),
            float(params.get("sigma", 0.226088)),
        )
    if model_id == "filtro_horizon":
        return _predict_horizon_filter(
            t_arr,
            tc,
            float(params.get("DeltaL", 14.0)),
            float(params.get("tau", 0.18)),
            float(params.get("D", 0.45)),
        )
    raise ValueError(f"Modelo experimental desconocido: {model_id}")


def _contiguous_duration_around(t_arr: List[float], y_arr: List[float], tc: float, thresh: float = -3.0) -> float:
    idx_c = min(range(len(t_arr)), key=lambda i: abs(t_arr[i] - tc))
    if y_arr[idx_c] >= thresh:
        # Buscar punto mínimo cercano por si el cruce está ligeramente desplazado
        lo = max(0, idx_c - 60)
        hi = min(len(t_arr), idx_c + 61)
        idx_c = min(range(lo, hi), key=lambda i: y_arr[i])
        if y_arr[idx_c] >= thresh:
            return 0.0
    left = idx_c
    while left > 0 and y_arr[left - 1] < thresh:
        left -= 1
    right = idx_c
    while right < len(t_arr) - 1 and y_arr[right + 1] < thresh:
        right += 1
    return round(t_arr[right] - t_arr[left], 4)


def _find_second_minimum(t_arr: List[float], sm41: List[float], tc: float) -> Dict[str, Any] | None:
    """Detecta mínimo local secundario de movmean41 con profundidad > 3 dB y |t - tc| > 0,4 s."""
    candidates: List[Tuple[float, float]] = []
    for i in range(2, len(sm41) - 2):
        if abs(t_arr[i] - tc) <= 0.4:
            continue
        if sm41[i] < -3.0 and sm41[i] <= sm41[i - 1] and sm41[i] <= sm41[i + 1]:
            if sm41[i] <= sm41[i - 2] and sm41[i] <= sm41[i + 2]:
                candidates.append((t_arr[i], sm41[i]))
    if not candidates:
        return None
    best_t, best_v = min(candidates, key=lambda c: c[1])
    return {"t_s": round(best_t, 3), "profundidad_dB": round(-best_v, 3)}


def evaluate_experimental(
    model_id: str,
    params: Dict[str, float],
    rep_index: int = 1,
    override_data: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    data = override_data if override_data is not None else load_activity01_cache(auto_download=False)
    if data is None:
        return {"available": False, "estado": "Reproducción pendiente (caché ausente)"}

    t_arr: List[float] = data["t"]
    y_all: List[List[float]] = data["Y"]
    centers: List[float] = data["centers_s"]
    rep_idx0 = max(0, min(4, rep_index - 1))

    metrics_by_rep: List[Dict[str, Any]] = []
    sel_pred: List[float] = []
    sel_sm41: List[float] = []
    sel_res: List[float] = []

    for k in range(5):
        yk = y_all[k]
        tc = centers[k]
        sm41 = movmean_matlab(yk, 41)
        pred = predict_series(model_id, t_arr, tc, params)
        res = [yv - pv for yv, pv in zip(yk, pred)]

        rmse = math.sqrt(sum(r * r for r in res) / len(res))
        mae = sum(abs(r) for r in res) / len(res)
        max_err = max(abs(r) for r in res)

        depth_obs = -min(sm41)
        depth_pred = -min(pred)
        dur_obs = _contiguous_duration_around(t_arr, sm41, tc, -3.0)
        dur_pred = _contiguous_duration_around(t_arr, pred, tc, -3.0)
        second_min = _find_second_minimum(t_arr, sm41, tc)

        metrics_by_rep.append({
            "rep": k + 1,
            "grupo": "Calibración" if k < 3 else "Prueba",
            "datafile_id": data["datafile_ids"][k],
            "centro_s": tc,
            "rmse_dB": round(rmse, 4),
            "mae_dB": round(mae, 4),
            "max_err_dB": round(max_err, 4),
            "profundidad_obs_dB": round(depth_obs, 3),
            "profundidad_pred_dB": round(depth_pred, 3),
            "duracion_obs_s": dur_obs,
            "duracion_pred_s": dur_pred,
            "segundo_minimo": second_min,
        })

        if k == rep_idx0:
            sel_pred = pred
            sel_sm41 = sm41
            sel_res = res

    rmse_cal = math.sqrt(sum(m["rmse_dB"] ** 2 for m in metrics_by_rep[:3]) / 3.0)
    rmse_test = math.sqrt(sum(m["rmse_dB"] ** 2 for m in metrics_by_rep[3:]) / 2.0)

    # Sensibilidad paramétrica (±20 %) sobre el conjunto de calibración (solo reps 1-3)
    active_keys = ["A", "sigma"] if model_id == "gaussiano" else ["DeltaL", "tau", "D"]
    sensitivity: List[Dict[str, Any]] = []
    for pkey in active_keys:
        base_v = float(params.get(pkey, 1.0))
        rmses = []
        for factor in (0.8, 1.2):
            mod_p = dict(params, **{pkey: base_v * factor})
            sq_sum = 0.0
            cnt = 0
            for k in (0, 1, 2):
                pr = predict_series(model_id, t_arr, centers[k], mod_p)
                for yv, pv in zip(y_all[k], pr):
                    d = yv - pv
                    sq_sum += d * d
                    cnt += 1
            rmses.append(math.sqrt(sq_sum / cnt))
        sensitivity.append({
            "param": pkey,
            "base": round(base_v, 4),
            "rmse_menos_20": round(rmses[0], 4),
            "rmse_mas_20": round(rmses[1], 4),
            "delta_rmse_dB": round(max(abs(rmses[0] - rmse_cal), abs(rmses[1] - rmse_cal)), 4),
        })

    # Diezmado 1 de cada 4 muestras para dispersión observado vs predicho (500 pts)
    y_sel = y_all[rep_idx0]
    step_dec = 4
    scatter_obs = [round(y_sel[i], 4) for i in range(0, len(t_arr), step_dec)]
    scatter_pred = [round(sel_pred[i], 4) for i in range(0, len(t_arr), step_dec)]

    return {
        "available": True,
        "dataset": data["dataset"],
        "doi": data["doi"],
        "license": data["license"],
        "model_id": model_id,
        "params": params,
        "rep_selected": rep_idx0 + 1,
        "t": t_arr,
        "y_obs": y_sel,
        "y_sm41": [round(v, 5) for v in sel_sm41],
        "y_pred": [round(v, 5) for v in sel_pred],
        "residuals": [round(v, 5) for v in sel_res],
        "scatter_obs": scatter_obs,
        "scatter_pred": scatter_pred,
        "metrics_by_rep": metrics_by_rep,
        "aggregates": {
            "rmse_calibracion_dB": round(rmse_cal, 4),
            "rmse_prueba_dB": round(rmse_test, 4),
            "nota_canva": "Nota de trazabilidad: la etiqueta histórica '1,84 dB calibración / 1,72 dB prueba' mezclaba las repeticiones de prueba 4 (1,8391 dB) y 5 (1,7164 dB). El RMSE agregado real es 0,96 dB en calibración (reps 1–3) y 1,78 dB en prueba (reps 4–5).",
        },
        "sensitivity": sensitivity,
    }


def calibrate_experimental(
    model_id: str,
    override_data: Dict[str, Any] | None = None,
    cal_indices: Tuple[int, ...] = (0, 1, 2),
) -> Dict[str, float]:
    """Calibra usando EXCLUSIVAMENTE las repeticiones de entrenamiento 1-3."""
    assert len(cal_indices) == 3 and all(idx in (0, 1, 2) for idx in cal_indices), (
        "Las repeticiones de prueba (4 y 5) nunca pueden usarse en la calibración."
    )
    data = override_data if override_data is not None else load_activity01_cache(auto_download=False)
    if data is None:
        raise RuntimeError("Caché KU Leuven no disponible")

    t_arr: List[float] = data["t"]
    y_all: List[List[float]] = data["Y"]
    centers: List[float] = data["centers_s"]

    if model_id == "gaussiano":
        y_sm21 = [movmean_matlab(y_all[k], 21) for k in cal_indices]

        def obj_g(q: List[float]) -> float:
            amp = max(0.5, min(30.0, math.exp(q[0])))
            sig = max(0.02, min(2.0, math.exp(q[1])))
            penalty = 0.0
            if not (0.5 <= math.exp(q[0]) <= 30.0):
                penalty += 100.0
            if not (0.02 <= math.exp(q[1]) <= 2.0):
                penalty += 100.0
            inv_s2 = 1.0 / (sig * sig)
            sq = 0.0
            n_tot = 0
            for pos, k in enumerate(cal_indices):
                tc = centers[k]
                for ti, yv in zip(t_arr, y_sm21[pos]):
                    pred = -amp * math.exp(-0.5 * ((ti - tc) ** 2) * inv_s2)
                    d = yv - pred
                    sq += d * d
                    n_tot += 1
            return sq / n_tot + penalty

        q_opt = nelder_mead_matlab(obj_g, [math.log(9.3), math.log(0.25)])
        return {
            "A": round(max(0.5, min(30.0, math.exp(q_opt[0]))), 5),
            "sigma": round(max(0.02, min(2.0, math.exp(q_opt[1]))), 5),
        }

    if model_id == "filtro_horizon":
        # Diezmar x2 durante optimización para velocidad manteniendo las cotas exactas
        t_sub = t_arr[::2]
        y_sub = [movmean_matlab(y_all[k], 21)[::2] for k in cal_indices]

        def clamp_params(v: List[float]) -> Tuple[float, float, float, float]:
            dl, tau, dur = v[0], v[1], v[2]
            pen = 0.0
            if dl < 1.0 or dl > 30.0:
                pen += 200.0 + abs(dl - max(1.0, min(30.0, dl))) * 20.0
            if tau < 0.01 or tau > 1.0:
                pen += 200.0 + abs(tau - max(0.01, min(1.0, tau))) * 200.0
            if dur < 0.05 or dur > 2.0:
                pen += 200.0 + abs(dur - max(0.05, min(2.0, dur))) * 100.0
            return max(1.0, min(30.0, dl)), max(0.01, min(1.0, tau)), max(0.05, min(2.0, dur)), pen

        def obj_h(v: List[float]) -> float:
            dl, tau, dur, pen = clamp_params(v)
            sq = 0.0
            n_tot = 0
            for pos, k in enumerate(cal_indices):
                tc = centers[k]
                pr = _predict_horizon_filter(t_sub, tc, dl, tau, dur)
                for yv, pv in zip(y_sub[pos], pr):
                    d = yv - pv
                    sq += d * d
                    n_tot += 1
            return sq / n_tot + pen

        v_opt = nelder_mead_matlab(obj_h, [14.0, 0.18, 0.45], tol_x=1e-3, tol_f=1e-3, max_iter=150, max_feval=180)
        dl, tau, dur, _ = clamp_params(v_opt)
        return {"DeltaL": round(dl, 4), "tau": round(tau, 4), "D": round(dur, 4)}

    raise ValueError(f"Modelo no calibrable: {model_id}")


def compare_experimental_models(
    rep_index: int = 4,
    gauss_params: Dict[str, float] | None = None,
    horizon_params: Dict[str, float] | None = None,
    override_data: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Compara el modelo gaussiano frente al filtro HORIZON bajo idéntica partición calibración (1-3) / prueba (4-5)."""
    data = override_data if override_data is not None else load_activity01_cache(auto_download=False)
    if data is None:
        return {"available": False, "estado": "Caché KU Leuven no disponible"}

    gp = gauss_params if gauss_params is not None else {"A": 9.33338, "sigma": 0.226088}
    hp = horizon_params if horizon_params is not None else calibrate_experimental("filtro_horizon", override_data=data)

    ev_g = evaluate_experimental("gaussiano", gp, rep_index=rep_index, override_data=data)
    ev_h = evaluate_experimental("filtro_horizon", hp, rep_index=rep_index, override_data=data)

    comparativa_reps = []
    for mg, mh in zip(ev_g["metrics_by_rep"], ev_h["metrics_by_rep"]):
        comparativa_reps.append({
            "rep": mg["rep"],
            "grupo": mg["grupo"],
            "gauss_rmse_dB": mg["rmse_dB"],
            "horizon_rmse_dB": mh["rmse_dB"],
            "delta_rmse_dB": round(mh["rmse_dB"] - mg["rmse_dB"], 4),
            "gauss_mae_dB": mg["mae_dB"],
            "horizon_mae_dB": mh["mae_dB"],
            "profundidad_obs_dB": mg["profundidad_obs_dB"],
            "profundidad_gauss_dB": mg["profundidad_pred_dB"],
            "profundidad_horizon_dB": mh["profundidad_pred_dB"],
        })

    return {
        "available": True,
        "dataset": data["dataset"],
        "doi": data["doi"],
        "license": data["license"],
        "rep_selected": ev_g["rep_selected"],
        "t": ev_g["t"],
        "y_obs": ev_g["y_obs"],
        "y_sm41": ev_g["y_sm41"],
        "y_pred_gauss": ev_g["y_pred"],
        "y_pred_horizon": ev_h["y_pred"],
        "res_gauss": ev_g["residuals"],
        "res_horizon": ev_h["residuals"],
        "params_gauss": gp,
        "params_horizon": hp,
        "aggregates": {
            "gauss_cal_rmse_dB": ev_g["aggregates"]["rmse_calibracion_dB"],
            "gauss_test_rmse_dB": ev_g["aggregates"]["rmse_prueba_dB"],
            "horizon_cal_rmse_dB": ev_h["aggregates"]["rmse_calibracion_dB"],
            "horizon_test_rmse_dB": ev_h["aggregates"]["rmse_prueba_dB"],
            "rep4_gauss_rmse_dB": ev_g["metrics_by_rep"][3]["rmse_dB"],
            "rep5_gauss_rmse_dB": ev_g["metrics_by_rep"][4]["rmse_dB"],
            "nota": (
                "Ambos modelos se calibran únicamente sobre las repeticiones 1–3 y se evalúan sin reajuste sobre las repeticiones 4 y 5. "
                "El modelo gaussiano es simétrico alrededor del centro de obstrucción, mientras el filtro HORIZON captura la asimetría exponencial de caída y recuperación."
            ),
        },
        "comparativa_reps": comparativa_reps,
    }
