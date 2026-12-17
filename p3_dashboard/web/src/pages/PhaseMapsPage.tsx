import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const PhaseMapsPage: React.FC = () => {
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const [refModel, setRefModel] = useState<'piecewise' | 'smooth' | 'linear'>('piecewise');
  const [threeData, setThreeData] = useState<any>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const r = await fetch('/api/ms/three-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: refModel, params }),
      });
      if (r.ok && active) setThreeData(await r.json());
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsSignature, refModel]);

  const cobwebPlot = useMemo(() => {
    if (!simData?.cobweb) return { data: [] as Data[], layout: matlabLayout('pₖ [dB]', 'pₖ₊₁ [dB]') };
    const cw = simData.cobweb;
    return {
      data: [
        { x: cw.p_grid, y: cw.p_grid, name: 'Identidad pₖ₊₁ = pₖ', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
        { x: cw.p_grid, y: cw.F_grid, name: 'Mapa discreto F(pₖ)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: cw.cobweb_x, y: cw.cobweb_y, name: 'Trayectoria de telaraña', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.5 } },
      ] as Data[],
      layout: matlabLayout('Refuerzo pₖ [dB]', 'Refuerzo pₖ₊₁ [dB]'),
    };
  }, [simData]);

  const stroboPlot = useMemo(() => {
    if (!simData?.stroboscopic) return { data: [] as Data[], layout: matlabLayout('x₀', 'P(x₀)') };
    const st = simData.stroboscopic;
    return {
      data: [
        { x: st.x0, y: st.x0, name: 'Recta identidad y = x', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
        { x: st.x0, y: st.Fx0, name: 'Mapa estroboscópico P(x₀)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: [st.x_star], y: [st.x_star], name: 'Punto fijo x*', mode: 'markers', marker: { size: 9, color: MATLAB_COLORS.green } },
      ] as Data[],
      layout: matlabLayout('Estado inicial x₀', 'Estado tras un período P(x₀)'),
    };
  }, [simData]);

  const threeErrorPlot = useMemo(() => {
    if (!threeData?.barrido_error_b) return { data: [] as Data[], layout: matlabLayout('b [m]', '|ΔMₘᵢₙ| [dB]') };
    const be = threeData.barrido_error_b;
    return {
      data: [
        { x: be.b, y: be.err_linear_dB, name: 'Error linealización', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 2 } },
        { x: be.b, y: be.err_smooth_dB, name: 'Error suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.8, dash: 'dash' } },
      ] as Data[],
      layout: matlabLayout('Despeje nominal b [m]', '|ΔMₘᵢₙ| frente a por tramos [dB]'),
    };
  }, [threeData]);

  return (
    <div className="hz-page-scroll">
      <div className="hz-grid-2">
        <div className="hz-card" style={{ height: 420 }}>
          <PlotFrame
            title={`Diagrama de telaraña APC (K/Eₛ = ${fmt(params.K / params.Es, 2)} · λ = ${fmt(1 - params.K / params.Es, 2)})`}
            filename="HORIZON_telarana_apc"
          >
            <ScientificPlot data={cobwebPlot.data} layout={cobwebPlot.layout} />
          </PlotFrame>
        </div>

        <div className="hz-card" style={{ height: 420 }}>
          <PlotFrame
            title={`Mapa de retorno estroboscópico (ρ = exp(−T/τ) = ${simData ? fmtExp(simData.stroboscopic.rho, 2) : '—'})`}
            filename="HORIZON_mapa_estroboscopico"
          >
            <ScientificPlot data={stroboPlot.data} layout={stroboPlot.layout} />
          </PlotFrame>
        </div>
      </div>

      <div className="hz-card">
        <div className="hz-card-header">
          <span>Comparación de los tres lentes (por tramos, suave tanh y linealizado)</span>
          <label style={{ fontSize: 12, fontWeight: 500 }}>
            Referencia:
            <select
              className="hz-select"
              style={{ marginLeft: 6 }}
              value={refModel}
              onChange={(e) => setRefModel(e.target.value as 'piecewise' | 'smooth' | 'linear')}
            >
              <option value="piecewise">No suave por tramos</option>
              <option value="smooth">No lineal suave (tanh)</option>
              <option value="linear">Linealizado</option>
            </select>
          </label>
        </div>

        <div style={{ height: 300 }}>
          <PlotFrame title="Pérdida de precisión respecto a la referencia frente al despeje b" filename="HORIZON_error_tres_modelos">
            <ScientificPlot data={threeErrorPlot.data} layout={threeErrorPlot.layout} />
          </PlotFrame>
        </div>

        {threeData && (
          <div className="hz-table-wrap" style={{ padding: 10 }}>
            <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Mₘᵢₙ [dB]</th>
                  <th>Bajo 0 dB [s]</th>
                  <th>RMSE vs ref. [dB]</th>
                  <th>MAE vs ref. [dB]</th>
                  <th>Error máx. [dB]</th>
                </tr>
              </thead>
              <tbody>
                {threeData.resumen.map((r: any) => (
                  <tr key={r.id}>
                    <td><strong>{r.nombre}</strong></td>
                    <td>{fmt(r.M_min_dB, 4)}</td>
                    <td>{fmt(r.duracion_bajo_umbral_s, 4)}</td>
                    <td>{fmt(r.rmse_vs_ref_dB, 4)}</td>
                    <td>{fmt(r.mae_vs_ref_dB, 4)}</td>
                    <td>{fmt(r.max_err_vs_ref_dB, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
