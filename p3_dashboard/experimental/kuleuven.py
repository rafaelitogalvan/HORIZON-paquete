# p3_dashboard/experimental/kuleuven.py · Reproducción exacta de E18_analisis_corregido.m (KU Leuven 26 GHz)
from __future__ import annotations

import array
import json
import math
import statistics
import sys
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, List, Tuple

DATAFILE_IDS = [27794, 27843, 27183, 27696, 27515]
EXPECTED_BYTES = 12_800_000
CHANNEL_INDICES_0 = [0, 1, 2, 3, 8, 9, 10, 11]  # Mapeo MATLAB a=1..8 -> ix-1
N_TIME = 2000
N_SYM = 100
DT_SAMPLE = 0.005
SCALE_NORM = 16384.0 ** 2
REALMIN = sys.float_info.min

_MEIPASS = getattr(sys, "_MEIPASS", None)
EXP_DIR = (Path(_MEIPASS) / "p3_dashboard" / "experimental") if _MEIPASS else Path(__file__).resolve().parent
CACHE_DIR = EXP_DIR / "cache"
CACHE_JSON = CACHE_DIR / "kuleuven_activity01.json"


def movmean_matlab(arr: List[float], win: int) -> List[float]:
    """Media móvil centrada idéntica a movmean(A, win) en MATLAB (recorta ventana en bordes)."""
    n = len(arr)
    half_left = (win - 1) // 2
    half_right = win // 2
    # Sumas prefijas en O(N)
    pref = [0.0] * (n + 1)
    for i, v in enumerate(arr):
        pref[i + 1] = pref[i] + v
    out = [0.0] * n
    for i in range(n):
        lo = max(0, i - half_left)
        hi = min(n, i + half_right + 1)
        out[i] = (pref[hi] - pref[lo]) / (hi - lo)
    return out


def _fillmissing_linear(vals: List[float]) -> List[float]:
    """Reemplaza ceros por interpolación lineal con extrapolación lineal en extremos (MATLAB fillmissing)."""
    n = len(vals)
    valid = [i for i, v in enumerate(vals) if v != 0.0 and math.isfinite(v)]
    if not valid:
        return [REALMIN] * n
    if len(valid) == n:
        return list(vals)

    out = list(vals)
    # Extrapolación izquierda
    first = valid[0]
    if first > 0 and len(valid) >= 2:
        i0, i1 = valid[0], valid[1]
        slope = (vals[i1] - vals[i0]) / (i1 - i0)
        for j in range(0, first):
            out[j] = vals[i0] + slope * (j - i0)
    elif first > 0:
        for j in range(0, first):
            out[j] = vals[first]

    # Interpolación interior
    for idx in range(len(valid) - 1):
        a_i, b_i = valid[idx], valid[idx + 1]
        if b_i - a_i > 1:
            va, vb = vals[a_i], vals[b_i]
            for j in range(a_i + 1, b_i):
                alpha = (j - a_i) / (b_i - a_i)
                out[j] = va + alpha * (vb - va)

    # Extrapolación derecha
    last = valid[-1]
    if last < n - 1 and len(valid) >= 2:
        i0, i1 = valid[-2], valid[-1]
        slope = (vals[i1] - vals[i0]) / (i1 - i0)
        for j in range(last + 1, n):
            out[j] = vals[i1] + slope * (j - i1)
    elif last < n - 1:
        for j in range(last + 1, n):
            out[j] = vals[last]

    return out


def nelder_mead_matlab(
    fn: Callable[[List[float]], float],
    x0: List[float],
    tol_x: float = 1e-4,
    tol_f: float = 1e-4,
    max_iter: int = 400,
    max_feval: int = 400,
) -> List[float]:
    """Implementación fiel de fminsearch (Lagarias et al. / MATLAB) para optimización sin derivadas."""
    n = len(x0)
    rho, chi, psi, sigma = 1.0, 2.0, 0.5, 0.5
    usual_delta = 0.05
    zero_term_delta = 0.00025

    simplex: List[List[float]] = [list(x0)]
    for j in range(n):
        y = list(x0)
        y[j] = y[j] * (1.0 + usual_delta) if y[j] != 0.0 else zero_term_delta
        simplex.append(y)

    fvals = [fn(v) for v in simplex]
    fevals = n + 1

    def sort_simplex():
        paired = sorted(zip(fvals, simplex), key=lambda t: t[0])
        for k, (fv, sv) in enumerate(paired):
            fvals[k] = fv
            simplex[k] = sv

    sort_simplex()
    it = 0
    while it < max_iter and fevals < max_feval:
        max_dx = max(abs(simplex[k][j] - simplex[0][j]) for k in range(1, n + 1) for j in range(n))
        max_df = max(abs(fvals[k] - fvals[0]) for k in range(1, n + 1))
        if max_dx <= tol_x and max_df <= tol_f:
            break
        it += 1

        xbar = [sum(simplex[k][j] for k in range(n)) / n for j in range(n)]
        xr = [xbar[j] + rho * (xbar[j] - simplex[n][j]) for j in range(n)]
        fxr = fn(xr)
        fevals += 1

        if fxr < fvals[0]:
            xe = [xbar[j] + chi * (xr[j] - xbar[j]) for j in range(n)]
            fxe = fn(xe)
            fevals += 1
            if fxe < fxr:
                simplex[n], fvals[n] = xe, fxe
            else:
                simplex[n], fvals[n] = xr, fxr
        elif fxr < fvals[n - 1]:
            simplex[n], fvals[n] = xr, fxr
        else:
            do_shrink = False
            if fxr < fvals[n]:
                xc = [xbar[j] + psi * (xr[j] - xbar[j]) for j in range(n)]
                fxc = fn(xc)
                fevals += 1
                if fxc <= fxr:
                    simplex[n], fvals[n] = xc, fxc
                else:
                    do_shrink = True
            else:
                xcc = [xbar[j] - psi * (xbar[j] - simplex[n][j]) for j in range(n)]
                fxcc = fn(xcc)
                fevals += 1
                if fxcc < fvals[n]:
                    simplex[n], fvals[n] = xcc, fxcc
                else:
                    do_shrink = True

            if do_shrink:
                for k in range(1, n + 1):
                    simplex[k] = [simplex[0][j] + sigma * (simplex[k][j] - simplex[0][j]) for j in range(n)]
                    fvals[k] = fn(simplex[k])
                    fevals += 1
        sort_simplex()

    return list(simplex[0])


def download_rep_bins(force: bool = False) -> List[Path]:
    """Descarga los 5 archivos binarios oficiales de KU Leuven (CC-BY-NC-4.0)."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    paths: List[Path] = []
    for k, df_id in enumerate(DATAFILE_IDS, start=1):
        p = CACHE_DIR / f"rep{k}.bin"
        if force or (not p.exists()) or p.stat().st_size != EXPECTED_BYTES:
            url = f"https://rdr.kuleuven.be/api/access/datafile/{df_id}"
            req = urllib.request.Request(url, headers={"User-Agent": "HORIZON-Scientific/2.1"})
            with urllib.request.urlopen(req, timeout=180) as resp:
                data = resp.read()
            if len(data) != EXPECTED_BYTES:
                raise RuntimeError(f"Tamaño inesperado en rep{k}.bin (id {df_id}): {len(data)} bytes")
            p.write_bytes(data)
        paths.append(p)
    return paths


def parse_rep_power(bin_path: Path) -> List[List[float]]:
    """Lee un binario big-endian de KU Leuven y calcula P[a][t] para 8 canales y 2000 instantes."""
    raw = bin_path.read_bytes()
    z = array.array("h")
    z.frombytes(raw)
    if sys.byteorder == "little":
        z.byteswap()
    if len(z) != 6_400_000:
        raise ValueError(f"Se esperaban 6 400 000 enteros int16 en {bin_path.name}, hay {len(z)}")

    powers: List[List[float]] = []
    for c in CHANNEL_INDICES_0:
        im_arr = z[2 * c :: 32]
        re_arr = z[2 * c + 1 :: 32]
        # 200 000 muestras = 2000 bloques de 100 símbolos consecutivos
        p_series = [0.0] * N_TIME
        for t_idx in range(N_TIME):
            base = t_idx * N_SYM
            acc = 0.0
            for s in range(base, base + N_SYM):
                re_v = re_arr[s]
                im_v = im_arr[s]
                acc += re_v * re_v + im_v * im_v
            p_series[t_idx] = (acc / N_SYM) / SCALE_NORM
        powers.append(p_series)
    return powers


def build_activity01_cache(force_download: bool = False) -> Dict[str, Any]:
    """Procesa las 5 repeticiones y guarda el JSON cacheado con trazabilidad completa."""
    bin_paths = download_rep_bins(force=force_download)
    # P_all[k][a][t] para k=0..4, a=0..7, t=0..1999
    p_all = [parse_rep_power(bp) for bp in bin_paths]

    # Selección de canal receptor SOLO usando repeticiones de calibración 1-3
    scores = []
    for a in range(len(CHANNEL_INDICES_0)):
        mean_a = sum(sum(p_all[k][a]) / N_TIME for k in range(3)) / 3.0
        scores.append(mean_a)
    rx = max(range(len(scores)), key=lambda idx: scores[idx])

    t_arr = [k * DT_SAMPLE for k in range(N_TIME)]
    y_all: List[List[float]] = []
    centers: List[float] = []
    refs: List[float] = []

    for k in range(5):
        p_clean = _fillmissing_linear(p_all[k][rx])
        ref = statistics.median(p_clean[:200])
        refs.append(ref)
        y_k = [10.0 * math.log10(max(val, REALMIN) / ref) for val in p_clean]
        y_all.append(y_k)
        sm41 = movmean_matlab(y_k, 41)
        idx_min = min(range(N_TIME), key=lambda idx: sm41[idx])
        centers.append(round(t_arr[idx_min], 6))

    # Ajuste del pulso gaussiano SOLO con repeticiones 1-3 (calibración)
    x_cal: List[float] = []
    y_cal: List[float] = []
    for k in range(3):
        tc = centers[k]
        sm21 = movmean_matlab(y_all[k], 21)
        x_cal.extend(ti - tc for ti in t_arr)
        y_cal.extend(sm21)

    def obj_gauss(q: List[float]) -> float:
        amp = math.exp(q[0])
        sig = math.exp(q[1])
        inv_s2 = 1.0 / (sig * sig)
        acc = 0.0
        for xi, yi in zip(x_cal, y_cal):
            err = yi + amp * math.exp(-0.5 * xi * xi * inv_s2)
            acc += err * err
        return acc / len(x_cal)

    q0 = [math.log(max(1.0, -min(y_cal))), math.log(0.5)]
    q_opt = nelder_mead_matlab(obj_gauss, q0)
    amp_fit = math.exp(q_opt[0])
    sig_fit = math.exp(q_opt[1])

    rep_metrics = []
    for k in range(5):
        tc = centers[k]
        yk = y_all[k]
        sq_acc = 0.0
        abs_acc = 0.0
        for ti, yv in zip(t_arr, yk):
            pred = -amp_fit * math.exp(-0.5 * ((ti - tc) / sig_fit) ** 2)
            d = yv - pred
            sq_acc += d * d
            abs_acc += abs(d)
        rep_metrics.append({
            "rep": k + 1,
            "grupo": "Calibración" if k < 3 else "Prueba",
            "datafile_id": DATAFILE_IDS[k],
            "centro_s": centers[k],
            "rmse_dB": math.sqrt(sq_acc / N_TIME),
            "mae_dB": abs_acc / N_TIME,
        })

    payload = {
        "dataset": "26 GHz Communication Channel Dataset for Domain Shift Invariant Blockage Prediction",
        "doi": "10.48804/UBHZKF",
        "license": "CC-BY-NC-4.0",
        "source_url": "https://rdr.kuleuven.be/dataset.xhtml?persistentId=doi:10.48804/UBHZKF",
        "scenario": "scen1_activity01",
        "datafile_ids": DATAFILE_IDS,
        "rx_zero_based": rx,
        "refs_linear": refs,
        "centers_s": centers,
        "t": t_arr,
        "Y": [[round(v, 6) for v in row] for row in y_all],
        "gaussian_baseline": {
            "amplitude_dB": amp_fit,
            "sigma_s": sig_fit,
            "metrics_by_rep": rep_metrics,
        },
    }
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_JSON.write_text(json.dumps(payload), encoding="utf-8")
    return payload


def load_activity01_cache(auto_download: bool = False) -> Dict[str, Any] | None:
    if CACHE_JSON.exists():
        return json.loads(CACHE_JSON.read_text(encoding="utf-8"))
    if auto_download:
        return build_activity01_cache(force_download=False)
    return None


if __name__ == "__main__":
    data = build_activity01_cache(force_download=False)
    gb = data["gaussian_baseline"]
    print(f"RX={data['rx_zero_based']} A={gb['amplitude_dB']:.6f} dB sigma={gb['sigma_s']:.6f} s")
    for row in gb["metrics_by_rep"]:
        print(f"  Rep {row['rep']} ({row['grupo']}): centro={row['centro_s']:.3f} s, RMSE={row['rmse_dB']:.6f}, MAE={row['mae_dB']:.6f}")
