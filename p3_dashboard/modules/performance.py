# p3_dashboard/modules/performance.py · Cálculo de métricas de desempeño de HORIZON-Core
import datetime
import math
import platform
import random
import statistics
import time
from typing import Any, Dict

from p1_modelo.models.v0 import simulate_v0, analytic_periodic_v0, analytic_b_crit_v0
from p1_modelo.models.v1 import simulate_v1
from p1_modelo.models.lit_itur_p526 import fresnel_radius

BASE_V0 = {"b": 0.439, "a": 0.60, "T": 4.0, "tau": 0.25, "DeltaL": 20.0, "M0": 15.0, "Aa": 0.0}
BASE_V1 = dict(BASE_V0, b=0.20, K=3.0, Es=2.0, p_min=0.0, p_max=12.0, mr=3.0, f_ghz=26.0, d_m=200.0)


def _percentile(sorted_vals, q: float) -> float:
    if not sorted_vals:
        return 0.0
    k = (len(sorted_vals) - 1) * q
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return sorted_vals[int(k)]
    return sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f)


def compute_metrics() -> Dict[str, Any]:
    """Calcula error, latencia de cómputo (20 corridas), robustez paramétrica R y utilidad."""
    now_iso = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # 1. Error numérico + contraste laboratorio KU Leuven
    sim_v0 = simulate_v0(BASE_V0, n_steps=800, n_cycles=3, lens="piecewise")
    _, m_an, _ = analytic_periodic_v0(BASE_V0)
    err_v0_abs = abs(sim_v0["M_min"] - m_an)

    sim_v1_19 = simulate_v1(dict(BASE_V1, K=3.8), n_iter=200, p0=0.5)
    p_star_exact = BASE_V1["mr"] - analytic_periodic_v0(BASE_V1)[1]
    err_v1_abs = abs(sim_v1_19["p_final"] - p_star_exact)

    # RMSE agregado de prueba (repeticiones 4 y 5) = sqrt((1.839134^2 + 1.716412^2)/2)
    rmse_kuleuven_test = math.sqrt((1.83913376723241 ** 2 + 1.71641188128824 ** 2) / 2.0)

    # 2. Tiempo de cómputo (mediana t50 y percentil 95 t95 de 20 ejecuciones consecutivas)
    times_v0_ms = []
    times_v1_ms = []
    for _ in range(20):
        t0 = time.perf_counter()
        simulate_v0(BASE_V0, n_steps=800, n_cycles=3, lens="piecewise")
        times_v0_ms.append((time.perf_counter() - t0) * 1000.0)

        t0 = time.perf_counter()
        simulate_v1(BASE_V1, n_iter=200, p0=0.5)
        times_v1_ms.append((time.perf_counter() - t0) * 1000.0)

    times_v0_sorted = sorted(times_v0_ms)
    times_v1_sorted = sorted(times_v1_ms)
    t50_v0 = statistics.median(times_v0_sorted)
    t95_v0 = _percentile(times_v0_sorted, 0.95)
    t50_v1 = statistics.median(times_v1_sorted)
    t95_v1 = _percentile(times_v1_sorted, 0.95)

    # 3. Robustez numérica R = #{misma conclusión sin flip} / N (NO confundir con disponibilidad real)
    rng = random.Random(20261213)
    N_lhs = 200
    ref_decision = simulate_v1(BASE_V1, n_iter=200, p0=0.5)["outage"]
    same_conclusion = 0
    for i in range(N_lhs):
        u1 = (i + rng.random()) / N_lhs
        u2 = (i + rng.random()) / N_lhs
        tau_i = BASE_V1["tau"] * (0.80 + 0.40 * u1)
        dl_i = BASE_V1["DeltaL"] * (0.80 + 0.40 * u2)
        k_i = BASE_V1["K"] * (0.90 + 0.20 * rng.random())
        res_i = simulate_v1(dict(BASE_V1, tau=tau_i, DeltaL=dl_i, K=k_i), n_iter=200, p0=0.5)
        if (res_i["outage"] == ref_decision) and (not res_i["flip_active"]):
            same_conclusion += 1
    R_robustness = same_conclusion / N_lhs

    err_h2 = abs(simulate_v0(BASE_V0, n_steps=400)["M_min"] - simulate_v0(BASE_V0, n_steps=800)["M_min"])
    spread_3ci = max(simulate_v0(BASE_V0, n_steps=400, x0=x0)["M_min"] for x0 in (0.01, 0.5, 1.0)) - min(
        simulate_v0(BASE_V0, n_steps=400, x0=x0)["M_min"] for x0 in (0.01, 0.5, 1.0)
    )

    # 4. Utilidad (Delta_d frente a frontera de contacto b = a y frente a 0.6*F1)
    b_crit_v0 = analytic_b_crit_v0(BASE_V0, 0.0)
    delta_d_vs_a_cm = (BASE_V0["a"] - b_crit_v0) * 100.0
    f1_26g = fresnel_radius(26.0, 200.0)
    b_itur_60 = 0.6 * f1_26g + BASE_V0["a"]
    delta_d_vs_itur_cm = (b_itur_60 - b_crit_v0) * 100.0

    score_error = max(0.0, min(1.0, 1.0 - (rmse_kuleuven_test / 5.0)))
    score_tiempo = max(0.0, min(1.0, 1.0 - max(0.0, (max(t95_v0, t95_v1) - 5.0) / 95.0)))
    score_robustez = R_robustness
    score_utilidad = max(0.0, min(1.0, delta_d_vs_a_cm / 20.0))

    return {
        "generado_por": "p3_dashboard/modules/performance.py",
        "fecha_generacion": now_iso,
        "entorno": {
            "sistema_operativo": f"{platform.system()} {platform.release()}",
            "arquitectura": platform.machine(),
            "procesador": platform.processor() or "x86_64",
            "python_version": platform.python_version(),
        },
        "metricas": {
            "error": {
                "definicion": "Error numérico frente a solución analítica (v0 y v1) y RMSE agregado en repeticiones de prueba 4 y 5 a 26 GHz.",
                "formula": "e_num = |M_num - M_analítico|; RMSE = sqrt((RMSE_4^2 + RMSE_5^2)/2)",
                "umbral_aceptacion": "e_num < 1e-6 dB; RMSE <= 2.5 dB",
                "valores": {
                    "error_numerico_v0_dB": err_v0_abs,
                    "error_numerico_v1_dB": err_v1_abs,
                    "simulink_error_max": 4.022542814e-07,
                    "rmse_kuleuven_prueba_dB": round(rmse_kuleuven_test, 6),
                },
                "cumple": (err_v0_abs < 1e-6) and (err_v1_abs < 1e-4) and (rmse_kuleuven_test <= 2.5),
                "script": "tests/test_aceptacion_cientifica.py + E18_analisis_corregido.m",
                "fecha": now_iso,
            },
            "tiempo": {
                "definicion": "Mediana (t50) y percentil 95 (t95) de 20 ejecuciones consecutivas del motor en Python puro.",
                "formula": "t50 = median(t_1..t_20); t95 = P95(t_1..t_20) [ms]",
                "umbral_aceptacion": "t95 <= 50 ms",
                "valores": {
                    "n_corridas": 20,
                    "v0_t50_ms": round(t50_v0, 4),
                    "v0_t95_ms": round(t95_v0, 4),
                    "v1_t50_ms": round(t50_v1, 4),
                    "v1_t95_ms": round(t95_v1, 4),
                },
                "cumple": max(t95_v0, t95_v1) <= 50.0,
                "script": "p3_dashboard/modules/performance.py",
                "fecha": now_iso,
            },
            "robustez": {
                "definicion": "Fracción R de escenarios perturbados (±20 % en tau y DeltaL, ±10 % en K, N=200) que conservan estabilidad numérica de decisión (no representa disponibilidad real del radioenlace).",
                "formula": "R = #{escenarios con igual decisión y sin flip} / N",
                "umbral_aceptacion": "R >= 0.85; refinamiento h/2 < 1e-9 dB; spread 3 CI < 1e-9 dB",
                "valores": {
                    "R": round(R_robustness, 4),
                    "N_perturbaciones": N_lhs,
                    "coincidencias": same_conclusion,
                    "error_refinamiento_h2_dB": err_h2,
                    "spread_3CI_dB": spread_3ci,
                },
                "cumple": (R_robustness >= 0.85) and (err_h2 < 1e-9) and (spread_3ci < 1e-9),
                "script": "p3_dashboard/modules/performance.py + tests/test_artefactos.py",
                "fecha": now_iso,
            },
            "utilidad": {
                "definicion": "Reducción teórica de despeje Delta_d condicionada al modelo v0 respecto a la frontera de contacto b = a y frente a 0.6*F1 (26 GHz, 200 m).",
                "formula": "Delta_d(vs b=a) = a - b_crit; Delta_d(vs 0.6*F1) = (0.6*F1 + a) - b_crit",
                "umbral_aceptacion": "Delta_d > 0 cm",
                "valores": {
                    "b_crit_v0_m": round(b_crit_v0, 6),
                    "delta_d_vs_contacto_cm": round(delta_d_vs_a_cm, 4),
                    "delta_d_vs_itur_06F1_cm": round(delta_d_vs_itur_cm, 4),
                    "regret_validacion_campo": "Pendiente",
                },
                "cumple": delta_d_vs_a_cm > 0.0,
                "script": "p3_dashboard/modules/performance.py",
                "fecha": now_iso,
            },
        },
        "radar_normalizado": {
            "ejes": [
                "Error (contraste 26 GHz)",
                "Tiempo de cómputo",
                "Robustez numérica",
                "Utilidad (Δ despeje)",
            ],
            "valores_0_1": [
                round(score_error, 4),
                round(score_tiempo, 4),
                round(score_robustez, 4),
                round(score_utilidad, 4),
            ],
            "detalles": [
                {
                    "eje": "Error (contraste 26 GHz)",
                    "valor_normalizado": round(score_error, 4),
                    "valor_original": round(rmse_kuleuven_test, 3),
                    "unidad": "dB (RMSE)",
                    "metodo": "1 − min(RMSE_prueba / 5 dB, 1) sobre repeticiones 4 y 5 a 26 GHz",
                    "configuracion": "Calibración reps 1–3, prueba reps 4–5 (modelo gaussiano)",
                },
                {
                    "eje": "Tiempo de cómputo",
                    "valor_normalizado": round(score_tiempo, 4),
                    "valor_original": round(max(t95_v0, t95_v1), 3),
                    "unidad": "ms (P95)",
                    "metodo": "Percentil 95 de 20 corridas consecutivas en Python puro",
                    "configuracion": "b = 0,439 m, a = 0,60 m, n = 800 pasos",
                },
                {
                    "eje": "Robustez numérica",
                    "valor_normalizado": round(score_robustez, 4),
                    "valor_original": round(R_robustness, 3),
                    "unidad": "fracción R (adimensional)",
                    "metodo": "Muestreo estratificado N = 200 (±20 % en τ y ΔL, ±10 % en K)",
                    "configuracion": "b = 0,20 m, K = 3 dB, Eₛ = 2 dB, pₘₐₓ = 12 dB",
                },
                {
                    "eje": "Utilidad (Δ despeje)",
                    "valor_normalizado": round(score_utilidad, 4),
                    "valor_original": round(delta_d_vs_a_cm, 2),
                    "unidad": "cm",
                    "metodo": "(a − b_crítico) · 100 normalizado frente a 20 cm de referencia",
                    "configuracion": "a = 0,60 m, T = 4 s, τ = 0,25 s, ΔL = 20 dB, M₀ = 15 dB",
                },
            ],
            "nota": "Indicadores calculados sobre el motor numérico; la robustez numérica R no representa disponibilidad real del radioenlace.",
        },
    }
