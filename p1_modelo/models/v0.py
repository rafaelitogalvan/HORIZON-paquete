# p1_modelo/models/v0.py · Modelo Semilla HORIZON-Core v0.2.0 (3 lentes + eventos exactos)
import math
from typing import Dict, Any, Tuple, List
from ..registry import ModelVersion, register

PARAMS_V0 = {
    "b":      (0.439, "m", -1.15, 1.15),
    "a":      (0.60, "m", 0.0, 0.90),
    "T":      (4.0, "s", 1.0, 10.0),
    "tau":    (0.25, "s", 0.05, 1.0),
    "DeltaL": (20.0, "dB", 5.0, 35.0),
    "M0":     (15.0, "dB", 5.0, 25.0),
    "Aa":     (0.0, "dB", 0.0, 10.0),
    "eps":    (0.08, "m", 0.01, 0.30),
}

def holgura(t: float, p: Dict[str, float]) -> float:
    return p.get("b", 0.439) + p.get("a", 0.60) * math.cos(2.0 * math.pi * t / p.get("T", 4.0))

def input_piecewise(t: float, p: Dict[str, float]) -> float:
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    return r if holgura(t, p) < 0.0 else 1.0

def input_smooth(t: float, p: Dict[str, float]) -> float:
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    eps = max(p.get("eps", 0.08), 1e-6)
    h = holgura(t, p)
    return r + (1.0 - r) * 0.5 * (1.0 + math.tanh(h / eps))

def input_linear(t: float, p: Dict[str, float]) -> float:
    """Lente lineal: linealización de u_smooth(h) alrededor de h = 0 saturada a [r, 1]."""
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    eps = max(p.get("eps", 0.08), 1e-6)
    h = holgura(t, p)
    u_lin = 0.5 * (1.0 + r) + (1.0 - r) * (h / (2.0 * eps))
    return min(max(u_lin, r), 1.0)

def rhs_v0(t: float, x: float, p: Dict[str, float]) -> float:
    """Filtro pasabajas de primer orden en potencia lineal normalizada (lente no suave por tramos)."""
    u = input_piecewise(t, p)
    return (u - x) / p.get("tau", 0.25)

def rhs_v0_smooth(t: float, x: float, p: Dict[str, float]) -> float:
    """Lente no lineal suave con tanh(h/eps)."""
    u = input_smooth(t, p)
    return (u - x) / p.get("tau", 0.25)

def rhs_v0_linear(t: float, x: float, p: Dict[str, float]) -> float:
    """Lente linealizado alrededor de la guarda."""
    u = input_linear(t, p)
    return (u - x) / p.get("tau", 0.25)

def stroboscopic_multiplier(p: Dict[str, float]) -> float:
    """Multiplicador de Floquet/estroboscópico exacto rho = exp(-T/tau)."""
    return math.exp(-p.get("T", 4.0) / p.get("tau", 0.25))

def guard_crossings_in_cycle(p: Dict[str, float]) -> List[Tuple[float, str]]:
    """Cruces analíticos exactos de la guarda h(t) = 0 en [0, T]."""
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    T = p.get("T", 4.0)
    if a <= 1e-15 or b >= a or b <= -a:
        return []
    theta = math.acos(-b / a)
    t_enter = T * theta / (2.0 * math.pi)
    t_exit = T - t_enter
    return [(t_enter, "entrada_bloqueo"), (t_exit, "salida_bloqueo")]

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

    if a <= 1e-15:
        x_min = 1.0 if b >= 0.0 else r
        blk = 0.0 if b >= 0.0 else 100.0
    elif b >= a:
        x_min = 1.0
        blk = 0.0
    elif b <= -a:
        x_min = r
        blk = 100.0
    else:
        theta = math.acos(-b / a)
        t_vis = T * theta / math.pi
        t_blk = T - t_vis
        e_v = math.exp(-t_vis / tau)
        e_b = math.exp(-t_blk / tau)
        x_max = (1.0 - e_v + r * e_v * (1.0 - e_b)) / (1.0 - e_v * e_b)
        x_min = r + (x_max - r) * e_b
        blk = 100.0 * t_blk / T

    M_min = M0 + 10.0 * math.log10(max(x_min, 1e-15)) - Aa
    return x_min, M_min, blk


def analytic_outage_duration_v0(p: Dict[str, float]) -> float:
    """Duración analítica exacta [s] por período T durante la cual M(t) < 0 dB."""
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    T = p.get("T", 4.0)
    tau = p.get("tau", 0.25)
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    M0 = p.get("M0", 15.0)
    Aa = p.get("Aa", 0.0)

    x_th = 10.0 ** ((Aa - M0) / 10.0)
    if x_th > 1.0:
        return T

    if a <= 1e-15:
        x_const = 1.0 if b >= 0.0 else r
        return T if x_const < x_th else 0.0
    if b >= a:
        return 0.0
    if b <= -a:
        return T if r < x_th else 0.0

    theta = math.acos(-b / a)
    t_vis = T * theta / math.pi
    t_blk = T - t_vis
    e_v = math.exp(-t_vis / tau)
    e_b = math.exp(-t_blk / tau)
    x_max = (1.0 - e_v + r * e_v * (1.0 - e_b)) / (1.0 - e_v * e_b)
    x_min = r + (x_max - r) * e_b

    if x_min >= x_th:
        return 0.0
    if x_max <= x_th:
        return T

    t1 = tau * math.log((x_max - r) / (x_th - r)) if x_max > x_th else 0.0
    t_rec = tau * math.log((1.0 - x_min) / (1.0 - x_th))
    return min(T, max(0.0, (t_blk - t1) + t_rec))

def analytic_b_crit_v0(p: Dict[str, float], m_threshold: float = 0.0) -> float:
    """Calcula por bisección de precisión de máquina la holgura crítica b_crit donde M_min(b) = m_threshold."""
    a = p.get("a", 0.60)
    if a <= 1e-15:
        return 0.0
    p_lo = dict(p, b=-a)
    p_hi = dict(p, b=a)
    _, m_lo, _ = analytic_periodic_v0(p_lo)
    _, m_hi, _ = analytic_periodic_v0(p_hi)
    if m_hi < m_threshold:
        return float("nan")
    if m_lo >= m_threshold:
        return -a
    lo, hi = -a, a
    for _ in range(70):
        mid = 0.5 * (lo + hi)
        _, m_mid, _ = analytic_periodic_v0(dict(p, b=mid))
        if m_mid < m_threshold:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)

def _advance_exp(ta: float, tb: float, xa: float, is_blocked: bool, r: float, tau: float) -> float:
    u = r if is_blocked else 1.0
    return u + (xa - u) * math.exp(-(tb - ta) / tau)

def _step_exact_piecewise(t0: float, t1: float, x0: float, p: Dict[str, float]) -> float:
    """Paso exacto por tramos con detección de múltiples cruces de guarda h(t) = 0 en [t0, t1]."""
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    T = p.get("T", 4.0)
    tau = p.get("tau", 0.25)
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)

    if a <= 1e-15 or b >= a:
        return _advance_exp(t0, t1, x0, b < 0.0, r, tau)
    if b <= -a:
        return _advance_exp(t0, t1, x0, True, r, tau)

    # Cruces analíticos exactos dentro de [t0, t1] (soporta múltiples cruces por paso)
    theta = math.acos(-b / a)
    t_enter_base = T * theta / (2.0 * math.pi)
    t_exit_base = T - t_enter_base
    k_start = math.floor(t0 / T) - 1
    k_end = math.ceil(t1 / T) + 1
    events: List[float] = []
    for k in range(k_start, k_end + 1):
        for t_ev in (k * T + t_enter_base, k * T + t_exit_base):
            if t0 < t_ev < t1:
                events.append(t_ev)
    events.sort()

    pts = [t0] + events + [t1]
    x = x0
    for i in range(len(pts) - 1):
        ta, tb = pts[i], pts[i + 1]
        t_mid = 0.5 * (ta + tb)
        x = _advance_exp(ta, tb, x, holgura(t_mid, p) < 0.0, r, tau)
    return x

def _rk4_step(f, t: float, x: float, dt: float, p: Dict[str, float]) -> float:
    k1 = f(t, x, p)
    k2 = f(t + 0.5 * dt, x + 0.5 * dt * k1, p)
    k3 = f(t + 0.5 * dt, x + 0.5 * dt * k2, p)
    k4 = f(t + dt, x + dt * k3, p)
    return x + (dt / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4)

def simulate_v0(
    p: Dict[str, float],
    n_steps: int = 800,
    n_cycles: int = 3,
    lens: str = "piecewise",
    x0: float = 1.0,
) -> Dict[str, Any]:
    """Integración exacta (lente piecewise) o RK4 (lentes smooth / linear) en n_cycles períodos."""
    T = p.get("T", 4.0)
    M0 = p.get("M0", 15.0)
    Aa = p.get("Aa", 0.0)
    dt = T / n_steps
    x = x0
    t = 0.0

    def step_fn(ta: float, tb: float, xa: float) -> float:
        if lens == "smooth":
            return _rk4_step(rhs_v0_smooth, ta, xa, tb - ta, p)
        if lens == "linear":
            return _rk4_step(rhs_v0_linear, ta, xa, tb - ta, p)
        return _step_exact_piecewise(ta, tb, xa, p)

    def u_fn(ti: float) -> float:
        if lens == "smooth":
            return input_smooth(ti, p)
        if lens == "linear":
            return input_linear(ti, p)
        return input_piecewise(ti, p)

    for _ in range((n_cycles - 1) * n_steps):
        x = step_fn(t, t + dt, x)
        t += dt

    # Construir rejilla del ultimo ciclo incluyendo los instantes exactos de cruce de guarda h(t)=0
    crossings = guard_crossings_in_cycle(p)
    grid = [T * i / n_steps for i in range(n_steps + 1)]
    if lens == "piecewise":
        for t_ev, _ in crossings:
            if 0.0 < t_ev < T:
                grid.append(t_ev)
        grid = sorted(set(grid))

    ts, hs, us, xs, ms = [], [], [], [], []
    for i, t_cur in enumerate(grid):
        ts.append(t_cur)
        hs.append(holgura(t_cur, p))
        us.append(u_fn(t_cur))
        xs.append(x)
        ms.append(M0 + 10.0 * math.log10(max(x, 1e-15)) - Aa)
        if i < len(grid) - 1:
            x = step_fn(t_cur, grid[i + 1], x)

    x_an, M_an, blk_pct = analytic_periodic_v0(p)
    b_crit = analytic_b_crit_v0(p, 0.0)
    rho = stroboscopic_multiplier(p)

    # Intervalos bajo umbral M(t) < 0 dB y tiempo de recuperación
    neg_intervals: List[Tuple[float, float]] = []
    in_neg = False
    t_neg_start = 0.0
    for i in range(len(ts)):
        if ms[i] < 0.0 and not in_neg:
            in_neg = True
            t_neg_start = ts[i]
        elif ms[i] >= 0.0 and in_neg:
            in_neg = False
            neg_intervals.append((t_neg_start, ts[i]))
    if in_neg:
        neg_intervals.append((t_neg_start, ts[-1]))

    neg_duration_s = sum(b_ - a_ for a_, b_ in neg_intervals)
    outage_pct = 100.0 * neg_duration_s / T

    # Tiempo de recuperación tras salida de bloqueo hasta M(t) >= 0 dB
    recovery_s = 0.0
    if crossings and neg_intervals:
        t_exit = crossings[1][0]
        last_end = neg_intervals[-1][1]
        if last_end > t_exit:
            recovery_s = last_end - t_exit

    idx_min = min(range(len(ms)), key=lambda i: ms[i])
    m_min = ms[idx_min]
    a_val = p.get("a", 0.60)
    b_val = p.get("b", 0.439)
    if b_val >= a_val:
        geom_regime = "VISIBLE"
    elif b_val <= -a_val:
        geom_regime = "SOMBRA"
    else:
        geom_regime = "ALTERNA"

    return {
        "lens": lens,
        "t": ts, "h": hs, "u": us, "x": xs, "M": ms,
        "M_min": m_min, "t_M_min": ts[idx_min],
        "M_max": max(ms),
        "M_min_analytic": M_an,
        "x_min_analytic": x_an,
        "b_crit": b_crit,
        "height_saving_vs_a_cm": (a_val - b_crit) * 100.0 if not math.isnan(b_crit) else 0.0,
        "rho": rho,
        "blockage_pct": blk_pct,
        "blockage_duration_s": T * blk_pct / 100.0,
        "outage_pct": outage_pct,
        "outage_duration_s": neg_duration_s,
        "neg_intervals": neg_intervals,
        "recovery_s": recovery_s,
        "guard_crossings": crossings,
        "geom_regime": geom_regime,
        "decision": "CONSERVAR MÁSTIL (filtro sostiene M >= 0 dB)" if m_min >= 0.0 else "SUBIR MÁSTIL O ACTIVAR APC (v1)"
    }

def stroboscopic_return_map_v0(p: Dict[str, float], n_pts: int = 41) -> Dict[str, Any]:
    """Mapa de retorno estroboscópico P(x_0) = x(T; x_0) con recta identidad."""
    r = 10.0 ** (-p.get("DeltaL", 20.0) / 10.0)
    T = p.get("T", 4.0)
    x0s = [r + (1.0 - r) * i / (n_pts - 1) for i in range(n_pts)]
    f_vals = [_step_exact_piecewise(0.0, T, x0, p) for x0 in x0s]
    rho = stroboscopic_multiplier(p)
    f0 = _step_exact_piecewise(0.0, T, 0.0, p)
    x_star = f0 / (1.0 - rho)
    return {"x0": x0s, "Fx0": f_vals, "rho": rho, "F0": f0, "x_star": x_star}

register(ModelVersion(
    id="v0",
    semver="0.2.0",
    nombre="HORIZON-Core v0 (Modelo Semilla · 3 lentes y filtro por tramos)",
    rhs=rhs_v0,
    simulate=simulate_v0,
    params=PARAMS_V0,
    ecuaciones="h(t)=b+a*cos(2*pi*t/T); dx/dt=(u(h)-x)/tau; M(t)=M0+10*log10(x)-Aa",
    supuestos=[
        "Transmisor y receptor fijos con obstrucción periódica de período T = 4 s.",
        "Filtro de potencia lineal de primer orden con tau = 0.25 s (evaluado en potencia lineal, antes de convertir a dB).",
        "Tres lentes verificados: lineal, no lineal suave (tanh, eps = 0.08 m) y no suave por tramos con guarda h(t) = 0.",
        "Sin lazo de control adaptativo de potencia (lineal por modos, multiplicador estroboscópico rho = exp(-T/tau))."
    ],
    cambios="Versión semilla base (Semana 1) con 3 lentes, detección exacta de múltiples cruces de guarda y métricas de recuperación.",
    fuente="propio"
))
