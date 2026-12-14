import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const OptimizationPanel: React.FC = () => {
  const { advisorData, advisorConstraints, setAdvisorConstraint, runAdvisor, params } = useHorizonStore();
  const [chartTab, setChartTab] = useState<'pareto' | 'tornado'>('pareto');

  useEffect(() => {
    if (!advisorData) void runAdvisor();
  }, [advisorData, runAdvisor]);

  const { data, layout } = useMemo(() => {
    if (!advisorData) return { data: [] as Data[], layout: matlabLayout('b [m]', 'p_req [dB]') };

    if (chartTab === 'tornado' && advisorData.sensitivity) {
      const torn = advisorData.sensitivity.tornado;
      return {
        data: [
          {
            type: 'bar',
            orientation: 'h',
            y: torn.map((r) => r.param),
            x: torn.map((r) => r.span_dB),
            marker: { color: MATLAB_COLORS.navy },
            name: 'Variación ±15 % [dB]',
          },
        ] as Data[],
        layout: matlabLayout('Impacto |M_alto − M_bajo| [dB]', 'Parámetro', 'Sensibilidad paramétrica local (±15 %)'),
      };
    }

    const feas = advisorData.pareto.filter((p) => p.feasible);
    const infeas = advisorData.pareto.filter((p) => !p.feasible);
    return {
      data: [
        { x: feas.map((p) => p.b_m), y: feas.map((p) => p.p_req_dB), name: 'Factible (≤ pₘₐₓ)', mode: 'lines+markers', line: { color: MATLAB_COLORS.green, width: 2 }, marker: { size: 5 } },
        { x: infeas.map((p) => p.b_m), y: infeas.map((p) => p.p_req_dB), name: 'Infactible (> pₘₐₓ)', mode: 'lines+markers', line: { color: MATLAB_COLORS.crimson, width: 1.5, dash: 'dash' }, marker: { size: 4 } },
        { x: [-0.2, params.a], y: [advisorConstraints.p_max_avail, advisorConstraints.p_max_avail], name: 'Límite pₘₐₓ', mode: 'lines', line: { color: MATLAB_COLORS.orange, dash: 'dot' } },
      ] as Data[],
      layout: matlabLayout('Holgura nominal b [m]', 'Potencia requerida p_req [dB]', 'Frente de Pareto: altura del mástil frente a refuerzo de potencia'),
    };
  }, [advisorData, chartTab, params.a, advisorConstraints.p_max_avail]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <label>
            Mₘᵢₙ [dB]
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 54, marginLeft: 4 }}
              value={advisorConstraints.M_min_req}
              step={0.5}
              onChange={(e) => setAdvisorConstraint('M_min_req', parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            mᵣ [dB]
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 54, marginLeft: 4 }}
              value={advisorConstraints.mr_target}
              step={0.5}
              onChange={(e) => setAdvisorConstraint('mr_target', parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            pₘₐₓ [dB]
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 54, marginLeft: 4 }}
              value={advisorConstraints.p_max_avail}
              step={0.5}
              onChange={(e) => setAdvisorConstraint('p_max_avail', parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            Costo/m (opcional)
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 72, marginLeft: 4 }}
              placeholder="Usuario"
              value={advisorConstraints.cost_per_m}
              onChange={(e) => setAdvisorConstraint('cost_per_m', e.target.value)}
            />
          </label>
          <button type="button" className="hz-btn hz-btn-primary" onClick={() => void runAdvisor()}>
            Optimizar
          </button>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className={`hz-btn ${chartTab === 'pareto' ? 'hz-btn-primary' : ''}`} onClick={() => setChartTab('pareto')}>
            Pareto
          </button>
          <button type="button" className={`hz-btn ${chartTab === 'tornado' ? 'hz-btn-primary' : ''}`} onClick={() => setChartTab('tornado')}>
            Sensibilidad
          </button>
        </div>
      </div>

      <div className="hz-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ height: 245, flexShrink: 0 }}>
          <ScientificPlot data={data} layout={layout} />
        </div>

        {advisorData && (
          <div className="hz-table-wrap">
            <table className="hz-table">
              <thead>
                <tr>
                  <th>Estrategia</th>
                  <th>Factible</th>
                  <th>b [m]</th>
                  <th>Δh [cm]</th>
                  <th>p* [dB]</th>
                  <th>Mₘᵢₙ [dB]</th>
                  <th>Costo</th>
                </tr>
              </thead>
              <tbody>
                {advisorData.alternatives.map((alt) => (
                  <tr key={alt.id}>
                    <td>{alt.estrategia}</td>
                    <td className="tabular" style={{ color: alt.factible ? '#008073' : '#a2142f', fontWeight: 600 }}>
                      {alt.factible ? 'Sí' : 'No'}
                    </td>
                    <td className="num">{alt.b_m !== null ? alt.b_m.toFixed(3) : '—'}</td>
                    <td className="num">{alt.delta_h_vs_actual_cm !== null ? alt.delta_h_vs_actual_cm.toFixed(1) : '—'}</td>
                    <td className="num">{alt.p_boost_dB !== null ? alt.p_boost_dB.toFixed(2) : '—'}</td>
                    <td className="num">{alt.M_min_dB !== null ? alt.M_min_dB.toFixed(2) : '—'}</td>
                    <td className="tabular">{String(alt.costo_estimado)}</td>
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
