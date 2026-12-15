import React, { useEffect, useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { Download, FileText, GitCompare, Play, Upload } from 'lucide-react';
import { FourStatesBar } from '../components/FourStatesBar';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';
import type { FourOperationalStates, SimulationParams } from '../types/horizon';

interface ScenarioDef {
  id: string;
  nombre: string;
  descripcion: string;
  modelo: string;
  params: SimulationParams;
}

interface LabRunResult {
  experiment_id: string;
  scenario_id: string;
  nombre: string;
  descripcion: string;
  modelo: string;
  params: SimulationParams;
  metricas: {
    M_min_dB: number;
    M_max_dB: number;
    M_mean_dB: number;
    duracion_bloqueo_geom_s: number;
    duracion_bajo_umbral_s: number;
    disponibilidad_simulada_pct: number;
    p_req_dB: number | null;
    p_aplicada_dB: number | null;
    saturado: boolean | null;
    cumple_objetivo: boolean;
    b_critico_v0_m: number;
    F1_max_m: number;
  };
  estados_operativos: FourOperationalStates;
  series: { t: number[]; M: number[]; h: number[] };
  interpretacion: {
    modo_exposicion: {
      titulo: string;
      resumen: string;
      relacion_despeje_los: string;
      aviso_simulacion: string;
    };
    modo_investigacion: {
      titulo: string;
      resumen: string;
      ecuaciones: string[];
      supuestos: string[];
      limitaciones: string[];
    };
  };
  recomendacion_tecnica: string;
  trazabilidad: {
    core_version: string;
    modelo: string;
    metodo_calculo: string;
    paso_temporal_s: number;
    semilla: number | null;
    fecha_utc: string;
  };
}

interface ComparePayload {
  count: number;
  escenarios: LabRunResult[];
  tabla: {
    id: string;
    nombre: string;
    modelo: string;
    b_m: number;
    M_min_dB: number;
    M_mean_dB: number;
    duracion_bloqueo_geom_s: number;
    duracion_bajo_umbral_s: number;
    disponibilidad_simulada_pct: number;
    p_aplicada_dB: number | null;
    saturado: boolean | null;
    estado_servicio: string;
    estado_objetivo: string;
    estado_control: string;
    estado_estabilidad: string;
    recomendacion_tecnica: string;
  }[];
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const COMPARE_COLORS = [MATLAB_COLORS.navy, MATLAB_COLORS.orange, MATLAB_COLORS.green, MATLAB_COLORS.purple];

export const ExperimentalLabPanel: React.FC = () => {
  const { params, patchParams, setActiveSpace } = useHorizonStore();
  const [subTab, setSubTab] = useState<'escenarios' | 'comparador' | 'interpretacion'>('escenarios');
  const [scenarios, setScenarios] = useState<ScenarioDef[]>([]);
  const [selectedId, setSelectedId] = useState<string>('ESC-04');
  const [modelOverride, setModelOverride] = useState<string>('v0');
  const [runResult, setRunResult] = useState<LabRunResult | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(['ESC-01', 'ESC-03', 'ESC-04', 'ESC-08']);
  const [compareData, setCompareData] = useState<ComparePayload | null>(null);
  const [interpMode, setInterpMode] = useState<'exposicion' | 'investigacion'>('exposicion');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const r = await fetch('/api/lab/scenarios');
      if (r.ok) {
        const d = await r.json();
        const list: ScenarioDef[] = d.scenarios || [];
        setScenarios(list);
        const def = list.find((s) => s.id === 'ESC-04') || list[0];
        if (def) {
          setSelectedId(def.id);
          setModelOverride(def.modelo);
          await executeScenario(def, def.modelo);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const executeScenario = async (sc: ScenarioDef | null, modelo: string) => {
    setBusy(true);
    try {
      const body = sc
        ? {
            scenario_id: sc.id,
            nombre: sc.nombre,
            descripcion: sc.descripcion,
            modelo,
            params: sc.params,
          }
        : {
            scenario_id: 'PERSONALIZADO',
            nombre: 'Escenario personalizado (parámetros actuales)',
            descripcion: 'Ejecución directa con la configuración actual del panel de parámetros.',
            modelo,
            params,
          };
      const resp = await fetch('/api/lab/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (resp.ok) {
        setRunResult(await resp.json());
      }
    } finally {
      setBusy(false);
    }
  };

  const runComparison = async (ids: string[]) => {
    if (!scenarios.length || !ids.length) return;
    setBusy(true);
    try {
      const items = ids
        .slice(0, 4)
        .map((id) => scenarios.find((s) => s.id === id))
        .filter((s): s is ScenarioDef => Boolean(s));
      const resp = await fetch('/api/lab/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      if (resp.ok) {
        setCompareData(await resp.json());
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportReport = async (format: 'json' | 'csv' | 'pdf') => {
    const targetParams = runResult?.params ?? params;
    const targetModel = runResult?.modelo ?? modelOverride;
    const resp = await fetch('/api/report/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelo: targetModel,
        scenario_id: runResult?.scenario_id ?? 'ACTUAL',
        nombre: runResult?.nombre ?? 'Experimento activo',
        params: targetParams,
      }),
    });
    if (!resp.ok) return;
    const data = await resp.json();
    const baseName = `HORIZON_${data.experiment_id}`;
    if (format === 'json') {
      downloadBlob(JSON.stringify(data.report_json, null, 2), `${baseName}.json`, 'application/json;charset=utf-8');
    } else if (format === 'csv') {
      downloadBlob(data.csv_text, `${baseName}.csv`, 'text/csv;charset=utf-8');
    } else {
      const win = window.open('', '_blank', 'width=960,height=780');
      if (win) {
        win.document.open();
        win.document.write(data.html_report);
        win.document.close();
      } else {
        downloadBlob(data.html_report, `${baseName}.html`, 'text/html;charset=utf-8');
      }
    }
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const selectedScenario = useMemo(
    () => scenarios.find((s) => s.id === selectedId) ?? null,
    [scenarios, selectedId]
  );

  const singlePlot = useMemo(() => {
    if (!runResult) return { data: [] as Data[], layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]') };
    const t = runResult.series.t;
    return {
      data: [
        {
          x: t,
          y: runResult.series.M,
          name: `${runResult.scenario_id} (${runResult.modelo})`,
          mode: 'lines',
          line: { color: MATLAB_COLORS.navy, width: 2 },
        },
        {
          x: [t[0] ?? 0, t[t.length - 1] ?? 4],
          y: [0, 0],
          name: 'Umbral servicio (0 dB)',
          mode: 'lines',
          line: { color: MATLAB_COLORS.crimson, width: 1.2, dash: 'dot' },
        },
      ] as Data[],
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
    };
  }, [runResult]);

  const comparePlots = useMemo(() => {
    if (!compareData) {
      return {
        curves: [] as Data[],
        curvesLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
        bars: [] as Data[],
        barsLayout: matlabLayout('Escenario', 'Margen mínimo [dB]'),
      };
    }
    const curves: Data[] = compareData.escenarios.map((sc, i) => ({
      x: sc.series.t,
      y: sc.series.M,
      name: `${sc.scenario_id} · ${sc.nombre}`,
      mode: 'lines',
      line: { color: COMPARE_COLORS[i % COMPARE_COLORS.length], width: 2 },
    }));
    curves.push({
      x: [0, 4],
      y: [0, 0],
      name: 'Umbral 0 dB',
      mode: 'lines',
      line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.1 },
    });

    const bars: Data[] = [
      {
        type: 'bar',
        x: compareData.tabla.map((r) => r.id),
        y: compareData.tabla.map((r) => r.M_min_dB),
        name: 'Margen mínimo [dB]',
        marker: { color: compareData.tabla.map((_, i) => COMPARE_COLORS[i % COMPARE_COLORS.length]) },
      },
    ];
    return {
      curves,
      curvesLayout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
      bars,
      barsLayout: matlabLayout('Escenario', 'Margen mínimo Mₘᵢₙ [dB]'),
    };
  }, [compareData]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`hz-btn ${subTab === 'escenarios' ? 'hz-btn-primary' : ''}`}
            onClick={() => setSubTab('escenarios')}
          >
            Escenarios (ESC-01 a ESC-08)
          </button>
          <button
            type="button"
            className={`hz-btn ${subTab === 'comparador' ? 'hz-btn-primary' : ''}`}
            onClick={() => {
              setSubTab('comparador');
              if (!compareData) void runComparison(compareIds);
            }}
          >
            <GitCompare size={12} />
            Comparador (hasta 4)
          </button>
          <button
            type="button"
            className={`hz-btn ${subTab === 'interpretacion' ? 'hz-btn-primary' : ''}`}
            onClick={() => setSubTab('interpretacion')}
          >
            Interpretación del resultado
          </button>
        </div>

        <div style={{ display: 'flex', gap: 5 }}>
          <button type="button" className="hz-btn" onClick={() => void handleExportReport('json')} title="Exportar reporte reproducible JSON">
            <Download size={12} />
            JSON
          </button>
          <button type="button" className="hz-btn" onClick={() => void handleExportReport('csv')} title="Exportar datos numéricos CSV">
            <Download size={12} />
            CSV
          </button>
          <button type="button" className="hz-btn" onClick={() => void handleExportReport('pdf')} title="Abrir reporte imprimible PDF">
            <FileText size={12} />
            PDF
          </button>
        </div>
      </div>

      {subTab === 'escenarios' && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div className="hz-metrics-bar" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select
              className="hz-select"
              value={selectedId}
              aria-label="Seleccionar escenario"
              onChange={(e) => {
                const id = e.target.value;
                setSelectedId(id);
                const found = scenarios.find((s) => s.id === id);
                if (found) setModelOverride(found.modelo);
              }}
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}: {s.nombre} (b = {fmt(s.params.b, 3)} m)
                </option>
              ))}
              <option value="PERSONALIZADO">Personalizado (parámetros del panel lateral)</option>
            </select>

            <select
              className="hz-select"
              value={modelOverride}
              aria-label="Modelo del experimento"
              onChange={(e) => setModelOverride(e.target.value)}
            >
              <option value="v0">Modelo semilla v0</option>
              <option value="v1">Modelo con APC v1</option>
              <option value="lit-ITUR-P526">ITU-R P.526-15</option>
            </select>

            <button
              type="button"
              className="hz-btn hz-btn-primary"
              disabled={busy}
              onClick={() => void executeScenario(selectedId === 'PERSONALIZADO' ? null : selectedScenario, modelOverride)}
            >
              <Play size={12} />
              Ejecutar
            </button>

            {selectedScenario && (
              <button
                type="button"
                className="hz-btn"
                onClick={() => {
                  toggleCompareId(selectedScenario.id);
                  setSubTab('comparador');
                  const nextIds = compareIds.includes(selectedScenario.id)
                    ? compareIds
                    : [...compareIds.slice(-3), selectedScenario.id];
                  void runComparison(nextIds);
                }}
              >
                <GitCompare size={12} />
                Comparar
              </button>
            )}

            {selectedScenario && (
              <button
                type="button"
                className="hz-btn"
                onClick={() => {
                  patchParams(selectedScenario.params);
                  setActiveSpace('radioenlace');
                }}
              >
                <Upload size={12} />
                Cargar en simulador
              </button>
            )}
          </div>

          {runResult && <FourStatesBar states={runResult.estados_operativos} />}

          {runResult && (
            <div style={{ padding: '6px 10px', fontSize: 12, color: '#334155', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
              <strong>{runResult.scenario_id} · {runResult.nombre}:</strong> {runResult.descripcion}{' '}
              <span className="tabular" style={{ color: '#0d2b45' }}>
                (ID: {runResult.experiment_id} · {runResult.trazabilidad.core_version})
              </span>
            </div>
          )}

          <div style={{ flex: 1, minHeight: 220 }}>
            <PlotFrame
              title={runResult ? `Respuesta del escenario ${runResult.scenario_id} (${runResult.modelo})` : 'Escenario experimental'}
              filename={`HORIZON_${runResult?.scenario_id ?? 'escenario'}`}
            >
              <ScientificPlot data={singlePlot.data} layout={singlePlot.layout} />
            </PlotFrame>
          </div>

          {runResult && (
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0', background: '#ffffff' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>Mₘᵢₙ [dB]</th>
                    <th>Mₘₐₓ [dB]</th>
                    <th>M medio [dB]</th>
                    <th>Bloqueo geom. [s]</th>
                    <th>Bajo 0 dB [s]</th>
                    <th>Disp. sim. [%]</th>
                    <th>p req. / apl. [dB]</th>
                    <th>Saturación</th>
                    <th>Objetivo mᵣ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{fmt(runResult.metricas.M_min_dB, 3)}</td>
                    <td>{fmt(runResult.metricas.M_max_dB, 2)}</td>
                    <td>{fmt(runResult.metricas.M_mean_dB, 2)}</td>
                    <td>{fmt(runResult.metricas.duracion_bloqueo_geom_s, 3)}</td>
                    <td>{fmt(runResult.metricas.duracion_bajo_umbral_s, 3)}</td>
                    <td>{fmt(runResult.metricas.disponibilidad_simulada_pct, 1)}</td>
                    <td>
                      {runResult.metricas.p_aplicada_dB !== null
                        ? `${fmt(runResult.metricas.p_req_dB, 2)} / ${fmt(runResult.metricas.p_aplicada_dB, 2)}`
                        : 'No aplica'}
                    </td>
                    <td>
                      {runResult.metricas.saturado === null
                        ? 'No aplica'
                        : runResult.metricas.saturado
                          ? 'Saturado'
                          : 'No saturado'}
                    </td>
                    <td>{runResult.metricas.cumple_objetivo ? 'Cumple' : 'No cumple'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'comparador' && (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          <div className="hz-metrics-bar" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, fontWeight: 600 }}>Escenarios (máx. 4):</span>
            {scenarios.map((sc) => (
              <label key={sc.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={compareIds.includes(sc.id)}
                  onChange={() => toggleCompareId(sc.id)}
                />
                {sc.id}
              </label>
            ))}
            <button type="button" className="hz-btn hz-btn-primary" disabled={busy || compareIds.length === 0} onClick={() => void runComparison(compareIds)}>
              Comparar selección
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8, minHeight: 230, flex: 1, padding: 6 }}>
            <PlotFrame title="Curvas temporales superpuestas M(t)" filename="HORIZON_comparador_curvas">
              <ScientificPlot data={comparePlots.curves} layout={comparePlots.curvesLayout} />
            </PlotFrame>
            <PlotFrame title="Comparación de margen mínimo Mₘᵢₙ" filename="HORIZON_comparador_margen">
              <ScientificPlot data={comparePlots.bars} layout={comparePlots.barsLayout} />
            </PlotFrame>
          </div>

          {compareData && (
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>Escenario</th>
                    <th>Modelo</th>
                    <th>b [m]</th>
                    <th>Mₘᵢₙ [dB]</th>
                    <th>Bajo 0 dB [s]</th>
                    <th>Disp. [%]</th>
                    <th>p apl. [dB]</th>
                    <th>Saturación</th>
                    <th>Recomendación técnica</th>
                  </tr>
                </thead>
                <tbody>
                  {compareData.tabla.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.id}</strong> · {row.nombre}</td>
                      <td>{row.modelo}</td>
                      <td>{fmt(row.b_m, 3)}</td>
                      <td>{fmt(row.M_min_dB, 2)}</td>
                      <td>{fmt(row.duracion_bajo_umbral_s, 3)}</td>
                      <td>{fmt(row.disponibilidad_simulada_pct, 1)}</td>
                      <td>{row.p_aplicada_dB !== null ? fmt(row.p_aplicada_dB, 2) : 'No aplica'}</td>
                      <td>{row.saturado === null ? 'No aplica' : row.saturado ? 'Sí' : 'No'}</td>
                      <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{row.recomendacion_tecnica}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'interpretacion' && runResult && (
        <div style={{ flex: 1, overflow: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`hz-btn ${interpMode === 'exposicion' ? 'hz-btn-primary' : ''}`}
              onClick={() => setInterpMode('exposicion')}
            >
              Modo exposición
            </button>
            <button
              type="button"
              className={`hz-btn ${interpMode === 'investigacion' ? 'hz-btn-primary' : ''}`}
              onClick={() => setInterpMode('investigacion')}
            >
              Modo investigación
            </button>
          </div>

          <FourStatesBar states={runResult.estados_operativos} />

          {interpMode === 'exposicion' ? (
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 6, padding: 12, fontSize: 13, lineHeight: 1.55 }}>
              <h4 style={{ margin: '0 0 8px', color: '#0d2b45' }}>{runResult.interpretacion.modo_exposicion.titulo}</h4>
              <p style={{ margin: '0 0 8px' }}>{runResult.interpretacion.modo_exposicion.resumen}</p>
              <p style={{ margin: '0 0 8px', color: '#334155' }}>
                <strong>Relación del despeje nominal con la línea de vista:</strong>{' '}
                {runResult.interpretacion.modo_exposicion.relacion_despeje_los}
              </p>
              <p style={{ margin: '0 0 8px', color: '#065f46' }}>
                <strong>Recomendación técnica:</strong> {runResult.recomendacion_tecnica}
              </p>
              <div style={{ fontSize: 11.5, color: '#64748b', borderTop: '1px solid #e2e8f0', paddingTop: 6 }}>
                {runResult.interpretacion.modo_exposicion.aviso_simulacion}
              </div>
            </div>
          ) : (
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 6, padding: 12, fontSize: 12.5, lineHeight: 1.5 }}>
              <h4 style={{ margin: '0 0 8px', color: '#0d2b45' }}>{runResult.interpretacion.modo_investigacion.titulo}</h4>
              <p style={{ margin: '0 0 10px' }}>{runResult.interpretacion.modo_investigacion.resumen}</p>
              <div style={{ marginBottom: 8 }}>
                <strong>Ecuaciones del modelo:</strong>
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  {runResult.interpretacion.modo_investigacion.ecuaciones.map((eq) => (
                    <li key={eq}><code>{eq}</code></li>
                  ))}
                </ul>
              </div>
              <details open style={{ marginBottom: 6 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Supuestos físicos y matemáticos</summary>
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  {runResult.interpretacion.modo_investigacion.supuestos.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </details>
              <details open>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Limitaciones declaradas</summary>
                <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                  {runResult.interpretacion.modo_investigacion.limitaciones.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
