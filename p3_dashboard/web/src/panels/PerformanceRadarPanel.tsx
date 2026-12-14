import React, { useMemo } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const PerformanceRadarPanel: React.FC = () => {
  const { performanceData } = useHorizonStore();

  const { data, layout } = useMemo(() => {
    if (!performanceData?.available || !performanceData.radar) {
      return { data: [] as Data[], layout: {} };
    }
    const vals = performanceData.radar.valores;
    const axes = performanceData.radar.ejes;
    return {
      data: [
        {
          type: 'scatterpolar',
          r: [...vals, vals[0]],
          theta: [...axes, axes[0]],
          fill: 'toself',
          line: { color: MATLAB_COLORS.navy, width: 2 },
          fillcolor: 'rgba(13, 43, 69, 0.14)',
          name: 'HORIZON-Core',
        },
      ] as Data[],
      layout: {
        autosize: true,
        paper_bgcolor: '#ffffff',
        margin: { l: 42, r: 42, t: 34, b: 28 },
        title: { text: 'Radar de desempeño normalizado', font: { size: 12.5, color: '#0f172a' } },
        polar: {
          radialaxis: { visible: true, range: [0, 1], gridcolor: '#e2e8f0' },
        },
        showlegend: false,
      },
    };
  }, [performanceData]);

  const res = performanceData?.resumen;

  return (
    <div className="hz-panel">
      {res && (
        <div className="hz-metrics-bar">
          <span className="hz-metric-item">
            <span className="hz-metric-label">t₅₀ (v0)</span>
            <span className="hz-metric-val">{res.v0_t50_ms.toFixed(2)} ms</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">t₉₅ (v0)</span>
            <span className="hz-metric-val">{res.v0_t95_ms.toFixed(2)} ms</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Robustez R</span>
            <span className="hz-metric-val">{res.robustez_R.toFixed(3)}</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Δd (vs b=a)</span>
            <span className="hz-metric-val">{res.delta_d_cm.toFixed(2)} cm</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">RMSE 26 GHz</span>
            <span className="hz-metric-val">{res.rmse_26ghz_dB.toFixed(2)} dB</span>
          </span>
        </div>
      )}
      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot data={data} layout={layout} />
      </div>
    </div>
  );
};
