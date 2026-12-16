# p3_dashboard/modules/experimental_lab.py
# Laboratorio experimental, estados operativos en 4 ejes, comparador, interpretacion y reporte reproducible
from __future__ import annotations

import csv
import io
import math
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from p1_modelo.models.v0 import (
    simulate_v0,
    analytic_periodic_v0,
    analytic_b_crit_v0,
    analytic_outage_duration_v0,
)
from p1_modelo.models.v1 import simulate_v1, local_multiplier_apc
from p1_modelo.models.lit_itur_p526 import simulate_itur, fresnel_radius

CORE_VERSION = "HORIZON-Core v1.1.0"

BASE_PARAMS: Dict[str, float] = {
    "f_ghz": 26.0,
    "d_m": 200.0,
    "b": 0.439,
    "a": 0.60,
    "T": 4.0,
    "tau": 0.25,
    "DeltaL": 20.0,
    "M0": 15.0,
    "Aa": 0.0,
    "eps": 0.08,
    "mr": 3.0,
    "K": 3.0,
    "Es": 2.0,
    "p_min": 0.0,
    "p_max": 12.0,
    "p0": 0.5,
    "n_iter": 200,
}

PREDEFINED_SCENARIOS: List[Dict[str, Any]] = [
    {
        "id": "ESC-01",
        "nombre": "Despeje permanente",
        "descripcion": "El obstáculo nunca alcanza la línea de vista (b > a). El enlace opera con margen nominal constante.",
        "modelo": "v0",
        "overrides": {"b": 0.70, "a": 0.60},
    },
    {
        "id": "ESC-02",
        "nombre": "Primer contacto",
        "descripcion": "Frontera de contacto geométrico exacto (b = a). El obstáculo roza h = 0 en un instante puntual sin perder potencia.",
        "modelo": "v0",
        "overrides": {"b": 0.60, "a": 0.60},
    },
    {
        "id": "ESC-03",
        "nombre": "Bloqueo intermitente",
        "descripcion": "El obstáculo cruza la línea de vista parte del ciclo (-a < b < a), pero el filtro sostiene el margen por encima de 0 dB.",
        "modelo": "v0",
        "overrides": {"b": 0.50, "a": 0.60},
    },
    {
        "id": "ESC-04",
        "nombre": "Cercanía al límite de servicio",
        "descripcion": "Escenario base cerca de b crítico (0,4387 m). El margen filtrado roza el umbral de servicio de 0 dB.",
        "modelo": "v0",
        "overrides": {"b": 0.439, "a": 0.60},
    },
    {
        "id": "ESC-05",
        "nombre": "Contacto en el extremo opuesto",
        "descripcion": "Frontera inferior de contacto (b = -a). El enlace permanece bloqueado casi todo el ciclo y solo roza h = 0 en el máximo.",
        "modelo": "v0",
        "overrides": {"b": -0.60, "a": 0.60},
    },
    {
        "id": "ESC-06",
        "nombre": "Bloqueo geométrico permanente",
        "descripcion": "Obstrucción continua durante todo el período (b < -a). El margen cae de forma sostenida por debajo de 0 dB.",
        "modelo": "v0",
        "overrides": {"b": -0.75, "a": 0.60},
    },
    {
        "id": "ESC-07",
        "nombre": "Bloqueo intermitente con APC",
        "descripcion": "Sin control el enlace cae bajo 0 dB, pero el controlador adaptativo APC (K = 3 dB, Eₛ = 2 dB) alcanza el margen objetivo de 3 dB.",
        "modelo": "v1",
        "overrides": {"b": 0.20, "a": 0.60, "K": 3.0, "Es": 2.0, "p_max": 12.0, "mr": 3.0},
    },
    {
        "id": "ESC-08",
        "nombre": "Bloqueo intermitente con saturación APC",
        "descripcion": "El refuerzo requerido supera el techo pₘₐₓ = 5 dB. El controlador se satura sin alcanzar mᵣ = 3 dB, aunque conserva margen positivo.",
        "modelo": "v1",
        "overrides": {"b": 0.00, "a": 0.60, "K": 2.5, "Es": 2.0, "p_max": 5.0, "mr": 3.0},
    },
]


def get_predefined_scenarios() -> List[Dict[str, Any]]:
    out = []
    for sc in PREDEFINED_SCENARIOS:
        merged = dict(BASE_PARAMS)
        merged.update(sc["overrides"])
        out.append({
            "id": sc["id"],
            "nombre": sc["nombre"],
            "descripcion": sc["descripcion"],
            "modelo": sc["modelo"],
            "params": merged,
        })
    return out


def _geometric_blockage_duration_s(b: float, a: float, T: float) -> float:
    if a <= 0.0:
        return T if b < 0.0 else 0.0
    if b >= a:
        return 0.0
    if b <= -a:
        return T
    ratio = max(-1.0, min(1.0, -b / a))
    t_enter = (T / (2.0 * math.pi)) * math.acos(ratio)
    return max(0.0, T - 2.0 * t_enter)


def compute_four_states(
    p: Dict[str, float],
    model_id: str,
    v0_sim: Dict[str, Any],
    v1_sim: Optional[Dict[str, Any]],
    itur_sim: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Separa estrictamente los 4 estados operativos calculados (A, B, C, D)."""
    T = float(p.get("T", 4.0))
    tau = float(p.get("tau", 0.25))
    mr = float(p.get("mr", 3.0))
    K = float(p.get("K", 3.0))
    Es = float(p.get("Es", 2.0))
    p_max = float(p.get("p_max", 12.0))

    if model_id == "lit-ITUR-P526" and itur_sim is not None:
        m_eff_min = float(itur_sim["M_min"])
        outage_pct = float(itur_sim["outage_pct"])
        outage_s = T * outage_pct / 100.0
    elif model_id == "v1" and v1_sim is not None:
        m_eff_min = float(v1_sim["M_steady_min"])
        p_low = float(v1_sim["p_tail_min"])
        p_high = float(v1_sim["p_tail_max"])
        period_v1 = int(v1_sim["period"])
        # Auditoría de órbita período 2: evaluar la rama inferior (peor caso) y el promedio de la órbita
        p_shifted_low = dict(p, M0=float(p.get("M0", 15.0)) + p_low)
        outage_low_s = analytic_outage_duration_v0(p_shifted_low)
        if period_v1 == 2 and abs(p_high - p_low) > 1e-4:
            p_shifted_high = dict(p, M0=float(p.get("M0", 15.0)) + p_high)
            outage_high_s = analytic_outage_duration_v0(p_shifted_high)
            outage_s = outage_low_s  # Peor caso de la órbita oscilatoria
            outage_orbit_mean_s = 0.5 * (outage_low_s + outage_high_s)
        else:
            outage_s = outage_low_s
            outage_orbit_mean_s = outage_low_s
        outage_pct = 100.0 * outage_s / T if T > 0 else 0.0
    else:
        m_eff_min = float(v0_sim["M_min"])
        outage_s = analytic_outage_duration_v0(p)
        outage_orbit_mean_s = outage_s
        outage_pct = 100.0 * outage_s / T if T > 0 else 0.0

    avail_pct = max(0.0, min(100.0, 100.0 - outage_pct))
    avail_orbit_pct = max(0.0, min(100.0, 100.0 * (1.0 - outage_orbit_mean_s / T))) if T > 0 else 0.0

    # A. Disponibilidad de servicio (umbral 0 dB)
    servicio_ok = m_eff_min >= -1e-9
    estado_a = {
        "eje": "A. Disponibilidad de servicio",
        "estado": "Servicio disponible" if servicio_ok else "Pérdida de servicio",
        "nivel": "ok" if servicio_ok else "error",
        "margen_min_dB": round(m_eff_min, 4),
        "duracion_bajo_umbral_s": round(outage_s, 4),
        "duracion_bajo_umbral_orbita_s": round(outage_orbit_mean_s, 4),
        "disponibilidad_simulada_pct": round(avail_pct, 2),
        "disponibilidad_orbita_pct": round(avail_orbit_pct, 2),
        "criterio": "M_min >= 0 dB sobre el peor ciclo del régimen estacionario (rama inferior si hay período 2)",
    }

    # B. Cumplimiento del margen objetivo mr
    deficit_obj = max(0.0, mr - m_eff_min)
    objetivo_ok = m_eff_min >= mr - 1e-3
    estado_b = {
        "eje": "B. Cumplimiento del margen objetivo",
        "estado": "Objetivo cumplido" if objetivo_ok else "Bajo el margen objetivo",
        "nivel": "ok" if objetivo_ok else ("warn" if servicio_ok else "error"),
        "margen_objetivo_dB": round(mr, 3),
        "margen_efectivo_dB": round(m_eff_min, 4),
        "deficit_objetivo_dB": round(deficit_obj, 4),
        "criterio": f"M_min >= mᵣ ({mr:.2f} dB)",
    }

    # C. Saturación y esfuerzo de control
    if model_id == "v1" and v1_sim is not None:
        p_req = float(v1_sim["p_req"])
        p_apl = float(v1_sim["p_final"])
        sat_up = bool(v1_sim["saturated"])
        sat_lo = p_req < float(p.get("p_min", 0.0)) - 1e-9
        if sat_up:
            c_txt = "Saturado en techo pₘₐₓ"
            c_lvl = "warn"
        elif sat_lo or p_req <= 1e-6:
            c_txt = "Sin refuerzo requerido"
            c_lvl = "ok"
        else:
            c_txt = "Control interior activo"
            c_lvl = "ok"
        estado_c = {
            "eje": "C. Saturación y esfuerzo de control",
            "aplica": True,
            "estado": c_txt,
            "nivel": c_lvl,
            "p_req_dB": round(max(0.0, p_req), 4),
            "p_aplicada_dB": round(p_apl, 4),
            "p_max_dB": round(p_max, 3),
            "saturado": sat_up,
            "esfuerzo_pct": round(100.0 * p_apl / max(p_max, 1e-6), 1),
            "criterio": "Comparación entre p_req = mᵣ − M_base y el techo [pₘᵢₙ, pₘₐₓ]",
        }
    else:
        estado_c = {
            "eje": "C. Saturación y esfuerzo de control",
            "aplica": False,
            "estado": "No aplica (lazo abierto)",
            "nivel": "neutral",
            "p_req_dB": None,
            "p_aplicada_dB": None,
            "p_max_dB": None,
            "saturado": None,
            "esfuerzo_pct": None,
            "criterio": "El modelo seleccionado no incluye controlador adaptativo de potencia (APC)",
        }

    # D. Estabilidad dinámica
    if model_id == "lit-ITUR-P526":
        estado_d = {
            "eje": "D. Estabilidad dinámica",
            "aplica": False,
            "estado": "No aplica (modelo estático)",
            "nivel": "neutral",
            "indicador": None,
            "criterio": "ITU-R P.526-15 evalúa difracción instantánea sin ecuación de estado temporal",
            "hipotesis": "Sin memoria temporal ni lazo de realimentación.",
        }
    elif model_id == "v1" and v1_sim is not None:
        _, m_base, _ = analytic_periodic_v0(p)
        lam_loc = local_multiplier_apc(float(v1_sim["p_final"]), m_base, p)
        period = int(v1_sim["period"])
        sat_up = bool(v1_sim["saturated"])
        sat_lo = float(v1_sim["p_req"]) < float(p.get("p_min", 0.0)) - 1e-9
        if sat_up or sat_lo:
            d_txt = "Estable en frontera de saturación"
            d_lvl = "warn"
            d_hip = "En saturación dura el mapa es plano (derivada lateral nula y no diferenciable en la esquina de saturación)."
        elif period == 2 or bool(v1_sim["flip_active"]):
            d_txt = "Inestable en punto fijo (órbita período 2)"
            d_lvl = "error"
            d_hip = "Equilibrio interior no saturado con K/Eₛ > 2 (|F'(p*)| > 1). El punto fijo pierde estabilidad por bifurcación flip."
        elif period == 1:
            d_txt = "Estable (punto fijo período 1)"
            d_lvl = "ok"
            d_hip = "Equilibrio interior con |F'(p*)| = |1 − K/Eₛ| < 1 verificado mediante iteración discreta."
        else:
            d_txt = "Transitorio no estacionario"
            d_lvl = "warn"
            d_hip = "La cola de iteraciones aún no converge dentro de la tolerancia de período 1 o 2."
        estado_d = {
            "eje": "D. Estabilidad dinámica",
            "aplica": True,
            "estado": d_txt,
            "nivel": d_lvl,
            "indicador": round(lam_loc, 4),
            "razon_ganancia": round(K / Es, 4),
            "periodo": period,
            "lyapunov": round(float(v1_sim["lyapunov"]), 4),
            "criterio": "Derivada local F'(p*) = 1 − (K/Eₛ)·sech²((mᵣ − M)/Eₛ) en equilibrio interior y verificación de período",
            "hipotesis": d_hip,
        }
    else:
        rho = math.exp(-T / tau)
        estado_d = {
            "eje": "D. Estabilidad dinámica",
            "aplica": True,
            "estado": "Estable (contracción estroboscópica)",
            "nivel": "ok",
            "indicador": rho,
            "criterio": "Multiplicador estroboscópico ρ = exp(−T/τ) < 1 para el filtro lineal por tramos",
            "hipotesis": "Para τ > 0 y T > 0 el mapa de retorno es una contracción global con órbita periódica única y sin histéresis.",
        }

    return {
        "A_servicio": estado_a,
        "B_objetivo": estado_b,
        "C_control": estado_c,
        "D_estabilidad": estado_d,
    }


def build_interpretation(
    p: Dict[str, float],
    model_id: str,
    metrics: Dict[str, Any],
    states: Dict[str, Any],
) -> Dict[str, Any]:
    """Genera interpretación automática en 2 niveles (exposición e investigación) desde resultados reales."""
    b = float(p["b"])
    a = float(p["a"])
    T = float(p["T"])
    tau = float(p["tau"])
    m_min = float(metrics["M_min_dB"])
    t_blk = float(metrics["duracion_bloqueo_geom_s"])
    t_out = float(metrics["duracion_bajo_umbral_s"])
    avail = float(metrics["disponibilidad_simulada_pct"])
    b_crit = analytic_b_crit_v0(p)

    # Modo exposición: lenguaje claro, "Despeje nominal" para b
    if b > a:
        geom_exp = (
            f"Con un despeje nominal de {b:.3f} m frente a una oscilación del obstáculo de {a:.2f} m, "
            "el obstáculo nunca cruza la línea de vista entre las antenas."
        )
    elif abs(b - a) < 1e-6:
        geom_exp = (
            f"El despeje nominal ({b:.3f} m) coincide exactamente con la amplitud del obstáculo ({a:.2f} m): "
            "ocurre el primer contacto puntual con la línea de vista sin bloquear la potencia."
        )
    elif b <= -a:
        geom_exp = (
            f"El despeje nominal ({b:.3f} m) es menor o igual que -{a:.2f} m, por lo que el obstáculo "
            "mantiene obstruida la línea de vista durante prácticamente todo el ciclo."
        )
    else:
        geom_exp = (
            f"Con un despeje nominal de {b:.3f} m y una amplitud de {a:.2f} m, el obstáculo intercepta "
            f"la línea de vista durante {t_blk:.2f} s en cada ciclo de {T:.1f} s."
        )

    if model_id == "v1":
        ctrl = states["C_control"]
        stab = states["D_estabilidad"]
        dyn_exp = (
            f"El controlador adaptativo aplica +{ctrl['p_aplicada_dB']:.2f} dB de refuerzo (estado: {ctrl['estado'].lower()}) "
            f"y logra un margen mínimo efectivo de {m_min:.2f} dB con una disponibilidad simulada del {avail:.1f} %. "
            f"Su estabilidad dinámica se clasifica como: {stab['estado'].lower()}."
        )
    elif model_id == "lit-ITUR-P526":
        dyn_exp = (
            f"La referencia estática ITU-R P.526-15 evalúa difracción instantánea sin memoria del receptor, "
            f"reportando un margen mínimo de {m_min:.2f} dB y {avail:.1f} % de disponibilidad simulada."
        )
    else:
        dyn_exp = (
            f"El filtro del receptor (τ = {tau:.2f} s) amortigua la caída de potencia: el margen mínimo resulta "
            f"en {m_min:.2f} dB, con {t_out:.2f} s bajo el umbral de 0 dB y una disponibilidad simulada del {avail:.1f} %. "
            f"El despeje nominal mínimo para no caer bajo 0 dB sin control es {b_crit:.3f} m."
        )

    # Modo investigación: ecuaciones, supuestos, limitaciones y aviso explícito de simulación
    ecuaciones = [
        "h(t) = b + a·cos(2πt / T)",
        "τ·dx/dt = u(h(t)) − x(t), con u(h) = 10^(−ΔL/10) si h < 0 y u(h) = 1 si h ≥ 0",
        "M(t) = M₀ + 10·log₁₀(x(t)) − Aₐ",
    ]
    if model_id == "v1":
        ecuaciones.append("pₖ₊₁ = sat_[pₘᵢₙ, pₘₐₓ](pₖ + K·tanh((mᵣ − (M_base + pₖ)) / Eₛ))")
    elif model_id == "lit-ITUR-P526":
        ecuaciones = [
            "h(t) = b + a·cos(2πt / T)",
            "F₁(s) = sqrt(λ·s·(d − s)/d), ν = −√2·h / F₁",
            "J(ν) = 6,9 + 20·log₁₀(sqrt((ν − 0,1)² + 1) + ν − 0,1) para ν > −0,78",
            "M(t) = M₀ − J(ν(t)) − Aₐ",
        ]

    supuestos = [
        "Obstrucción periódica determinista de período T y amplitud a en el punto medio del enlace.",
        "Filtro de primer orden sobre potencia lineal normalizada (no en escala logarítmica dB).",
        "Propagación sin desvanecimiento multitrayecto rápido ni atenuación por lluvia variable en el tiempo.",
    ]
    limitaciones = [
        "Los valores corresponden exclusivamente a simulación numérica/analítica sobre HORIZON-Core v1.1.0, no a mediciones de campo en enlace costero real.",
        "La disponibilidad simulada representa la fracción del período periódico con M(t) >= 0 dB bajo el escenario especificado, no una disponibilidad anual ITU-R.",
    ]

    resumen_inv = (
        f"Modelo evaluado: {model_id}. Despeje nominal b = {b:.3f} m (b_crítico v0 = {b_crit:.4f} m), "
        f"M_min = {m_min:.4f} dB, bloqueo geométrico = {t_blk:.4f} s, duración bajo 0 dB = {t_out:.4f} s. "
        f"Estados separados: Servicio [{states['A_servicio']['estado']}], Objetivo [{states['B_objetivo']['estado']}], "
        f"Control [{states['C_control']['estado']}], Estabilidad [{states['D_estabilidad']['estado']}]."
    )

    return {
        "modo_exposicion": {
            "titulo": "Interpretación para exposición (lenguaje de ingeniería general)",
            "resumen": f"{geom_exp} {dyn_exp}",
            "relacion_despeje_los": (
                "El despeje nominal (b) mide la altura libre media entre el tope del obstáculo y la línea recta "
                "de vista (LoS) entre las antenas: valores positivos indican trayectoria libre en reposo y valores "
                "negativos indican que el obstáculo sobrepasa la línea de vista."
            ),
            "aviso_simulacion": "Resultados generados por simulación matemática en HORIZON-Core v1.1.0 (no son mediciones de campo).",
        },
        "modo_investigacion": {
            "titulo": "Interpretación técnica de investigación",
            "resumen": resumen_inv,
            "ecuaciones": ecuaciones,
            "supuestos": supuestos,
            "limitaciones": limitaciones,
        },
    }


def _recommend_for_scenario(states: Dict[str, Any], b: float, b_crit: float) -> str:
    serv = states["A_servicio"]["nivel"]
    obj = states["B_objetivo"]["nivel"]
    ctrl = states["C_control"]
    stab = states["D_estabilidad"]
    if stab.get("nivel") == "error":
        return "Reducir la razón de ganancia K/Eₛ por debajo de 2,0 para eliminar la oscilación de período 2."
    if serv == "error":
        delta_cm = max(0.0, (b_crit - b) * 100.0)
        if ctrl.get("aplica") and ctrl.get("saturado"):
            return f"El APC está saturado y hay pérdida de servicio. Aumentar el despeje nominal (~{delta_cm:.1f} cm) o ampliar pₘₐₓ."
        return f"El enlace cae bajo 0 dB. Incrementar el despeje nominal al menos {delta_cm:.1f} cm o incorporar control APC."
    if obj != "ok":
        if ctrl.get("aplica") and ctrl.get("saturado"):
            return "El servicio se sostiene (M >= 0 dB), pero el APC está saturado bajo el margen objetivo. Evaluar mayor despeje o mayor pₘₐₓ."
        return "Servicio disponible sin caída bajo 0 dB, aunque por debajo del margen objetivo mᵣ. Activar APC o aumentar ligeramente b."
    return "Configuración operativa dentro de servicio, margen objetivo y estabilidad dinámica bajo los supuestos del modelo."


def run_experiment_scenario(
    params: Dict[str, float],
    model_id: str = "v0",
    scenario_id: str = "CUSTOM",
    nombre: str = "Escenario personalizado",
    descripcion: str = "Ejecución personalizada sobre HORIZON-Core v1.1.0.",
) -> Dict[str, Any]:
    p = dict(BASE_PARAMS)
    p.update(params)
    T = float(p["T"])
    b = float(p["b"])
    a = float(p["a"])
    n_steps = 320

    v0_sim = simulate_v0(p, n_steps=n_steps, n_cycles=4, lens="piecewise")
    v1_sim = simulate_v1(p, n_iter=int(p.get("n_iter", 200)), p0=float(p.get("p0", 0.5))) if model_id == "v1" else None
    itur_sim = simulate_itur(p, n_steps=n_steps) if model_id == "lit-ITUR-P526" else None

    t_blk = _geometric_blockage_duration_s(b, a, T)

    if model_id == "lit-ITUR-P526" and itur_sim is not None:
        ts = itur_sim["t"]
        ms = itur_sim["M"]
        hs = itur_sim["h"]
        t_out = T * float(itur_sim["outage_pct"]) / 100.0
        method = "Evaluación estática filo de cuchillo ITU-R P.526-15"
    elif model_id == "v1" and v1_sim is not None:
        p_low = float(v1_sim["p_tail_min"])
        p_high = float(v1_sim["p_tail_max"])
        period_v1 = int(v1_sim["period"])
        # Evaluar la rama inferior p_tail_min como peor caso real (no p_final aislado)
        p_shifted_low = dict(p, M0=float(p["M0"]) + p_low)
        v0_shifted_low = simulate_v0(p_shifted_low, n_steps=n_steps, n_cycles=4, lens="piecewise")
        ts = v0_shifted_low["t"]
        ms = v0_shifted_low["M"]
        hs = v0_shifted_low["h"]
        t_out = analytic_outage_duration_v0(p_shifted_low)
        if period_v1 == 2 and abs(p_high - p_low) > 1e-4:
            p_shifted_high = dict(p, M0=float(p["M0"]) + p_high)
            v0_shifted_high = simulate_v0(p_shifted_high, n_steps=n_steps, n_cycles=4, lens="piecewise")
            ms_upper: Optional[List[float]] = v0_shifted_high["M"]
            t_out_orbit = 0.5 * (t_out + analytic_outage_duration_v0(p_shifted_high))
            regimen_orbita = "Órbita periódica de período 2 (peor caso en rama inferior)"
        else:
            ms_upper = None
            t_out_orbit = t_out
            regimen_orbita = "Saturado en frontera" if bool(v1_sim["saturated"]) else (
                "Equilibrio estacionario (período 1)" if period_v1 == 1 else "Transitorio no estacionario"
            )
        method = "Mapa discreto APC (evaluación de peor caso en rama inferior estacionaria) + filtro exponencial exacto"
    else:
        ts = v0_sim["t"]
        ms = v0_sim["M"]
        hs = v0_sim["h"]
        ms_upper = None
        t_out = analytic_outage_duration_v0(p)
        t_out_orbit = t_out
        regimen_orbita = "Régimen periódico forzado único (lazo abierto)"
        method = "Integración exponencial exacta por tramos con detección de guarda h = 0"

    m_min = min(ms)
    m_max = max(ms_upper) if ms_upper is not None else max(ms)
    m_mean = (0.5 * (sum(ms) + sum(ms_upper)) / len(ms)) if ms_upper is not None else (sum(ms) / len(ms))
    avail_pct = max(0.0, min(100.0, 100.0 * (1.0 - t_out / T))) if T > 0 else 0.0
    avail_orbit_pct = max(0.0, min(100.0, 100.0 * (1.0 - t_out_orbit / T))) if T > 0 else 0.0

    states = compute_four_states(p, model_id, v0_sim, v1_sim, itur_sim)
    b_crit = analytic_b_crit_v0(p)

    metrics = {
        "M_min_dB": round(m_min, 4),
        "M_max_dB": round(m_max, 4),
        "M_mean_dB": round(m_mean, 4),
        "duracion_bloqueo_geom_s": round(t_blk, 4),
        "duracion_bajo_umbral_s": round(t_out, 4),
        "duracion_bajo_umbral_orbita_s": round(t_out_orbit, 4),
        "disponibilidad_simulada_pct": round(avail_pct, 2),
        "disponibilidad_orbita_pct": round(avail_orbit_pct, 2),
        "p_req_dB": states["C_control"]["p_req_dB"],
        "p_aplicada_dB": states["C_control"]["p_aplicada_dB"],
        "p_tail_min_dB": round(float(v1_sim["p_tail_min"]), 4) if v1_sim is not None else None,
        "p_tail_max_dB": round(float(v1_sim["p_tail_max"]), 4) if v1_sim is not None else None,
        "amp_osc_dB": round(float(v1_sim["amp_osc_db"]), 4) if v1_sim is not None else None,
        "regimen_orbita": regimen_orbita,
        "saturado": states["C_control"]["saturado"],
        "cumple_objetivo": states["B_objetivo"]["estado"] == "Objetivo cumplido",
        "b_critico_v0_m": round(b_crit, 5),
        "F1_max_m": round(fresnel_radius(float(p["f_ghz"]), float(p["d_m"])), 5),
    }

    interp = build_interpretation(p, model_id, metrics, states)
    rec = _recommend_for_scenario(states, b, b_crit)

    return {
        "experiment_id": f"EXP-{scenario_id}-{uuid.uuid4().hex[:6].upper()}",
        "scenario_id": scenario_id,
        "nombre": nombre,
        "descripcion": descripcion,
        "modelo": model_id,
        "params": p,
        "metricas": metrics,
        "estados_operativos": states,
        "series": {"t": ts, "M": ms, "M_upper": ms_upper, "h": hs},
        "interpretacion": interp,
        "recomendacion_tecnica": rec,
        "trazabilidad": {
            "core_version": CORE_VERSION,
            "modelo": model_id,
            "metodo_calculo": method,
            "paso_temporal_s": round(T / n_steps, 6),
            "semilla": None,
            "fecha_utc": datetime.now(timezone.utc).isoformat(),
        },
    }


def compare_scenarios(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compara hasta 4 escenarios predefinidos o personalizados."""
    limited = items[:4]
    results = []
    for item in limited:
        res = run_experiment_scenario(
            params=item.get("params", {}),
            model_id=item.get("modelo", "v0"),
            scenario_id=item.get("id", "CUSTOM"),
            nombre=item.get("nombre", item.get("id", "Escenario")),
            descripcion=item.get("descripcion", ""),
        )
        results.append(res)

    tabla = []
    for r in results:
        m = r["metricas"]
        st = r["estados_operativos"]
        tabla.append({
            "id": r["scenario_id"],
            "nombre": r["nombre"],
            "modelo": r["modelo"],
            "b_m": r["params"]["b"],
            "M_min_dB": m["M_min_dB"],
            "M_mean_dB": m["M_mean_dB"],
            "duracion_bloqueo_geom_s": m["duracion_bloqueo_geom_s"],
            "duracion_bajo_umbral_s": m["duracion_bajo_umbral_s"],
            "disponibilidad_simulada_pct": m["disponibilidad_simulada_pct"],
            "p_aplicada_dB": m["p_aplicada_dB"],
            "saturado": m["saturado"],
            "estado_servicio": st["A_servicio"]["estado"],
            "estado_objetivo": st["B_objetivo"]["estado"],
            "estado_control": st["C_control"]["estado"],
            "estado_estabilidad": st["D_estabilidad"]["estado"],
            "recomendacion_tecnica": r["recomendacion_tecnica"],
        })

    return {
        "count": len(results),
        "escenarios": results,
        "tabla": tabla,
    }


def build_reproducible_report(
    params: Dict[str, float],
    model_id: str,
    validation_payload: Dict[str, Any],
    scenario_id: str = "ACTUAL",
    nombre: str = "Experimento activo",
    seed: Optional[int] = None,
) -> Dict[str, Any]:
    """Construye un reporte reproducible en JSON, CSV y documento HTML imprimible a PDF."""
    exp = run_experiment_scenario(params, model_id=model_id, scenario_id=scenario_id, nombre=nombre)
    exp["trazabilidad"]["semilla"] = seed

    # CSV de serie temporal reproducible con encabezados comentados de trazabilidad
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["# experiment_id", exp["experiment_id"]])
    w.writerow(["# core_version", CORE_VERSION])
    w.writerow(["# fecha_utc", exp["trazabilidad"]["fecha_utc"]])
    w.writerow(["# modelo", model_id])
    w.writerow(["# semilla", seed if seed is not None else "No aplica (determinista)"])
    w.writerow(["t_s", "h_m", "M_dB"])
    for t, h, m in zip(exp["series"]["t"], exp["series"]["h"], exp["series"]["M"]):
        w.writerow([f"{t:.6f}", f"{h:.6f}", f"{m:.6f}"])
    csv_text = buf.getvalue()

    st = exp["estados_operativos"]
    val_rows = "".join(
        f"<tr><td>{v['id']}</td><td>{v['nombre']}</td><td><b>{v['estado']}</b></td>"
        f"<td>{v['valor_esperado']}</td><td>{v['valor_calculado']}</td><td>{v['error']}</td></tr>"
        for v in validation_payload.get("pruebas", [])
    )
    eq_items = "".join(f"<li><code>{eq}</code></li>" for eq in exp["interpretacion"]["modo_investigacion"]["ecuaciones"])
    lim_items = "".join(f"<li>{lim}</li>" for lim in exp["interpretacion"]["modo_investigacion"]["limitaciones"])

    p_rows = "".join(
        f"<tr><td>{k}</td><td>{v}</td></tr>"
        for k, v in sorted(exp["params"].items())
    )

    html_report = f"""<!DOCTYPE html>
<html lang="es-CO">
<head>
  <meta charset="UTF-8" />
  <title>Reporte Experimental HORIZON — {exp['experiment_id']}</title>
  <style>
    body {{ font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }}
    h1, h2 {{ color: #0d2b45; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }}
    .meta {{ background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 6px; font-size: 13px; }}
    table {{ border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 12.5px; }}
    th, td {{ border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }}
    th {{ background: #eef2f6; color: #0d2b45; }}
    .grid4 {{ display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin: 12px 0; }}
    .box {{ border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #ffffff; }}
    @media print {{ .no-print {{ display: none; }} }}
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 14px;">
    <button onclick="window.print()" style="padding: 8px 14px; background:#0d2b45; color:#fff; border:none; border-radius:4px; cursor:pointer;">Imprimir / Guardar PDF</button>
  </div>
  <h1>HORIZON · Reporte Experimental Reproducible</h1>
  <div class="meta">
    <b>Identificador:</b> {exp['experiment_id']} &nbsp;|&nbsp;
    <b>Núcleo:</b> {CORE_VERSION} &nbsp;|&nbsp;
    <b>Modelo:</b> {model_id} &nbsp;|&nbsp;
    <b>Fecha UTC:</b> {exp['trazabilidad']['fecha_utc']} &nbsp;|&nbsp;
    <b>Semilla:</b> {seed if seed is not None else 'No aplica (cálculo determinista)'}
  </div>

  <h2>1. Estados operativos separados</h2>
  <div class="grid4">
    <div class="box"><b>{st['A_servicio']['eje']}</b><br/>{st['A_servicio']['estado']} (Mₘᵢₙ = {st['A_servicio']['margen_min_dB']} dB, disponibilidad = {st['A_servicio']['disponibilidad_simulada_pct']} %)</div>
    <div class="box"><b>{st['B_objetivo']['eje']}</b><br/>{st['B_objetivo']['estado']} (mᵣ = {st['B_objetivo']['margen_objetivo_dB']} dB, déficit = {st['B_objetivo']['deficit_objetivo_dB']} dB)</div>
    <div class="box"><b>{st['C_control']['eje']}</b><br/>{st['C_control']['estado']} (p aplicada = {st['C_control']['p_aplicada_dB'] if st['C_control']['aplica'] else 'No aplica'})</div>
    <div class="box"><b>{st['D_estabilidad']['eje']}</b><br/>{st['D_estabilidad']['estado']}</div>
  </div>

  <h2>2. Interpretación y recomendación técnica</h2>
  <p><b>Modo exposición:</b> {exp['interpretacion']['modo_exposicion']['resumen']}</p>
  <p><b>Recomendación:</b> {exp['recomendacion_tecnica']}</p>

  <h2>3. Ecuaciones y parámetros</h2>
  <ul>{eq_items}</ul>
  <table><thead><tr><th>Parámetro</th><th>Valor</th></tr></thead><tbody>{p_rows}</tbody></table>

  <h2>4. Validación matemática independiente ({validation_payload.get('resumen', {}).get('aprobadas', 0)}/{validation_payload.get('resumen', {}).get('total', 0)} aprobadas)</h2>
  <table>
    <thead><tr><th>ID</th><th>Prueba</th><th>Estado</th><th>Esperado</th><th>Calculado</th><th>Error</th></tr></thead>
    <tbody>{val_rows}</tbody>
  </table>

  <h2>5. Limitaciones</h2>
  <ul>{lim_items}</ul>
</body>
</html>"""

    return {
        "experiment_id": exp["experiment_id"],
        "core_version": CORE_VERSION,
        "fecha_utc": exp["trazabilidad"]["fecha_utc"],
        "report_json": {
            "experiment_id": exp["experiment_id"],
            "trazabilidad": exp["trazabilidad"],
            "params": exp["params"],
            "modelo": model_id,
            "ecuaciones": exp["interpretacion"]["modo_investigacion"]["ecuaciones"],
            "metricas": exp["metricas"],
            "estados_operativos": exp["estados_operativos"],
            "interpretacion": exp["interpretacion"],
            "validacion": validation_payload.get("resumen", {}),
            "limitaciones": exp["interpretacion"]["modo_investigacion"]["limitaciones"],
            "recomendacion": exp["recomendacion_tecnica"],
        },
        "csv_text": csv_text,
        "html_report": html_report,
    }
