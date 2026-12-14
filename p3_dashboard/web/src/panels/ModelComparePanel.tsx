import React, { useMemo } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { modelLabel } from '../lib/labels';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

export const ModelComparePanel: React.FC = () => {
  const models = useHorizonStore((s) => s.models);
  const modelA = useHorizonStore((s) => s.modelA);
  const modelB = useHorizonStore((s) => s.modelB);
  const setCompareModels = useHorizonStore((s) => s.setCompareModels);
  const compareData = useHorizonStore((s) => s.compareData);
  const cursorT = useClockStore((s) => s.cursorT);
  const jumpToEvent = useClockStore((s) => s.jumpToEvent);

  const { overlayData, overlayLayout } = useMemo(() => {
    if (!compareData) {
      return {
        overlayData: [] as Data[],
        overlayLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
      };
    }
    const traces: Data[] = [
      {
        x: compareData.t_common,
        y: compareData.M_a_common,
        name: `A: ${modelLabel(compareData.model_a.id)}`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.navy, width: 2 },
      },
      {
        x: compareData.t_common,
        y: compareData.M_b_common,
        name: `B: ${modelLabel(compareData.model_b.id)}`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.orange, width: 1.8, dash: 'dash' },
      },
      {
        x: compareData.t_common,
        y: compareData.diff_M_dB,
        name: 'Residuo ΔM = B − A [dB]',
        xaxis: 'x2',
        yaxis: 'y2',
        mode: 'lines',
        fill: 'tozeroy',
        fillcolor: 'rgba(0, 128, 115, 0.12)',
        line: { color: MATLAB_COLORS.green, width: 1.6 },
      },
    ];
    return {
      overlayData: traces,
      overlayLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', undefined, {
        shapes: [
          {
            type: 'line',
            x0: cursorT,
            x1: cursorT,
            y0: 0,
            y1: 1,
            yref: 'paper',
            editable: false,
            line: { color: MATLAB_COLORS.navy, width: 1.4 },
          },
        ],
        grid: { rows: 2, columns: 1, pattern: 'independent' },
        yaxis: { domain: [0.38, 1.0], title: { text: 'Margen M(t) [dB]', standoff: 6 }, automargin: true },
        xaxis: { matches: 'x2', showticklabels: false, title: { text: '' } },
        xaxis2: {
          domain: [0, 1],
          anchor: 'y2',
          title: { text: 'Tiempo t [s]', standoff: 6 },
          automargin: true,
          showgrid: true,
          gridcolor: '#e5eaf0',
          showline: true,
          linecolor: '#64748b',
          mirror: true,
        },
        yaxis2: {
          domain: [0.0, 0.30],
          anchor: 'x2',
          title: { text: 'ΔM [dB]', standoff: 6 },
          automargin: true,
          showgrid: true,
          gridcolor: '#e5eaf0',
          showline: true,
          linecolor: '#64748b',
          mirror: true,
        },
      }),
    };
  }, [compareData, cursorT]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label>
            Modelo A:
            <select
              className="hz-select"
              style={{ marginLeft: 4 }}
              value={modelA}
              onChange={(e) => setCompareModels(e.target.value, modelB)}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {modelLabel(m.id)} ({m.semver})
                </option>
              ))}
            </select>
          </label>
          <label>
            Modelo B:
            <select
              className="hz-select"
              style={{ marginLeft: 4 }}
              value={modelB}
              onChange={(e) => setCompareModels(modelA, e.target.value)}
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {modelLabel(m.id)} ({m.semver})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="hz-btn"
            onClick={() => setCompareModels(modelA, modelA)}
          >
            Verificar A = B
          </button>
        </div>

        {compareData && (
          <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
            ΔMₘᵢₙ = {fmt(compareData.delta_M_min_dB, 3)} dB · máx|Δ| = {fmtExp(compareData.max_abs_diff_dB, 2)} dB
          </span>
        )}
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame
          title="Comparación de modelos y gráfica de residuos en unidades físicas equivalentes"
          filename="HORIZON_comparacion_modelos"
        >
          <ScientificPlot
            data={overlayData}
            layout={overlayLayout}
            onPointClick={(tClick) => {
              if (Number.isFinite(tClick) && tClick >= 0) jumpToEvent(tClick);
            }}
          />
        </PlotFrame>
      </div>
    </div>
  );
};
