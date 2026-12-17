import React, { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const PerformanceRadarPanel: React.FC = () => {
  const performanceData = useHorizonStore((s) => s.performanceData);
  const recomputePerformance = useHorizonStore((s) => s.recomputePerformance);
  const isComputing = useHorizonStore((s) => s.isComputing);

  const { data, layout } = useMemo(() => {
    if (!performanceData?.available || !performanceData.radar) {
      return { data: [] as Data[], layout: {} };
    }
    const vals = performanceData.radar.valores;
    const axes = performanceData.radar.ejes;
    const detalles = performanceData.radar.detalles ?? [];
    const custom = [...detalles, detalles[0]].map((d) =>
      d ? [d.valor_original, d.unidad, d.metodo, d.configuracion] : [0, '', '', '']
    );

    return {
      data: [
        {
          type: 'scatterpolar',
          r: [...vals, vals[0]],
          theta: [...axes, axes[0]],
          customdata: custom,
          hovertemplate:
            '<b>%{theta}</b><br>' +
            'Normalizado: %{r:.3f}<br>' +
            'Original: %{customdata[0]} %{customdata[1]}<br>' +
            'Método: %{customdata[2]}<br>' +
            'Configuración: %{customdata[3]}<extra></extra>',
          fill: 'toself',
          line: { color: MATLAB_COLORS.navy, width: 2 },
          fillcolor: 'rgba(13, 43, 69, 0.14)',
          name: 'HORIZON-Core',
        },
      ] as Data[],
      layout: {
        autosize: true,
        paper_bgcolor: '#ffffff',
        separators: ',.',
        margin: { l: 110, r: 110, t: 30, b: 30 },
        font: { family: 'Inter, Segoe UI, system-ui, sans-serif', size: 11, color: '#0f172a' },
        polar: {
          domain: { x: [0.04, 0.96], y: [0.04, 0.96] },
          radialaxis: { visible: true, range: [0, 1], gridcolor: '#e2e8f0', tickfont: { size: 10 } },
          angularaxis: { tickfont: { size: 11 } },
        },
        showlegend: false,
      },
    };
  }, [performanceData]);

  const res = performanceData?.resumen;
  const procedenciaLabel =
    performanceData?.procedencia === 'recalculado'
      ? `Recalculado (${performanceData.fecha_generacion ?? ''})`
      : 'Histórico';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
          Procedencia: <strong>{procedenciaLabel}</strong>
        </span>
        <button
          type="button"
          className="hz-btn"
          disabled={isComputing}
          onClick={() => void recomputePerformance()}
        >
          <RefreshCw size={12} />
          Recalcular métricas
        </button>
      </div>

      {res && (
        <div className="hz-metrics-bar">
          <span className="hz-metric-item">
            <span className="hz-metric-label">t₅₀ (v0)</span>
            <span className="hz-metric-val">{fmt(res.v0_t50_ms, 2)} ms</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">t₉₅ (v0)</span>
            <span className="hz-metric-val">{fmt(res.v0_t95_ms, 2)} ms</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Robustez numérica R</span>
            <span className="hz-metric-val">{fmt(res.robustez_R, 3)}</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Δ despeje</span>
            <span className="hz-metric-val">{fmt(res.delta_d_cm, 2)} cm</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">RMSE prueba 26 GHz</span>
            <span className="hz-metric-val">{fmt(res.rmse_26ghz_dB, 2)} dB</span>
          </span>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title="Radar de desempeño normalizado" filename="HORIZON_radar_desempeno">
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>
    </div>
  );
};
