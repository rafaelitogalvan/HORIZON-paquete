# p1_modelo/models/lit_itur_p526.py · Modelo externo de literatura (ITU-R P.526-15)
import math
from typing import Dict, Any
from ..registry import ModelVersion, register

C_LIGHT = 299792458.0  # m/s

PARAMS_ITUR = {
    "f_ghz": (26.0, "GHz", 3.5, 60.0),
    "d_m":   (200.0, "m", 50.0, 2000.0),
    "b":     (0.439, "m", -1.15, 1.15),
    "a":     (0.60, "m", 0.0, 0.90),
    "M0":    (15.0, "dB", 5.0, 25.0),
    "Aa":    (0.0, "dB", 0.0, 10.0),
}

def fresnel_radius(f_ghz: float = 26.0, d_m: float = 200.0) -> float:
    """Radio de la Primera Zona de Fresnel F1 [m] en el punto medio del enlace."""
    lam = C_LIGHT / (f_ghz * 1e9)
    d1 = d_m / 2.0
    d2 = d_m / 2.0
    return math.sqrt(lam * d1 * d2 / (d1 + d2))

def ked_loss_db(h_m: float, f_ghz: float = 26.0, d_m: float = 200.0) -> float:
    """Pérdida por difracción filo de cuchillo ITU-R P.526-15 [dB].
    Convención HORIZON: h_m > 0 es despeje libre, h_m < 0 es obstrucción.
    En v = -sqrt(2) * h_m / F1: h_m = 0 -> v = 0 -> J(0) ≈ 6.02 dB.
    """
    f1 = fresnel_radius(f_ghz, d_m)
    v = -math.sqrt(2.0) * h_m / f1
    if v <= -0.78:
        return 0.0
    val = math.sqrt((v - 0.1) ** 2 + 1.0) + v - 0.1
    return max(0.0, 6.9 + 20.0 * math.log10(val))

def rhs_itur(t: float, x: float, p: Dict[str, float]) -> float:
    """Modelo estático de literatura (sin memoria temporal del receptor)."""
    return 0.0

def simulate_itur(p: Dict[str, float], n_steps: int = 400) -> Dict[str, Any]:
    T = 4.0
    f_ghz = p.get("f_ghz", 26.0)
    d_m = p.get("d_m", 200.0)
    b = p.get("b", 0.439)
    a = p.get("a", 0.60)
    M0 = p.get("M0", 15.0)
    Aa = p.get("Aa", 0.0)

    f1 = fresnel_radius(f_ghz, d_m)
    req_60_fresnel = 0.6 * f1
    ts = [T * i / n_steps for i in range(n_steps + 1)]
    hs = [b + a * math.cos(2.0 * math.pi * t / T) for t in ts]
    losses = [ked_loss_db(h, f_ghz, d_m) for h in hs]
    ms = [M0 - L - Aa for L in losses]
    h_min = min(hs)
    m_min = min(ms)
    # Criterio clásico estático ITU-R: exige despeje >= 0.6*F1 en el peor instante
    decision = "CONSERVAR MÁSTIL" if h_min >= req_60_fresnel else "SUBIR MÁSTIL (viola 0.6 F1)"
    return {
        "t": ts, "h": hs, "M": ms, "loss_db": losses,
        "F1_m": f1, "clearance_60_m": req_60_fresnel,
        "M_min": m_min, "h_min": h_min,
        "outage_pct": 100.0 * sum(1 for m in ms if m < 0.0) / len(ms),
        "decision": decision,
    }

register(ModelVersion(
    id="lit-ITUR-P526",
    semver="P.526-15",
    nombre="ITU-R P.526-15 (Difracción estática Fresnel)",
    rhs=rhs_itur,
    simulate=simulate_itur,
    params=PARAMS_ITUR,
    ecuaciones="F1 = sqrt(lambda*d1*d2/(d1+d2)), v = -sqrt(2)*h/F1, J(v) = 6.9 + 20*log10(sqrt((v-0.1)^2+1)+v-0.1)",
    supuestos=[
        "Obstáculo idealizado como filo de cuchillo delgado único.",
        "Evaluación instantánea estática sin memoria temporal del receptor.",
        "Criterio conservador de despeje >= 0.6*F1 para pérdida 0 dB."
    ],
    cambios="Referencia externa estándar de la literatura para contraste en M6.",
    fuente="ITU-R Recommendation P.526-15 (2019), Propagation by diffraction, International Telecommunication Union."
))
