# tests/test_fresnel_3d_backend.py · Verificación del perfil físico de Fresnel F1(s)
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p3_dashboard.backend.api_fastapi import build_link_profile


def run_tests():
    p = {
        "b": 0.439,
        "a": 0.60,
        "T": 4.0,
        "f_ghz": 26.0,
        "d_m": 200.0,
    }
    prof = build_link_profile(p, t_sim=0.0)
    f1_max = max(prof["f1_upper_m"])
    assert abs(f1_max - 0.759) <= 0.001, f"Radio máximo de Fresnel inesperado: {f1_max:.6f} m"
    assert abs(prof["F1_mid_m"] - f1_max) < 1e-6, "F1_mid_m debe coincidir con el máximo del perfil"
    assert prof["f1_upper_m"][0] == 0.0 and prof["f1_upper_m"][-1] == 0.0, "F1 debe ser 0 en Tx y Rx"
    print(f"[PASS] test_fresnel_3d_backend.py: F1 máx (26 GHz, 200 m) = {f1_max:.6f} m")


if __name__ == "__main__":
    run_tests()
