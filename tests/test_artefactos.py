# tests/test_artefactos.py · Pruebas contra artefactos numericos (refinamiento, 3 CI, ida/vuelta)
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p1_modelo.models.v0 import simulate_v0, analytic_periodic_v0
from p1_modelo.models.v1 import simulate_v1

BASE = {"b": 0.439, "a": 0.60, "T": 4.0, "tau": 0.25, "DeltaL": 20.0, "M0": 15.0, "Aa": 0.0}

def run_tests():
    # 1. Refinamiento temporal h vs h/2 en v0 (lente piecewise y lente smooth)
    s_400 = simulate_v0(BASE, n_steps=400, n_cycles=3, lens="piecewise")
    s_800 = simulate_v0(BASE, n_steps=800, n_cycles=3, lens="piecewise")
    err_ref_pw = abs(s_400["M_min"] - s_800["M_min"])
    assert err_ref_pw < 1e-12, f"Refinamiento piecewise excede tol: {err_ref_pw}"

    sm_400 = simulate_v0(BASE, n_steps=400, n_cycles=4, lens="smooth")
    sm_800 = simulate_v0(BASE, n_steps=800, n_cycles=4, lens="smooth")
    err_ref_sm = abs(sm_400["M_min"] - sm_800["M_min"])
    assert err_ref_sm < 1e-4, f"Refinamiento smooth excede tol: {err_ref_sm}"

    # 2. Tres condiciones iniciales distintas en v0 (x0 = 0.01, 0.50, 1.00)
    m_ics = [simulate_v0(BASE, n_steps=400, n_cycles=3, x0=x0)["M_min"] for x0 in (0.01, 0.50, 1.00)]
    spread_v0 = max(m_ics) - min(m_ics)
    assert spread_v0 < 1e-10, f"Insensibilidad a 3 CI fallo en v0: spread={spread_v0}"

    # 3. Tres condiciones iniciales distintas en v1 estable (p0 = 0.1, 4.0, 11.0)
    v1_p = dict(BASE, b=0.20, K=3.0, Es=2.0, p_min=0.0, p_max=12.0, mr=3.0)
    p_ics = [simulate_v1(v1_p, n_iter=200, p0=p0)["p_final"] for p0 in (0.1, 4.0, 11.0)]
    spread_v1 = max(p_ics) - min(p_ics)
    assert spread_v1 < 1e-6, f"Insensibilidad a 3 CI fallo en v1: spread={spread_v1}"

    # 4. Barrido de ida y vuelta en b (sin histeresis en v0)
    bs = [-0.80 + 0.08 * i for i in range(21)]
    fwd, rev = [], []
    x_fwd = 0.01
    for bv in bs:
        res = simulate_v0(dict(BASE, b=bv), n_steps=200, n_cycles=3, x0=x_fwd)
        fwd.append(res["M_min"])
        x_fwd = res["x"][-1]
    x_rev = 1.0
    for bv in reversed(bs):
        res = simulate_v0(dict(BASE, b=bv), n_steps=200, n_cycles=3, x0=x_rev)
        rev.append(res["M_min"])
        x_rev = res["x"][-1]
    rev.reverse()
    max_hyst = max(abs(a - b) for a, b in zip(fwd, rev))
    assert max_hyst < 1e-10, f"Artefacto de histeresis detectado en v0: {max_hyst}"

    print(
        f"[PASS] test_artefactos.py: ref_pw={err_ref_pw:.2e} dB, ref_sm={err_ref_sm:.2e} dB, "
        f"spread_3CI_v0={spread_v0:.2e} dB, spread_3CI_v1={spread_v1:.2e} dB, ida_vuelta={max_hyst:.2e} dB"
    )

if __name__ == "__main__":
    run_tests()
