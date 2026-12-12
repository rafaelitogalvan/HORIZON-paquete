# p1_modelo/models/v1.py · HORIZON-Core v1.0.0 (26 GHz + Fresnel + Control Adaptativo APC con Flip y Saturación)
import math
from typing import Dict, Any, List, Tuple
from ..registry import ModelVersion, register
from .v0 import analytic_periodic_v0
from .lit_itur_p526 import fresnel_radius, ked_loss_db

PARAMS_V1 = {
    "f_ghz":  (26.0, "GHz", 3.5, 60.0),
    "d_m":    (200.0, "m", 50.0, 2000.0),
    "b":      (0.35, "m", -1.15, 1.15),
    "a":      (0.60, "m", 0.0, 0.90),
    "T":      (4.0, "s", 1.0, 10.0),
    "tau":    (0.25, "s", 0.05, 1.0),
    "DeltaL": (20.0, "dB", 5.0, 35.0),
    "M0":     (15.0, "dB", 5.0, 25.0),
    "Aa":     (0.0, "dB", 0.0, 10.0),
    "mr":     (3.0, "dB", 0.0, 10.0),       # Margen objetivo del controlador APC
    "K":      (3.0, "dB", 0.2, 7.0),        # Ganancia máxima de ajuste por ciclo
    "Es":     (2.0, "dB", 0.5, 4.0),        # Escala de respuesta al error
    "p_min":  (0.0, "dB", 0.0, 5.0),        # Mínimo refuerzo de potencia TX
    "p_max":  (8.0, "dB", 2.0, 18.0),       # Techo de saturación de potencia TX
}

def analytic_flip_threshold() -> float:
    """Valor crítico analítico exacto de la bifurcación flip (duplicación de período):
    e_{k+1} = e_k - K*tanh(e_k/Es) -> F'(0) = 1 - K/Es = -1 => (K/Es)_crit = 2.0
    """
    return 2.0

def analytic_saturation_power(p: Dict[str, float]) -> Tuple[float, float]:
    """Calcula la potencia requerida p* [dB] para sostener el margen objetivo mr
    en el peor instante del ciclo filtrado, y el déficit si cruza el borde p_max.
    """
    _, M_min_v0, _ = analytic_periodic_v0(p)
    mr = p.get("mr", 3.0)
    p_max = p.get("p_max", 8.0)
    p_min = p.get("p_min", 0.0)
    p_req = mr - M_min_v0
    p_eq = min(max(p_req, p_min), p_max)
    deficit = max(0.0, p_req - p_max)
    return p_req, deficit

def step_apc_v1(pk: float, M_base: float, p: Dict[str, float]) -> Tuple[float, float]:
    """Un paso del controlador discreto no lineal con saturación de hardware:
    p_{k+1} = sat_{[p_min, p_max]}( p_k + K * tanh((mr - (M_base + p_k)) / Es) )
    """
    mr = p.get("mr", 3.0)
    K = p.get("K", 3.0)
    Es = p.get("Es", 2.0)
    p_min = p.get("p_min", 0.0)
    p_max = p.get("p_max", 8.0)

    mk = M_base + pk
    ek = mr - mk
    p_next = pk + K * math.tanh(ek / Es)
    p_next = min(max(p_next, p_min), p_max)
    return p_next, M_base + p_next

def rhs_v1(k: int, pk: float, p: Dict[str, float]) -> float:
    _, M_base, _ = analytic_periodic_v0(p)
    p_next, _ = step_apc_v1(pk, M_base, p)
    return p_next

def simulate_v1(p: Dict[str, float], n_iter: int = 120, p0: float = 0.5) -> Dict[str, Any]:
    """Simula la evolución ciclo a ciclo del lazo APC acoplado al enlace filtrado a 26 GHz."""
    _, M_base, blk_pct = analytic_periodic_v0(p)
    f1 = fresnel_radius(p.get("f_ghz", 26.0), p.get("d_m", 200.0))
    gain_ratio = p.get("K", 3.0) / p.get("Es", 2.0)
    p_req, deficit = analytic_saturation_power(p)

    ks = list(range(n_iter + 1))
    ps: List[float] = [min(max(p0, p.get("p_min", 0.0)), p.get("p_max", 8.0))]
    ms: List[float] = [M_base + ps[0]]
    for _ in range(n_iter):
        pn, mn = step_apc_v1(ps[-1], M_base, p)
        ps.append(pn)
        ms.append(mn)

    tail_p = ps[-20:]
    tail_m = ms[-20:]
    amp_osc = max(tail_p) - min(tail_p)
    m_steady_min = min(tail_m)
    saturated = p_req > p.get("p_max", 8.0) + 1e-9
    flip_active = (gain_ratio > 2.0) and (not saturated) and (p_req > p.get("p_min", 0.0))

    if saturated and m_steady_min < 0.0:
        regime = "SATURADO (caída del enlace: subir mástil)"
    elif saturated:
        regime = "SATURADO EN BORDE (sostiene margen pero sin reserva)"
    elif flip_active and amp_osc > 1e-3:
        regime = "INESTABLE FLIP (oscilación período 2: bajar ganancia K/Es < 2)"
    elif M_base >= 0.0:
        regime = "ESTABLE SIN REFUERZO (conservar mástil)"
    else:
        regime = "RESCATADO POR APC (conservar mástil sin obra civil)"

    return {
        "k": ks, "p_tx": ps, "M_cycle": ms,
        "M_base_v0": M_base, "M_steady_min": m_steady_min,
        "p_req": p_req, "deficit_db": deficit,
        "gain_ratio": gain_ratio, "amp_osc_db": amp_osc,
        "F1_m": f1, "blockage_pct": blk_pct,
        "saturated": saturated, "flip_active": flip_active,
        "regime": regime,
    }

register(ModelVersion(
    id="v1",
    semver="1.0.0",
    nombre="HORIZON-Core v1.0.0 (26 GHz Fresnel + Control Adaptativo APC)",
    rhs=rhs_v1,
    simulate=simulate_v1,
    params=PARAMS_V1,
    ecuaciones="p_{k+1} = sat_{[p_min,p_max]}(p_k + K*tanh((mr - (M_v0 + p_k))/Es)); Flip exacto en K/Es = 2; Borde en p* = p_max",
    supuestos=[
        "Frecuencia fija f = 26 GHz (lambda = 11.53 mm) con Primera Zona de Fresnel F1 calculada por ITU-R P.526-15.",
        "Controlador discreto de potencia que ajusta cada ciclo T = 4 s con saturación dura de hardware [p_min, p_max].",
        "La pérdida de paquetes (PER) y la lluvia tropical (ITU-R P.838) quedan planificadas para v2.0.0."
    ],
    cambios="Cierra discrepancias 1 y 2 de Ficha T2: fija 26 GHz + Fresnel y añade control adaptativo con bifurcación flip (K/Es=2) y colisión con borde de saturación (p_max).",
    fuente="propio"
))
