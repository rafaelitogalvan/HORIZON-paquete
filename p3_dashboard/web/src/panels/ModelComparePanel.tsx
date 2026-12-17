import React, { useMemo, useState } from 'react';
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
  const params = useHorizonStore((s) => s.params);
  const cursorT = useClockStore((s) => s.cursorT);
  const jumpToEvent = useClockStore((s) => s.jumpToEvent);

  const [mode, setMode] = useState<'models' | 'ab'>('models');
  const [cfgA, setCfgA] = useState({ b: 0.439, K: 3.0, p_max: 12.0 });
  const [cfgB, setCfgB] = useState({ b: 0.60, K: 3.0, p_max: 12.0 });
  const [abData, setAbData] = useState<any>(null);
  const [abBusy, setAbBusy] = useState(false);

  const runAbCompare = async (aVals = cfgA, bVals = cfgB) => {
    setAbBusy(true);
    try {
      const resp = await fetch('/api/compare-configs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          params_a: { ...params, ...aVals },
          params_b: { ...params, ...bVals },
        }),
      });
      if (resp.ok) setAbData(await resp.json());
    } finally {
      setAbBusy(false);
    }
  };

  const { overlayData, overlayLayout } = useMemo(() => {
    if (mode === 'ab') {
      if (!abData) {
        return {
          overlayData: [] as Data[],
          overlayLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
        };
      }
      return {
        overlayData: [
          {
            x: abData.t_s,
            y: abData.M_a_dB,
            name: `Config A (b=${fmt(cfgA.b, 3)} m, K=${fmt(cfgA.K, 1)} dB)`,
            mode: 'lines',
            line: { color: MATLAB_COLORS.navy, width: 2 },
          },
          {
            x: abData.t_s,
            y: abData.M_b_dB,
            name: `Config B (b=${fmt(cfgB.b, 3)} m, K=${fmt(cfgB.K, 1)} dB)`,
            mode: 'lines',
            line: { color: MATLAB_COLORS.orange, width: 1.8, dash: 'dash' },
          },
          {
            x: abData.t_s,
            y: abData.diff_M_dB,
            name: 'Diferencia ΔM = M_B − M_A [dB]',
            xaxis: 'x2',
            yaxis: 'y2',
            mode: 'lines',
            fill: 'tozeroy',
            fillcolor: 'rgba(0, 128, 115, 0.12)',
            line: { color: MATLAB_COLORS.green, width: 1.6 },
          },
        ] as Data[],
        overlayLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', undefined, {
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
    }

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
  }, [mode, abData, cfgA, cfgB, compareData, cursorT]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`hz-btn ${mode === 'models' ? 'hz-btn-primary' : ''}`}
            onClick={() => setMode('models')}
          >
            Modelos (A vs B)
          </button>
          <button
            type="button"
            className={`hz-btn ${mode === 'ab' ? 'hz-btn-primary' : ''}`}
            onClick={() => {
              setMode('ab');
              if (!abData) void runAbCompare();
            }}
          >
            Configuraciones A / B
          </button>

          {mode === 'models' && (
            <>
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
              <button type="button" className="hz-btn" onClick={() => setCompareModels(modelA, modelA)}>
                Verificar A = B
              </button>
            </>
          )}
        </div>

        {mode === 'models' && compareData && (
          <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
            ΔMₘᵢₙ = {fmt(compareData.delta_M_min_dB, 3)} dB · máx|Δ| = {fmtExp(compareData.max_abs_diff_dB, 2)} dB
          </span>
        )}
        {mode === 'ab' && abData && (
          <span className="tabular" style={{ fontSize: 11.5, color: '#0d2b45' }}>
            ΔMₘᵢₙ = {fmt(abData.summary.delta_M_min_dB, 3)} dB · ΔCorte = {fmt(abData.summary.delta_outage_s, 3)} s · Mₑբ(B) = {fmt(abData.summary.M_eff_b_dB, 2)} dB
          </span>
        )}
      </div>

      {mode === 'ab' && (
        <div className="hz-metrics-bar" style={{ gap: 10 }}>
          <span style={{ fontWeight: 600, color: '#0d2b45' }}>A:</span>
          <label style={{ fontSize: 11.5 }}>
            b [m]:
            <input type="number" className="hz-num-input" style={{ width: 62, marginLeft: 4 }} step={0.01} value={cfgA.b} onChange={(e) => setCfgA({ ...cfgA, b: parseFloat(e.target.value) || 0 })} />
          </label>
          <label style={{ fontSize: 11.5 }}>
            K [dB]:
            <input type="number" className="hz-num-input" style={{ width: 54, marginLeft: 4 }} step={0.2} value={cfgA.K} onChange={(e) => setCfgA({ ...cfgA, K: parseFloat(e.target.value) || 1 })} />
          </label>
          <span style={{ fontWeight: 600, color: '#d95319', marginLeft: 6 }}>B:</span>
          <label style={{ fontSize: 11.5 }}>
            b [m]:
            <input type="number" className="hz-num-input" style={{ width: 62, marginLeft: 4 }} step={0.01} value={cfgB.b} onChange={(e) => setCfgB({ ...cfgB, b: parseFloat(e.target.value) || 0 })} />
          </label>
          <label style={{ fontSize: 11.5 }}>
            K [dB]:
            <input type="number" className="hz-num-input" style={{ width: 54, marginLeft: 4 }} step={0.2} value={cfgB.K} onChange={(e) => setCfgB({ ...cfgB, K: parseFloat(e.target.value) || 1 })} />
          </label>
          <button
            type="button"
            className="hz-btn"
            style={{ height: 24, fontSize: 11 }}
            onClick={() => setCfgA({ b: params.b, K: params.K, p_max: params.p_max })}
          >
            Usar activa en A
          </button>
          <button
            type="button"
            className="hz-btn hz-btn-primary"
            style={{ height: 24, fontSize: 11 }}
            disabled={abBusy}
            onClick={() => void runAbCompare()}
          >
            {abBusy ? 'Comparando…' : 'Comparar A vs B'}
          </button>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame
          title={
            mode === 'ab'
              ? 'Comparación de configuraciones A / B y diferencial temporal ΔM(t)'
              : 'Comparación de modelos y gráfica de residuos en unidades físicas equivalentes'
          }
          filename={mode === 'ab' ? 'HORIZON_comparacion_AB' : 'HORIZON_comparacion_modelos'}
        >
          <ScientificPlot
            data={overlayData}
            layout={overlayLayout}
            onPointClick={(tClick) => {
              if (tClick >= 0 && tClick <= params.T) jumpToEvent(tClick);
            }}
          />
        </PlotFrame>
      </div>
    </div>
  );
};
