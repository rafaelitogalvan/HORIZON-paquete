import React, { useEffect, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const BifurcationPanel: React.FC = () => {
  const atlasData = useHorizonStore((s) => s.atlasData);
  const atlasParamsSignature = useHorizonStore((s) => s.atlasParamsSignature);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const runAtlas = useHorizonStore((s) => s.runAtlas);
  const params = useHorizonStore((s) => s.params);
  const v1 = useHorizonStore((s) => s.simData?.v1);
  const patchParams = useHorizonStore((s) => s.patchParams);
  const isStale = Boolean(atlasData && atlasParamsSignature && atlasParamsSignature !== paramsSignature);
  const curRatio = params.K / Math.max(params.Es, 1e-6);

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const { data, layout } = useMemo(() => {
    const bf = atlasData?.bifurcation;
    if (!bf) return { data: [] as Data[], layout: matlabLayout('K / Eₛ', 'Refuerzo pₖ [dB]') };
    return {
      data: [
        { x: bf.ratio, y: bf.p_upper, name: 'Rama superior pₖ [dB]', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 2 } },
        { x: bf.ratio, y: bf.p_lower, name: 'Rama inferior pₖ [dB]', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 2 } },
        { x: [2.0, 2.0], y: [0, bf.p_max], name: 'Umbral flip K/Eₛ = 2', mode: 'lines', line: { color: MATLAB_COLORS.orange, width: 1.5, dash: 'dash' } },
        { x: [curRatio, curRatio], y: [0, bf.p_max], name: `Operación actual (${fmt(curRatio, 2)})`, mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.4, dash: 'dot' } },
        {
          x: bf.ratio,
          y: bf.lyapunov.map((lv) => Math.max(-6.0, lv)),
          name: 'Exponente de Lyapunov',
          xaxis: 'x2',
          yaxis: 'y2',
          mode: 'lines',
          line: { color: MATLAB_COLORS.green, width: 1.7 },
        },
        {
          x: [bf.ratio[0], bf.ratio[bf.ratio.length - 1]],
          y: [0, 0],
          name: 'Estabilidad (λ = 0)',
          xaxis: 'x2',
          yaxis: 'y2',
          mode: 'lines',
          showlegend: false,
          line: { color: MATLAB_COLORS.slate, width: 1.1, dash: 'dot' },
        },
      ] as Data[],
      layout: matlabLayout('Razón de ganancia K / Eₛ', 'Refuerzo estacionario pₖ [dB]', undefined, {
        grid: { rows: 2, columns: 1, pattern: 'independent' },
        yaxis: { domain: [0.40, 1.0], title: { text: 'Refuerzo pₖ [dB]', standoff: 6 }, automargin: true },
        xaxis: { matches: 'x2', showticklabels: false, title: { text: '' } },
        xaxis2: {
          domain: [0, 1],
          anchor: 'y2',
          title: { text: 'Razón de ganancia K / Eₛ', standoff: 6 },
          automargin: true,
          showgrid: true,
          gridcolor: '#e5eaf0',
          showline: true,
          linecolor: '#64748b',
          mirror: true,
        },
        yaxis2: {
          domain: [0.0, 0.31],
          anchor: 'x2',
          range: [-6.2, 0.8],
          title: { text: 'Lyapunov λ', standoff: 6 },
          automargin: true,
          showgrid: true,
          gridcolor: '#e5eaf0',
          showline: true,
          linecolor: '#64748b',
          mirror: true,
        },
        annotations: [
          {
            x: 1.0,
            y: -5.4,
            xref: 'x2',
            yref: 'y2',
            text: 'Superestable (λ → −∞)',
            showarrow: false,
            font: { size: 10, color: '#008073' },
          },
        ],
      }),
    };
  }, [atlasData, curRatio]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <span style={{ fontSize: 12 }}>
          Haga clic en cualquier valor de K/Eₛ para cargar ese punto de operación en el simulador.
        </span>
        <button
          type="button"
          className={`hz-btn ${isStale ? 'hz-btn-primary' : ''}`}
          onClick={() => void runAtlas()}
        >
          <RefreshCw size={12} />
          {isStale ? 'Desactualizado · Recalcular' : 'Recalcular'}
        </button>
      </div>
      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">Razón K / Eₛ</span>
          <span className="hz-metric-val">{fmt(curRatio, 2)}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Umbral flip</span>
          <span className="hz-metric-val">2,00</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Período detectado</span>
          <span className="hz-metric-val">P{v1?.period ?? 1}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Lyapunov λ</span>
          <span className="hz-metric-val">{v1 ? fmt(v1.lyapunov, 3) : '—'}</span>
        </span>
      </div>
      <div style={{ flex: 1, minHeight: 0, padding: 8 }}>
        <div className="hz-card" style={{ height: '100%' }}>
          <PlotFrame
            title="Bifurcación flip del lazo APC y exponente de Lyapunov discreto"
            filename="HORIZON_bifurcacion_flip"
          >
            {atlasData?.bifurcation ? (
              <ScientificPlot
                data={data}
                layout={layout}
                onPointClick={(ratioX) => {
                  const newK = Number((ratioX * params.Es).toFixed(3));
                  if (newK >= 0.2 && newK <= 7.0) patchParams({ K: newK });
                }}
              />
            ) : (
              <div className="hz-plot-loading">
                <div className="hz-plot-loading-badge">Calculando diagrama de bifurcación flip y Lyapunov…</div>
                <span className="tabular" style={{ fontSize: 11.5, color: '#64748b' }}>
                  Barrido en K/Eₛ ∈ [0,4 ; 3,4] ejecutándose en HORIZON-Core
                </span>
              </div>
            )}
          </PlotFrame>
        </div>
      </div>
    </div>
  );
};
