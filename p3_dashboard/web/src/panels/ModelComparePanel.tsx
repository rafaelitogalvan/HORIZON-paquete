import React, { useMemo } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const ModelComparePanel: React.FC = () => {
  const { models, modelA, modelB, setCompareModels, compareData } = useHorizonStore();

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
        name: `A: ${compareData.model_a.id}`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.navy, width: 2 },
      },
      {
        x: compareData.t_common,
        y: compareData.M_b_common,
        name: `B: ${compareData.model_b.id}`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.orange, width: 1.8, dash: 'dash' },
      },
      {
        x: compareData.t_common,
        y: compareData.diff_M_dB,
        name: 'ΔM = B − A [dB]',
        yaxis: 'y2',
        mode: 'lines',
        line: { color: MATLAB_COLORS.green, width: 1.3, dash: 'dot' },
      },
    ];
    return {
      overlayData: traces,
      overlayLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', 'Comparación de modelos en unidades físicas equivalentes', {
        yaxis2: { title: { text: 'ΔM [dB]' }, overlaying: 'y', side: 'right', showgrid: false },
      }),
    };
  }, [compareData]);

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
                  {m.id} ({m.semver})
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
                  {m.id} ({m.semver})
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
            ΔMₘᵢₙ = {compareData.delta_M_min_dB.toFixed(3)} dB · máx|Δ| = {compareData.max_abs_diff_dB.toExponential(2)} dB
          </span>
        )}
      </div>

      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot data={overlayData} layout={overlayLayout} />
      </div>
    </div>
  );
};
