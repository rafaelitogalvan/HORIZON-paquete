# tests/test_registro.py · Prueba «registro sano» (Incremento I0 · Taller P3)
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import p1_modelo  # noqa: F401
from p1_modelo.registry import REGISTRY, get_model, list_models

REQUIRED_FIELDS = ("id", "semver", "nombre", "rhs", "simulate", "params", "ecuaciones", "supuestos", "cambios", "fuente")

def run_tests():
    ids = list_models()
    assert len(ids) >= 3, f"Se esperaban al menos 3 modelos registrados, encontrados: {ids}"
    for mid in ("v0", "v1", "lit-ITUR-P526"):
        assert mid in ids, f"Falta el modelo obligatorio '{mid}' en el registro"

    for mid in ids:
        mv = get_model(mid)
        for field in REQUIRED_FIELDS:
            val = getattr(mv, field, None)
            assert val is not None and val != "", f"Campo '{field}' vacio en modelo '{mid}'"
        assert callable(mv.rhs), f"rhs no es invocable en '{mid}'"
        assert callable(mv.simulate), f"simulate no es invocable en '{mid}'"
        assert isinstance(mv.params, dict) and len(mv.params) > 0, f"params invalido en '{mid}'"
        for pname, pspec in mv.params.items():
            assert len(pspec) == 4, f"Especificacion de parametro '{pname}' en '{mid}' debe tener (default, unidad, min, max)"
            default, unit, lo, hi = pspec
            assert lo <= default <= hi, f"Default fuera de rango para '{pname}' en '{mid}': {default} no esta en [{lo}, {hi}]"
            assert isinstance(unit, str) and len(unit) > 0, f"Unidad vacia para '{pname}' en '{mid}'"
        # Prueba de ejecucion basica con defaults
        defaults = {k: v[0] for k, v in mv.params.items()}
        out = mv.simulate(defaults)
        assert isinstance(out, dict) and len(out) > 0, f"simulate() devolvio salida vacia en '{mid}'"

    print(f"[PASS] test_registro.py: {len(ids)} modelos registrados sanos ({', '.join(ids)})")

if __name__ == "__main__":
    run_tests()
