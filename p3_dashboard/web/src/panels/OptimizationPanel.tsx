import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const OptimizationPanel: React.FC = () => {
  const advisorData = useHorizonStore((s) => s.advisorData);
  const advisorParamsSignature = useHorizonStore((s) => s.advisorParamsSignature);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const advisorConstraints = useHorizonStore((s) => s.advisorConstraints);
  const setAdvisorConstraint = useHorizonStore((s) => s.setAdvisorConstraint);
  const runAdvisor = useHorizonStore((s) => s.runAdvisor);
  const simData = useHorizonStore((s) => s.simData);
  const [chartTab, setChartTab] = useState<'pareto' | 'tornado'>('pareto');
  const isStale = Boolean(advisorData && advisorParamsSignature && advisorParamsSignature !== paramsSignature);

  useEffect(() => {
    if (!advisorData) void runAdvisor();
  }, [advisorData, runAdvisor]);

  const showCostColumn = advisorConstraints.cost_per_m.trim() !== '';
  const showHeightColumn = advisorConstraints.geometry_mode !== 'despeje';

  const { data, layout, title } = useMemo(() => {
    if (!advisorData) return { data: [] as Data[], layout: matlabLayout('Δ despeje [cm]', 'p req. [dB]'), title: 'Frente de Pareto' };

    if (chartTab === 'tornado' && advisorData.sensitivity) {
      const torn = advisorData.sensitivity.tornado;
      return {
        title: 'Sensibilidad paramétrica local (±15 %) sobre margen estacionario',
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
        layout: matlabLayout('Impacto |Mₐₗₜₒ − M_bajo| [dB]', 'Parámetro'),
      };
    }

    const feas = advisorData.pareto.filter((p) => p.feasible);
    const infeas = advisorData.pareto.filter((p) => !p.feasible);
    const maxDb = Math.max(10, ...advisorData.pareto.map((p) => p.delta_despeje_cm ?? 0));
    return {
      title: 'Frente de Pareto no dominado: incremento de despeje frente a refuerzo requerido',
      data: [
        {
          x: feas.map((p) => p.delta_despeje_cm ?? 0),
          y: feas.map((p) => p.p_req_dB),
          name: 'Factible (≤ pₘₐₓ)',
          mode: 'lines+markers',
          line: { color: MATLAB_COLORS.green, width: 2 },
          marker: { size: 5 },
        },
        {
          x: infeas.map((p) => p.delta_despeje_cm ?? 0),
          y: infeas.map((p) => p.p_req_dB),
          name: 'Infactible (> pₘₐₓ)',
          mode: 'lines+markers',
          line: { color: MATLAB_COLORS.crimson, width: 1.5, dash: 'dash' },
          marker: { size: 4 },
        },
        {
          x: [0, maxDb],
          y: [advisorConstraints.p_max_avail, advisorConstraints.p_max_avail],
          name: 'Límite pₘₐₓ disponible',
          mode: 'lines',
          line: { color: MATLAB_COLORS.orange, dash: 'dot' },
        },
      ] as Data[],
      layout: matlabLayout('Incremento de despeje Δb [cm]', 'Potencia requerida [dB]'),
    };
  }, [advisorData, chartTab, advisorConstraints.p_max_avail]);

  const v1 = simData?.v1;

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <label>
            Mₘᵢₙ [dB]
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 52, marginLeft: 4 }}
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
              style={{ width: 52, marginLeft: 4 }}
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
              style={{ width: 52, marginLeft: 4 }}
              value={advisorConstraints.p_max_avail}
              step={0.5}
              onChange={(e) => setAdvisorConstraint('p_max_avail', parseFloat(e.target.value) || 0)}
            />
          </label>
          <label>
            Geometría:
            <select
              className="hz-select"
              style={{ marginLeft: 4 }}
              value={advisorConstraints.geometry_mode}
              onChange={(e) => setAdvisorConstraint('geometry_mode', e.target.value)}
            >
              <option value="despeje">Solo despeje Δb</option>
              <option value="ambas">Ambas antenas (Δh = Δb)</option>
              <option value="tx">Solo antena Tx</option>
              <option value="rx">Solo antena Rx</option>
            </select>
          </label>
          {(advisorConstraints.geometry_mode === 'tx' || advisorConstraints.geometry_mode === 'rx') && (
            <label>
              Posición obstáculo [m]
              <input
                type="number"
                className="hz-num-input"
                style={{ width: 58, marginLeft: 4 }}
                value={advisorConstraints.s_obs_m}
                step={10}
                onChange={(e) => setAdvisorConstraint('s_obs_m', parseFloat(e.target.value) || 100)}
              />
            </label>
          )}
          {advisorConstraints.geometry_mode !== 'despeje' && (
            <label>
              Costo/m
              <input
                type="number"
                className="hz-num-input"
                style={{ width: 84, marginLeft: 4 }}
                placeholder="Opcional"
                value={advisorConstraints.cost_per_m}
                onChange={(e) => setAdvisorConstraint('cost_per_m', e.target.value)}
              />
            </label>
          )}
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

      {/* Separación explícita de umbral de servicio, objetivo, potencias y estabilidad */}
      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">Umbral servicio</span>
          <span className="hz-metric-val">0,0 dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Objetivo mᵣ</span>
          <span className="hz-metric-val">{fmt(advisorConstraints.mr_target, 1)} dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p requerida</span>
          <span className="hz-metric-val">{v1 ? `${fmt(v1.p_req, 2)} dB` : '—'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p aplicada</span>
          <span className="hz-metric-val">{v1 ? `${fmt(v1.p_final, 2)} dB` : '—'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">pₘₐₓ disponible</span>
          <span className="hz-metric-val">{fmt(advisorConstraints.p_max_avail, 1)} dB</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Estabilidad</span>
          <span className="hz-metric-val">{v1 ? (v1.flip_active ? 'Oscilación' : 'Estable') : '—'}</span>
        </span>
        {isStale && (
          <button type="button" className="hz-btn hz-btn-primary" style={{ height: 24, fontSize: 11 }} onClick={() => void runAdvisor()}>
            Desactualizado · Recalcular
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <div style={{ flex: 1, minHeight: 160 }}>
          <PlotFrame title={title} filename="HORIZON_optimizacion">
            <ScientificPlot data={data} layout={layout} />
          </PlotFrame>
        </div>

        {advisorData && (
          <div className="hz-table-wrap" style={{ flex: '0 0 auto', maxHeight: 220, overflowY: 'auto', borderTop: '1px solid var(--hz-border)' }}>
            {!advisorData.any_feasible && (
              <div style={{ padding: '6px 10px', color: '#a2142f', fontWeight: 600, fontSize: 12 }}>
                {advisorData.mensaje_estado ?? 'Ninguna configuración cumple las restricciones'}
              </div>
            )}
            <table className="hz-table">
              <thead>
                <tr>
                  <th>Estrategia</th>
                  <th>Factible</th>
                  <th>Δ despeje [cm]</th>
                  {showHeightColumn && <th>Δ altura [cm]</th>}
                  <th>p req. / apl. [dB]</th>
                  <th>M sin APC / final [dB]</th>
                  <th>Estable</th>
                  <th>Estado operativo</th>
                  {showCostColumn && <th>Costo</th>}
                </tr>
              </thead>
              <tbody>
                {advisorData.alternatives.map((alt) => (
                  <tr key={alt.id}>
                    <td>{alt.estrategia}</td>
                    <td className="tabular" style={{ color: alt.factible ? '#008073' : '#a2142f', fontWeight: 600 }}>
                      {alt.factible ? 'Sí' : 'No'}
                    </td>
                    <td className="num">{fmt(alt.delta_despeje_cm ?? 0, 1)}</td>
                    {showHeightColumn && (
                      <td className="num">{alt.delta_altura_cm != null ? fmt(alt.delta_altura_cm, 1) : '—'}</td>
                    )}
                    <td className="num">
                      {fmt(alt.p_req_dB ?? alt.p_boost_dB ?? 0, 2)} / {fmt(alt.p_applied_dB ?? alt.p_boost_dB ?? 0, 2)}
                    </td>
                    <td className="num">
                      {fmt(alt.M_sin_apc_dB ?? alt.M_min_dB ?? 0, 2)} / {fmt(alt.M_final_dB ?? alt.M_min_dB ?? 0, 2)}
                    </td>
                    <td className="tabular">{alt.estable === false ? 'No' : 'Sí'}</td>
                    <td>{alt.estado_operativo ?? '—'}</td>
                    {showCostColumn && (
                      <td className="tabular">
                        {alt.costo_estimado === null
                          ? 'No especificado'
                          : typeof alt.costo_estimado === 'number'
                            ? fmt(alt.costo_estimado, 0)
                            : alt.costo_estimado}
                      </td>
                    )}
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
