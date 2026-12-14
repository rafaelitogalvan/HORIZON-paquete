import React, { useMemo, useState } from 'react';
import type { Data, Shape } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';
import type { LensMode } from '../types/horizon';

function interp(xs: number[], ys: number[], xq: number): number {
  if (!xs.length) return 0;
  if (xq <= xs[0]) return ys[0];
  if (xq >= xs[xs.length - 1]) return ys[xs.length - 1];
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= xq) lo = mid;
    else hi = mid;
  }
  const alpha = (xq - xs[lo]) / Math.max(xs[hi] - xs[lo], 1e-12);
  return ys[lo] + alpha * (ys[hi] - ys[lo]);
}

export const TemporalResponsePanel: React.FC = () => {
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const lens = useHorizonStore((s) => s.lens);
  const setLens = useHorizonStore((s) => s.setLens);
  const marker1T = useHorizonStore((s) => s.marker1T);
  const marker2T = useHorizonStore((s) => s.marker2T);
  const setMarkers = useHorizonStore((s) => s.setMarkers);
  const [channel, setChannel] = useState<'margin' | 'power'>('margin');

  const pw = simData?.v0_lenses.piecewise;
  const sm = simData?.v0_lenses.smooth;
  const ln = simData?.v0_lenses.linear;
  const it = simData?.v0_lenses.itur;

  const active = lens === 'smooth' ? sm : lens === 'linear' ? ln : pw;
  const m1y = active ? interp(active.t, active.M, marker1T) : 0;
  const m2y = active ? interp(active.t, active.M, marker2T) : 0;

  const { data, layout } = useMemo(() => {
    if (!pw || !sm || !ln || !it || !active) {
      return { data: [] as Data[], layout: matlabLayout('Tiempo t [s]', 'Margen [dB]') };
    }

    if (channel === 'power') {
      const traces: Data[] = [
        { x: active.t, y: active.u, name: 'Entrada u(t)', mode: 'lines', line: { color: MATLAB_COLORS.slate, width: 1.3, dash: 'dot' } },
        { x: active.t, y: active.x, name: 'Potencia filtrada x(t)', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
        { x: active.t, y: active.h, name: 'Despeje h(t) [m]', xaxis: 'x2', yaxis: 'y2', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.7 } },
      ];
      return {
        data: traces,
        layout: matlabLayout('Tiempo t [s]', 'Potencia [–]', undefined, {
          grid: { rows: 2, columns: 1, pattern: 'independent' },
          yaxis: { domain: [0.42, 1.0], title: { text: 'Potencia normalizada [u, x]', standoff: 6 }, automargin: true },
          xaxis: { matches: 'x2', showticklabels: false, title: { text: '' } },
          xaxis2: { domain: [0, 1], anchor: 'y2', title: { text: 'Tiempo t [s]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
          yaxis2: { domain: [0.0, 0.34], anchor: 'x2', title: { text: 'h(t) [m]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
        }),
      };
    }

    const traces: Data[] = [];
    if (lens === 'all' || lens === 'piecewise') {
      traces.push({ x: pw.t, y: pw.M, name: 'Por tramos (guarda h = 0)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } });
    }
    if (lens === 'all' || lens === 'smooth') {
      traces.push({ x: sm.t, y: sm.M, name: 'Suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.6, dash: 'dash' } });
    }
    if (lens === 'all' || lens === 'linear') {
      traces.push({ x: ln.t, y: ln.M, name: 'Linealizado', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 1.5, dash: 'dot' } });
    }
    traces.push({ x: it.t, y: it.M, name: 'ITU-R P.526-15', mode: 'lines', line: { color: MATLAB_COLORS.orange, width: 1.3, dash: 'dashdot' } });
    traces.push({ x: [0, params.T], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.1, dash: 'dot' } });
    traces.push({
      x: [active.t_M_min, marker1T, marker2T],
      y: [active.M_min, m1y, m2y],
      text: ['Mₘᵢₙ', 'M1', 'M2'],
      textposition: 'top center',
      mode: 'markers+text',
      name: 'Marcadores',
      marker: {
        size: [8, 9, 9],
        symbol: ['diamond', 'triangle-up', 'triangle-down'],
        color: [MATLAB_COLORS.crimson, MATLAB_COLORS.green, MATLAB_COLORS.orange],
      },
    });

    const shapes: Partial<Shape>[] = pw.guard_crossings.map(([tc]) => ({
      type: 'line',
      x0: tc,
      x1: tc,
      y0: 0,
      y1: 1,
      yref: 'paper',
      line: { color: '#94a3b8', width: 1, dash: 'dash' },
    }));

    return {
      data: traces,
      layout: matlabLayout('Tiempo t [s]', 'Margen de enlace M(t) [dB]', undefined, { shapes }),
    };
  }, [pw, sm, ln, it, active, channel, lens, params.T, marker1T, marker2T, m1y, m2y]);

  const frameTitle =
    channel === 'power'
      ? 'Potencia lineal normalizada u(t), x(t) y despeje h(t)'
      : 'Respuesta temporal filtrada y cruces de guarda';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            className="hz-select"
            value={lens}
            onChange={(e) => setLens(e.target.value as LensMode)}
            aria-label="Lente del modelo"
          >
            <option value="piecewise">No suave por tramos</option>
            <option value="smooth">No lineal suave (tanh)</option>
            <option value="linear">Linealizado</option>
            <option value="all">Superponer 3 lentes</option>
          </select>
          <button
            type="button"
            className={`hz-btn ${channel === 'margin' ? 'hz-btn-primary' : ''}`}
            onClick={() => setChannel('margin')}
          >
            Margen M(t)
          </button>
          <button
            type="button"
            className={`hz-btn ${channel === 'power' ? 'hz-btn-primary' : ''}`}
            onClick={() => setChannel('power')}
          >
            Potencia u(t), x(t)
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="tabular">
          <label style={{ fontSize: 11.5 }}>
            M1:
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 56, marginLeft: 4 }}
              value={marker1T}
              step={0.05}
              min={0}
              max={params.T}
              onChange={(e) => setMarkers(parseFloat(e.target.value) || 0, marker2T)}
            />
          </label>
          <label style={{ fontSize: 11.5 }}>
            M2:
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 56, marginLeft: 4 }}
              value={marker2T}
              step={0.05}
              min={0}
              max={params.T}
              onChange={(e) => setMarkers(marker1T, parseFloat(e.target.value) || 0)}
            />
          </label>
          <span style={{ fontSize: 11.5, color: '#475569' }}>
            Δt = {fmt(marker2T - marker1T, 2)} s · ΔM = {fmt(m2y - m1y, 2)} dB
          </span>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={frameTitle} filename="HORIZON_respuesta_temporal">
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>
    </div>
  );
};
