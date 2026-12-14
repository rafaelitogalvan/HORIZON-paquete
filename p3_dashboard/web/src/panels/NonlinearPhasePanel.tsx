import React, { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const NonlinearPhasePanel: React.FC = () => {
  const { simData, params } = useHorizonStore();
  const [view, setView] = useState<'cobweb' | 'strobo'>('cobweb');

  const { data, layout } = useMemo(() => {
    if (!simData) return { data: [] as Data[], layout: matlabLayout('x', 'y') };

    if (view === 'strobo') {
      const st = simData.stroboscopic;
      return {
        data: [
          { x: st.x0, y: st.x0, name: 'Recta identidad y = x', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
          { x: st.x0, y: st.Fx0, name: 'Mapa estroboscópico P(x₀)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
          { x: [st.x_star], y: [st.x_star], name: 'Punto fijo x*', mode: 'markers', marker: { size: 9, color: MATLAB_COLORS.green } },
        ] as Data[],
        layout: matlabLayout(
          'Estado inicial x₀',
          'Estado tras un período P(x₀)',
          `Mapa de retorno estroboscópico (ρ = exp(−T/τ) = ${st.rho.toExponential(2)})`
        ),
      };
    }

    const cw = simData.cobweb;
    return {
      data: [
        { x: cw.p_grid, y: cw.p_grid, name: 'Identidad p_{k+1} = p_k', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
        { x: cw.p_grid, y: cw.F_grid, name: 'Mapa discreto F(p_k)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: cw.cobweb_x, y: cw.cobweb_y, name: 'Trayectoria de telaraña', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.4 } },
      ] as Data[],
      layout: matlabLayout(
        'Refuerzo p_k [dB]',
        'Refuerzo p_{k+1} [dB]',
        `Diagrama de telaraña APC (K/Eₛ = ${(params.K / params.Es).toFixed(2)} · λ_int = ${(1 - params.K / params.Es).toFixed(2)})`
      ),
    };
  }, [simData, view, params.K, params.Es]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`hz-btn ${view === 'cobweb' ? 'hz-btn-primary' : ''}`}
            onClick={() => setView('cobweb')}
          >
            Telaraña APC
          </button>
          <button
            type="button"
            className={`hz-btn ${view === 'strobo' ? 'hz-btn-primary' : ''}`}
            onClick={() => setView('strobo')}
          >
            Mapa estroboscópico
          </button>
        </div>
        {simData && (
          <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
            Lyapunov = {simData.v1.lyapunov.toFixed(3)} · Oscilación = {simData.v1.amp_osc_db.toFixed(4)} dB
          </span>
        )}
      </div>
      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot data={data} layout={layout} />
      </div>
    </div>
  );
};
