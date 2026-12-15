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

interface HorizonState {
  activeSpace: WorkspaceSpace;
  activeLayout: LayoutPresetId;
  sidebarOpen: boolean;
  selectedBlock: string;
  lens: LensMode;
  params: SimulationParams;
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

  // Resultados calculados por HORIZON-Core (FastAPI)
  simData: SimulateResponse | null;
  compareData: CompareResponse | null;
  atlasData: AtlasResponse | null;
  advisorData: AdvisorResponse | null;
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
  toggleSidebar: () => void;
  setSelectedBlock: (blockId: string) => void;
  setLens: (lens: LensMode) => void;
  setParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  patchParams: (patch: Partial<SimulationParams>) => void;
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
let atlasRunCounter = 0;
let atlasAbort: AbortController | null = null;
let atlasWs: WebSocket | null = null;
let atlasInFlightKey: string | null = null;

export const useHorizonStore = create<HorizonState>((set, get) => ({
  activeSpace: 'radioenlace',
  activeLayout: 'perfil_temporal',
  sidebarOpen: true,
  selectedBlock: 'canal',
  lens: 'piecewise',
  params: { ...DEFAULT_PARAMS },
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
  compareData: null,
  atlasData: null,
  advisorData: null,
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
    if (space === 'atlas' || space === 'dinamica') {
      if (!get().atlasData) void get().runAtlas();
    }
    if (space === 'optimizacion') {
      if (!get().advisorData) void get().runAdvisor();
    }
  },

  setActiveLayout: (layout) => set({ activeLayout: layout }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSelectedBlock: (blockId) => set({ selectedBlock: blockId }),
  setLens: (lens) => set({ lens }),

  setParam: (key, value) => {
    set((s) => ({ params: { ...s.params, [key]: value } }));
    void get().runSimulation();
  },

  patchParams: (patch) => {
    set((s) => ({ params: { ...s.params, ...patch } }));
    void get().runSimulation();
  },

  resetParams: () => {
    set({ params: { ...DEFAULT_PARAMS }, tSim: 0, apcCycle: 0 });
    void get().runSimulation();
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
      set({ models: mResp.models ?? [], performanceData: pResp });
    } catch (e) {
      set({ lastError: e instanceof Error ? e.message : 'Error de conexión con HORIZON-Core' });
    }
    await get().runSimulation();
    await get().runCompare();
  },

  runSimulation: async () => {
    const runId = ++simRunCounter;
    if (simAbort) simAbort.abort();
    simAbort = new AbortController();
    set({ isComputing: true, lastError: null });
    try {
      const resp = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...get().params, run_id: runId }),
        signal: simAbort.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: SimulateResponse = await resp.json();
      if (data.run_id !== undefined && data.run_id < simRunCounter) return;
      set({ simData: data, isComputing: false });
      if (get().activeSpace === 'simulacion') {
        void get().runCompare();
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      set({ isComputing: false, lastError: (e as Error).message });
    }
  },

  runCompare: async () => {
    const { modelA, modelB, params } = get();
    try {
      const resp = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_a: modelA, model_b: modelB, params }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: CompareResponse = await resp.json();
      set({ compareData: data });
    } catch (e) {
      set({ lastError: (e as Error).message });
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
    const key = JSON.stringify(get().params);
    if (atlasInFlightKey === key) return;
    atlasInFlightKey = key;
    const runId = ++atlasRunCounter;
    if (atlasWs) {
      try { atlasWs.close(); } catch { /* ignore */ }
      atlasWs = null;
    }
    if (atlasAbort) atlasAbort.abort();
    atlasAbort = new AbortController();
    set({ isComputing: true, sweepProgress: 5, sweepStage: 'Conectando motor de barridos…' });

    const runHttpFallback = async () => {
      try {
        const resp = await fetch('/api/atlas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...get().params, run_id: runId }),
          signal: atlasAbort?.signal,
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data: AtlasResponse = await resp.json();
        if (data.run_id !== undefined && data.run_id < atlasRunCounter) return;
        atlasInFlightKey = null;
        set({ atlasData: data, isComputing: false, sweepProgress: 100, sweepStage: '' });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        atlasInFlightKey = null;
        set({ isComputing: false, sweepProgress: 0, sweepStage: '', lastError: (e as Error).message });
      }
    };

    if (typeof WebSocket === 'undefined' || typeof window === 'undefined') {
      await runHttpFallback();
      return;
    }

    try {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/ws/sweep`);
      atlasWs = ws;
      ws.onopen = () => {
        if (runId !== atlasRunCounter) {
          ws.close();
          return;
        }
        ws.send(JSON.stringify({ run_id: runId, params: get().params }));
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
          atlasInFlightKey = null;
          set({ atlasData: msg.data, isComputing: false, sweepProgress: 100, sweepStage: '' });
          ws.close();
          atlasWs = null;
        }
      };
      ws.onerror = () => {
        if (runId !== atlasRunCounter) return;
        atlasWs = null;
        void runHttpFallback();
      };
    } catch {
      await runHttpFallback();
    }
  },

  runAdvisor: async () => {
    const { advisorConstraints, params } = get();
    set({ isComputing: true });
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
          params,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: AdvisorResponse = await resp.json();
      set({ advisorData: data, isComputing: false });
    } catch (e) {
      set({ isComputing: false, lastError: (e as Error).message });
    }
  },

  recomputePerformance: async () => {
    set({ isComputing: true });
    try {
      const resp = await fetch('/api/performance/recompute', { method: 'POST' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data: PerformanceResponse = await resp.json();
      set({ performanceData: data, isComputing: false });
    } catch (e) {
      set({ isComputing: false, lastError: (e as Error).message });
    }
  },
}));
