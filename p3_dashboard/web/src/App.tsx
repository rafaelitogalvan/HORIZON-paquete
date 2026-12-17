import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';

import { TopHeader } from './components/TopHeader';
import { NavRail } from './components/NavRail';
import { ParameterDrawer } from './components/ParameterDrawer';
import { PlaybackFooter } from './components/PlaybackFooter';
import { findRouteDef } from './config/routes';
import { startSimClock } from './lib/simClock';
import { useClockStore } from './store/useClockStore';
import { useHorizonStore } from './store/useHorizonStore';

import { RadioLinkPanel } from './panels/RadioLinkPanel';
import { FunctionalDiagramPanel } from './panels/FunctionalDiagramPanel';
import { TemporalResponsePanel } from './panels/TemporalResponsePanel';
import { ModelComparePanel } from './panels/ModelComparePanel';
import { ExperimentalContrastPanel } from './panels/ExperimentalContrastPanel';
import { ApcLoopPanel } from './panels/ApcLoopPanel';
import { BifurcationPanel } from './panels/BifurcationPanel';
import { AtlasCodim2Panel } from './panels/AtlasCodim2Panel';

import { StabilityPage } from './pages/StabilityPage';
import { PhaseMapsPage } from './pages/PhaseMapsPage';
import { Surfaces3DPage } from './pages/Surfaces3DPage';
import { OptimizationPage } from './pages/OptimizationPage';
import { LaboratoryPage } from './pages/LaboratoryPage';
import { SensitivityPage } from './pages/SensitivityPage';
import { ExperimentsPage } from './pages/ExperimentsPage';
import { MultipanelPage } from './pages/MultipanelPage';

const loadRadio3D = () => import('./panels/RadioLink3DPanel');
const RadioLink3DPanelLazy = lazy(loadRadio3D);

const RadioLink3DPage: React.FC = () => (
  <div className="hz-page-fill">
    <Suspense
      fallback={
        <div className="hz-panel" style={{ alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
          Inicializando visor CAD 3D…
        </div>
      }
    >
      <RadioLink3DPanelLazy />
    </Suspense>
  </div>
);

const AppShell: React.FC = () => {
  const { pathname } = useLocation();
  const route = findRouteDef(pathname);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const lastError = useHorizonStore((s) => s.lastError);
  const paramValidationError = useHorizonStore((s) => s.paramValidationError);
  const fetchInitial = useHorizonStore((s) => s.fetchInitial);
  const runSimulation = useHorizonStore((s) => s.runSimulation);
  const setNavExpanded = useHorizonStore((s) => s.setNavExpanded);

  useEffect(() => {
    void loadRadio3D();
    void fetchInitial();
    if (typeof window !== 'undefined' && window.innerWidth <= 1440) {
      setNavExpanded(false);
    }
    const stop = startSimClock();
    return stop;
  }, [fetchInitial, setNavExpanded]);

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
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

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
      '# HORIZON RF Dynamics Studio v2.0',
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
    <div
      className="hz-shell"
      style={{ '--hz-bottom-bar': route.showPlayback ? '50px' : '20px' } as React.CSSProperties}
    >
      <TopHeader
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

      <div className="hz-workspace">
        <NavRail />

        <main className="hz-main">
          <Routes>
            <Route path="/" element={<Navigate to="/radioenlace-3d" replace />} />
            <Route path="/radioenlace-3d" element={<RadioLink3DPage />} />
            <Route path="/perfil-2d" element={<div className="hz-page-fill"><RadioLinkPanel /></div>} />
            <Route path="/arquitectura" element={<div className="hz-page-fill"><FunctionalDiagramPanel /></div>} />
            <Route path="/respuesta-temporal" element={<div className="hz-page-fill"><TemporalResponsePanel /></div>} />
            <Route path="/comparacion" element={<div className="hz-page-fill"><ModelComparePanel /></div>} />
            <Route path="/contraste-26ghz" element={<div className="hz-page-fill"><ExperimentalContrastPanel /></div>} />
            <Route path="/apc" element={<div className="hz-page-fill"><ApcLoopPanel /></div>} />
            <Route path="/estabilidad" element={<StabilityPage />} />
            <Route path="/planos-fase" element={<PhaseMapsPage />} />
            <Route path="/bifurcaciones" element={<div className="hz-page-fill"><BifurcationPanel /></div>} />
            <Route path="/atlas" element={<div className="hz-page-fill"><AtlasCodim2Panel only2D /></div>} />
            <Route path="/superficies-3d" element={<Surfaces3DPage />} />
            <Route path="/optimizacion" element={<OptimizationPage />} />
            <Route path="/laboratorio" element={<LaboratoryPage />} />
            <Route path="/sensibilidad-mc" element={<SensitivityPage />} />
            <Route path="/experimentos" element={<ExperimentsPage />} />
            <Route path="/multipanel" element={<MultipanelPage />} />
            <Route path="*" element={<Navigate to="/radioenlace-3d" replace />} />
          </Routes>
        </main>

        <ParameterDrawer />
      </div>

      <PlaybackFooter showPlayback={route.showPlayback} />

      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label="Atajos de teclado"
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
              width: 'min(440px, 92vw)',
              background: '#ffffff',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #e2e8f0' }}>
              <strong style={{ fontSize: 13, color: '#0d2b45' }}>Atajos de teclado</strong>
              <button type="button" className="hz-btn hz-btn-icon" onClick={() => setShortcutsOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: 14 }}>
              <table className="hz-table tabular" style={{ fontSize: 12 }}>
                <tbody>
                  <tr><td><strong>Espacio</strong></td><td>Reproducir o pausar el reloj físico simulado</td></tr>
                  <tr><td><strong>F</strong></td><td>Alternar pantalla completa del área de trabajo</td></tr>
                  <tr><td><strong>Ctrl + B</strong></td><td>Mostrar u ocultar inspector contextual de parámetros</td></tr>
                  <tr><td><strong>?</strong></td><td>Abrir o cerrar esta ventana</td></tr>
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

export const App: React.FC = () => (
  <BrowserRouter>
    <AppShell />
  </BrowserRouter>
);
