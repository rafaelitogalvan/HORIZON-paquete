export type WorkspaceSpace =
  | 'radioenlace'
  | 'simulacion'
  | 'dinamica'
  | 'atlas'
  | 'optimizacion'
  | 'laboratorio'
  | 'analisis_ms';

export type LensMode = 'piecewise' | 'smooth' | 'linear' | 'all';

export type LayoutPresetId =
  | 'perfil_temporal'
  | 'comparacion_modelos'
  | 'estabilidad'
  | 'bifurcaciones'
  | 'barridos_atlas'
  | 'optimizacion'
  | 'laboratorio'
  | 'analisis_ms'
  | 'solo_radio_link'
  | 'solo_functional_diagram'
  | 'solo_temporal_response'
  | 'solo_model_compare'
  | 'solo_experimental_contrast'
  | 'solo_apc_loop'
  | 'solo_nonlinear_phase'
  | 'solo_bifurcation'
  | 'solo_atlas_codim2'
  | 'solo_optimization'
  | 'solo_experimental_lab'
  | 'solo_scientific_validation'
  | 'solo_advanced_ms'
  | 'solo_performance_radar';

export interface SimulationParams {
  b: number;
  a: number;
  T: number;
  tau: number;
  DeltaL: number;
  M0: number;
  Aa: number;
  eps: number;
  f_ghz: number;
  d_m: number;
  mr: number;
  K: number;
  Es: number;
  p_min: number;
  p_max: number;
  p0: number;
  n_iter: number;
}

export interface V0LensOutput {
  lens: string;
  t: number[];
  h: number[];
  u: number[];
  x: number[];
  M: number[];
  M_min: number;
  t_M_min: number;
  M_max: number;
  M_min_analytic: number;
  x_min_analytic: number;
  b_crit: number;
  height_saving_vs_a_cm: number;
  rho: number;
  blockage_pct: number;
  blockage_duration_s: number;
  outage_pct: number;
  outage_duration_s: number;
  neg_intervals: [number, number][];
  recovery_s: number;
  guard_crossings: [number, string][];
  geom_regime: string;
  decision: string;
}

export interface IturOutput {
  t: number[];
  h: number[];
  M: number[];
  loss_db: number[];
  F1_m: number;
  clearance_60_m: number;
  M_min: number;
  h_min: number;
  outage_pct: number;
  decision: string;
}

export interface V1Output {
  k: number[];
  p_tx: number[];
  M_cycle: number[];
  error_cycle: number[];
  M_base_v0: number;
  M_steady_min: number;
  M_final: number;
  p_final: number;
  p_tail_min: number;
  p_tail_max: number;
  p_req: number;
  p_applied_eq: number;
  deficit_target_db: number;
  outage: boolean;
  target_met: boolean;
  gain_ratio: number;
  multiplier_interior: number;
  period: number;
  lyapunov: number;
  amp_osc_db: number;
  F1_m: number;
  blockage_pct: number;
  saturated: boolean;
  flip_active: boolean;
  regime: string;
  regime_code: string;
  servicio_sin_apc?: boolean;
  estado_operativo?: string;
}

export interface LinkProfile {
  x_m: number[];
  f1_upper_m: number[];
  f1_lower_m: number[];
  f60_lower_m: number[];
  d_m: number;
  f_ghz: number;
  lambda_mm: number;
  F1_mid_m: number;
  clearance_60_m: number;
  obstacle_x_m: number;
  t_sim_s: number;
  h_now_m: number;
  blocked_now: boolean;
  loss_itu_now_dB: number;
}

export interface FourOperationalStates {
  A_servicio: {
    eje: string;
    estado: string;
    nivel: 'ok' | 'warn' | 'error' | 'neutral';
    margen_min_dB: number;
    duracion_bajo_umbral_s: number;
    disponibilidad_simulada_pct: number;
    criterio: string;
  };
  B_objetivo: {
    eje: string;
    estado: string;
    nivel: 'ok' | 'warn' | 'error' | 'neutral';
    margen_objetivo_dB: number;
    margen_efectivo_dB: number;
    deficit_objetivo_dB: number;
    criterio: string;
  };
  C_control: {
    eje: string;
    aplica: boolean;
    estado: string;
    nivel: 'ok' | 'warn' | 'error' | 'neutral';
    p_req_dB: number | null;
    p_aplicada_dB: number | null;
    p_max_dB: number | null;
    saturado: boolean | null;
    esfuerzo_pct: number | null;
    criterio: string;
  };
  D_estabilidad: {
    eje: string;
    aplica: boolean;
    estado: string;
    nivel: 'ok' | 'warn' | 'error' | 'neutral';
    indicador: number | null;
    razon_ganancia?: number;
    periodo?: number;
    lyapunov?: number;
    criterio: string;
    hipotesis: string;
  };
}

export interface SimulateResponse {
  run_id?: number;
  params: SimulationParams;
  v0_lenses: {
    piecewise: V0LensOutput;
    smooth: V0LensOutput;
    linear: V0LensOutput;
    itur: IturOutput;
  };
  v1: V1Output;
  stroboscopic: {
    x0: number[];
    Fx0: number[];
    rho: number;
    F0: number;
    x_star: number;
  };
  cobweb: {
    p_grid: number[];
    F_grid: number[];
    cobweb_x: number[];
    cobweb_y: number[];
    M_base_v0: number;
  };
  link_profile: LinkProfile;
  estados_operativos_v0?: FourOperationalStates;
  estados_operativos_v1?: FourOperationalStates;
  compute_ms: number;
  solver: string;
}

export interface RegisteredModel {
  id: string;
  semver: string;
  nombre: string;
  ecuaciones: string;
  supuestos: string[];
  cambios: string;
  fuente: string;
}

export interface CompareResponse {
  run_id?: number;
  model_a: { id: string; semver: string; nombre: string; M_min: number; outage_pct: number; decision: string };
  model_b: { id: string; semver: string; nombre: string; M_min: number; outage_pct: number; decision: string };
  t_common: number[];
  M_a_common: number[];
  M_b_common: number[];
  diff_M_dB: number[];
  max_abs_diff_dB: number;
  rms_diff_dB: number;
  delta_M_min_dB: number;
  delta_outage_pct: number;
  identity_check_pass: boolean | null;
  compute_ms: number;
}

export interface AtlasResponse {
  run_id?: number;
  continuation: {
    b: number[];
    pw_fwd: number[];
    pw_rev: number[];
    pw_outage_pct: number[];
    b_smooth: number[];
    sm_fwd: number[];
    sm_rev: number[];
    max_hysteresis_pw_dB: number;
    max_hysteresis_sm_dB: number;
    a: number;
    b_crit: number;
  };
  bifurcation: {
    ratio: number[];
    p_upper: number[];
    p_lower: number[];
    M_steady_min: number[];
    lyapunov: number[];
    periods: number[];
    flip_crit: number;
    p_max: number;
  };
  codim2: {
    b: number[];
    a: number[];
    ratio: number[];
    z_Mmin_ba: number[][];
    z_regime_ba: number[][];
    z_preq_ba: number[][];
    z_outage_ba?: number[][];
    z_regime_v1: number[][];
    z_Msteady_v1?: number[][];
    z_amp_v1?: number[][];
    p_max: number;
  };
  gallery: {
    label: string;
    b: number;
    t: number[];
    M: number[];
    M_min: number;
    outage_pct: number;
  }[];
  compute_ms: number;
}

export interface AdvisorResponse {
  run_id?: number;
  any_feasible: boolean;
  recommended_id: string | null;
  mensaje_estado?: string;
  geometry_mode?: string;
  s_obs_m?: number;
  aviso_metodologico: string;
  alternatives: {
    id: string;
    estrategia: string;
    factible: boolean;
    b_m: number | null;
    delta_despeje_cm?: number;
    delta_altura_cm?: number | null;
    delta_h_vs_actual_cm: number | null;
    p_req_dB?: number;
    p_applied_dB?: number;
    p_boost_dB: number | null;
    p_max_avail_dB?: number;
    K_Es: number;
    M_sin_apc_dB?: number;
    M_final_dB?: number;
    M_min_dB: number | null;
    osc_dB: number;
    estable?: boolean;
    estado_operativo?: string;
    costo_estimado: number | string | null;
    nota: string;
  }[];
  pareto: {
    b_m: number;
    delta_despeje_cm?: number;
    p_req_dB: number;
    M_v0_dB: number;
    feasible: boolean;
    saving_vs_a_cm: number;
  }[];
  sensitivity?: {
    tornado: { param: string; base: number; M_low: number; M_high: number; span_dB: number }[];
  };
  compute_ms: number;
}

export interface PerformanceRadarDetail {
  eje: string;
  valor_normalizado: number;
  valor_original: number;
  unidad: string;
  metodo: string;
  configuracion: string;
}

export interface PerformanceResponse {
  available: boolean;
  procedencia?: 'histórico' | 'recalculado';
  fecha_generacion?: string;
  radar?: {
    ejes: string[];
    valores: number[];
    detalles?: PerformanceRadarDetail[];
  };
  resumen?: {
    v0_t50_ms: number;
    v0_t95_ms: number;
    v1_t50_ms: number;
    robustez_R: number;
    delta_d_cm: number;
    rmse_26ghz_dB: number;
  };
}
