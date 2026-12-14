# tests/test_m5.py · Pruebas M5: A=B < 1e-12 y version fantasma v-test (Incremento I2)
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import p1_modelo  # noqa: F401
from p1_modelo.registry import REGISTRY, ModelVersion, register
from p1_modelo.models.v0 import PARAMS_V0, rhs_v0, simulate_v0
from p3_dashboard.modules.m5_versiones import list_registered_models, compare_versions

def run_tests():
    # 1. Prueba A = B para todos los modelos registrados (< 1e-12)
    base_params = {"b": 0.439, "a": 0.60, "T": 4.0, "tau": 0.25, "DeltaL": 20.0, "M0": 15.0, "Aa": 0.0, "K": 3.0, "Es": 2.0}
    for m in list_registered_models():
        mid = m["id"]
        cmp_res = compare_versions(mid, mid, base_params)
        assert cmp_res["max_abs_diff_dB"] < 1e-12, f"A=B fallo en {mid}: diff={cmp_res['max_abs_diff_dB']}"
        assert cmp_res["identity_check_pass"] is True, f"identity_check_pass falso en {mid}"
        print(f"  [OK] Prueba A = B en '{mid}': max_abs_diff = {cmp_res['max_abs_diff_dB']:.2e} dB (< 1e-12)")

    # 2. Prueba de version fantasma v-test (debe aparecer y compararse SIN tocar M5)
    ghost = ModelVersion(
        id="v-test",
        semver="0.0.1-ghost",
        nombre="Version Fantasma de Prueba Modular",
        rhs=rhs_v0,
        simulate=lambda p: simulate_v0(dict(p, Aa=p.get("Aa", 0.0) + 1.0)),
        params=PARAMS_V0,
        ecuaciones="M_ghost(t) = M_v0(t) - 1 dB",
        supuestos=["Version temporal de prueba modular para verificar desacoplamiento de M5."],
        cambios="Anade 1 dB de atenuacion extra para validar deteccion dinamica.",
        fuente="prueba_modular",
    )
    try:
        register(ghost)
        ids_now = [m["id"] for m in list_registered_models()]
        assert "v-test" in ids_now, "M5 no detecto la version fantasma v-test dinamicamente"
        cmp_ghost = compare_versions("v0", "v-test", base_params)
        assert abs(cmp_ghost["delta_M_min_dB"] - (-1.0)) < 1e-9, (
            f"Delta esperado -1.0 dB en v-test, obtenido {cmp_ghost['delta_M_min_dB']}"
        )
        print(f"  [OK] Prueba version fantasma 'v-test': detectada automaticamente, delta_M_min = {cmp_ghost['delta_M_min_dB']:.6f} dB")
    finally:
        REGISTRY.pop("v-test", None)

    print("[PASS] test_m5.py: A=B (< 1e-12) y version fantasma APROBADAS")

if __name__ == "__main__":
    run_tests()
