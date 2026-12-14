const REGIME_LABELS: Record<string, string> = {
  ESTABLE_LIBRE: 'Servicio disponible sin refuerzo',
  RESCATADO_APC: 'Margen objetivo alcanzado mediante APC',
  SATURADO_BORDE: 'Margen objetivo no alcanzado',
  SATURADO_CAIDA: 'Controlador saturado con pérdida de servicio',
  FLIP_P2: 'Oscilación de período dos',
  FLIP_OSC: 'Oscilación por alta ganancia APC',
};

const PARAM_LABELS: Record<string, string> = {
  b: 'Holgura nominal b',
  a: 'Amplitud del obstáculo a',
  T: 'Período T',
  tau: 'Constante de tiempo τ',
  DeltaL: 'Pérdida por bloqueo ΔL',
  M0: 'Margen nominal M₀',
  Aa: 'Atenuación adicional Aₐ',
  eps: 'Suavizado tanh ε',
  K: 'Ganancia APC K',
  Es: 'Escala de error Eₛ',
  mr: 'Margen objetivo mᵣ',
  p_max: 'Techo de potencia pₘₐₓ',
  p_min: 'Piso de potencia pₘᵢₙ',
  f_ghz: 'Frecuencia f',
  d_m: 'Distancia d',
  b_crit: 'b crítico',
  p_k: 'pₖ',
  M_k: 'Mₖ',
  e_k: 'eₖ',
};

export function regimeLabel(code: string | undefined, operativo?: string): string {
  if (operativo) return operativo;
  if (!code) return '—';
  return REGIME_LABELS[code] ?? code.replace(/_/g, ' ');
}

export function paramLabel(key: string): string {
  return PARAM_LABELS[key] ?? key;
}

export function modelLabel(id: string): string {
  if (id === 'v0') return 'Modelo semilla v0';
  if (id === 'v1') return 'Modelo con APC v1';
  if (id === 'lit-ITUR-P526') return 'ITU-R P.526-15';
  return id;
}
