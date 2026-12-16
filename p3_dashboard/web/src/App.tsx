import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  DockviewReact,
  themeLight,
  type DockviewApi,
  type DockviewReadyEvent,
  type IDockviewPanelProps,
} from 'dockview';

import { TopBar } from './components/TopBar';
import { ParameterSidebar } from './components/ParameterSidebar';
import { TimelineBar } from './components/TimelineBar';
import { PresentationModeBar } from './components/PresentationModeBar';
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
import { useHorizonStore } from './store/useHorizonStore';
import type { LayoutPresetId } from './types/horizon';

const RadioLink3DPanelLazy = lazy(() => import('./panels/RadioLink3DPanel'));

const RadioLinkHost: React.FC = () => (
  <Suspense
    fallback={
      <div className="hz-panel" style={{ alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
        Cargando visor RF 3D…
      </div>
    }
  >
    <RadioLink3DPanelLazy />
  </Suspense>
);

const STORAGE_KEY = 'horizon_dockview_layout_v2';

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

function applyDockviewPreset(api: DockviewApi, preset: LayoutPresetId) {
  api.clear();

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
  const [presentationMode, setPresentationMode] = useState(false);
  const activeLayout = useHorizonStore((s) => s.activeLayout);
  const setActiveLayout = useHorizonStore((s) => s.setActiveLayout);
  const sidebarOpen = useHorizonStore((s) => s.sidebarOpen);
  const computeMs = useHorizonStore((s) => s.simData?.compute_ms ?? null);
  const isComputing = useHorizonStore((s) => s.isComputing);
  const lastError = useHorizonStore((s) => s.lastError);
  const fetchInitial = useHorizonStore((s) => s.fetchInitial);

  useEffect(() => {
    void fetchInitial();
    const stop = startSimClock();
    return stop;
  }, [fetchInitial]);

  useEffect(() => {
    if (dockApiRef.current) {
      applyDockviewPreset(dockApiRef.current, activeLayout);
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
    const pw = useHorizonStore.getState().simData?.v0_lenses.piecewise;
    if (!pw) return;
    const rows = ['t_s,h_m,u_lin,x_lin,M_dB'];
    for (let i = 0; i < pw.t.length; i++) {
      rows.push([pw.t[i], pw.h[i], pw.u[i], pw.x[i], pw.M[i]].map((v) => v.toFixed(6)).join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'HORIZON_serie_temporal.csv';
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
        presentationMode={presentationMode}
        onTogglePresentation={() => setPresentationMode((v) => !v)}
      />

      {presentationMode && <PresentationModeBar onExit={() => setPresentationMode(false)} />}

      <div className="hz-body">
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
          <span>HORIZON-Core v1.1.0 (Python)</span>
        </div>
        <div className="hz-status-group">
          {lastError ? <span style={{ color: '#fca5a5' }}>{lastError}</span> : <span>es-CO</span>}
        </div>
      </footer>
    </div>
  );
};
