# tests/test_optimizacion_2_1.py · Pruebas de Fase 4 (duración analítica, estados operativos, Pareto y conversión estructural)
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p1_modelo.models.v0 import analytic_outage_duration_v0, simulate_v0
from p1_modelo.models.v1 import simulate_v1
from p3_dashboard.modules.advanced_analysis import design_advisor

BASE = {
    "b": 0.439, "a": 0.60, "T": 4.0, "tau": 0.25,
    "DeltaL": 20.0, "M0": 15.0, "Aa": 0.0,
    "f_ghz": 26.0, "d_m": 200.0,
    "mr": 3.0, "K": 3.0, "Es": 2.0, "p_min": 0.0, "p_max": 12.0,
}


def run_tests():
    # 1. Duración analítica exacta bajo umbral M < 0 dB frente a simulación temporal
    for bv in (0.30, 0.20, 0.0):
        p = dict(BASE, b=bv)
        an = analytic_outage_duration_v0(p)
        sim = simulate_v0(p, n_steps=800, n_cycles=3, lens="piecewise")["outage_duration_s"]
        assert abs(an - sim) <= 0.01, f"Duración analítica difiere en b={bv}: an={an:.5f} vs sim={sim:.5f}"
    print("  [OK] analytic_outage_duration_v0 coincide con simulación en b={0.30, 0.20, 0.00}")

    # 2. Estados operativos exactos
    s_070 = simulate_v1(dict(BASE, b=0.70), n_iter=200, p0=0.5)
    assert s_070["estado_operativo"] == "Servicio disponible sin refuerzo", s_070["estado_operativo"]

    s_0439 = simulate_v1(dict(BASE, b=0.439), n_iter=200, p0=0.5)
    assert s_0439["estado_operativo"] == "Margen objetivo alcanzado mediante APC", s_0439["estado_operativo"]
    assert s_0439["servicio_sin_apc"] is True

    s_flip = simulate_v1(dict(BASE, b=0.20, K=4.2, Es=2.0), n_iter=200, p0=0.5)
    assert s_flip["estado_operativo"] == "Oscilación de período dos", s_flip["estado_operativo"]

    s_sat = simulate_v1(dict(BASE, b=0.0, K=2.5, Es=2.0, p_max=5.0, mr=3.0), n_iter=200, p0=0.5)
    assert s_sat["estado_operativo"] == "Margen objetivo no alcanzado", s_sat["estado_operativo"]
    print("  [OK] Estados operativos y servicio_sin_apc verificados en los 4 regímenes")

    # 3. b=0.439, p_max_avail=8 -> sin alternativa D (B ya cumple)
    adv_ok = design_advisor({"M_min_req": 0.0, "mr_target": 3.0, "p_max_avail": 8.0, "geometry_mode": "despeje"}, dict(BASE, b=0.439))
    ids_ok = [a["id"] for a in adv_ok["alternatives"]]
    assert "D_ampliar_pmax" not in ids_ok, f"No debería recomendar D cuando B ya cumple: {ids_ok}"
    assert all(a["costo_estimado"] is None for a in adv_ok["alternatives"]), "Costo debe ser None sin entrada de usuario"
    assert all(a["delta_altura_cm"] is None for a in adv_ok["alternatives"]), "En modo despeje no debe afirmar altura estructural"
    print("  [OK] Sin alternativa D redundante y costo/altura nulos cuando no aplica")

    # 4. b=0.20, p_max_avail=5 -> D y E presentes
    adv_sat = design_advisor({"M_min_req": 0.0, "mr_target": 3.0, "p_max_avail": 5.0, "geometry_mode": "tx", "s_obs_m": 100.0}, dict(BASE, b=0.20))
    ids_sat = [a["id"] for a in adv_sat["alternatives"]]
    assert "D_ampliar_pmax" in ids_sat and "E_combinado" in ids_sat, f"Faltan D o E en saturación: {ids_sat}"

    # 5. Conversión estructural Tx en s = d/2 -> Δh = 2 * Δb
    alt_c = next(a for a in adv_sat["alternatives"] if a["id"] == "C_aumentar_despeje")
    assert abs(alt_c["delta_altura_cm"] - 2.0 * alt_c["delta_despeje_cm"]) <= 0.05, (
        f"Conversión Tx en d/2 esperada 2*Δb: {alt_c['delta_altura_cm']} vs {alt_c['delta_despeje_cm']}"
    )
    print(f"  [OK] Conversión estructural Tx en s=d/2: Δb={alt_c['delta_despeje_cm']} cm -> Δh={alt_c['delta_altura_cm']} cm")

    # 6. Frente de Pareto estrictamente no dominado
    pareto = adv_sat["pareto"]
    assert len(pareto) >= 2
    for i, a in enumerate(pareto):
        for j, b_pt in enumerate(pareto):
            if i == j:
                continue
            dom = (
                b_pt["delta_despeje_cm"] <= a["delta_despeje_cm"] + 1e-9
                and b_pt["p_req_dB"] <= a["p_req_dB"] + 1e-9
                and (
                    b_pt["delta_despeje_cm"] < a["delta_despeje_cm"] - 1e-9
                    or b_pt["p_req_dB"] < a["p_req_dB"] - 1e-9
                )
            )
            assert not dom, f"Punto dominado en Pareto: {a} dominado por {b_pt}"
    print(f"  [OK] Frente de Pareto estrictamente no dominado ({len(pareto)} puntos)")

    print("[PASS] test_optimizacion_2_1.py: TODAS LAS VERIFICACIONES DE FASE 4 APROBADAS")


if __name__ == "__main__":
    run_tests()
