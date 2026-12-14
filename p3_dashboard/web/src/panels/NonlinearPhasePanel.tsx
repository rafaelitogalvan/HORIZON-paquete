import React, { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const NonlinearPhasePanel: React.FC = () => {
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const [view, setView] = useState<'cobweb' | 'strobo'>('cobweb');

  const { data, layout, title } = useMemo(() => {
    if (!simData) {
      return { data: [] as Data[], layout: matlabLayout('x', 'y'), title: 'Retrato de fase y mapas discretos' };
    }

    if (view === 'strobo') {
      const st = simData.stroboscopic;
      return {
        title: `Mapa de retorno estroboscópico (ρ = exp(−T/τ) = ${fmtExp(st.rho, 2)})`,
        data: [
          { x: st.x0, y: st.x0, name: 'Recta identidad y = x', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
          { x: st.x0, y: st.Fx0, name: 'Mapa estroboscópico P(x₀)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
          { x: [st.x_star], y: [st.x_star], name: 'Punto fijo x*', mode: 'markers', marker: { size: 9, color: MATLAB_COLORS.green } },
        ] as Data[],
        layout: matlabLayout('Estado inicial x₀', 'Estado tras un período P(x₀)'),
      };
    }

    const cw = simData.cobweb;
    return {
      title: `Diagrama de telaraña APC (K/Eₛ = ${fmt(params.K / params.Es, 2)} · λ interior = ${fmt(1 - params.K / params.Es, 2)})`,
      data: [
        { x: cw.p_grid, y: cw.p_grid, name: 'Identidad pₖ₊₁ = pₖ', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
        { x: cw.p_grid, y: cw.F_grid, name: 'Mapa discreto F(pₖ)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: cw.cobweb_x, y: cw.cobweb_y, name: 'Trayectoria de telaraña', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.4 } },
      ] as Data[],
      layout: matlabLayout('Refuerzo pₖ [dB]', 'Refuerzo pₖ₊₁ [dB]'),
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
            Lyapunov = {fmt(simData.v1.lyapunov, 3)} · Oscilación = {fmt(simData.v1.amp_osc_db, 4)} dB
          </span>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={title} filename="HORIZON_dinamica_discreta">
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>
    </div>
  );
};
