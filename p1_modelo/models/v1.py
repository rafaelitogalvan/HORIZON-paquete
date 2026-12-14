# p1_modelo/models/v1.py · HORIZON-Core v1.1.0 (APC discreto con K y Es separados, Flip y Saturación)
import math
from typing import Dict, Any, List, Tuple
from ..registry import ModelVersion, register
from .v0 import analytic_periodic_v0
from .lit_itur_p526 import fresnel_radius

PARAMS_V1 = {
    "f_ghz":  (26.0, "GHz", 3.5, 60.0),
    "d_m":    (200.0, "m", 50.0, 2000.0),
    "b":      (0.20, "m", -1.15, 1.15),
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
    "p_max":  (12.0, "dB", 2.0, 18.0),      # Techo de saturación de potencia TX
}

def analytic_flip_threshold() -> float:
    """Valor crítico analítico exacto de la bifurcación flip en equilibrio interior no saturado:
    p_{k+1} = p_k + K*tanh((mr - (M_base + p_k))/Es) -> F'(p*) = 1 - K/Es = -1 => (K/Es)_crit = 2.0
    """
    return 2.0

def analytic_saturation_power(p: Dict[str, float]) -> Tuple[float, float]:
    """Retorna (p_req, deficit_target_db) para sostener el margen objetivo mr."""
    _, M_min_v0, _ = analytic_periodic_v0(p)
    mr = p.get("mr", 3.0)
    p_max = p.get("p_max", 12.0)
    p_req = mr - M_min_v0
    deficit = max(0.0, p_req - p_max)
    return p_req, deficit

def step_apc_v1(pk: float, M_base: float, p: Dict[str, float]) -> Tuple[float, float, float]:
    """Un paso del controlador discreto no lineal con saturación dura de hardware:
    p_{k+1} = sat_{[p_min, p_max]}( p_k + K * tanh((mr - (M_base + p_k)) / Es) )
    Retorna (p_next, M_next, e_k).
    """
    mr = p.get("mr", 3.0)
    K = p.get("K", 3.0)
    Es = p.get("Es", 2.0)
    p_min = p.get("p_min", 0.0)
    p_max = p.get("p_max", 12.0)

    mk = M_base + pk
    ek = mr - mk
    p_raw = pk + K * math.tanh(ek / Es)
    p_next = min(max(p_raw, p_min), p_max)
    return p_next, M_base + p_next, ek

def rhs_v1(k: int, pk: float, p: Dict[str, float]) -> float:
    _, M_base, _ = analytic_periodic_v0(p)
    p_next, _, _ = step_apc_v1(pk, M_base, p)
    return p_next

def local_multiplier_apc(pk: float, M_base: float, p: Dict[str, float]) -> float:
    """Derivada local dF/dp evaluada en pk (0 en zonas saturadas)."""
    mr = p.get("mr", 3.0)
    K = p.get("K", 3.0)
    Es = p.get("Es", 2.0)
    p_min = p.get("p_min", 0.0)
    p_max = p.get("p_max", 12.0)
    ek = mr - (M_base + pk)
    p_raw = pk + K * math.tanh(ek / Es)
    if p_raw <= p_min or p_raw >= p_max:
        return 0.0
    sech2 = 1.0 / (math.cosh(ek / Es) ** 2)
    return 1.0 - (K / Es) * sech2

def simulate_v1(p: Dict[str, float], n_iter: int = 200, p0: float = 0.5) -> Dict[str, Any]:
    """Simula la evolución ciclo a ciclo del lazo APC discreto con saturación dura."""
    _, M_base, blk_pct = analytic_periodic_v0(p)
    f1 = fresnel_radius(p.get("f_ghz", 26.0), p.get("d_m", 200.0))
    K = p.get("K", 3.0)
    Es = p.get("Es", 2.0)
    p_min = p.get("p_min", 0.0)
    p_max = p.get("p_max", 12.0)
    mr = p.get("mr", 3.0)

    gain_ratio = K / Es
    p_req, deficit_target = analytic_saturation_power(p)
    p_applied_eq = min(max(p_req, p_min), p_max)

    ks = list(range(n_iter + 1))
    ps: List[float] = [min(max(p0, p_min), p_max)]
    ms: List[float] = [M_base + ps[0]]
    es: List[float] = [mr - ms[0]]

    for _ in range(n_iter):
        pn, mn, _ = step_apc_v1(ps[-1], M_base, p)
        ps.append(pn)
        ms.append(mn)
        es.append(mr - mn)

    tail_p = ps[-40:]
    tail_m = ms[-40:]
    p_tail_min = min(tail_p)
    p_tail_max = max(tail_p)
    amp_osc = p_tail_max - p_tail_min
    m_steady_min = min(tail_m)
    m_final = ms[-1]
    p_final = ps[-1]

    # Clasificación numérica de período 1 vs período 2 (sobre la cola de iteraciones)
    period = 1
    if amp_osc > 1e-4:
        d2 = max(abs(tail_p[i] - tail_p[i - 2]) for i in range(2, len(tail_p)))
        if d2 < 1e-3:
            period = 2
        else:
            period = 0  # aperiodico / transitorio largo

    # Exponente de Lyapunov discreto sobre el tramo estacionario
    lyap_sum = 0.0
    lyap_count = 0
    for pk in tail_p:
        deriv = abs(local_multiplier_apc(pk, M_base, p))
        if deriv > 1e-15:
            lyap_sum += math.log(deriv)
            lyap_count += 1
        else:
            lyap_sum += math.log(1e-12)
            lyap_count += 1
    lyapunov = lyap_sum / max(lyap_count, 1)

    saturated_upper = p_req > p_max + 1e-9
    saturated_lower = p_req < p_min - 1e-9
    interior_eq = (not saturated_upper) and (not saturated_lower)
    flip_active = interior_eq and (gain_ratio > 2.0) and (amp_osc > 1e-4)
    outage = m_steady_min < 0.0
    target_met = m_steady_min >= mr - 1e-3

    # Clasificación rigurosa diferenciando déficit respecto a mr y caída efectiva bajo 0 dB
    if saturated_upper and outage:
        regime = "SATURADO CON CAÍDA (M < 0 dB: subir mástil o ampliar p_max)"
        regime_code = "SATURADO_CAIDA"
    elif saturated_upper and (not outage):
        regime = "INCUMPLIMIENTO DE MARGEN OBJETIVO (saturado en p_max, enlace activo M >= 0 dB)"
        regime_code = "SATURADO_BORDE"
    elif flip_active and period == 2:
        regime = "ÓRBITA PERÍODO 2 ESTABLE (flip activo K/Es > 2: reducir ganancia)"
        regime_code = "FLIP_P2"
    elif flip_active:
        regime = "INESTABLE FLIP (oscilación por ganancia K/Es > 2)"
        regime_code = "FLIP_OSC"
    elif M_base >= mr:
        regime = "ESTABLE SIN REFUERZO (conservar mástil)"
        regime_code = "ESTABLE_LIBRE"
    else:
        regime = "RESCATADO POR APC (punto fijo estable en margen objetivo)"
        regime_code = "RESCATADO_APC"

    servicio_sin_apc = M_base >= 0.0
    if flip_active and period == 2:
        estado_operativo = "Oscilación de período dos"
    elif saturated_upper and outage:
        estado_operativo = "Controlador saturado con pérdida de servicio"
    elif saturated_upper and (not outage):
        estado_operativo = "Margen objetivo no alcanzado"
    elif M_base >= mr:
        estado_operativo = "Servicio disponible sin refuerzo"
    else:
        estado_operativo = "Margen objetivo alcanzado mediante APC"

    return {
        "k": ks,
        "p_tx": ps,
        "M_cycle": ms,
        "error_cycle": es,
        "M_base_v0": M_base,
        "M_steady_min": m_steady_min,
        "M_final": m_final,
        "p_final": p_final,
        "p_tail_min": p_tail_min,
        "p_tail_max": p_tail_max,
        "p_req": p_req,
        "p_applied_eq": p_applied_eq,
        "deficit_target_db": deficit_target,
        "deficit_db": deficit_target,
        "outage": outage,
        "target_met": target_met,
        "gain_ratio": gain_ratio,
        "multiplier_interior": 1.0 - gain_ratio,
        "period": period,
        "lyapunov": lyapunov,
        "amp_osc_db": amp_osc,
        "F1_m": f1,
        "blockage_pct": blk_pct,
        "saturated": saturated_upper,
        "flip_active": flip_active,
        "regime": regime,
        "regime_code": regime_code,
        "servicio_sin_apc": servicio_sin_apc,
        "estado_operativo": estado_operativo,
    }

def cobweb_apc_v1(p: Dict[str, float], n_steps: int = 30, p0: float = 0.5) -> Dict[str, Any]:
    """Genera curva F(p), recta identidad y trayectoria de telaraña (cobweb) del mapa APC."""
    _, M_base, _ = analytic_periodic_v0(p)
    p_min = p.get("p_min", 0.0)
    p_max = p.get("p_max", 12.0)
    n_grid = 121
    grid = [p_min + (p_max - p_min) * i / (n_grid - 1) for i in range(n_grid)]
    f_grid = [step_apc_v1(pk, M_base, p)[0] for pk in grid]

    cx, cy = [p0], [p0]
    pk = min(max(p0, p_min), p_max)
    for _ in range(n_steps):
        pn, _, _ = step_apc_v1(pk, M_base, p)
        cx.extend([pk, pn])
        cy.extend([pn, pn])
        pk = pn
    return {"p_grid": grid, "F_grid": f_grid, "cobweb_x": cx, "cobweb_y": cy, "M_base_v0": M_base}

register(ModelVersion(
    id="v1",
    semver="1.1.0",
    nombre="HORIZON-Core v1.1.0 (Control Adaptativo APC con K y Es separados)",
    rhs=rhs_v1,
    simulate=simulate_v1,
    params=PARAMS_V1,
    ecuaciones="p_{k+1} = sat_{[p_min,p_max]}(p_k + K*tanh((mr - (M_v0 + p_k))/Es)); Flip interior en K/Es = 2; Borde en p* = p_max",
    supuestos=[
        "Controlador discreto de potencia por ciclo T = 4 s con saturación dura de hardware [p_min, p_max] y parámetros separados K y Es.",
        "El criterio flip K/Es = 2 aplica al equilibrio interior no saturado; el régimen efectivo se verifica siempre por iteración.",
        "La frecuencia f_ghz y distancia d_m se usan en la referencia geométrica de Fresnel (ITU-R P.526-15), no directamente en el mapa APC.",
        "La pérdida de paquetes (PER) y el acoplamiento difracción-filtro-APC quedan planificados como extensión experimental posterior."
    ],
    cambios="Separa explícitamente K y Es (Es = 2 dB), distingue déficit respecto a mr de caída bajo 0 dB, y añade detector de período 1/2, telaraña y exponente de Lyapunov discreto.",
    fuente="propio"
))
