# tests/test_kuleuven_reproduccion.py · Verificación fiel de datos KU Leuven 26 GHz
import csv
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p3_dashboard.experimental.kuleuven import load_activity01_cache
from p3_dashboard.experimental.models import calibrate_experimental, evaluate_experimental

REF_CSV = Path(r"C:\Users\ESTUDIANTE\.gemini\antigravity\scratch\E18_Concurso_PRO\atlas_v03\resultados\metricas.csv")


def run_tests():
    data = load_activity01_cache(auto_download=False)
    if data is None:
        print("[PENDIENTE] test_kuleuven_reproduccion.py: caché kuleuven_activity01.json ausente")
        return

    assert data["rx_zero_based"] == 3, f"Se esperaba RX=3, obtenido {data['rx_zero_based']}"
    gb = data["gaussian_baseline"]
    amp = gb["amplitude_dB"]
    sig = gb["sigma_s"]
    assert abs(amp - 9.33338012) <= 0.05, f"Amplitud fuera de tolerancia: {amp}"
    assert abs(sig - 0.22608775) <= 0.005, f"Ancho sigma fuera de tolerancia: {sig}"

    expected_centers = [4.14, 3.83, 5.29, 5.415, 5.35]
    for k, (got, exp) in enumerate(zip(data["centers_s"], expected_centers), start=1):
        assert abs(got - exp) <= 0.006, f"Centro rep {k} fuera de rango: {got} vs {exp}"

    if REF_CSV.exists():
        with REF_CSV.open("r", encoding="utf-8") as fh:
            rows = list(csv.DictReader(fh))
        for got, ref in zip(gb["metrics_by_rep"], rows):
            ref_rmse = float(ref["RMSE_dB"])
            ref_mae = float(ref["MAE_dB"])
            assert abs(got["rmse_dB"] - ref_rmse) <= 0.02, f"RMSE rep {got['rep']} difiere: {got['rmse_dB']} vs {ref_rmse}"
            assert abs(got["mae_dB"] - ref_mae) <= 0.01, f"MAE rep {got['rep']} difiere: {got['mae_dB']} vs {ref_mae}"

    rmse_cal = math.sqrt(sum(r["rmse_dB"] ** 2 for r in gb["metrics_by_rep"][:3]) / 3.0)
    rmse_test = math.sqrt(sum(r["rmse_dB"] ** 2 for r in gb["metrics_by_rep"][3:]) / 2.0)

    # Verificar que las repeticiones reservadas 4-5 nunca entran en la calibración
    corrupted = dict(data, Y=[list(row) for row in data["Y"]])
    corrupted["Y"][3] = [-40.0] * len(corrupted["Y"][3])
    corrupted["Y"][4] = [-40.0] * len(corrupted["Y"][4])
    cal_orig = calibrate_experimental("gaussiano", override_data=data)
    cal_corr = calibrate_experimental("gaussiano", override_data=corrupted)
    assert cal_orig == cal_corr, f"Fuga de datos de prueba en calibración: {cal_orig} != {cal_corr}"

    # Verificar evaluación del modelo filtro HORIZON ante un evento
    cal_hz = calibrate_experimental("filtro_horizon", override_data=data)
    ev_hz = evaluate_experimental("filtro_horizon", cal_hz, rep_index=4, override_data=data)
    assert ev_hz["available"] and len(ev_hz["metrics_by_rep"]) == 5
    assert ev_hz["aggregates"]["rmse_calibracion_dB"] > 0 and ev_hz["aggregates"]["rmse_prueba_dB"] > 0

    print(
        f"[PASS] test_kuleuven_reproduccion.py: RX=3, A={amp:.5f} dB, sigma={sig:.5f} s | "
        f"RMSE agregado cal={rmse_cal:.4f} dB, prueba={rmse_test:.4f} dB | "
        f"filtro_horizon={cal_hz}"
    )


if __name__ == "__main__":
    run_tests()
