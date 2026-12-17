import { create } from 'zustand';
import type {
  AdvisorResponse,
  AtlasResponse,
  CompareResponse,
  LayoutPresetId,
  LensMode,
  PerformanceResponse,
  RegisteredModel,
  SimulateResponse,
  SimulationParams,
  WorkspaceSpace,
} from '../types/horizon';

export const DEFAULT_PARAMS: SimulationParams = {
  b: 0.439,
  a: 0.60,
  T: 4.0,
  tau: 0.25,
  DeltaL: 20.0,
  M0: 15.0,
  Aa: 0.0,
  eps: 0.08,
  f_ghz: 26.0,
  d_m: 200.0,
  mr: 3.0,
  K: 3.0,
  Es: 2.0,
  p_min: 0.0,
  p_max: 12.0,
  p0: 0.5,
  n_iter: 200,
};

export function serializeParams(p: SimulationParams): string {
  return JSON.stringify([
    p.b, p.a, p.T, p.tau, p.DeltaL, p.M0, p.Aa, p.eps,
    p.f_ghz, p.d_m, p.mr, p.K, p.Es, p.p_min, p.p_max, p.p0, p.n_iter,
  ]);
}

export function validateSimulationParams(p: SimulationParams): string | null {
  if (p.p_min >= p.p_max) {
    return 'El piso de refuerzo pₘᵢₙ debe ser estrictamente menor que el techo pₘₐₓ.';
  }
  if (p.T <= 0 || p.tau <= 0 || p.Es <= 0 || p.f_ghz <= 0 || p.d_m <= 0) {
    return 'Los parámetros físicos T, τ, Eₛ, f y d deben ser estrictamente positivos.';
  }
  if (p.tau >= 5.0 * p.T) {
    return 'La constante de tiempo τ es desproporcionadamente grande frente al período T.';
  }
  return null;
}

interface HorizonState {
  activeSpace: WorkspaceSpace;
  activeLayout: LayoutPresetId;
  navExpanded: boolean;
  sidebarOpen: boolean;
  sidebarWidth: number;
  explorerOpen: boolean;
  selectedBlock: string;
  lens: LensMode;
  params: SimulationParams;
  paramsSignature: string;
  paramValidationError: string | null;
  activeExperimentId: string | null;
  activeExperimentName: string;
  lastExecutedAt: string | null;

  models: RegisteredModel[];
  modelA: string;
  modelB: string;
  marker1T: number;
  marker2T: number;

  // Reloj físico simulado (independiente de la frecuencia de renderizado)
  tSim: number;
  clockRunning: boolean;
  clockSpeed: number;
  apcCycle: number;

  // Resultados calculados por HORIZON-Core (FastAPI) y sus firmas de sincronización
  simData: SimulateResponse | null;
  simParamsSignature: string | null;
  compareData: CompareResponse | null;
  compareParamsSignature: string | null;
  atlasData: AtlasResponse | null;
  atlasParamsSignature: string | null;
  advisorData: AdvisorResponse | null;
  advisorParamsSignature: string | null;
  performanceData: PerformanceResponse | null;
  advisorConstraints: {
    M_min_req: number;
    mr_target: number;
    p_max_avail: number;
    max_osc_db: number;
    cost_per_m: string;
    geometry_mode: 'despeje' | 'ambas' | 'tx' | 'rx';
    s_obs_m: number;
  };

  // Estado de cálculo y cancelación
  isComputing: boolean;
  sweepProgress: number;
  sweepStage: string;
  lastError: string | null;

  // Acciones
  setActiveSpace: (space: WorkspaceSpace) => void;
  setActiveLayout: (layout: LayoutPresetId) => void;
  toggleNav: () => void;
  setNavExpanded: (expanded: boolean) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (w: number) => void;
  toggleExplorer: () => void;
  setSelectedBlock: (blockId: string) => void;
  setLens: (lens: LensMode) => void;
  setParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  patchParams: (patch: Partial<SimulationParams>) => void;
  syncAllFromParams: (patch: Partial<SimulationParams>, meta?: { id?: string | null; name?: string }) => void;
  resetParams: () => void;
  setCompareModels: (a: string, b: string) => void;
  setMarkers: (m1: number, m2: number) => void;
  setTSim: (t: number) => void;
  setClockRunning: (running: boolean) => void;
  setClockSpeed: (speed: number) => void;
  stepApcCycle: () => void;
  setAdvisorConstraint: (key: string, val: number | string) => void;

  fetchInitial: () => Promise<void>;
  runSimulation: () => Promise<void>;
  runCompare: () => Promise<void>;
  runAtlas: () => Promise<void>;
  cancelAtlas: () => void;
  runAdvisor: () => Promise<void>;
  recomputePerformance: () => Promise<void>;
}

let simRunCounter = 0;
let simAbort: AbortController | null = null;
let compareRunCounter = 0;
let compareAbort: AbortController | null = null;
let advisorRunCounter = 0;
let advisorAbort: AbortController | null = null;
let atlasRunCounter = 0;
let atlasAbort: AbortController | null = null;
let atlasWs: WebSocket | null = null;
let atlasInFlightKey: string | null = null;

export const useHorizonStore = create<HorizonState>((set, get) => ({
  activeSpace: 'radioenlace',
  activeLayout: 'perfil_temporal',
  navExpanded: true,
  sidebarOpen: false,
  sidebarWidth: 304,
  explorerOpen: false,
  selectedBlock: 'canal',
  lens: 'piecewise',
  params: { ...DEFAULT_PARAMS },
  paramsSignature: serializeParams(DEFAULT_PARAMS),
  paramValidationError: null,
  activeExperimentId: null,
  activeExperimentName: 'Configuración base (26 GHz)',
  lastExecutedAt: null,

  models: [],
  modelA: 'v0',
  modelB: 'lit-ITUR-P526',
  marker1T: 1.30,
  marker2T: 2.00,

  tSim: 0.0,
  clockRunning: false,
  clockSpeed: 1.0,
  apcCycle: 0,

  simData: null,
  simParamsSignature: null,
  compareData: null,
  compareParamsSignature: null,
  atlasData: null,
  atlasParamsSignature: null,
  advisorData: null,
  advisorParamsSignature: null,
  performanceData: null,
  advisorConstraints: {
    M_min_req: 0.0,
    mr_target: 3.0,
    p_max_avail: 8.0,
    max_osc_db: 0.05,
    cost_per_m: '',
    geometry_mode: 'despeje',
    s_obs_m: 100.0,
  },

  isComputing: false,
  sweepProgress: 0,
  sweepStage: '',
  lastError: null,

  setActiveSpace: (space) => {
    const layoutMap: Record<WorkspaceSpace, LayoutPresetId> = {
      radioenlace: 'perfil_temporal',
      simulacion: 'comparacion_modelos',
      dinamica: 'estabilidad',
      atlas: 'barridos_atlas',
      optimizacion: 'optimizacion',
      laboratorio: 'laboratorio',
      analisis_ms: 'analisis_ms',
    };
    set({ activeSpace: space, activeLayout: layoutMap[space] });
    const st = get();
    if (space === 'atlas' || space === 'dinamica') {
      if (!st.atlasData || st.atlasParamsSignature !== st.paramsSignature) void st.runAtlas();
    }
    if (space === 'optimizacion') {
      if (!st.advisorData || st.advisorParamsSignature !== st.paramsSignature) void st.runAdvisor();
    }
    if (space === 'simulacion') {
      if (!st.compareData || st.compareParamsSignature !== st.paramsSignature) void st.runCompare();
    }
  },

  setActiveLayout: (layout) => {
    const soloSpaceMap: Partial<Record<LayoutPresetId, WorkspaceSpace>> = {
      solo_radio_link: 'radioenlace',
      solo_functional_diagram: 'radioenlace',
      solo_temporal_response: 'simulacion',
      solo_model_compare: 'simulacion',
      solo_experimental_contrast: 'simulacion',
      solo_apc_loop: 'simulacion',
      solo_nonlinear_phase: 'dinamica',
      solo_bifurcation: 'dinamica',
      solo_performance_radar: 'dinamica',
      solo_atlas_codim2: 'atlas',
      solo_optimization: 'optimizacion',
      solo_experimental_lab: 'laboratorio',
      solo_scientific_validation: 'laboratorio',
      solo_advanced_ms: 'analisis_ms',
    };
    const nextSpace = soloSpaceMap[layout];
    set(nextSpace ? { activeLayout: layout, activeSpace: nextSpace } : { activeLayout: layout });
  },
  toggleNav: () => set((s) => ({ navExpanded: !s.navExpanded })),
  setNavExpanded: (navExpanded) => set({ navExpanded }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth: Math.max(264, Math.min(440, sidebarWidth)) }),
  toggleExplorer: () => set((s) => ({ explorerOpen: !s.explorerOpen })),
  setSelectedBlock: (blockId) => set({ selectedBlock: blockId }),
  setLens: (lens) => set({ lens }),

  setParam: (key, value) => {
    const next = { ...get().params, [key]: value };
    const valErr = validateSimulationParams(next);
    set({
      params: next,
      paramsSignature: serializeParams(next),
      paramValidationError: valErr,
      activeExperimentId: null,
    });
    if (!valErr) {
      void get().runSimulation();
    }
  },

  patchParams: (patch) => {
    const next = { ...get().params, ...patch };
    const valErr = validateSimulationParams(next);
    set({
      params: next,
      paramsSignature: serializeParams(next),
      paramValidationError: valErr,
      activeExperimentId: null,
    });
    if (!valErr) {
      void get().runSimulation();
    }
  },

  syncAllFromParams: (patch, meta) => {
    const next = { ...get().params, ...patch };
    const valErr = validateSimulationParams(next);
    set({
      params: next,
      paramsSignature: serializeParams(next),
      paramValidationError: valErr,
      activeExperimentId: meta?.id ?? null,
      activeExperimentName: meta?.name ?? 'Escenario cargado',
    });
    if (!valErr) {
      void get().runSimulation();
      void get().runCompare();
      if (get().advisorData) void get().runAdvisor();
    }
  },

  resetParams: () => {
    set({
      params: { ...DEFAULT_PARAMS },
      paramsSignature: serializeParams(DEFAULT_PARAMS),
      paramValidationError: null,
      activeExperimentId: null,
      activeExperimentName: 'Configuración base (26 GHz)',
      tSim: 0,
      apcCycle: 0,
    });
    void get().runSimulation();
    void get().runCompare();
  },

  setCompareModels: (modelA, modelB) => {
    set({ modelA, modelB });
    void get().runCompare();
  },

  setMarkers: (marker1T, marker2T) => set({ marker1T, marker2T }),
  setTSim: (tSim) => set({ tSim }),
  setClockRunning: (clockRunning) => set({ clockRunning }),
  setClockSpeed: (clockSpeed) => set({ clockSpeed }),
  stepApcCycle: () => set((s) => ({ apcCycle: s.apcCycle + 1 })),

  setAdvisorConstraint: (key, val) => {
    set((s) => ({ advisorConstraints: { ...s.advisorConstraints, [key]: val } }));
  },

  fetchInitial: async () => {
    try {
      const [mResp, pResp] = await Promise.all([
        fetch('/api/models').then((r) => r.json()),
        fetch('/api/performance').then((r) => r.json()),
      ]);
      set({ models: mResp.models ?? [], performanceData: pResp, lastError: null });
    } catch {
      set({ lastError: 'No se pudo conectar con el motor científico HORIZON-Core. Verifique el servidor.' });
    }
    await get().runSimulation();
    await get().runCompare();
  },

  runSimulation: async () => {
    const params = get().params;
    const valErr = validateSimulationParams(params);
    if (valErr) {
      set({ paramValidationError: valErr });
      return;
    }
    const sig = serializeParams(params);
    const runId = ++simRunCounter;
    if (simAbort) simAbort.abort();
    simAbort = new AbortController();
    set({ isComputing: true, lastError: null, paramValidationError: null });
    try {
      const resp = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, run_id: runId }),
        signal: simAbort.signal,
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        throw new Error(`Error del motor (${resp.status}): ${errBody.slice(0, 120)}`);
      }
      const data: SimulateResponse = await resp.json();
      if (runId < simRunCounter) return;
      set({
        simData: data,
        simParamsSignature: sig,
        lastExecutedAt: new Date().toISOString(),
        isComputing: false,
      });
      if (get().activeSpace === 'simulacion') {
        void get().runCompare();
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      set({
        isComputing: false,
        lastError: e instanceof Error ? e.message : 'Error de comunicación durante la simulación.',
      });
    }
  },

  runCompare: async () => {
    const { modelA, modelB, params } = get();
    if (validateSimulationParams(params)) return;
    const sig = serializeParams(params);
    const runId = ++compareRunCounter;
    if (compareAbort) compareAbort.abort();
    compareAbort = new AbortController();
    try {
      const resp = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_a: modelA, model_b: modelB, params: { ...params, run_id: runId } }),
        signal: compareAbort.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: CompareResponse = await resp.json();
      if (runId < compareRunCounter) return;
      set({ compareData: data, compareParamsSignature: sig });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      set({ lastError: `Error en comparación de modelos: ${(e as Error).message}` });
    }
  },

  cancelAtlas: () => {
    atlasRunCounter += 1;
    atlasInFlightKey = null;
    if (atlasWs) {
      try {
        atlasWs.close();
      } catch {
        // ignore
      }
      atlasWs = null;
    }
    if (atlasAbort) {
      atlasAbort.abort();
      atlasAbort = null;
    }
    set({ isComputing: false, sweepProgress: 0, sweepStage: 'Barrido cancelado' });
  },

  runAtlas: async () => {
    const params = get().params;
    if (validateSimulationParams(params)) return;
    const sig = serializeParams(params);
    if (atlasInFlightKey === sig) return;
    atlasInFlightKey = sig;
    const runId = ++atlasRunCounter;
    if (atlasWs) {
      try { atlasWs.close(); } catch { /* ignore */ }
      atlasWs = null;
    }
    if (atlasAbort) atlasAbort.abort();
    atlasAbort = new AbortController();
    set({ isComputing: true, sweepProgress: 5, sweepStage: 'Conectando motor de barridos…', lastError: null });

    const runHttpFallback = async () => {
      try {
        const resp = await fetch('/api/atlas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...params, run_id: runId }),
          signal: atlasAbort?.signal,
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data: AtlasResponse = await resp.json();
        if (runId < atlasRunCounter) return;
        atlasInFlightKey = null;
        set({
          atlasData: data,
          atlasParamsSignature: sig,
          isComputing: false,
          sweepProgress: 100,
          sweepStage: '',
        });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        atlasInFlightKey = null;
        set({
          isComputing: false,
          sweepProgress: 0,
          sweepStage: '',
          lastError: `Error en barrido Atlas: ${(e as Error).message}`,
        });
      }
    };

    if (typeof WebSocket === 'undefined' || typeof window === 'undefined') {
      await runHttpFallback();
      return;
    }

    let wsSettled = false;
    try {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/ws/sweep`);
      atlasWs = ws;
      ws.onopen = () => {
        if (runId !== atlasRunCounter) {
          ws.close();
          return;
        }
        ws.send(JSON.stringify({ run_id: runId, params }));
      };
      ws.onmessage = (ev) => {
        if (runId !== atlasRunCounter) return;
        const msg = JSON.parse(String(ev.data)) as {
          type: string;
          run_id?: number;
          pct?: number;
          stage?: string;
          data?: AtlasResponse;
        };
        if (msg.type === 'progress') {
          set({ sweepProgress: msg.pct ?? 20, sweepStage: msg.stage ?? '' });
        } else if (msg.type === 'result' && msg.data) {
          wsSettled = true;
          atlasInFlightKey = null;
          set({
            atlasData: msg.data,
            atlasParamsSignature: sig,
            isComputing: false,
            sweepProgress: 100,
            sweepStage: '',
          });
          ws.close();
          atlasWs = null;
        }
      };
      ws.onerror = () => {
        if (runId !== atlasRunCounter || wsSettled) return;
        wsSettled = true;
        atlasWs = null;
        void runHttpFallback();
      };
      ws.onclose = () => {
        if (runId !== atlasRunCounter || wsSettled) return;
        wsSettled = true;
        atlasWs = null;
        void runHttpFallback();
      };
    } catch {
      await runHttpFallback();
    }
  },

  runAdvisor: async () => {
    const { advisorConstraints, params } = get();
    if (validateSimulationParams(params)) return;
    const sig = serializeParams(params);
    const runId = ++advisorRunCounter;
    if (advisorAbort) advisorAbort.abort();
    advisorAbort = new AbortController();
    set({ isComputing: true, lastError: null });
    try {
      const resp = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          M_min_req: Number(advisorConstraints.M_min_req),
          mr_target: Number(advisorConstraints.mr_target),
          p_max_avail: Number(advisorConstraints.p_max_avail),
          max_osc_db: Number(advisorConstraints.max_osc_db),
          cost_per_m: advisorConstraints.cost_per_m.trim() === '' ? null : Number(advisorConstraints.cost_per_m),
          geometry_mode: advisorConstraints.geometry_mode,
          s_obs_m: Number(advisorConstraints.s_obs_m),
          params: { ...params, run_id: runId },
        }),
        signal: advisorAbort.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: AdvisorResponse = await resp.json();
      if (runId < advisorRunCounter) return;
      set({ advisorData: data, advisorParamsSignature: sig, isComputing: false });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      set({ isComputing: false, lastError: `Error en optimización: ${(e as Error).message}` });
    }
  },

  recomputePerformance: async () => {
    set({ isComputing: true, lastError: null });
    try {
      const resp = await fetch('/api/performance/recompute', { method: 'POST' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: PerformanceResponse = await resp.json();
      set({ performanceData: data, isComputing: false });
    } catch (e) {
      set({ isComputing: false, lastError: `Error en desempeño: ${(e as Error).message}` });
    }
  },
}));
