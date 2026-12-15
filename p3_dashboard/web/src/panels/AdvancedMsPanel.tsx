import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { RefreshCw } from 'lucide-react';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

type MsTab = 'sensibilidad' | 'fronteras' | 'tres_modelos' | 'controlador' | 'trazabilidad';

export const AdvancedMsPanel: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const [tab, setTab] = useState<MsTab>('sensibilidad');
  const [seed, setSeed] = useState<number>(2026);
  const [nMc, setNMc] = useState<number>(120);
  const [refModel, setRefModel] = useState<'piecewise' | 'smooth' | 'linear'>('piecewise');
  const [busy, setBusy] = useState(false);

  const [sensData, setSensData] = useState<any>(null);
  const [boundData, setBoundData] = useState<any>(null);
  const [threeData, setThreeData] = useState<any>(null);
  const [ctrlData, setCtrlData] = useState<any>(null);
  const [traceData, setTraceData] = useState<any>(null);

  const loadTab = async (target: MsTab) => {
    setBusy(true);
    try {
      if (target === 'sensibilidad') {
        const r = await fetch('/api/ms/sensitivity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ n_mc: nMc, seed, params }),
        });
        if (r.ok) setSensData(await r.json());
      } else if (target === 'fronteras') {
        const r = await fetch('/api/ms/boundaries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        if (r.ok) setBoundData(await r.json());
      } else if (target === 'tres_modelos') {
        const r = await fetch('/api/ms/three-models', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference: refModel, params }),
        });
        if (r.ok) setThreeData(await r.json());
      } else if (target === 'controlador') {
        const r = await fetch('/api/ms/controller', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        if (r.ok) setCtrlData(await r.json());
      } else {
        const r = await fetch('/api/ms/traceability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        if (r.ok) setTraceData(await r.json());
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, refModel]);

  const sensPlot = useMemo(() => {
    if (!sensData) return { data: [] as Data[], layout: matlabLayout('Impacto [dB / %]', 'Parámetro') };
    const rows = [...sensData.ranking_margen].reverse();
    return {
      data: [
        {
          type: 'bar',
          orientation: 'h',
          y: rows.map((r: any) => r.label),
          x: rows.map((r: any) => r.delta_M_v0_dB),
          name: 'ΔMₘᵢₙ lazo abierto (v0) [dB]',
          marker: { color: MATLAB_COLORS.navy },
        },
        {
          type: 'bar',
          orientation: 'h',
          y: rows.map((r: any) => r.label),
          x: rows.map((r: any) => r.delta_M_v1_dB),
          name: 'ΔMₘᵢₙ con APC (v1) [dB]',
          marker: { color: MATLAB_COLORS.green },
        },
      ] as Data[],
      layout: matlabLayout('Rango de variación ΔMₘᵢₙ [dB]', '', undefined, {
        barmode: 'group',
        margin: { l: 170, r: 20, t: 36, b: 44 },
      }),
    };
  }, [sensData]);

  const boundPlot = useMemo(() => {
    if (!boundData) return { data: [] as Data[], layout: matlabLayout('Despeje nominal b [m]', 'Margen mínimo [dB]') };
    const c = boundData.curva_fronteras;
    return {
      data: [
        { x: c.b, y: c.M_v0, name: 'Lazo abierto (v0)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: c.b, y: c.M_v1, name: 'Con controlador APC (v1)', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
        { x: [c.b[0], c.b[c.b.length - 1]], y: [0, 0], name: 'Umbral servicio (0 dB)', mode: 'lines', line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.2 } },
        { x: [c.b[0], c.b[c.b.length - 1]], y: [params.mr, params.mr], name: 'Margen objetivo mᵣ', mode: 'lines', line: { color: MATLAB_COLORS.orange, dash: 'dash', width: 1.2 } },
      ] as Data[],
      layout: matlabLayout('Despeje nominal b [m]', 'Margen mínimo [dB]', undefined, {
        shapes: [
          { type: 'line', x0: c.b_contacto_sup, x1: c.b_contacto_sup, y0: 0, y1: 1, yref: 'paper', line: { color: '#64748b', dash: 'dot', width: 1 } },
          { type: 'line', x0: c.b_servicio_v0, x1: c.b_servicio_v0, y0: 0, y1: 1, yref: 'paper', line: { color: MATLAB_COLORS.crimson, dash: 'dash', width: 1.2 } },
        ],
      }),
    };
  }, [boundData, params.mr]);

  const threePlots = useMemo(() => {
    if (!threeData) {
      return {
        ts: [] as Data[],
        tsLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
        err: [] as Data[],
        errLayout: matlabLayout('Despeje nominal b [m]', '|ΔMₘᵢₙ| frente a por tramos [dB]'),
      };
    }
    const s = threeData.series;
    const be = threeData.barrido_error_b;
    return {
      ts: [
        { x: s.t, y: s.M_piecewise, name: 'No suave por tramos', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: s.t, y: s.M_smooth, name: 'No lineal suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.7, dash: 'dash' } },
        { x: s.t, y: s.M_linear, name: 'Linealizado', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 1.6, dash: 'dot' } },
      ] as Data[],
      tsLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
      err: [
        { x: be.b, y: be.err_linear_dB, name: 'Error linealización', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 2 } },
        { x: be.b, y: be.err_smooth_dB, name: 'Error suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.8, dash: 'dash' } },
      ] as Data[],
      errLayout: matlabLayout('Despeje nominal b [m]', '|ΔMₘᵢₙ| frente a por tramos [dB]'),
    };
  }, [threeData]);

  const ctrlPlot = useMemo(() => {
    if (!ctrlData?.cobweb) return { data: [] as Data[], layout: matlabLayout('Refuerzo pₖ [dB]', 'Refuerzo pₖ₊₁ [dB]') };
    const cw = ctrlData.cobweb;
    return {
      data: [
        { x: cw.p_grid, y: cw.p_grid, name: 'Identidad pₖ₊₁ = pₖ', mode: 'lines', line: { color: MATLAB_COLORS.slate, dash: 'dash', width: 1.2 } },
        { x: cw.p_grid, y: cw.F_grid, name: 'Mapa discreto F(pₖ)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: cw.cobweb_x, y: cw.cobweb_y, name: 'Órbita discreta', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.4 } },
      ] as Data[],
      layout: matlabLayout('Refuerzo pₖ [dB]', 'Refuerzo pₖ₊₁ [dB]'),
    };
  }, [ctrlData]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {(
            [
              ['sensibilidad', 'Sensibilidad global'],
              ['fronteras', 'Fronteras de operación'],
              ['tres_modelos', 'Tres modelos'],
              ['controlador', 'Análisis APC'],
              ['trazabilidad', 'Trazabilidad'],
            ] as [MsTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`hz-btn ${tab === id ? 'hz-btn-primary' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <button type="button" className="hz-btn" disabled={busy} onClick={() => void loadTab(tab)}>
          <RefreshCw size={12} />
          {busy ? 'Calculando…' : 'Recalcular'}
        </button>
      </div>

      {tab === 'sensibilidad' && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div className="hz-metrics-bar" style={{ gap: 10, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 11.5 }}>
              Semilla Monte Carlo:
              <input
                type="number"
                className="hz-num-input"
                style={{ width: 68, marginLeft: 4 }}
                value={seed}
                onChange={(e) => setSeed(parseInt(e.target.value, 10) || 2026)}
              />
            </label>
            <label style={{ fontSize: 11.5 }}>
              Muestras N:
              <input
                type="number"
                className="hz-num-input"
                style={{ width: 62, marginLeft: 4 }}
                value={nMc}
                min={40}
                max={400}
                step={20}
                onChange={(e) => setNMc(Math.max(40, Math.min(400, parseInt(e.target.value, 10) || 120)))}
              />
            </label>
            {sensData && (
              <span className="tabular" style={{ fontSize: 11.5, color: '#0d2b45' }}>
                MC v0 Mₘᵢₙ P5–P95: <strong>[{fmt(sensData.incertidumbre_mc.v0_M_min_dB.p5, 2)}, {fmt(sensData.incertidumbre_mc.v0_M_min_dB.p95, 2)}] dB</strong> ·
                v1 Disp. P5–P95: <strong>[{fmt(sensData.incertidumbre_mc.v1_disponibilidad_pct.p5, 1)}, {fmt(sensData.incertidumbre_mc.v1_disponibilidad_pct.p95, 1)}] %</strong>
              </span>
            )}
          </div>

          <div style={{ flex: 1, minHeight: 240 }}>
            <PlotFrame title="Ranking de sensibilidad global (8 parámetros · OAT + Monte Carlo)" filename="HORIZON_sensibilidad_global">
              <ScientificPlot data={sensPlot.data} layout={sensPlot.layout} />
            </PlotFrame>
          </div>

          {sensData && (
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>Parámetro</th>
                    <th>Rango evaluado</th>
                    <th>ΔMₘᵢₙ v0 [dB]</th>
                    <th>ΔDisp. v0 [%]</th>
                    <th>ΔMₘᵢₙ v1 [dB]</th>
                    <th>ΔDisp. v1 [%]</th>
                    <th>|r| MC (M v0)</th>
                  </tr>
                </thead>
                <tbody>
                  {sensData.ranking_margen.map((r: any) => (
                    <tr key={r.param}>
                      <td><strong>{r.label}</strong></td>
                      <td>[{fmt(r.rango[0], 3)}, {fmt(r.rango[1], 3)}] {r.unit}</td>
                      <td>{fmt(r.delta_M_v0_dB, 3)}</td>
                      <td>{fmt(r.delta_avail_v0_pct, 1)}</td>
                      <td>{fmt(r.delta_M_v1_dB, 3)}</td>
                      <td>{fmt(r.delta_avail_v1_pct, 1)}</td>
                      <td>{fmt(r.corr_M_v0, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'fronteras' && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div style={{ flex: 1, minHeight: 230 }}>
            <PlotFrame title="Fronteras de operación sobre el despeje nominal b (v0 frente a v1)" filename="HORIZON_fronteras_operacion">
              <ScientificPlot data={boundPlot.data} layout={boundPlot.layout} />
            </PlotFrame>
          </div>
          {boundData && (
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Frontera</th>
                    <th>Ecuación / criterio</th>
                    <th>Umbral</th>
                    <th>Actual</th>
                    <th>Estado</th>
                    <th>Verif.</th>
                  </tr>
                </thead>
                <tbody>
                  {boundData.fronteras.map((f: any) => (
                    <tr key={f.id}>
                      <td><strong>{f.id}</strong></td>
                      <td>{f.nombre}</td>
                      <td><code>{f.ecuacion}</code></td>
                      <td>{fmt(f.umbral, 4)} {f.unidad}</td>
                      <td>{fmt(f.valor_actual, 4)}</td>
                      <td>{f.estado}</td>
                      <td style={{ color: f.verificado ? '#065f46' : '#991b1b', fontWeight: 600 }}>
                        {f.verificado ? 'Sí' : 'No'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'tres_modelos' && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div className="hz-metrics-bar" style={{ gap: 10, justifyContent: 'space-between' }}>
            <label style={{ fontSize: 11.5 }}>
              Modelo de referencia:
              <select
                className="hz-select"
                style={{ marginLeft: 5 }}
                value={refModel}
                onChange={(e) => setRefModel(e.target.value as 'piecewise' | 'smooth' | 'linear')}
              >
                <option value="piecewise">No suave por tramos</option>
                <option value="smooth">No lineal suave (tanh)</option>
                <option value="linear">Linealizado</option>
              </select>
            </label>
            {threeData && (
              <span style={{ fontSize: 11.5, color: '#334155' }}>{threeData.region_perdida_linealizacion}</span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, minHeight: 230, flex: 1, padding: 6 }}>
            <PlotFrame title="Respuesta temporal de los tres modelos" filename="HORIZON_tres_modelos_temporal">
              <ScientificPlot data={threePlots.ts} layout={threePlots.tsLayout} />
            </PlotFrame>
            <PlotFrame title="Pérdida de precisión frente a b (respecto a por tramos)" filename="HORIZON_perdida_linealizacion">
              <ScientificPlot data={threePlots.err} layout={threePlots.errLayout} />
            </PlotFrame>
          </div>

          {threeData && (
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0' }}>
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
      )}

      {tab === 'controlador' && ctrlData && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div className="hz-metrics-bar" style={{ gap: 12, flexWrap: 'wrap', fontSize: 11.5 }}>
            <span><strong>Punto fijo p*:</strong> {fmt(ctrlData.punto_fijo_p_star_dB, 4)} dB</span>
            <span><strong>Derivada F&apos;(p*):</strong> {fmt(ctrlData.derivada_local_en_p_star, 4)}</span>
            <span><strong>Período:</strong> {ctrlData.periodo_detectado}</span>
            <span><strong>Lyapunov:</strong> {fmt(ctrlData.lyapunov_discreto, 4)}</span>
            <span style={{ color: ctrlData.consistencia_mapa_verificada ? '#065f46' : '#991b1b', fontWeight: 600 }}>
              Mapa único verificado: {ctrlData.consistencia_mapa_verificada ? 'Sí' : 'No'}
            </span>
          </div>

          <div style={{ flex: 1, minHeight: 230 }}>
            <PlotFrame title="Mapa discreto APC y trayectoria de telaraña" filename="HORIZON_apc_mapa_formal">
              <ScientificPlot data={ctrlPlot.data} layout={ctrlPlot.layout} />
            </PlotFrame>
          </div>

          <div style={{ padding: '8px 12px', borderTop: '1px solid #e2e8f0', fontSize: 12, background: '#ffffff', lineHeight: 1.5 }}>
            <div><strong>Mapa:</strong> <code>{ctrlData.mapa_ecuacion}</code></div>
            <div><strong>Derivada interior:</strong> <code>{ctrlData.derivada_interior}</code></div>
            <div><strong>Clasificación dinámica:</strong> {ctrlData.clasificacion_dinamica}</div>
            <div style={{ color: '#475569', marginTop: 4 }}>{ctrlData.nota_saturacion}</div>
          </div>
        </div>
      )}

      {tab === 'trazabilidad' && traceData && (
        <div style={{ flex: 1, overflow: 'auto', padding: 10 }}>
          <div style={{ marginBottom: 8, fontSize: 12, color: '#334155' }}>
            <strong>Núcleo:</strong> {traceData.core_version} · <strong>Paso temporal Δt:</strong> {fmt(traceData.paso_temporal_s, 5)} s · <strong>Fecha UTC:</strong> {traceData.fecha_utc}
          </div>
          <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
            <thead>
              <tr>
                <th>Magnitud verificable</th>
                <th>Valor calculado</th>
                <th>Procedencia (analítica vs numérica)</th>
                <th>Ecuación o método</th>
              </tr>
            </thead>
            <tbody>
              {traceData.filas.map((f: any) => (
                <tr key={f.magnitud}>
                  <td><strong>{f.magnitud}</strong></td>
                  <td>{f.valor}</td>
                  <td>{f.origen}</td>
                  <td>{f.ecuacion_metodo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
