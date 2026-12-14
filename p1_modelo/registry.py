# p1_modelo/registry.py · Registro modular de versiones del modelo (M0)
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Tuple

@dataclass
class ModelVersion:
    id: str                         # "v0", "v1", "lit-ITUR-P526"
    semver: str                     # "0.1.0", "1.0.0", "ref-2019"
    nombre: str                     # Nombre legible del modelo
    rhs: Callable                   # Función pura f(t, x, p) o mapa discreto
    simulate: Callable              # Ejecutor de simulación estándar
    params: Dict[str, Tuple[float, str, float, float]]  # nombre -> (default, unidad, min, max)
    ecuaciones: str                 # Ecuaciones principales en texto/LaTeX
    supuestos: List[str] = field(default_factory=list)
    cambios: str = ""               # Qué cambia respecto a la versión anterior y por qué
    fuente: str = "propio"          # "propio" o cita completa de la literatura

REGISTRY: Dict[str, ModelVersion] = {}

def register(mv: ModelVersion) -> ModelVersion:
    REGISTRY[mv.id] = mv
    return mv

def get_model(model_id: str) -> ModelVersion:
    if model_id not in REGISTRY:
        raise KeyError(f"Modelo '{model_id}' no registrado. Disponibles: {list(REGISTRY.keys())}")
    return REGISTRY[model_id]

def list_models() -> List[str]:
    return list(REGISTRY.keys())
