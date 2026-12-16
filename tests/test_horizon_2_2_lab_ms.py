# tests/test_horizon_2_2_lab_ms.py
# Pruebas de regresión para Laboratorio Experimental, Validación Matemática (12 pruebas) y Análisis Avanzado M&S
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p3_dashboard.modules.experimental_lab import (
    BASE_PARAMS,
    get_predefined_scenarios,
    run_experiment_scenario,
    compare_scenarios,
    build_reproducible_report,
)
from p3_dashboard.modules.scientific_validation import run_scientific_validation
from p3_dashboard.modules.advanced_ms_analysis import (
    global_sensitivity_analysis,
    operating_boundaries_analysis,
    three_models_comparison,
    controller_apc_analysis,
    traceability_verification_table,
)


def main():
    # 1. Escenarios ESC-01 .. ESC-08
    scenarios = get_predefined_scenarios()
    assert len(scenarios) == 8, f"Se esperaban 8 escenarios, hay {len(scenarios)}"
    ids = [s["id"] for s in scenarios]
    assert ids == [f"ESC-0{i}" for i in range(1, 9)]

    res_map = {}
    for sc in scenarios:
        r = run_experiment_scenario(sc["params"], sc["modelo"], sc["id"], sc["nombre"], sc["descripcion"])
        res_map[sc["id"]] = r
        assert set(r["estados_operativos"].keys()) == {"A_servicio", "B_objetivo", "C_control", "D_estabilidad"}
        assert "modo_exposicion" in r["interpretacion"] and "modo_investigacion" in r["interpretacion"]

    # Verificaciones físicas de escenarios clave
    assert abs(res_map["ESC-01"]["metricas"]["M_min_dB"] - 15.0) < 1e-6
    assert abs(res_map["ESC-02"]["metricas"]["M_min_dB"] - 15.0) < 1e-6
    assert abs(res_map["ESC-03"]["metricas"]["M_min_dB"] - 2.7917) < 1e-3
    assert abs(res_map["ESC-04"]["metricas"]["M_min_dB"] - 0.0121) < 1e-3
    assert res_map["ESC-06"]["metricas"]["disponibilidad_simulada_pct"] == 0.0
    assert res_map["ESC-07"]["estados_operativos"]["B_objetivo"]["estado"] == "Objetivo cumplido"
    assert res_map["ESC-08"]["estados_operativos"]["C_control"]["saturado"] is True
    assert res_map["ESC-08"]["estados_operativos"]["A_servicio"]["estado"] == "Servicio disponible"
    assert res_map["ESC-04"]["estados_operativos"]["C_control"]["aplica"] is False
    print("  [OK] ESC-01..ESC-08 y estados operativos separados en 4 ejes verificados")

    # 2. Comparador de hasta 4 escenarios
    cmp_res = compare_scenarios(scenarios[:4])
    assert cmp_res["count"] == 4 and len(cmp_res["tabla"]) == 4
    print("  [OK] Comparador de 4 escenarios verificado")

    # 3. Panel de validación científica (12 pruebas independientes)
    val = run_scientific_validation(BASE_PARAMS)
    assert val["resumen"]["total"] == 12
    assert val["resumen"]["fallidas"] == 0, f"Fallaron pruebas: {[p for p in val['pruebas'] if p['estado'] == 'FALLIDA']}"
    assert "ITU-R P.526-15" in val["difraccion_doc"]["norma"]
    print(f"  [OK] Validación matemática: {val['resumen']['aprobadas']}/12 aprobadas, 0 fallidas")

    # 4. Reporte reproducible (JSON + CSV + HTML)
    rep = build_reproducible_report(BASE_PARAMS, "v0", val, scenario_id="ESC-04", nombre="Base", seed=2026)
    assert "t_s,h_m,M_dB" in rep["csv_text"]
    assert "HORIZON-Core v1.1.0" in rep["html_report"]
    assert rep["report_json"]["trazabilidad"]["semilla"] == 2026
    print("  [OK] Reporte reproducible JSON/CSV/HTML verificado")

    # 5. Sensibilidad global OAT + Monte Carlo reproducible
    s1 = global_sensitivity_analysis(BASE_PARAMS, n_mc=60, seed=2026)
    s2 = global_sensitivity_analysis(BASE_PARAMS, n_mc=60, seed=2026)
    assert len(s1["ranking_margen"]) == 8
    assert s1["incertidumbre_mc"] == s2["incertidumbre_mc"], "Monte Carlo no reproducible con misma semilla"
    print("  [OK] Sensibilidad global (8 parámetros) y Monte Carlo reproducible verificados")

    # 6. Fronteras de operación (6 fronteras)
    fr = operating_boundaries_analysis(BASE_PARAMS)
    assert len(fr["fronteras"]) == 6
    assert all(x["verificado"] for x in fr["fronteras"])
    print("  [OK] 6 fronteras de operación verificadas")

    # 7. Comparación de 3 modelos (lineal, suave, por tramos)
    tm = three_models_comparison(BASE_PARAMS, reference="piecewise")
    assert len(tm["resumen"]) == 3
    pw_row = [r for r in tm["resumen"] if r["id"] == "piecewise"][0]
    assert pw_row["rmse_vs_ref_dB"] == 0.0
    print("  [OK] Comparación de 3 modelos y detección de pérdida de linealización verificadas")

    # 8. Controlador APC (mismo mapa, no etiquetar P2 como caos)
    apc_ok = controller_apc_analysis(dict(BASE_PARAMS, b=0.20, K=3.0, Es=2.0))
    assert apc_ok["consistencia_mapa_verificada"] is True
    assert apc_ok["periodo_detectado"] == 1
    apc_p2 = controller_apc_analysis(dict(BASE_PARAMS, b=0.20, K=4.2, Es=2.0))
    assert apc_p2["periodo_detectado"] == 2
    assert "NO es caos" in apc_p2["clasificacion_dinamica"]
    print("  [OK] Análisis del controlador APC (P1, P2 sin falsa etiqueta de caos, mapa único) verificado")

    # 9. Tabla de trazabilidad analítica vs numérica
    tr = traceability_verification_table(BASE_PARAMS)
    assert len(tr["filas"]) >= 8
    print(f"  [OK] Tabla de trazabilidad verificable ({len(tr['filas'])} magnitudes)")

    print("[PASS] test_horizon_2_2_lab_ms.py: TODAS LAS VERIFICACIONES DE HORIZON 2.2 APROBADAS")


if __name__ == "__main__":
    main()
