import React, { useMemo } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const ApcLoopPanel: React.FC = () => {
  const { simData, params } = useHorizonStore();
  const v1 = simData?.v1;

  const { data, layout } = useMemo(() => {
    if (!v1) return { data: [] as Data[], layout: matlabLayout('Ciclo discreto k', 'Nivel [dB]') };
    const n = Math.min(80, v1.k.length);
    const traces: Data[] = [
      {
        x: v1.k.slice(0, n),
        y: v1.p_tx.slice(0, n),
        name: 'Refuerzo p_k [dB]',
        mode: 'lines+markers',
        marker: { size: 4 },
        line: { color: MATLAB_COLORS.navy, width: 1.8 },
      },
      {
        x: v1.k.slice(0, n),
        y: v1.M_cycle.slice(0, n),
        name: 'Margen M_k [dB]',
        mode: 'lines',
        line: { color: MATLAB_COLORS.green, width: 1.8 },
      },
      {
        x: v1.k.slice(0, n),
        y: v1.error_cycle.slice(0, n),
        name: 'Error e_k = m_r − M_k',
        mode: 'lines',
        line: { color: MATLAB_COLORS.crimson, width: 1.3, dash: 'dot' },
      },
      {
        x: [0, n - 1],
        y: [params.p_max, params.p_max],
        name: 'Techo pₘₐₓ',
        mode: 'lines',
        line: { color: MATLAB_COLORS.orange, width: 1.2, dash: 'dash' },
      },
    ];
    return {
      data: traces,
      layout: matlabLayout('Ciclo discreto k', 'Nivel [dB]', 'Evolución discreta del controlador adaptativo de potencia (APC)'),
    };
  }, [v1, params.p_max]);

  return (
    <div className="hz-panel">
      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">Régimen</span>
          <span className="hz-metric-val">{v1 ? v1.regime_code : '--'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p* final</span>
          <span className="hz-metric-val">{v1 ? v1.p_final.toFixed(3) : '--'} dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p requerida</span>
          <span className="hz-metric-val">{v1 ? v1.p_req.toFixed(3) : '--'} dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Período</span>
          <span className="hz-metric-val">{v1 ? v1.period : '--'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">K / Eₛ</span>
          <span className="hz-metric-val">{(params.K / params.Es).toFixed(2)}</span>
        </span>
      </div>
      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot data={data} layout={layout} />
      </div>
    </div>
  );
};
