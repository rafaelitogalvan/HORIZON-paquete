# tests/test_aceptacion_cientifica.py · Casos de aceptacion cientifica (Seccion 13 Master Goal)
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p1_modelo.models.v0 import (
    analytic_periodic_v0,
    analytic_b_crit_v0,
    stroboscopic_multiplier,
    simulate_v0,
)
from p1_modelo.models.v1 import simulate_v1

BASE_V0 = {
    "a": 0.60,
    "T": 4.0,
    "tau": 0.25,
    "DeltaL": 20.0,
    "M0": 15.0,
    "Aa": 0.0,
}

def assert_close(actual: float, expected: float, tol: float, label: str):
    err = abs(actual - expected)
    assert err <= tol, f"[FAIL] {label}: actual={actual:.8f}, expected={expected:.8f}, err={err:.3e} > tol={tol:.3e}"
    print(f"  [OK] {label}: {actual:.6f} (ref {expected:.6f}, err={err:.2e})")

def run_tests():
    print("=== ACEPTACION CIENTIFICA v0 (Escenario base) ===")
    _, m_070, _ = analytic_periodic_v0(dict(BASE_V0, b=0.70))
    assert_close(m_070, 15.0, 1e-12, "v0 b=0.70 m -> M_min")

    _, m_060, _ = analytic_periodic_v0(dict(BASE_V0, b=0.60))
    assert_close(m_060, 15.0, 1e-12, "v0 b=0.60 m (contacto) -> M_min")

    _, m_050, _ = analytic_periodic_v0(dict(BASE_V0, b=0.50))
    assert_close(m_050, 2.7917, 1e-4, "v0 b=0.50 m -> M_min")

    _, m_0439, _ = analytic_periodic_v0(dict(BASE_V0, b=0.439))
    assert_close(m_0439, 0.0121, 1e-4, "v0 b=0.439 m -> M_min")

    b_crit = analytic_b_crit_v0(BASE_V0, 0.0)
    assert_close(b_crit, 0.438673, 1e-5, "v0 b_critico (M_min = 0 dB)")

    saving_cm = (BASE_V0["a"] - b_crit) * 100.0
    assert_close(saving_cm, 16.1327, 1e-3, "v0 reduccion teorica frente a b=a [cm]")

    rho = stroboscopic_multiplier(BASE_V0)
    assert_close(rho, 1.1253517471925912e-7, 1e-12, "v0 multiplicador estroboscopico rho = exp(-T/tau)")

    # Verificar coherencia entre simulacion temporal exacta y analitica
    sim_0439 = simulate_v0(dict(BASE_V0, b=0.439), n_steps=800, n_cycles=3, lens="piecewise")
    assert_close(sim_0439["M_min"], m_0439, 1e-3, "v0 simulacion temporal vs analitica en b=0.439 m")

    # Verificar los 3 lentes disponibles en v0
    for lens in ("linear", "smooth", "piecewise"):
        s = simulate_v0(dict(BASE_V0, b=0.439), n_steps=400, n_cycles=3, lens=lens)
        assert len(s["t"]) >= 401 and math.isfinite(s["M_min"]), f"Lente {lens} fallo"
    print("  [OK] v0 tres lentes (linear, smooth tanh, piecewise) verificados")

    print("\n=== ACEPTACION CIENTIFICA v1 (APC con K y Es separados) ===")
    base_v1 = dict(BASE_V0, b=0.20, Es=2.0, p_min=0.0, p_max=12.0, mr=3.0)

    # K/Es = 1.9 -> K = 3.8 dB
    r19 = simulate_v1(dict(base_v1, K=3.8), n_iter=200, p0=0.5)
    assert_close(r19["p_final"], 7.25379, 1e-4, "v1 K/Es=1.9 -> convergencia p*")
    assert r19["period"] == 1 and not r19["flip_active"], f"Se esperaba periodo 1 estable, obtenido: {r19['regime']}"

    # K/Es = 2.1 -> K = 4.2 dB -> oscilacion periodo 2 entre ~6.4753 y ~8.0323 dB
    r21 = simulate_v1(dict(base_v1, K=4.2), n_iter=200, p0=0.5)
    assert_close(r21["p_tail_min"], 6.4753, 1e-3, "v1 K/Es=2.1 -> cota inferior periodo 2")
    assert_close(r21["p_tail_max"], 8.0323, 1e-3, "v1 K/Es=2.1 -> cota superior periodo 2")
    assert r21["period"] == 2 and r21["flip_active"], f"Se esperaba periodo 2 flip, obtenido: {r21['regime']}"

    # Saturacion: b=0, K=2.5, Es=2, p_max=5, mr=3 -> M_final ~ 0.1418 dB (incumplimiento objetivo, NO caida)
    rsat = simulate_v1(dict(BASE_V0, b=0.0, K=2.5, Es=2.0, p_min=0.0, p_max=5.0, mr=3.0), n_iter=200, p0=0.5)
    assert rsat["p_req"] > 5.0, f"Se esperaba p_req > 5 dB, obtenido {rsat['p_req']}"
    assert_close(rsat["M_final"], 0.1418, 1e-3, "v1 saturacion b=0, p_max=5 -> M_final positivo")
    assert rsat["saturated"] and (not rsat["outage"]) and (not rsat["target_met"]), (
        f"Clasificacion de saturacion incorrecta: {rsat['regime']}"
    )
    assert rsat["regime_code"] == "SATURADO_BORDE", f"Se esperaba SATURADO_BORDE, obtenido {rsat['regime_code']}"
    print(f"  [OK] v1 clasificacion saturacion: {rsat['regime']}")

    print("\n[PASS] test_aceptacion_cientifica.py: TODOS LOS CASOS DE REFERENCIA APROBADOS")

if __name__ == "__main__":
    run_tests()
