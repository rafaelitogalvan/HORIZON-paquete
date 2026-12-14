# tests/test_verificacion_x2.py · Suite automática S3* (Verificación x2 + contra artefactos + registro)
import sys
import json
import math
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from p1_modelo import REGISTRY, get_model
from p1_modelo.models.v0 import analytic_periodic_v0, simulate_v0
from p1_modelo.models.v1 import analytic_flip_threshold, analytic_saturation_power, simulate_v1
from p1_modelo.models.lit_itur_p526 import fresnel_radius, ked_loss_db, simulate_itur


def run_all_tests():
    results = []
    t0 = time.perf_counter()

    # TEST 1: Registro modular M0 (todas las versiones corren con parámetros por defecto)
    for mid, mv in REGISTRY.items():
        p_def = {k: v[0] for k, v in mv.params.items()}
        out = mv.simulate(p_def)
        assert isinstance(out, dict) and len(out) > 0, f"Fallo en simulación por defecto de {mid}"
    results.append({"test": "1. Registro modular M0 (v0, v1, lit-ITUR-P526)", "status": "PASS", "detail": f"{len(REGISTRY)} modelos activos"})

    # TEST 2: Verificación x2 en v0 (solución analítica exacta vs RK4 numérico + refinamiento h vs h/2)
    p_v0 = {"b": 0.439, "a": 0.60, "T": 4.0, "tau": 0.25, "DeltaL": 20.0, "M0": 15.0, "Aa": 0.0}
    _, m_an, _ = analytic_periodic_v0(p_v0)
    out_h1 = simulate_v0(p_v0, n_steps=1600, n_cycles=4)
    out_h2 = simulate_v0(p_v0, n_steps=3200, n_cycles=4)
    err_an_num = abs(out_h2["M_min"] - m_an)
    err_step = abs(out_h2["M_min"] - out_h1["M_min"])
    assert err_an_num < 0.02, f"Error analítico vs numérico v0 alto: {err_an_num}"
    assert err_step < 0.01, f"Sensibilidad al paso h vs h/2 alta: {err_step}"
    results.append({"test": "2. Verificación x2 v0 (analítico vs numérico y paso h vs h/2)", "status": "PASS",
                    "detail": f"err_an_num={err_an_num:.5f} dB, err_paso={err_step:.5f} dB"})

    # TEST 3: Verificación x2 en v1 — Bifurcación Flip exacta en K/Es = 2.0
    k_crit_an = analytic_flip_threshold()
    p_sub = {"b": 0.20, "a": 0.60, "mr": 3.0, "Es": 2.0, "K": 3.8, "p_min": 0.0, "p_max": 12.0}   # K/Es = 1.9 < 2
    p_sup = {"b": 0.20, "a": 0.60, "mr": 3.0, "Es": 2.0, "K": 4.2, "p_min": 0.0, "p_max": 12.0}   # K/Es = 2.1 > 2
    out_sub = simulate_v1(p_sub, n_iter=200)
    out_sup = simulate_v1(p_sup, n_iter=200)
    assert out_sub["amp_osc_db"] < 1e-4, f"Oscilación espuria bajo umbral flip: {out_sub['amp_osc_db']}"
    assert out_sup["amp_osc_db"] > 0.2, f"No nació ciclo período 2 sobre umbral flip: {out_sup['amp_osc_db']}"

    # Localización numérica fina del umbral flip (barrido fino)
    k_num = None
    for i in range(180, 221):
        ratio = i / 100.0
        o = simulate_v1({**p_sub, "K": ratio * 2.0}, n_iter=300)
        if o["amp_osc_db"] > 0.05:
            k_num = ratio
            break
    err_flip = abs(k_num - k_crit_an)
    assert err_flip <= 0.02, f"Error en umbral flip: {err_flip}"
    results.append({"test": "3. Verificación x2 v1 (Bifurcación Flip K/Es = 2.0)", "status": "PASS",
                    "detail": f"analítico={k_crit_an:.2f}, numérico={k_num:.2f}, err={err_flip:.2f}"})

    # TEST 4: Verificación x2 en v1 — Colisión con borde de saturación p_max
    p_sat = {"b": 0.0, "a": 0.60, "mr": 3.0, "Es": 2.0, "K": 2.5, "p_min": 0.0, "p_max": 5.0}
    p_req, deficit_an = analytic_saturation_power(p_sat)
    out_sat = simulate_v1(p_sat, n_iter=150)
    assert out_sat["saturated"] and abs(out_sat["p_tx"][-1] - 5.0) < 1e-9, "Fallo en borde de saturación p_max"
    results.append({"test": "4. Verificación x2 v1 (Colisión con borde p_max)", "status": "PASS",
                    "detail": f"p_req={p_req:.2f} dB > p_max=5.00 dB, deficit={deficit_an:.2f} dB"})

    # TEST 5: Prueba contra artefactos (3 condiciones iniciales + barrido ida y vuelta en v1)
    cis = [0.1, 4.0, 10.0]
    finals = [simulate_v1(p_sub, n_iter=150, p0=ci)["p_tx"][-1] for ci in cis]
    spread_ci = max(finals) - min(finals)
    assert spread_ci < 1e-6, f"Dependencia artificial de CI en régimen estable: {spread_ci}"

    # Barrido ida y vuelta en K/Es (transitorio largo por frenado crítico real en K/Es = 2.0)
    ratios = [1.5 + 0.05 * i for i in range(21)]
    ida_amp = [simulate_v1({**p_sub, "K": r * 2.0}, n_iter=1500, p0=0.5)["amp_osc_db"] for r in ratios]
    vuelta_amp = [simulate_v1({**p_sub, "K": r * 2.0}, n_iter=1500, p0=6.0)["amp_osc_db"] for r in reversed(ratios)]
    max_diff_iv = max(abs(a - b) for a, b in zip(ida_amp, reversed(vuelta_amp)))
    assert max_diff_iv < 5e-4, f"Diferencia ida vs vuelta inesperada: {max_diff_iv}"
    results.append({"test": "5. Contra artefactos (3 CI + barrido ida/vuelta)", "status": "PASS",
                    "detail": f"spread_3CI={spread_ci:.2e} dB, diff_ida_vuelta={max_diff_iv:.2e} dB"})

    # TEST 6: Verificación estándar ITU-R P.526-15 (roce h=0 -> J(0) ≈ 6.02 dB y F1 a 26 GHz)
    f1_200 = fresnel_radius(26.0, 200.0)
    j0 = ked_loss_db(0.0, 26.0, 200.0)
    assert abs(j0 - 6.02) < 0.05, f"Pérdida grazing ITU-R P.526 incorrecta: {j0}"
    results.append({"test": "6. Estándar ITU-R P.526-15 (26 GHz, F1 y grazing 6 dB)", "status": "PASS",
                    "detail": f"F1(200m)={f1_200:.3f} m, J(0)={j0:.2f} dB"})

    # Benchmark de tiempo de cómputo (mediana de 20 corridas para M7)
    times_ms = []
    for _ in range(20):
        ts = time.perf_counter()
        simulate_v1(p_sub, n_iter=120)
        times_ms.append((time.perf_counter() - ts) * 1000.0)
    times_ms.sort()
    median_ms = times_ms[10]

    summary = {
        "package": "HORIZON-Core v1.0.0",
        "verified_x2": True,
        "total_tests": len(results),
        "passed": sum(1 for r in results if r["status"] == "PASS"),
        "median_compute_ms": round(median_ms, 4),
        "elapsed_s": round(time.perf_counter() - t0, 3),
        "results": results,
    }
    out_json = ROOT / "tests" / "verificacion_x2_report.json"
    out_json.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")

    print("=" * 68)
    print("  HORIZON-Core v1.0.0 · VERIFICACIÓN x2 Y CONTRA ARTEFACTOS (S3*)")
    print("=" * 68)
    for r in results:
        print(f"  [{r['status']}] {r['test']} -> {r['detail']}")
    print("-" * 68)
    print(f"  INSIGNIA: VERIFICADO x2 ({summary['passed']}/{summary['total_tests']} PASS) | Mediana cómputo: {median_ms:.3f} ms")
    print("=" * 68)
    return summary

if __name__ == "__main__":
    run_all_tests()
