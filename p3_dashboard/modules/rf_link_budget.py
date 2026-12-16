# p3_dashboard/modules/rf_link_budget.py
# Extensión opcional: Calculadora física de presupuesto de radioenlace (FSPL / Friis)
# No altera el núcleo validado p1_modelo/; calcula M0 nominal sin doble conteo de pérdidas.
from __future__ import annotations

import math
from typing import Any, Dict

C_LIGHT = 299792458.0


def compute_rf_link_budget(
    p_tx_dbm: float = 20.0,
    f_ghz: float = 26.0,
    d_m: float = 200.0,
    g_tx_dbi: float = 34.0,
    g_rx_dbi: float = 34.0,
    l_misc_db: float = 2.0,
    rx_sens_dbm: float = -76.0,
    aa_current_db: float = 0.0,
    delta_l_current_db: float = 20.0,
) -> Dict[str, Any]:
    """Calcula el margen nominal M0 [dB] mediante la ecuación de transmisión de Friis.

    Separación estricta de pérdidas (regla de no doble conteo):
    - Pérdidas nominales del enlace: FSPL(f, d) + L_misc (conectores, guías de onda, radomo).
      Se integran directamente en el cálculo de P_rx y por ende en M0 = P_rx - S_rx.
    - Pérdidas adicionales estáticas (Aa): atenuación atmosférica o margen extra aplicado
      fuera de M0 en M(t) = M0 + 10*log10(x(t)) - Aa. No debe repetirse dentro de L_misc.
    - Pérdidas dinámicas por obstrucción (DeltaL o J(v)): aplicadas por el modelo dinámico
      cuando el obstáculo intercepta la trayectoria.
    """
    if f_ghz <= 0.0:
        raise ValueError("La frecuencia f_ghz debe ser estrictamente positiva.")
    if d_m <= 0.0:
        raise ValueError("La distancia d_m debe ser estrictamente positiva.")
    if l_misc_db < 0.0:
        raise ValueError("Las pérdidas misceláneas L_misc deben ser >= 0 dB.")

    lam_m = C_LIGHT / (f_ghz * 1e9)
    fspl_db = 20.0 * math.log10(4.0 * math.pi * d_m / lam_m)
    eirp_dbm = p_tx_dbm + g_tx_dbi
    p_rx_dbm = p_tx_dbm + g_tx_dbi + g_rx_dbi - fspl_db - l_misc_db
    m0_calc_db = p_rx_dbm - rx_sens_dbm
    m0_clamped_db = max(0.0, min(40.0, m0_calc_db))

    warnings = []
    if aa_current_db > 0.0 and l_misc_db > 0.0:
        warnings.append(
            f"Verifique no duplicar pérdidas estáticas: L_misc = {l_misc_db:.2f} dB se descuenta en M₀ "
            f"y Aₐ = {aa_current_db:.2f} dB se descuenta adicionalmente en M(t)."
        )
    if m0_calc_db < 0.0:
        warnings.append(
            f"El presupuesto arroja M₀ = {m0_calc_db:.2f} dB (< 0 dB): el enlace no cierra en espacio libre."
        )
    if m0_calc_db > 40.0:
        warnings.append(
            f"M₀ calculado ({m0_calc_db:.2f} dB) supera el límite superior del control de simulador (40 dB)."
        )

    return {
        "inputs": {
            "p_tx_dbm": p_tx_dbm,
            "f_ghz": f_ghz,
            "d_m": d_m,
            "g_tx_dbi": g_tx_dbi,
            "g_rx_dbi": g_rx_dbi,
            "l_misc_db": l_misc_db,
            "rx_sens_dbm": rx_sens_dbm,
        },
        "results": {
            "lambda_mm": round(lam_m * 1000.0, 4),
            "fspl_db": round(fspl_db, 4),
            "eirp_dbm": round(eirp_dbm, 4),
            "p_rx_dbm": round(p_rx_dbm, 4),
            "M0_calc_db": round(m0_calc_db, 4),
            "M0_applicable_db": round(m0_clamped_db, 4),
        },
        "loss_separation": {
            "nominales_db": round(fspl_db + l_misc_db, 4),
            "adicionales_Aa_db": round(aa_current_db, 4),
            "dinamicas_bloqueo_db": round(delta_l_current_db, 4),
            "nota": "FSPL + L_misc determinan M₀; Aₐ y ΔL se aplican posteriormente en HORIZON-Core sin doble conteo.",
        },
        "ecuaciones": [
            "FSPL = 20·log₁₀(4π·d / λ) [dB]",
            "P_rx = P_tx + G_tx + G_rx − FSPL − L_misc [dBm]",
            "M₀ = P_rx − S_rx [dB]",
        ],
        "warnings": warnings,
    }
