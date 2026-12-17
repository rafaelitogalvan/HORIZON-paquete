import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { MathFormula } from '../components/MathFormula';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const NonlinearPhasePanel: React.FC = () => {
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const [view, setView] = useState<'cobweb' | 'strobo' | 'ic'>('cobweb');
  const [icTarget, setIcTarget] = useState<'v0' | 'v1'>('v0');
  const [x0Text, setX0Text] = useState('0.01, 0.25, 0.50, 0.85, 1.00');
  const [p0Text, setP0Text] = useState('0.0, 2.0, 5.0, 9.0, 12.0');
  const [icData, setIcData] = useState<any>(null);
  const [icBusy, setIcBusy] = useState(false);

  const loadInitialConditions = async () => {
    setIcBusy(true);
    try {
      const x0List = x0Text
        .split(/[\s,;]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0 && n <= 1.0)
        .slice(0, 8);
      const p0List = p0Text
        .split(/[\s,;]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 24)
        .slice(0, 8);
      const resp = await fetch('/api/initial-conditions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          params,
          x0_list: x0List.length ? x0List : undefined,
          p0_list: p0List.length ? p0List : undefined,
        }),
      });
      if (resp.ok) setIcData(await resp.json());
    } finally {
      setIcBusy(false);
    }
  };

  useEffect(() => {
    if (view === 'ic') {
      void loadInitialConditions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, paramsSignature]);

  const { data, layout, title } = useMemo(() => {
    if (!simData) {
      return { data: [] as Data[], layout: matlabLayout('x', 'y'), title: 'Retrato de fase y mapas discretos' };
    }

    if (view === 'ic') {
      if (!icData) {
        return { data: [] as Data[], layout: matlabLayout('Tiempo t [s]', 'Potencia x(t)'), title: 'Editor de condiciones iniciales' };
      }
      const palette = [MATLAB_COLORS.navy, MATLAB_COLORS.blue, MATLAB_COLORS.green, MATLAB_COLORS.orange, MATLAB_COLORS.crimson, MATLAB_COLORS.purple];
      if (icTarget === 'v0') {
        return {
          title: `Contracción desde múltiples x(0) en v0 (ρ = exp(−T/τ) = ${fmtExp(icData.rho, 2)})`,
          data: icData.v0_trajectories.map((tr: any, i: number) => ({
            x: icData.t_s,
            y: tr.x,
            name: `x(0) = ${fmt(tr.x0, 2)} → x(T) = ${fmt(tr.x_end, 4)}`,
            mode: 'lines',
            line: { color: palette[i % palette.length], width: 1.8 },
          })) as Data[],
          layout: matlabLayout('Tiempo t [s]', 'Potencia normalizada x(t) [–]'),
        };
      }
      return {
        title: `Cuenca de atracción APC desde múltiples refuerzos iniciales p₀`,
        data: icData.v1_trajectories.map((tr: any, i: number) => ({
          x: tr.k,
          y: tr.p_tx,
          name: `p₀ = ${fmt(tr.p0, 1)} dB → P${tr.period} (${fmt(tr.p_final, 2)} dB)`,
          mode: 'lines+markers',
          marker: { size: 4 },
          line: { color: palette[i % palette.length], width: 1.6 },
        })) as Data[],
        layout: matlabLayout('Ciclo discreto k', 'Refuerzo aplicado pₖ [dB]'),
      };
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
  }, [simData, view, icData, icTarget, params.K, params.Es]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
          <button
            type="button"
            className={`hz-btn ${view === 'ic' ? 'hz-btn-primary' : ''}`}
            onClick={() => setView('ic')}
          >
            Condiciones iniciales x(0), p₀
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MathFormula
            tex={
              view === 'strobo'
                ? 'P(x_0) = \\rho x_0 + c_T,\\; \\rho = e^{-T/\\tau}'
                : 'p_{k+1} = \\mathrm{sat}_{[p_{\\min},p_{\\max}]}\\!(p_k + K\\tanh\\frac{m_r - M_k}{E_s})'
            }
          />
          {simData && (
            <span className="tabular" style={{ fontSize: 11.5, color: '#475569' }}>
              λ = {fmt(simData.v1.lyapunov, 3)} · Osc = {fmt(simData.v1.amp_osc_db, 4)} dB
            </span>
          )}
        </div>
      </div>

      {view === 'ic' && (
        <div className="hz-metrics-bar" style={{ gap: 8 }}>
          <button
            type="button"
            className={`hz-btn ${icTarget === 'v0' ? 'hz-btn-primary' : ''}`}
            style={{ height: 24, fontSize: 11 }}
            onClick={() => setIcTarget('v0')}
          >
            Potencia v0: x(0)
          </button>
          <button
            type="button"
            className={`hz-btn ${icTarget === 'v1' ? 'hz-btn-primary' : ''}`}
            style={{ height: 24, fontSize: 11 }}
            onClick={() => setIcTarget('v1')}
          >
            APC v1: p₀ [dB]
          </button>
          {icTarget === 'v0' ? (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
              <span>Valores x(0) ∈ (0, 1]:</span>
              <input
                type="text"
                className="hz-num-input"
                style={{ width: 190, textAlign: 'left' }}
                value={x0Text}
                onChange={(e) => setX0Text(e.target.value)}
              />
            </label>
          ) : (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
              <span>Valores p₀ [dB]:</span>
              <input
                type="text"
                className="hz-num-input"
                style={{ width: 180, textAlign: 'left' }}
                value={p0Text}
                onChange={(e) => setP0Text(e.target.value)}
              />
            </label>
          )}
          <button
            type="button"
            className="hz-btn hz-btn-primary"
            style={{ height: 24, fontSize: 11 }}
            disabled={icBusy}
            onClick={() => void loadInitialConditions()}
          >
            {icBusy ? 'Calculando…' : 'Simular familias'}
          </button>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={title} filename="HORIZON_dinamica_discreta">
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>
    </div>
  );
};
