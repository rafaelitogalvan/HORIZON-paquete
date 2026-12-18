# p3_dashboard/backend/api_fastapi.py · API científica tipada FastAPI sobre HORIZON-Core
from __future__ import annotations

import asyncio
import json
import math
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent.parent))
sys.path.insert(0, str(ROOT))

import p1_modelo  # noqa: F401
from p1_modelo.models.v0 import (
    simulate_v0,
    analytic_periodic_v0,
    analytic_b_crit_v0,
    stroboscopic_return_map_v0,
    holgura,
)
from p1_modelo.models.v1 import simulate_v1, cobweb_apc_v1
from p1_modelo.models.lit_itur_p526 import fresnel_radius, ked_loss_db, simulate_itur
from p3_dashboard.modules.m5_versiones import list_registered_models, compare_versions
from p3_dashboard.modules.performance import compute_metrics
from p3_dashboard.experimental.models import (
    evaluate_experimental,
    calibrate_experimental,
    compare_experimental_models,
)
from p3_dashboard.modules.rf_link_budget import compute_rf_link_budget
from p3_dashboard.modules.advanced_analysis import (
    three_lenses_v0,
    continuation_sweep_b,
    bifurcation_flip_sweep,
    codim2_maps,
    sensitivity_analysis,
    design_advisor,
)
from p3_dashboard.modules.experimental_lab import (
    get_predefined_scenarios,
    run_experiment_scenario,
    compare_scenarios,
    compute_four_states,
    build_interpretation,
    build_reproducible_report,
)
from p3_dashboard.modules.scientific_validation import run_scientific_validation
from p3_dashboard.modules.advanced_ms_analysis import (
    global_sensitivity_analysis,
    operating_boundaries_analysis,
    three_models_comparison,
    controller_apc_analysis,
    traceability_verification_table,
    robust_optimization,
)
from p3_dashboard.modules.exporters import (
    build_horizon_mat_bytes,
    svg_to_vector_pdf_bytes,
    compare_ab_configurations,
    initial_conditions_study,
    probe_boundary_transitions,
)

WEB_DIST = ROOT / "p3_dashboard" / "web" / "dist"
ACADEMICO_DIR = ROOT / "p3_dashboard" / "academico_p3"
DATA_DIR = ROOT / "p3_dashboard" / "data"


class SimulationParams(BaseModel):
    b: float = Field(0.439, ge=-1.5, le=1.5, description="Holgura nominal [m]")
    a: float = Field(0.60, ge=0.0, le=1.2, description="Amplitud del obstáculo [m]")
    T: float = Field(4.0, ge=0.5, le=20.0, description="Período de obstrucción [s]")
    tau: float = Field(0.25, ge=0.02, le=2.0, description="Constante de tiempo del filtro [s]")
    DeltaL: float = Field(20.0, ge=1.0, le=45.0, description="Pérdida por bloqueo [dB]")
    M0: float = Field(15.0, ge=0.0, le=40.0, description="Margen nominal [dB]")
    Aa: float = Field(0.0, ge=0.0, le=20.0, description="Atenuación adicional [dB]")
    eps: float = Field(0.08, ge=0.005, le=0.5, description="Escala de suavizado tanh [m]")
    f_ghz: float = Field(26.0, ge=1.0, le=100.0, description="Frecuencia portadora [GHz]")
    d_m: float = Field(200.0, ge=20.0, le=5000.0, description="Distancia del radioenlace [m]")
    mr: float = Field(3.0, ge=0.0, le=15.0, description="Margen objetivo APC [dB]")
    K: float = Field(3.0, ge=0.05, le=12.0, description="Ganancia APC [dB]")
    Es: float = Field(2.0, ge=0.2, le=8.0, description="Escala de error APC [dB]")
    p_min: float = Field(0.0, ge=0.0, le=10.0, description="Piso de refuerzo TX [dB]")
    p_max: float = Field(12.0, ge=1.0, le=24.0, description="Techo de saturación TX [dB]")
    p0: float = Field(0.5, ge=0.0, le=24.0, description="Refuerzo inicial APC [dB]")
    n_iter: int = Field(200, ge=20, le=600, description="Iteraciones discretas APC")
    run_id: Optional[int] = Field(None, description="Identificador de ejecución para cancelar respuestas obsoletas")

    @model_validator(mode="after")
    def validate_physical_relations(self) -> "SimulationParams":
        if self.p_min >= self.p_max:
            raise ValueError("El límite inferior p_min debe ser estrictamente menor que p_max.")
        if self.tau >= 5.0 * self.T:
            raise ValueError("La constante de tiempo tau es desproporcionadamente grande frente al período T.")
        return self


class CompareRequest(BaseModel):
    model_a: str = "v0"
    model_b: str = "lit-ITUR-P526"
    params: SimulationParams = Field(default_factory=SimulationParams)


class AdvisorRequest(BaseModel):
    M_min_req: float = 0.0
    mr_target: float = 3.0
    p_max_avail: float = 8.0
    max_osc_db: float = 0.05
    max_outage_s: float = 0.0
    cost_per_m: Optional[float] = None
    geometry_mode: str = "despeje"
    s_obs_m: Optional[float] = None
    params: SimulationParams = Field(default_factory=SimulationParams)


def build_link_profile(p: Dict[str, float], t_sim: float = 0.0) -> Dict[str, Any]:
    """Calcula el perfil físico exacto de la primera zona de Fresnel y el obstáculo en t_sim."""
    d_m = p["d_m"]
    f_ghz = p["f_ghz"]
    lam = 299792458.0 / (f_ghz * 1e9)
    n_pts = 81
    xs = [d_m * i / (n_pts - 1) for i in range(n_pts)]
    f1_upper, f1_lower, f60_lower = [], [], []
    for x in xs:
        d1 = x
        d2 = d_m - x
        r1 = math.sqrt(lam * d1 * d2 / d_m) if d1 > 0 and d2 > 0 else 0.0
        f1_upper.append(round(r1, 5))
        f1_lower.append(round(-r1, 5))
        f60_lower.append(round(-0.6 * r1, 5))

    f1_mid = fresnel_radius(f_ghz, d_m)
    h_now = holgura(t_sim, p)
    loss_itu_now = ked_loss_db(h_now, f_ghz, d_m)
    return {
        "x_m": xs,
        "f1_upper_m": f1_upper,
        "f1_lower_m": f1_lower,
        "f60_lower_m": f60_lower,
        "d_m": d_m,
        "f_ghz": f_ghz,
        "lambda_mm": round(lam * 1000.0, 4),
        "F1_mid_m": round(f1_mid, 5),
        "clearance_60_m": round(0.6 * f1_mid, 5),
        "obstacle_x_m": d_m * 0.5,
        "t_sim_s": t_sim,
        "h_now_m": round(h_now, 5),
        "blocked_now": h_now < 0.0,
        "loss_itu_now_dB": round(loss_itu_now, 4),
    }


def build_scenario_gallery(p: Dict[str, float]) -> List[Dict[str, Any]]:
    """Galería interactiva equivalente a la lámina A5 (Visible, Alterna, Sombra) calculada en vivo."""
    cases = [
        ("Visible (b = +0.90 m)", 0.90),
        ("Alterna (b = 0.00 m)", 0.00),
        ("Sombra (b = -0.90 m)", -0.90),
    ]
    gallery = []
    for label, bv in cases:
        sim = simulate_v0(dict(p, b=bv), n_steps=200, n_cycles=3, lens="piecewise")
        gallery.append({
            "label": label,
            "b": bv,
            "t": sim["t"],
            "M": sim["M"],
            "M_min": sim["M_min"],
            "outage_pct": sim["outage_pct"],
        })
    return gallery


app = FastAPI(
    title="HORIZON-Core Scientific API",
    description="API numérica tipada para simulación, dinámica no lineal, Atlas de regímenes y optimización de radioenlaces.",
    version="2.5.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "engine": "HORIZON-Core Python", "version": "1.1.0", "studio_version": "2.5.0"}


@app.get("/api/models")
def get_models() -> Dict[str, Any]:
    return {"models": list_registered_models()}


@app.get("/api/p3/ficha")
def get_p3_ficha() -> Dict[str, Any]:
    """Lee identidad.json, trl.json, metricas.json y literatura.json desde fuente única."""
    def _load(name: str) -> Any:
        fp = DATA_DIR / name
        if not fp.exists():
            return {}
        return json.loads(fp.read_text(encoding="utf-8"))

    return {
        "identidad": _load("identidad.json"),
        "trl": _load("trl.json"),
        "metricas": _load("metricas.json"),
        "literatura": _load("literatura.json"),
        "models": list_registered_models(),
    }


@app.post("/api/simulate")
def run_simulate(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.model_dump()
    lenses = three_lenses_v0(p, n_steps=320)
    v1 = simulate_v1(p, n_iter=req.n_iter, p0=req.p0)
    strobo = stroboscopic_return_map_v0(p, n_pts=41)
    cobweb = cobweb_apc_v1(p, n_steps=35, p0=req.p0)
    link_profile = build_link_profile(p, t_sim=0.0)
    states_v0 = compute_four_states(p, "v0", lenses["piecewise"], v1, lenses["itur"])
    states_v1 = compute_four_states(p, "v1", lenses["piecewise"], v1, lenses["itur"])
    dt_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return {
        "run_id": req.run_id,
        "params": p,
        "v0_lenses": lenses,
        "v1": v1,
        "stroboscopic": strobo,
        "cobweb": cobweb,
        "link_profile": link_profile,
        "estados_operativos_v0": states_v0,
        "estados_operativos_v1": states_v1,
        "compute_ms": dt_ms,
        "solver": "HORIZON-Core v1.1.0 (Analítico por tramos + RK4 + Mapa discreto APC)",
    }


@app.post("/api/compare")
def run_compare(req: CompareRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.params.model_dump()
    res = compare_versions(req.model_a, req.model_b, p)
    res["run_id"] = req.params.run_id
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/dynamics")
def run_dynamics(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.model_dump()
    cont = continuation_sweep_b(p, n_pts=81)
    bif = bifurcation_flip_sweep(p, n_pts=71)
    strobo = stroboscopic_return_map_v0(p, n_pts=41)
    cobweb = cobweb_apc_v1(p, n_steps=40, p0=req.p0)
    sens = sensitivity_analysis(p)
    return {
        "run_id": req.run_id,
        "continuation": cont,
        "bifurcation": bif,
        "stroboscopic": strobo,
        "cobweb": cobweb,
        "sensitivity": sens,
        "compute_ms": round((time.perf_counter() - t0) * 1000.0, 3),
    }


@app.post("/api/atlas")
def run_atlas(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.model_dump()
    cont = continuation_sweep_b(p, n_pts=55)
    bif = bifurcation_flip_sweep(p, n_pts=55)
    cm = codim2_maps(p, nb=33, ny=23)
    gallery = build_scenario_gallery(p)
    return {
        "run_id": req.run_id,
        "continuation": cont,
        "bifurcation": bif,
        "codim2": cm,
        "gallery": gallery,
        "compute_ms": round((time.perf_counter() - t0) * 1000.0, 3),
    }


@app.post("/api/advisor")
def run_advisor(req: AdvisorRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.params.model_dump()
    constraints = {
        "M_min_req": req.M_min_req,
        "mr_target": req.mr_target,
        "p_max_avail": req.p_max_avail,
        "max_osc_db": req.max_osc_db,
        "max_outage_s": req.max_outage_s,
        "cost_per_m": req.cost_per_m,
        "geometry_mode": req.geometry_mode,
        "s_obs_m": req.s_obs_m,
    }
    res = design_advisor(constraints, p)
    res["sensitivity"] = sensitivity_analysis(p)
    res["run_id"] = req.params.run_id
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


def _format_performance_payload(raw: Dict[str, Any], procedencia: str) -> Dict[str, Any]:
    radar_raw = raw.get("radar_normalizado", {})
    ejes = [
        "Error (contraste 26 GHz)",
        "Tiempo de cómputo",
        "Robustez numérica",
        "Utilidad (Δ despeje)",
    ]
    valores = radar_raw.get("valores_0_1", [0, 0, 0, 0])
    rmse_val = raw["metricas"]["error"]["valores"]["rmse_kuleuven_prueba_dB"]
    t95_val = max(
        raw["metricas"]["tiempo"]["valores"]["v0_t95_ms"],
        raw["metricas"]["tiempo"]["valores"]["v1_t95_ms"],
    )
    r_val = raw["metricas"]["robustez"]["valores"]["R"]
    dd_val = raw["metricas"]["utilidad"]["valores"]["delta_d_vs_contacto_cm"]
    detalles = radar_raw.get("detalles") or [
        {
            "eje": ejes[0],
            "valor_normalizado": valores[0],
            "valor_original": rmse_val,
            "unidad": "dB (RMSE)",
            "metodo": "1 − min(RMSE_prueba / 5 dB, 1) sobre repeticiones 4 y 5 a 26 GHz",
            "configuracion": "Calibración reps 1–3, prueba reps 4–5 (modelo gaussiano)",
        },
        {
            "eje": ejes[1],
            "valor_normalizado": valores[1],
            "valor_original": t95_val,
            "unidad": "ms (P95)",
            "metodo": "Percentil 95 de 20 corridas consecutivas en Python puro",
            "configuracion": "b = 0,439 m, a = 0,60 m, n = 800 pasos",
        },
        {
            "eje": ejes[2],
            "valor_normalizado": valores[2],
            "valor_original": r_val,
            "unidad": "fracción R (adimensional)",
            "metodo": "Muestreo estratificado N = 200 (±20 % en τ y ΔL, ±10 % en K)",
            "configuracion": "b = 0,20 m, K = 3 dB, Eₛ = 2 dB, pₘₐₓ = 12 dB",
        },
        {
            "eje": ejes[3],
            "valor_normalizado": valores[3],
            "valor_original": dd_val,
            "unidad": "cm",
            "metodo": "(a − b_crítico) · 100 normalizado frente a 20 cm de referencia",
            "configuracion": "a = 0,60 m, T = 4 s, τ = 0,25 s, ΔL = 20 dB, M₀ = 15 dB",
        },
    ]
    return {
        "available": True,
        "procedencia": procedencia,
        "fecha_generacion": raw.get("fecha_generacion"),
        "entorno": raw.get("entorno"),
        "radar": {
            "ejes": ejes,
            "valores": valores,
            "detalles": detalles,
        },
        "resumen": {
            "v0_t50_ms": raw["metricas"]["tiempo"]["valores"]["v0_t50_ms"],
            "v0_t95_ms": raw["metricas"]["tiempo"]["valores"]["v0_t95_ms"],
            "v1_t50_ms": raw["metricas"]["tiempo"]["valores"]["v1_t50_ms"],
            "robustez_R": r_val,
            "delta_d_cm": dd_val,
            "rmse_26ghz_dB": rmse_val,
        },
    }


@app.get("/api/performance")
def get_performance() -> Dict[str, Any]:
    """Expone las métricas históricas almacenadas para el Radar de desempeño normalizado."""
    m_path = DATA_DIR / "metricas.json"
    if not m_path.exists():
        return {"available": False}
    raw = json.loads(m_path.read_text(encoding="utf-8"))
    return _format_performance_payload(raw, procedencia="histórico")


@app.post("/api/performance/recompute")
def recompute_performance() -> Dict[str, Any]:
    """Recalcula las métricas de desempeño en vivo sobre HORIZON-Core."""
    raw = compute_metrics()
    return _format_performance_payload(raw, procedencia="recalculado")


class ExperimentalRequest(BaseModel):
    model_id: str = "gaussiano"
    rep_index: int = Field(1, ge=1, le=5)
    params: Dict[str, float] = Field(default_factory=lambda: {"A": 9.33338, "sigma": 0.226088})


class CalibrateRequest(BaseModel):
    model_id: str = "gaussiano"


@app.post("/api/experimental")
def run_experimental(req: ExperimentalRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = evaluate_experimental(req.model_id, req.params, req.rep_index)
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/experimental/calibrate")
def run_experimental_calibrate(req: CalibrateRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    opt_params = calibrate_experimental(req.model_id)
    res = evaluate_experimental(req.model_id, opt_params, rep_index=1)
    res["calibrated_params"] = opt_params
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


class ExperimentalCompareRequest(BaseModel):
    rep_index: int = Field(4, ge=1, le=5)
    gauss_params: Optional[Dict[str, float]] = None
    horizon_params: Optional[Dict[str, float]] = None


class RfLinkBudgetRequest(BaseModel):
    p_tx_dbm: float = Field(10.0, ge=-30.0, le=50.0)
    f_ghz: float = Field(26.0, ge=1.0, le=100.0)
    d_m: float = Field(200.0, ge=20.0, le=5000.0)
    g_tx_dbi: float = Field(34.0, ge=0.0, le=60.0)
    g_rx_dbi: float = Field(34.0, ge=0.0, le=60.0)
    l_misc_db: float = Field(2.0, ge=0.0, le=30.0)
    rx_sens_dbm: float = Field(-68.0, ge=-130.0, le=-10.0)
    aa_current_db: float = Field(0.0, ge=0.0, le=20.0)
    delta_l_current_db: float = Field(20.0, ge=1.0, le=45.0)


class RobustOptRequest(BaseModel):
    M_min_req: float = 0.0
    mr_target: float = 3.0
    p_max_avail: float = Field(12.0, ge=1.0, le=24.0)
    max_osc_db: float = Field(0.05, ge=0.0, le=5.0)
    max_risk_pct: float = Field(5.0, ge=0.0, le=50.0)
    uncert_pct: float = Field(12.0, ge=2.0, le=35.0)
    n_mc: int = Field(80, ge=30, le=200)
    seed: int = 2026
    params: SimulationParams = Field(default_factory=SimulationParams)


@app.post("/api/experimental/compare")
def run_experimental_compare(req: ExperimentalCompareRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = compare_experimental_models(
        rep_index=req.rep_index,
        gauss_params=req.gauss_params,
        horizon_params=req.horizon_params,
    )
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/rf/link-budget")
def api_rf_link_budget(req: RfLinkBudgetRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = compute_rf_link_budget(**req.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/robust-optimize")
def api_ms_robust_optimize(req: RobustOptRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = robust_optimization(
        params=req.params.model_dump(),
        M_min_req=req.M_min_req,
        mr_target=req.mr_target,
        p_max_avail=req.p_max_avail,
        max_osc_db=req.max_osc_db,
        max_risk_pct=req.max_risk_pct,
        uncert_pct=req.uncert_pct,
        n_mc=req.n_mc,
        seed=req.seed,
    )
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.websocket("/ws/sweep")
async def ws_sweep(websocket: WebSocket):
    """WebSocket para barridos pesados con reporte real de progreso."""
    await websocket.accept()
    try:
        while True:
            payload = await websocket.receive_json()
            p = SimulationParams(**payload.get("params", {})).model_dump()
            run_id = payload.get("run_id")

            await websocket.send_json({"type": "progress", "run_id": run_id, "pct": 15, "stage": "Continuación ida y vuelta"})
            cont = await asyncio.to_thread(continuation_sweep_b, p, 81)

            await websocket.send_json({"type": "progress", "run_id": run_id, "pct": 45, "stage": "Bifurcación Flip y Lyapunov"})
            bif = await asyncio.to_thread(bifurcation_flip_sweep, p, 71)

            await websocket.send_json({"type": "progress", "run_id": run_id, "pct": 75, "stage": "Mapas codimensión 2 y superficie 3D"})
            cm = await asyncio.to_thread(codim2_maps, p, 39, 27)

            await websocket.send_json({"type": "progress", "run_id": run_id, "pct": 95, "stage": "Galería de regímenes"})
            gal = await asyncio.to_thread(build_scenario_gallery, p)

            await websocket.send_json({
                "type": "result",
                "run_id": run_id,
                "pct": 100,
                "data": {"continuation": cont, "bifurcation": bif, "codim2": cm, "gallery": gal},
            })
    except WebSocketDisconnect:
        pass


class LabRunRequest(BaseModel):
    scenario_id: str = "CUSTOM"
    nombre: str = "Escenario personalizado"
    descripcion: str = ""
    modelo: str = "v0"
    params: SimulationParams = Field(default_factory=SimulationParams)


class LabCompareItem(BaseModel):
    id: str
    nombre: str
    descripcion: str = ""
    modelo: str = "v0"
    params: Dict[str, float] = Field(default_factory=dict)


class LabCompareRequest(BaseModel):
    items: List[LabCompareItem]


class ReportRequest(BaseModel):
    modelo: str = "v0"
    scenario_id: str = "ACTUAL"
    nombre: str = "Experimento activo"
    seed: Optional[int] = None
    params: SimulationParams = Field(default_factory=SimulationParams)


class SensitivityRequest(BaseModel):
    n_mc: int = Field(160, ge=40, le=500)
    seed: int = 2026
    range_pct: float = Field(15.0, ge=5.0, le=40.0)
    b_delta_m: float = Field(0.15, ge=0.02, le=0.50)
    distribution: str = Field("uniforme", pattern="^(uniforme|normal_truncada)$")
    params: SimulationParams = Field(default_factory=SimulationParams)


class ThreeModelsRequest(BaseModel):
    reference: str = "piecewise"
    params: SimulationParams = Field(default_factory=SimulationParams)


@app.get("/api/lab/scenarios")
def api_lab_scenarios() -> Dict[str, Any]:
    return {"scenarios": get_predefined_scenarios()}


@app.post("/api/lab/run")
def api_lab_run(req: LabRunRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = run_experiment_scenario(
        params=req.params.model_dump(),
        model_id=req.modelo,
        scenario_id=req.scenario_id,
        nombre=req.nombre,
        descripcion=req.descripcion,
    )
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/lab/compare")
def api_lab_compare(req: LabCompareRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = compare_scenarios([it.model_dump() for it in req.items])
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/validation/run")
def api_validation_run(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = run_scientific_validation(req.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/report/export")
def api_report_export(req: ReportRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    p = req.params.model_dump()
    val = run_scientific_validation(p)
    res = build_reproducible_report(
        params=p,
        model_id=req.modelo,
        validation_payload=val,
        scenario_id=req.scenario_id,
        nombre=req.nombre,
        seed=req.seed,
    )
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/sensitivity")
def api_ms_sensitivity(req: SensitivityRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = global_sensitivity_analysis(
        req.params.model_dump(),
        n_mc=req.n_mc,
        seed=req.seed,
        range_pct=req.range_pct,
        b_delta_m=req.b_delta_m,
        distribution=req.distribution,
    )
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/boundaries")
def api_ms_boundaries(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = operating_boundaries_analysis(req.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/three-models")
def api_ms_three_models(req: ThreeModelsRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = three_models_comparison(req.params.model_dump(), reference=req.reference)
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/controller")
def api_ms_controller(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = controller_apc_analysis(req.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/traceability")
def api_ms_traceability(req: SimulationParams) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = traceability_verification_table(req.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


class MatExportRequest(BaseModel):
    params: SimulationParams = Field(default_factory=SimulationParams)
    filename: str = "HORIZON_datos"
    variables: Optional[Dict[str, List[float]]] = None


class PdfSvgRequest(BaseModel):
    filename: str = "HORIZON_figura"
    svg: str


class CompareConfigsRequest(BaseModel):
    params_a: SimulationParams = Field(default_factory=SimulationParams)
    params_b: SimulationParams = Field(default_factory=SimulationParams)


class InitialConditionsRequest(BaseModel):
    params: SimulationParams = Field(default_factory=SimulationParams)
    x0_list: Optional[List[float]] = None
    p0_list: Optional[List[float]] = None


class BoundaryProbeRequest(BaseModel):
    params: SimulationParams = Field(default_factory=SimulationParams)
    boundary_id: str = "FR-06"
    delta: Optional[float] = None


@app.post("/api/export/mat")
def api_export_mat(req: MatExportRequest) -> Response:
    raw = build_horizon_mat_bytes(req.params.model_dump(), variables=req.variables)
    safe = "".join(c if c.isalnum() or c in "_-" else "_" for c in req.filename)[:60] or "HORIZON_datos"
    return Response(
        content=raw,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{safe}.mat"'},
    )


@app.post("/api/export/figure-pdf")
def api_export_figure_pdf(req: PdfSvgRequest) -> Response:
    pdf_bytes = svg_to_vector_pdf_bytes(req.svg)
    safe = "".join(c if c.isalnum() or c in "_-" else "_" for c in req.filename)[:60] or "HORIZON_figura"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe}.pdf"'},
    )


@app.post("/api/compare-configs")
def api_compare_configs(req: CompareConfigsRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = compare_ab_configurations(req.params_a.model_dump(), req.params_b.model_dump())
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/initial-conditions")
def api_initial_conditions(req: InitialConditionsRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = initial_conditions_study(req.params.model_dump(), x0_list=req.x0_list, p0_list=req.p0_list)
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


@app.post("/api/ms/boundary-probe")
def api_ms_boundary_probe(req: BoundaryProbeRequest) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = probe_boundary_transitions(req.params.model_dump(), req.boundary_id, delta=req.delta)
    res["compute_ms"] = round((time.perf_counter() - t0) * 1000.0, 3)
    return res


# Ruta independiente opcional para el artefacto de cumplimiento académico P3
@app.get("/academico-p3")
def serve_academico_p3():
    target = ACADEMICO_DIR / "Radar_HORIZON_academico_P3.html"
    if target.exists():
        return FileResponse(target)
    return JSONResponse({"error": "Artefacto académico no encontrado"}, status_code=404)


# Servir el frontend React/Vite compilado localmente (sin CDN)
if WEB_DIST.exists():
    assets_dir = WEB_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="web_assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = WEB_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(WEB_DIST / "index.html")
