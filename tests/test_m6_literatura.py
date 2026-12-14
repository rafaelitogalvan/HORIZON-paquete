# tests/test_m6_literatura.py · Prueba de reproduccion y trazabilidad de literatura (M6 · Incremento I3)
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p1_modelo.models.lit_itur_p526 import fresnel_radius, ked_loss_db, simulate_itur

def run_tests():
    # 1. Verificar archivos obligatorios de M6
    bib_path = ROOT / "p3_dashboard" / "literatura" / "referencia.bib"
    lit_json = ROOT / "p3_dashboard" / "data" / "literatura.json"
    assert bib_path.exists() and bib_path.stat().st_size > 200, "Falta referencia.bib"
    assert lit_json.exists(), "Falta literatura.json"

    bib_text = bib_path.read_text(encoding="utf-8")
    for token in ("ITUR_P526_15", "10.1155/2017/2961090", "10.1109/LAWP.2016.2629023", "10.48804/UBHZKF"):
        assert token in bib_text, f"Falta entrada o DOI '{token}' en referencia.bib"

    data = json.loads(lit_json.read_text(encoding="utf-8"))
    assert len(data["tabla_equivalencia_variables"]) >= 4, "Tabla de equivalencia incompleta"
    assert len(data["contraste_experimental_kuleuven"]["registros"]) == 5, "Faltan registros KU Leuven"

    # 2. Reproduccion cuantitativa de ITU-R P.526-15
    f1 = fresnel_radius(26.0, 200.0)
    assert abs(f1 - 0.759142) < 1e-3, f"F1 inesperado a 26 GHz / 200 m: {f1}"
    j0 = ked_loss_db(0.0, 26.0, 200.0)
    assert abs(j0 - 6.026) < 0.05, f"J(0) en roce geometrico debe ser ~6.03 dB, obtenido {j0}"
    j_free = ked_loss_db(0.6 * f1, 26.0, 200.0)
    assert j_free == 0.0, f"En despeje >= 0.6*F1 la perdida ITU-R debe ser 0 dB, obtenido {j_free}"

    sim = simulate_itur({"f_ghz": 26.0, "d_m": 200.0, "b": 0.439, "a": 0.60, "M0": 15.0, "Aa": 0.0})
    assert sim["h_min"] < sim["clearance_60_m"], "En b=0.439, a=0.60 el criterio estatico 0.6*F1 se viola"
    assert "SUBIR" in sim["decision"], f"Decision estatica inesperada: {sim['decision']}"

    print(f"[PASS] test_m6_literatura.py: ITU-R P.526-15 reproducido (F1={f1:.3f} m, J(0)={j0:.2f} dB) y 4 referencias verificadas")

if __name__ == "__main__":
    run_tests()
