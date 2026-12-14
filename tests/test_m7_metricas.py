# tests/test_m7_metricas.py · Generador automatizado de p3_dashboard/data/metricas.json
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from p3_dashboard.modules.performance import compute_metrics


def compute_and_save_metrics():
    payload = compute_metrics()
    out_path = ROOT / "p3_dashboard" / "data" / "metricas.json"
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    assert payload["metricas"]["error"]["cumple"], "Métrica de error no cumple"
    assert payload["metricas"]["tiempo"]["cumple"], "Métrica de tiempo no cumple"
    assert payload["metricas"]["robustez"]["cumple"], "Métrica de robustez no cumple"
    assert payload["metricas"]["utilidad"]["cumple"], "Métrica de utilidad no cumple"

    v0_t50 = payload["metricas"]["tiempo"]["valores"]["v0_t50_ms"]
    v0_t95 = payload["metricas"]["tiempo"]["valores"]["v0_t95_ms"]
    v1_t50 = payload["metricas"]["tiempo"]["valores"]["v1_t50_ms"]
    r_val = payload["metricas"]["robustez"]["valores"]["R"]
    n_lhs = payload["metricas"]["robustez"]["valores"]["N_perturbaciones"]
    match_n = payload["metricas"]["robustez"]["valores"]["coincidencias"]
    delta_d = payload["metricas"]["utilidad"]["valores"]["delta_d_vs_contacto_cm"]

    print(
        f"[PASS] test_m7_metricas.py: metricas.json generado | "
        f"v0 t50={v0_t50:.3f} ms (t95={v0_t95:.3f} ms), v1 t50={v1_t50:.3f} ms, "
        f"R={r_val:.3f} ({match_n}/{n_lhs}), Delta_d={delta_d:.2f} cm"
    )


if __name__ == "__main__":
    compute_and_save_metrics()
