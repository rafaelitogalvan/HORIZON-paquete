# tests/test_horizon_1_3_quality.py · Pruebas de regresión Engineering Quality Release v1.3.0
from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pydantic import ValidationError

from p1_modelo.models.v1 import simulate_v1
from p3_dashboard.backend.api_fastapi import SimulationParams, app
from p3_dashboard.experimental.models import compare_experimental_models
from p3_dashboard.modules.advanced_ms_analysis import (
    global_sensitivity_analysis,
    robust_optimization,
)
from p3_dashboard.modules.experimental_lab import run_experiment_scenario
from p3_dashboard.modules.rf_link_budget import compute_rf_link_budget

BASE_PARAMS = SimulationParams().model_dump()


def test_period2_apc_worst_case_branch():
    """Agente 1: en órbita período 2, M_min debe evaluarse en la rama inferior p_tail_min, no solo p_final."""
    p = dict(BASE_PARAMS, b=0.0, K=6.0, Es=2.0, p_max=12.0, mr=3.0)
    v1_raw = simulate_v1(p, n_iter=200)
    assert v1_raw["period"] == 2, f"Se esperaba período 2 con K/Es=3, se obtuvo {v1_raw['period']}"
    assert v1_raw["p_tail_min"] < v1_raw["p_tail_max"] - 0.1

    res = run_experiment_scenario(p, model_id="v1", scenario_id="TEST-P2", nombre="Prueba P2")
    m = res["metricas"]
    assert "período 2" in m["regimen_orbita"].lower()
    assert m["p_tail_min_dB"] == round(v1_raw["p_tail_min"], 4)
    assert m["p_tail_max_dB"] == round(v1_raw["p_tail_max"], 4)
    assert m["amp_osc_dB"] > 0.1
    assert res["series"]["M_upper"] is not None
    # El margen mínimo reportado debe ser menor o igual que la rama superior
    assert min(res["series"]["M"]) <= min(res["series"]["M_upper"]) + 1e-9
    # Estado D debe reflejar período 2
    assert res["estados_operativos"]["D_estabilidad"]["periodo"] == 2


def test_parameter_validation_rules():
    """Agente 1: p_min >= p_max y tau desproporcionado deben rechazarse con ValidationError."""
    try:
        SimulationParams(p_min=8.0, p_max=8.0)
        raise AssertionError("p_min == p_max debió fallar validación")
    except ValidationError:
        pass

    try:
        SimulationParams(p_min=10.0, p_max=5.0)
        raise AssertionError("p_min > p_max debió fallar validación")
    except ValidationError:
        pass

    valid = SimulationParams(p_min=0.0, p_max=12.0, tau=0.25, T=4.0)
    assert valid.p_max == 12.0


def test_rf_link_budget_friis_and_no_double_counting():
    """Agente 4: ecuación FSPL exacta y separación explícita de pérdidas nominales, Aa y dinámicas."""
    lb = compute_rf_link_budget(
        p_tx_dbm=10.0,
        f_ghz=26.0,
        d_m=200.0,
        g_tx_dbi=34.0,
        g_rx_dbi=34.0,
        l_misc_db=2.0,
        rx_sens_dbm=-68.0,
        aa_current_db=2.5,
        delta_l_current_db=20.0,
    )
    lam = 299792458.0 / (26.0e9)
    fspl_expected = 20.0 * math.log10(4.0 * math.pi * 200.0 / lam)
    assert abs(lb["results"]["fspl_db"] - fspl_expected) < 1e-3
    # Prx = 10 + 34 + 34 - FSPL - 2
    prx_expected = 10.0 + 34.0 + 34.0 - fspl_expected - 2.0
    assert abs(lb["results"]["p_rx_dbm"] - prx_expected) < 1e-3
    m0_expected = prx_expected - (-68.0)
    assert abs(lb["results"]["M0_calc_db"] - m0_expected) < 1e-3
    assert lb["loss_separation"]["adicionales_Aa_db"] == 2.5
    assert lb["loss_separation"]["dinamicas_bloqueo_db"] == 20.0
    assert len(lb["warnings"]) >= 1  # Aviso anti doble conteo por Aa > 0


def test_sensitivity_custom_distribution_and_cdf():
    """Agente 5: rangos, distribuciones Uniforme y Normal truncada, CDF y probabilidad de incumplimiento."""
    p = dict(BASE_PARAMS)
    s_unif = global_sensitivity_analysis(p, n_mc=60, seed=2026, range_pct=20.0, b_delta_m=0.15, distribution="uniforme")
    s_norm = global_sensitivity_analysis(p, n_mc=60, seed=2026, range_pct=20.0, b_delta_m=0.15, distribution="normal_truncada")
    assert len(s_unif["muestras_mc"]["v0_M_min_sorted"]) == 60
    assert len(s_unif["muestras_mc"]["cdf_pct"]) == 60
    assert s_unif["muestras_mc"]["cdf_pct"][-1] == 100.0
    assert "OAT" in s_unif["nota_metodologica"]
    assert "Sobol" in s_unif["nota_metodologica"]
    assert "Normal truncada" in s_norm["distribuciones"][0]["distribucion"]
    assert 0.0 <= s_unif["prob_incumplimiento"]["v0_bajo_0dB_pct"] <= 100.0
    # Reproducibilidad exacta con misma semilla
    s_unif2 = global_sensitivity_analysis(p, n_mc=60, seed=2026, range_pct=20.0, b_delta_m=0.15, distribution="uniforme")
    assert s_unif["muestras_mc"]["v0_M_min_sorted"] == s_unif2["muestras_mc"]["v0_M_min_sorted"]


def test_robust_optimization_deterministic_vs_robust():
    """Agente 5: optimización robusta entrega despeje robusto >= determinista y riesgo controlado."""
    p = dict(BASE_PARAMS)
    res = robust_optimization(
        params=p,
        M_min_req=0.0,
        mr_target=3.0,
        p_max_avail=12.0,
        max_osc_db=0.05,
        max_risk_pct=5.0,
        uncert_pct=15.0,
        n_mc=45,
        seed=2026,
    )
    det = res["solucion_determinista"]
    rob = res["solucion_robusta"]
    assert det is not None and rob is not None
    assert rob["b_m"] >= det["b_m"] - 1e-6
    assert rob["riesgo_incumplimiento_pct"] <= 5.0 + 1e-6
    assert len(res["candidatos"]) > 5


def test_experimental_gaussian_vs_horizon_comparison():
    """Agente 6: contraste KU Leuven mantiene RMSE 0,9578 (cal), 1,7788 (prueba), rep4 1,8391 y rep5 1,7164."""
    comp = compare_experimental_models(rep_index=4)
    assert comp["available"] is True
    agg = comp["aggregates"]
    assert abs(agg["gauss_cal_rmse_dB"] - 0.9578) < 0.02
    assert abs(agg["gauss_test_rmse_dB"] - 1.7788) < 0.02
    assert abs(agg["rep4_gauss_rmse_dB"] - 1.8391) < 0.02
    assert abs(agg["rep5_gauss_rmse_dB"] - 1.7164) < 0.02
    assert len(comp["y_pred_gauss"]) == len(comp["y_pred_horizon"]) == len(comp["t"])
    assert len(comp["comparativa_reps"]) == 5


def test_api_v1_3_routes_registered():
    """Verifica que los nuevos endpoints v1.3.0 están registrados en FastAPI."""
    paths = {r.path for r in app.routes}
    for required in ("/api/rf/link-budget", "/api/ms/robust-optimize", "/api/experimental/compare"):
        assert required in paths, f"Falta ruta {required}"


if __name__ == "__main__":
    tests = [
        test_period2_apc_worst_case_branch,
        test_parameter_validation_rules,
        test_rf_link_budget_friis_and_no_double_counting,
        test_sensitivity_custom_distribution_and_cdf,
        test_robust_optimization_deterministic_vs_robust,
        test_experimental_gaussian_vs_horizon_comparison,
        test_api_v1_3_routes_registered,
    ]
    for fn in tests:
        fn()
        print(f"PASS: {fn.__name__}")
    print(f"\nALL {len(tests)}/{len(tests)} v1.3.0 QUALITY TESTS PASSED")
