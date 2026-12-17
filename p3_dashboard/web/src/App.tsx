import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  DockviewReact,
  themeLight,
  type DockviewApi,
  type DockviewReadyEvent,
  type IDockviewPanelProps,
} from 'dockview';
import { X } from 'lucide-react';

import { TopBar } from './components/TopBar';
import { ParameterSidebar } from './components/ParameterSidebar';
import { ExperimentExplorer } from './components/ExperimentExplorer';
import { TimelineBar } from './components/TimelineBar';
import { PanelApiProvider } from './lib/PanelApiContext';
import { fmt } from './lib/format';
import { startSimClock } from './lib/simClock';
import { FunctionalDiagramPanel } from './panels/FunctionalDiagramPanel';
import { TemporalResponsePanel } from './panels/TemporalResponsePanel';
import { ApcLoopPanel } from './panels/ApcLoopPanel';
import { ModelComparePanel } from './panels/ModelComparePanel';
import { ExperimentalContrastPanel } from './panels/ExperimentalContrastPanel';
import { NonlinearPhasePanel } from './panels/NonlinearPhasePanel';
import { BifurcationPanel } from './panels/BifurcationPanel';
import { AtlasCodim2Panel } from './panels/AtlasCodim2Panel';
import { OptimizationPanel } from './panels/OptimizationPanel';
import { PerformanceRadarPanel } from './panels/PerformanceRadarPanel';
import { ExperimentalLabPanel } from './panels/ExperimentalLabPanel';
import { ScientificValidationPanel } from './panels/ScientificValidationPanel';
import { AdvancedMsPanel } from './panels/AdvancedMsPanel';
import { useClockStore } from './store/useClockStore';
import { useHorizonStore } from './store/useHorizonStore';
import type { LayoutPresetId, WorkspaceSpace } from './types/horizon';

const loadRadio3D = () => import('./panels/RadioLink3DPanel');
const RadioLink3DPanelLazy = lazy(loadRadio3D);

const RadioLinkHost: React.FC = () => (
  <Suspense
    fallback={
      <div className="hz-panel" style={{ alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
        Inicializando visor CAD 3D…
      </div>
    }
  >
    <RadioLink3DPanelLazy />
  </Suspense>
);

const STORAGE_KEY = 'horizon_dockview_layout_v3';

function wrapPanel(Comp: React.FC): React.FC<IDockviewPanelProps> {
  return (props) => (
    <PanelApiProvider api={props.api}>
      <Comp />
    </PanelApiProvider>
  );
}

const PANEL_COMPONENTS: Record<string, React.FC<IDockviewPanelProps>> = {
  radio_link: wrapPanel(RadioLinkHost),
  functional_diagram: wrapPanel(FunctionalDiagramPanel),
  temporal_response: wrapPanel(TemporalResponsePanel),
  apc_loop: wrapPanel(ApcLoopPanel),
  model_compare: wrapPanel(ModelComparePanel),
  experimental_contrast: wrapPanel(ExperimentalContrastPanel),
  nonlinear_phase: wrapPanel(NonlinearPhasePanel),
  bifurcation: wrapPanel(BifurcationPanel),
  atlas_codim2: wrapPanel(AtlasCodim2Panel),
  optimization: wrapPanel(OptimizationPanel),
  performance_radar: wrapPanel(PerformanceRadarPanel),
  experimental_lab: wrapPanel(ExperimentalLabPanel),
  scientific_validation: wrapPanel(ScientificValidationPanel),
  advanced_ms: wrapPanel(AdvancedMsPanel),
};

const SOLO_PANEL_MAP: Partial<Record<LayoutPresetId, { id: string; title: string }>> = {
  solo_radio_link: { id: 'radio_link', title: 'Escena 3D CAD / Perfil RF' },
  solo_functional_diagram: { id: 'functional_diagram', title: 'Arquitectura funcional (Simulink)' },
  solo_temporal_response: { id: 'temporal_response', title: 'Respuesta temporal' },
  solo_model_compare: { id: 'model_compare', title: 'Comparación de modelos' },
  solo_experimental_contrast: { id: 'experimental_contrast', title: 'Contraste experimental — 26 GHz' },
  solo_apc_loop: { id: 'apc_loop', title: 'Controlador adaptativo APC' },
  solo_nonlinear_phase: { id: 'nonlinear_phase', title: 'Telaraña y estroboscópico' },
  solo_bifurcation: { id: 'bifurcation', title: 'Bifurcación flip y Lyapunov' },
  solo_atlas_codim2: { id: 'atlas_codim2', title: 'Atlas interactivo de regímenes' },
  solo_optimization: { id: 'optimization', title: 'Optimización y Pareto' },
  solo_experimental_lab: { id: 'experimental_lab', title: 'Laboratorio experimental' },
  solo_scientific_validation: { id: 'scientific_validation', title: 'Validación matemática' },
  solo_advanced_ms: { id: 'advanced_ms', title: 'Análisis científico avanzado (M&S)' },
  solo_performance_radar: { id: 'performance_radar', title: 'Radar de desempeño normalizado' },
};

function applyDockviewPreset(api: DockviewApi, preset: LayoutPresetId) {
  api.clear();

  const solo = SOLO_PANEL_MAP[preset];
  if (solo) {
    api.addPanel({ id: solo.id, component: solo.id, title: solo.title });
    return;
  }

  if (preset === 'perfil_temporal') {
    const p1 = api.addPanel({ id: 'radio_link', component: 'radio_link', title: 'Perfil del radioenlace' });
    const p2 = api.addPanel({
      id: 'temporal_response',
      component: 'temporal_response',
      title: 'Respuesta temporal',
      position: { referencePanel: p1, direction: 'right' },
    });
    api.addPanel({
      id: 'apc_loop',
      component: 'apc_loop',
      title: 'Controlador APC',
      position: { referencePanel: p2, direction: 'within' },
    });
    api.addPanel({
      id: 'functional_diagram',
      component: 'functional_diagram',
      title: 'Diagrama funcional',
      position: { referencePanel: p1, direction: 'below' },
    });
    p2.api.setActive();
    return;
  }

  if (preset === 'comparacion_modelos') {
    const p1 = api.addPanel({ id: 'temporal_response', component: 'temporal_response', title: 'Respuesta temporal' });
    const p2 = api.addPanel({
      id: 'model_compare',
      component: 'model_compare',
      title: 'Comparación de modelos',
      position: { referencePanel: p1, direction: 'right' },
    });
    api.addPanel({
      id: 'experimental_contrast',
      component: 'experimental_contrast',
      title: 'Contraste experimental — 26 GHz',
      position: { referencePanel: p2, direction: 'within' },
    });
    api.addPanel({
      id: 'apc_loop',
      component: 'apc_loop',
      title: 'Controlador APC',
      position: { referencePanel: p1, direction: 'below' },
    });
    p2.api.setActive();
    return;
  }

  if (preset === 'estabilidad') {
    const p1 = api.addPanel({ id: 'nonlinear_phase', component: 'nonlinear_phase', title: 'Telaraña y estroboscópico' });
    const p2 = api.addPanel({
      id: 'bifurcation',
      component: 'bifurcation',
      title: 'Bifurcación flip',
      position: { referencePanel: p1, direction: 'right' },
    });
    api.addPanel({
      id: 'performance_radar',
      component: 'performance_radar',
      title: 'Radar de desempeño normalizado',
      position: { referencePanel: p2, direction: 'within' },
    });
    p2.api.setActive();
    return;
  }

  if (preset === 'bifurcaciones') {
    const p1 = api.addPanel({ id: 'bifurcation', component: 'bifurcation', title: 'Bifurcación flip y Lyapunov' });
    api.addPanel({
      id: 'nonlinear_phase',
      component: 'nonlinear_phase',
      title: 'Telaraña APC',
      position: { referencePanel: p1, direction: 'right' },
    });
    return;
  }

  if (preset === 'barridos_atlas') {
    const p1 = api.addPanel({ id: 'atlas_codim2', component: 'atlas_codim2', title: 'Atlas interactivo de regímenes' });
    const p2 = api.addPanel({
      id: 'temporal_response',
      component: 'temporal_response',
      title: 'Respuesta temporal',
      position: { referencePanel: p1, direction: 'right' },
    });
    api.addPanel({
      id: 'bifurcation',
      component: 'bifurcation',
      title: 'Bifurcación flip',
      position: { referencePanel: p2, direction: 'within' },
    });
    p2.api.setActive();
    return;
  }

  if (preset === 'laboratorio') {
    const p1 = api.addPanel({ id: 'experimental_lab', component: 'experimental_lab', title: 'Laboratorio experimental' });
    api.addPanel({
      id: 'scientific_validation',
      component: 'scientific_validation',
      title: 'Validación matemática',
      position: { referencePanel: p1, direction: 'right' },
    });
    p1.api.setActive();
    return;
  }

  if (preset === 'analisis_ms') {
    const p1 = api.addPanel({ id: 'advanced_ms', component: 'advanced_ms', title: 'Análisis científico avanzado (M&S)' });
    api.addPanel({
      id: 'scientific_validation',
      component: 'scientific_validation',
      title: 'Validación matemática',
      position: { referencePanel: p1, direction: 'within' },
    });
    p1.api.setActive();
    return;
  }

  // optimizacion
  const p1 = api.addPanel({ id: 'optimization', component: 'optimization', title: 'Optimización y Pareto' });
  const p2 = api.addPanel({
    id: 'radio_link',
    component: 'radio_link',
    title: 'Perfil del radioenlace',
    position: { referencePanel: p1, direction: 'right' },
  });
  api.addPanel({
    id: 'temporal_response',
    component: 'temporal_response',
    title: 'Respuesta temporal',
    position: { referencePanel: p2, direction: 'within' },
  });
  p2.api.setActive();
}

export const App: React.FC = () => {
  const dockApiRef = useRef<DockviewApi | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const activeLayout = useHorizonStore((s) => s.activeLayout);
  const setActiveLayout = useHorizonStore((s) => s.setActiveLayout);
  const sidebarOpen = useHorizonStore((s) => s.sidebarOpen);
  const explorerOpen = useHorizonStore((s) => s.explorerOpen);
  const computeMs = useHorizonStore((s) => s.simData?.compute_ms ?? null);
  const isComputing = useHorizonStore((s) => s.isComputing);
  const lastError = useHorizonStore((s) => s.lastError);
  const paramValidationError = useHorizonStore((s) => s.paramValidationError);
  const activeExperimentName = useHorizonStore((s) => s.activeExperimentName);
  const fetchInitial = useHorizonStore((s) => s.fetchInitial);
  const runSimulation = useHorizonStore((s) => s.runSimulation);

  useEffect(() => {
    void loadRadio3D();
    void fetchInitial();
    const stop = startSimClock();
    return stop;
  }, [fetchInitial]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const spaceOrder: WorkspaceSpace[] = [
      'radioenlace',
      'simulacion',
      'dinamica',
      'atlas',
      'optimizacion',
      'laboratorio',
      'analisis_ms',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.altKey && e.key >= '1' && e.key <= '7') {
        e.preventDefault();
        useHorizonStore.getState().setActiveSpace(spaceOrder[Number(e.key) - 1]);
        return;
      }
      if (e.ctrlKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        useHorizonStore.getState().toggleExplorer();
        return;
      }
      if (e.ctrlKey && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        useHorizonStore.getState().toggleSidebar();
        return;
      }
      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        const cs = useClockStore.getState();
        cs.setRunning(!cs.running);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleFullscreen, shortcutsOpen]);

  useEffect(() => {
    if (dockApiRef.current) {
      applyDockviewPreset(dockApiRef.current, activeLayout);
    }
    const st = useHorizonStore.getState();
    if ((activeLayout === 'solo_atlas_codim2' || activeLayout === 'solo_bifurcation') && !st.atlasData) {
      void st.runAtlas();
    }
    if (activeLayout === 'solo_optimization' && !st.advisorData) {
      void st.runAdvisor();
    }
  }, [activeLayout]);

  const onReady = useCallback((ev: DockviewReadyEvent) => {
    dockApiRef.current = ev.api;
    applyDockviewPreset(ev.api, useHorizonStore.getState().activeLayout);
  }, []);

  const handleApplyPreset = useCallback(
    (preset: LayoutPresetId) => {
      setActiveLayout(preset);
      if (dockApiRef.current) applyDockviewPreset(dockApiRef.current, preset);
    },
    [setActiveLayout]
  );

  const handleOpenPanel = useCallback((panelId: string, title: string) => {
    const api = dockApiRef.current;
    if (!api) return;
    const existing = api.getPanel(panelId);
    if (existing) {
      existing.api.setActive();
      return;
    }
    api.addPanel({ id: panelId, component: panelId, title });
  }, []);

  const handleSaveLayout = useCallback(() => {
    const api = dockApiRef.current;
    if (!api) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(api.toJSON()));
  }, []);

  const handleRestoreLayout = useCallback(() => {
    const api = dockApiRef.current;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!api || !raw) return;
    try {
      api.fromJSON(JSON.parse(raw));
    } catch {
      applyDockviewPreset(api, 'perfil_temporal');
    }
  }, []);

  const handleExportCsv = useCallback(() => {
    const st = useHorizonStore.getState();
    const sim = st.simData;
    if (!sim) return;
    const lensKey = st.lens;
    const activeSeries =
      lensKey === 'smooth'
        ? sim.v0_lenses.smooth
        : lensKey === 'linear'
          ? sim.v0_lenses.linear
          : sim.v0_lenses.piecewise;
    const pShiftLow = sim.v1.p_tail_min;
    const safeName = st.activeExperimentName.replace(/[^a-zA-Z0-9_-]+/g, '_');

    const rows = [
      `# HORIZON RF Dynamics Studio`,
      `# Experimento: ${st.activeExperimentName}`,
      `# Lente activo: ${lensKey} | b=${st.params.b} m | a=${st.params.a} m | T=${st.params.T} s | tau=${st.params.tau} s | M0=${st.params.M0} dB | p_max=${st.params.p_max} dB`,
      't_s,h_m,u_lin,x_lin,M_lente_activo_dB,M_v1_peor_caso_dB',
    ];
    for (let i = 0; i < activeSeries.t.length; i++) {
      const mVal = activeSeries.M[i];
      const mV1 = mVal + pShiftLow;
      rows.push(
        [activeSeries.t[i], activeSeries.h[i], activeSeries.u[i], activeSeries.x[i], mVal, mV1]
          .map((v) => v.toFixed(6))
          .join(',')
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `HORIZON_${safeName}_${lensKey}.csv`;
    a.click();
  }, []);

  return (
    <div className="hz-app">
      <TopBar
        onApplyPreset={handleApplyPreset}
        onOpenPanel={handleOpenPanel}
        onSaveLayout={handleSaveLayout}
        onRestoreLayout={handleRestoreLayout}
        onExportCsv={handleExportCsv}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {(lastError || paramValidationError) && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '5px 12px',
            background: '#fef2f2',
            borderBottom: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: 12,
          }}
        >
          <span>{paramValidationError ?? lastError}</span>
          {lastError && !paramValidationError && (
            <button type="button" className="hz-btn" onClick={() => void runSimulation()}>
              Reintentar
            </button>
          )}
        </div>
      )}

      <div className="hz-body">
        {explorerOpen && <ExperimentExplorer />}
        <main className="hz-dock-host">
          <DockviewReact
            theme={themeLight}
            components={PANEL_COMPONENTS}
            onReady={onReady}
          />
        </main>
        {sidebarOpen && <ParameterSidebar />}
      </div>

      <TimelineBar />

      <footer className="hz-statusbar">
        <div className="hz-status-group">
          <span>{isComputing ? 'Calculando…' : 'Listo'}</span>
          <span>{computeMs !== null ? `${fmt(computeMs, 1)} ms` : '— ms'}</span>
          <span>{activeExperimentName}</span>
          <span>HORIZON-Core v1.1.0 (Python)</span>
        </div>
        <div className="hz-status-group">
          <span>Atajos: ? · Reproducir: Espacio · es-CO</span>
        </div>
      </footer>

      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label="Atajos de teclado y navegación rápida"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            zIndex: 95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              width: 'min(480px, 92vw)',
              background: '#ffffff',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #e2e8f0' }}>
              <strong style={{ fontSize: 13, color: '#0d2b45' }}>Atajos de teclado y operación</strong>
              <button type="button" className="hz-btn hz-btn-icon" onClick={() => setShortcutsOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: 14 }}>
              <table className="hz-table tabular" style={{ fontSize: 12 }}>
                <tbody>
                  <tr><td><strong>Alt + 1 .. Alt + 7</strong></td><td>Cambiar entre los 7 espacios principales</td></tr>
                  <tr><td><strong>Espacio</strong></td><td>Reproducir o pausar el reloj físico simulado</td></tr>
                  <tr><td><strong>F</strong></td><td>Alternar pantalla completa del área de trabajo</td></tr>
                  <tr><td><strong>Ctrl + E</strong></td><td>Mostrar u ocultar Explorador de experimentos</td></tr>
                  <tr><td><strong>Ctrl + B</strong></td><td>Mostrar u ocultar panel lateral de parámetros</td></tr>
                  <tr><td><strong>?</strong></td><td>Abrir o cerrar esta guía rápida</td></tr>
                  <tr><td><strong>Esc</strong></td><td>Cerrar diálogos activos</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
