import React, { Suspense, lazy, useCallback, useRef } from 'react';
import {
  DockviewReact,
  themeLight,
  type DockviewApi,
  type DockviewReadyEvent,
  type IDockviewPanelProps,
} from 'dockview';
import { PanelApiProvider } from '../lib/PanelApiContext';
import { FunctionalDiagramPanel } from '../panels/FunctionalDiagramPanel';
import { TemporalResponsePanel } from '../panels/TemporalResponsePanel';
import { ApcLoopPanel } from '../panels/ApcLoopPanel';
import { ModelComparePanel } from '../panels/ModelComparePanel';
import { ExperimentalContrastPanel } from '../panels/ExperimentalContrastPanel';
import { NonlinearPhasePanel } from '../panels/NonlinearPhasePanel';
import { BifurcationPanel } from '../panels/BifurcationPanel';
import { AtlasCodim2Panel } from '../panels/AtlasCodim2Panel';
import { OptimizationPanel } from '../panels/OptimizationPanel';

const RadioLink3DPanelLazy = lazy(() => import('../panels/RadioLink3DPanel'));

const RadioLinkHost: React.FC = () => (
  <Suspense fallback={<div className="hz-panel" style={{ padding: 16 }}>Cargando visor CAD 3D…</div>}>
    <RadioLink3DPanelLazy />
  </Suspense>
);

function wrapPanel(Comp: React.FC): React.FC<IDockviewPanelProps> {
  return (props) => (
    <PanelApiProvider api={props.api}>
      <Comp />
    </PanelApiProvider>
  );
}

const COMPONENTS: Record<string, React.FC<IDockviewPanelProps>> = {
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
};

export const MultipanelPage: React.FC = () => {
  const apiRef = useRef<DockviewApi | null>(null);

  const onReady = useCallback((ev: DockviewReadyEvent) => {
    apiRef.current = ev.api;
    const p1 = ev.api.addPanel({ id: 'radio_link', component: 'radio_link', title: 'Radioenlace 3D' });
    ev.api.addPanel({
      id: 'temporal_response',
      component: 'temporal_response',
      title: 'Respuesta temporal',
      position: { referencePanel: p1, direction: 'right' },
    });
  }, []);

  const addTab = (id: string, title: string) => {
    const api = apiRef.current;
    if (!api) return;
    const ex = api.getPanel(id);
    if (ex) {
      ex.api.setActive();
      return;
    }
    api.addPanel({ id, component: id, title });
  };

  return (
    <div className="hz-page-fill">
      <div className="hz-panel-toolbar">
        <span style={{ fontWeight: 600, color: '#0d2b45' }}>Estación multipanel avanzada (Dockview)</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          <button type="button" className="hz-btn" onClick={() => addTab('functional_diagram', 'Arquitectura')}>+ Arquitectura</button>
          <button type="button" className="hz-btn" onClick={() => addTab('apc_loop', 'Controlador APC')}>+ APC</button>
          <button type="button" className="hz-btn" onClick={() => addTab('model_compare', 'Comparación')}>+ Comparación</button>
          <button type="button" className="hz-btn" onClick={() => addTab('bifurcation', 'Bifurcación')}>+ Bifurcación</button>
          <button type="button" className="hz-btn" onClick={() => addTab('atlas_codim2', 'Atlas')}>+ Atlas</button>
          <button type="button" className="hz-btn" onClick={() => addTab('optimization', 'Optimización')}>+ Optimización</button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <DockviewReact theme={themeLight} components={COMPONENTS} onReady={onReady} />
      </div>
    </div>
  );
};
