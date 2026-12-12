# p1_modelo/models/v0.py · Modelo Semilla HORIZON-Core v0.1.0
import math
from typing import Dict, Any, Tuple
from ..registry import ModelVersion, register

PARAMS_V0 = {
    "b":      (0.439, "m", -1.15, 1.15),
    "a":      (0.60, "m", 0.0, 0.90),
    "T":      (4.0, "s", 1.0, 10.0),
    "tau":    (0.25, "s", 0.05, 1.0),
    "DeltaL": (20.0, "dB", 5.0, 35.0),
    "M0":     (15.0, "dB", 5.0, 25.0),
    "Aa":     (0.0, "dB", 0.0, 10.0),
}

def holgura(t: float, p: Dict[str, float]) -> float:
    return p.get("b", 0.439) + p.get("a", 0.60) * math.cos(2.0 * math.pi * t / p.get("T", 4.0))

def rhs_v0(t: float, x: float, p: Dict[str, float]) -> float:
    """Filtro pasabajas de primer orden en potencia lineal normalizada."""
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    q = 1.0 if holgura(t, p) < 0.0 else 0.0
    u = 1.0 - (1.0 - r) * q
    return (u - x) / p.get("tau", 0.25)

def analytic_periodic_v0(p: Dict[str, float]) -> Tuple[float, float, float]:
    """Solución periódica analítica exacta por tramos del mapa estroboscópico F(x) = rho*x + F(0).
    Retorna (x_min, M_min_dB, blockage_fraction_pct).
    """
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    T = p.get("T", 4.0)
    tau = p.get("tau", 0.25)
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    M0 = p.get("M0", 15.0)
    Aa = p.get("Aa", 0.0)

    if b >= a:
        x_min = 1.0
        blk = 0.0
    elif b <= -a:
        x_min = r
        blk = 100.0
    else:
        # Duración exacta de bloqueo t_blk en un período T: cos(2*pi*t/T) < -b/a
        theta = math.acos(-b / a)
        t_vis = T * theta / math.pi
        t_blk = T - t_vis
        e_v = math.exp(-t_vis / tau)
        e_b = math.exp(-t_blk / tau)
        # En el ciclo periódico exacto, x alcanza máximo al final del tramo visible y mínimo al final del bloqueo
        x_max = (1.0 - e_v + r * e_v * (1.0 - e_b)) / (1.0 - e_v * e_b)
        x_min = r + (x_max - r) * e_b
        blk = 100.0 * t_blk / T

    M_min = M0 + 10.0 * math.log10(max(x_min, 1e-15)) - Aa
    return x_min, M_min, blk

def _step_exact_piecewise(t0: float, t1: float, x0: float, p: Dict[str, float]) -> float:
    """Paso exacto con detección de eventos h(t) = 0 (sin error de paso fijo en la guarda)."""
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    T = p.get("T", 4.0)
    tau = p.get("tau", 0.25)
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    h0 = holgura(t0, p)
    h1 = holgura(t1, p)

    def advance(ta: float, tb: float, xa: float, is_blocked: bool) -> float:
        u = r if is_blocked else 1.0
        return u + (xa - u) * math.exp(-(tb - ta) / tau)

    if (h0 >= 0.0 and h1 >= 0.0) or (h0 < 0.0 and h1 < 0.0):
        return advance(t0, t1, x0, h0 < 0.0)

    # Bisección hasta precisión de máquina para localizar el evento exacto h(t_ev) = 0
    lo, hi = t0, t1
    h_lo = h0
    for _ in range(52):
        mid = 0.5 * (lo + hi)
        h_mid = holgura(mid, p)
        if (h_lo < 0.0) == (h_mid < 0.0):
            lo, h_lo = mid, h_mid
        else:
            hi = mid
    t_ev = 0.5 * (lo + hi)
    x_ev = advance(t0, t_ev, x0, h0 < 0.0)
    return advance(t_ev, t1, x_ev, h1 < 0.0)

def simulate_v0(p: Dict[str, float], n_steps: int = 800, n_cycles: int = 3) -> Dict[str, Any]:
    """Integración con detección exacta de eventos sobre h(t) = 0 en n_cycles períodos."""
    T = p.get("T", 4.0)
    M0 = p.get("M0", 15.0)
    Aa = p.get("Aa", 0.0)
    dt = T / n_steps
    x = 1.0
    t = 0.0
    for _ in range((n_cycles - 1) * n_steps):
        x = _step_exact_piecewise(t, t + dt, x, p)
        t += dt

    ts, hs, xs, ms = [], [], [], []
    t = 0.0
    for i in range(n_steps + 1):
        ts.append(t)
        hs.append(holgura(t, p))
        xs.append(x)
        ms.append(M0 + 10.0 * math.log10(max(x, 1e-15)) - Aa)
        if i < n_steps:
            x = _step_exact_piecewise(t, t + dt, x, p)
            t += dt

    x_an, M_an, blk_pct = analytic_periodic_v0(p)
    outage_pct = 100.0 * sum(1 for m in ms if m < 0.0) / len(ms)
    return {
        "t": ts, "h": hs, "x": xs, "M": ms,
        "M_min": min(ms), "M_min_analytic": M_an,
        "x_min_analytic": x_an, "blockage_pct": blk_pct,
        "outage_pct": outage_pct,
        "decision": "CONSERVAR MÁSTIL (filtro sostiene M >= 0 dB)" if min(ms) >= 0.0 else "SUBIR MÁSTIL O ACTIVAR APC (v1)"
    }

register(ModelVersion(
    id="v0",
    semver="0.1.0",
    nombre="HORIZON-Core v0 (Modelo Semilla · Filtro lineal por tramos)",
    rhs=rhs_v0,
    simulate=simulate_v0,
    params=PARAMS_V0,
    ecuaciones="h(t)=b+a*cos(2*pi*t/T); dx/dt=(u(h)-x)/tau; M(t)=M0+10*log10(x)-Aa",
    supuestos=[
        "Transmisor y receptor fijos con obstrucción periódica de período T = 4 s.",
        "Filtro de potencia lineal de primer orden con tau = 0.25 s.",
        "Sin lazo de control adaptativo de potencia (lineal por modos, sin bifurcación propia)."
    ],
    cambios="Versión semilla base (Semana 1) verificada en MATLAB R2026b y Simulink.",
    fuente="propio"
))
