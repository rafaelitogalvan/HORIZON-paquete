import React, { useEffect, useMemo } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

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

export const RadioLinkPanel: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const simData = useHorizonStore((s) => s.simData);
  const tSim = useHorizonStore((s) => s.tSim);
  const clockRunning = useHorizonStore((s) => s.clockRunning);
  const clockSpeed = useHorizonStore((s) => s.clockSpeed);
  const setTSim = useHorizonStore((s) => s.setTSim);
  const setClockRunning = useHorizonStore((s) => s.setClockRunning);
  const setClockSpeed = useHorizonStore((s) => s.setClockSpeed);

  useEffect(() => {
    if (!clockRunning) return;
    let rafId = 0;
    let lastTs: number | null = null;
    const tick = (ts: number) => {
      if (lastTs !== null) {
        const dtReal = Math.min((ts - lastTs) / 1000, 0.08);
        const currentT = useHorizonStore.getState().tSim;
        const T = useHorizonStore.getState().params.T;
        const speed = useHorizonStore.getState().clockSpeed;
        setTSim((currentT + dtReal * speed) % T);
      }
      lastTs = ts;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [clockRunning, setTSim]);

  const lp = simData?.link_profile;
  const pw = simData?.v0_lenses.piecewise;

  const hNow = pw ? interp(pw.t, pw.h, tSim) : params.b + params.a;
  const blockedNow = hNow < 0;
  const mNow = pw ? interp(pw.t, pw.M, tSim) : 0;

  const { plotData, plotLayout, exaggeration } = useMemo(() => {
    if (!lp) {
      return { plotData: [] as Data[], plotLayout: matlabLayout('Distancia [m]', 'Elevación relativa [m]'), exaggeration: 1 };
    }
    const ySpan = Math.max(2.4, lp.F1_mid_m * 3.0, Math.abs(params.b) + params.a + 0.8);
    const exag = Math.max(1, Math.round(lp.d_m / (2 * ySpan)));
    const obsTopY = -hNow;
    const obsBaseY = -ySpan;
    const obsHalfW = Math.max(lp.d_m * 0.018, 2.0);
    const ox = lp.obstacle_x_m;

    const traces: Data[] = [
      {
        x: lp.x_m,
        y: lp.f1_upper_m,
        name: '1.ª zona de Fresnel (+F₁)',
        mode: 'lines',
        line: { color: MATLAB_COLORS.blue, width: 1.2, dash: 'dash' },
      },
      {
        x: lp.x_m,
        y: lp.f1_lower_m,
        name: '1.ª zona de Fresnel (−F₁)',
        mode: 'lines',
        fill: 'tonexty',
        fillcolor: 'rgba(0, 114, 189, 0.07)',
        line: { color: MATLAB_COLORS.blue, width: 1.2, dash: 'dash' },
      },
      {
        x: lp.x_m,
        y: lp.f60_lower_m,
        name: 'Despeje −0,6 F₁ (ITU-R)',
        mode: 'lines',
        line: { color: MATLAB_COLORS.gold, width: 1.2, dash: 'dot' },
      },
      {
        x: [0, lp.d_m],
        y: [0, 0],
        name: 'Línea de vista (LoS)',
        mode: 'lines',
        line: { color: blockedNow ? MATLAB_COLORS.crimson : MATLAB_COLORS.green, width: 2 },
      },
      {
        x: [ox - obsHalfW, ox - obsHalfW, ox + obsHalfW, ox + obsHalfW],
        y: [obsBaseY, obsTopY, obsTopY, obsBaseY],
        name: blockedNow ? 'Obstáculo (NLoS)' : 'Obstáculo (LoS)',
        fill: 'toself',
        fillcolor: blockedNow ? 'rgba(162, 20, 47, 0.25)' : 'rgba(13, 43, 69, 0.18)',
        line: { color: blockedNow ? MATLAB_COLORS.crimson : MATLAB_COLORS.navy, width: 1.8 },
        mode: 'lines',
      },
      {
        x: [0, lp.d_m],
        y: [0, 0],
        text: ['Tx', 'Rx'],
        textposition: 'top center',
        name: 'Antenas Tx / Rx',
        mode: 'markers+text',
        marker: { size: 9, color: MATLAB_COLORS.navy, symbol: 'triangle-up' },
      },
    ];

    const layout = matlabLayout(
      'Distancia a lo largo del enlace [m]',
      'Elevación relativa a la LoS [m]',
      undefined,
      {
        yaxis: { range: [-ySpan, ySpan] },
        xaxis: { range: [-lp.d_m * 0.04, lp.d_m * 1.04] },
        hovermode: 'closest',
      }
    );

    return { plotData: traces, plotLayout: layout, exaggeration: exag };
  }, [lp, hNow, blockedNow, params.b, params.a]);

  const title = lp
    ? `Perfil longitudinal del radioenlace (${fmt(lp.f_ghz, 1)} GHz · d = ${fmt(lp.d_m, 0)} m · F₁ = ${fmt(lp.F1_mid_m, 3)} m)`
    : 'Perfil longitudinal del radioenlace';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="hz-btn hz-btn-primary"
            onClick={() => setClockRunning(!clockRunning)}
          >
            {clockRunning ? <Pause size={12} /> : <Play size={12} />}
            {clockRunning ? 'Pausar' : 'Reproducir'}
          </button>
          <button
            type="button"
            className="hz-btn"
            onClick={() => setTSim((tSim + 0.05) % params.T)}
            title="Avanzar 0,05 s"
          >
            <SkipForward size={12} />
            +0,05 s
          </button>
          <button
            type="button"
            className="hz-btn"
            onClick={() => {
              setClockRunning(false);
              setTSim(0);
            }}
            title="Reiniciar reloj"
          >
            <RotateCcw size={12} />
          </button>
          <select
            className="hz-select"
            value={clockSpeed}
            onChange={(e) => setClockSpeed(parseFloat(e.target.value))}
            aria-label="Velocidad de simulación"
          >
            <option value={0.25}>0,25×</option>
            <option value={0.5}>0,5×</option>
            <option value={1}>1,0×</option>
            <option value={2}>2,0×</option>
          </select>
        </div>

        <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
          Exageración vertical: {exaggeration}:1 · λ = {lp ? fmt(lp.lambda_mm, 2) : '—'} mm
        </span>
      </div>

      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">t</span>
          <span className="hz-metric-val">{fmt(tSim, 3)} s</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Despeje h(t)</span>
          <span className="hz-metric-val">{fmt(hNow, 3)} m</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Condición</span>
          <span
            className="hz-metric-val"
            style={{ color: blockedNow ? MATLAB_COLORS.crimson : MATLAB_COLORS.green }}
          >
            {blockedNow ? 'Bloqueo (NLoS)' : 'Despejado (LoS)'}
          </span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Margen M(t)</span>
          <span className="hz-metric-val">{fmt(mNow, 2)} dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Mₘᵢₙ ciclo</span>
          <span className="hz-metric-val">{pw ? `${fmt(pw.M_min, 3)} dB` : '—'}</span>
        </span>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={title} filename="HORIZON_perfil_radioenlace">
          <ScientificPlot data={plotData} layout={plotLayout} />
        </PlotFrame>
      </div>
    </div>
  );
};
