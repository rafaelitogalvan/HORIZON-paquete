import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Data } from 'plotly.js-dist-min';
import { Download, FileText, GitCompare, Play, Save, Upload } from 'lucide-react';
import { FourStatesBar } from '../components/FourStatesBar';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { saveExperiment } from '../lib/experimentDb';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { serializeParams, useHorizonStore } from '../store/useHorizonStore';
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
    duracion_bajo_umbral_orbita_s?: number;
    disponibilidad_simulada_pct: number;
    disponibilidad_orbita_pct?: number;
    p_req_dB: number | null;
    p_aplicada_dB: number | null;
    p_tail_min_dB?: number | null;
    p_tail_max_dB?: number | null;
    amp_osc_dB?: number | null;
    regimen_orbita?: string;
    saturado: boolean | null;
    cumple_objetivo: boolean;
    b_critico_v0_m: number;
    F1_max_m: number;
  };
  estados_operativos: FourOperationalStates;
  series: { t: number[]; M: number[]; M_upper?: number[] | null; h: number[] };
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
  const navigate = useNavigate();
  const { params, paramsSignature, syncAllFromParams } = useHorizonStore();
  const [subTab, setSubTab] = useState<'escenarios' | 'comparador'>('escenarios');
  const [scenarios, setScenarios] = useState<ScenarioDef[]>([]);
  const [selectedId, setSelectedId] = useState<string>('ESC-04');
  const [modelOverride, setModelOverride] = useState<string>('v0');
  const [runResult, setRunResult] = useState<LabRunResult | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(['ESC-01', 'ESC-03', 'ESC-04', 'ESC-08']);
  const [compareData, setCompareData] = useState<ComparePayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const runCounterRef = useRef(0);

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
    const rid = ++runCounterRef.current;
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
            nombre: 'Configuración global activa',
            descripcion: 'Ejecución directa con la configuración actual del panel de parámetros.',
            modelo,
            params,
          };
      const resp = await fetch('/api/lab/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (resp.ok && rid === runCounterRef.current) {
        setRunResult(await resp.json());
      }
    } finally {
      if (rid === runCounterRef.current) setBusy(false);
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

  const handleSaveToIndexedDb = async () => {
    if (!runResult) return;
    await saveExperiment({
      id: runResult.experiment_id,
      nombre: `${runResult.scenario_id} · ${runResult.nombre}`,
      modelo: runResult.modelo,
      lens: 'piecewise',
      metodo_numerico: runResult.trazabilidad.metodo_calculo,
      core_version: runResult.trazabilidad.core_version,
      fecha_utc: runResult.trazabilidad.fecha_utc,
      params: { ...runResult.params },
      metricas: {
        M_min_v0_dB: runResult.metricas.M_min_dB,
        M_steady_v1_dB: runResult.metricas.M_min_dB,
        p_final_dB: runResult.metricas.p_aplicada_dB ?? 0,
        outage_v0_pct: 100 - runResult.metricas.disponibilidad_simulada_pct,
        blocked_pct: (100 * runResult.metricas.duracion_bloqueo_geom_s) / Math.max(runResult.params.T, 1e-6),
        F1_mid_m: runResult.metricas.F1_max_m,
        period_v1: runResult.estados_operativos.D_estabilidad.periodo ?? 1,
      },
      series: {
        t: runResult.series.t,
        h: runResult.series.h,
        M: runResult.series.M,
      },
    });
    setSavedMsg('Guardado en Experimentos.');
    setTimeout(() => setSavedMsg(null), 2200);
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

  const isSyncedWithGlobal = useMemo(() => {
    if (!runResult) return true;
    return serializeParams(runResult.params) === paramsSignature;
  }, [runResult, paramsSignature]);

  const singlePlot = useMemo(() => {
    if (!runResult) return { data: [] as Data[], layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]') };
    const t = runResult.series.t;
    const traces: Data[] = [
      {
        x: t,
        y: runResult.series.M,
        name: runResult.series.M_upper
          ? `${runResult.scenario_id} · rama inferior (peor caso)`
          : `${runResult.scenario_id} (${runResult.modelo})`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.navy, width: 2 },
      },
    ];
    if (runResult.series.M_upper) {
      traces.push({
        x: t,
        y: runResult.series.M_upper,
        name: `${runResult.scenario_id} · rama superior (período 2)`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.orange, width: 1.6, dash: 'dash' },
      });
    }
    traces.push({
      x: [t[0] ?? 0, t[t.length - 1] ?? 4],
      y: [0, 0],
      name: 'Umbral servicio (0 dB)',
      mode: 'lines',
      line: { color: MATLAB_COLORS.crimson, width: 1.2, dash: 'dot' },
    });
    return {
      data: traces,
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
        </div>

        <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
          {savedMsg && <span style={{ fontSize: 11, color: '#065f46', fontWeight: 600 }}>{savedMsg}</span>}
          <button
            type="button"
            className="hz-btn"
            disabled={!runResult}
            onClick={() => void handleSaveToIndexedDb()}
            title="Guardar escenario ejecutado en el Explorador de experimentos"
          >
            <Save size={12} />
            Guardar
          </button>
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
              <option value="PERSONALIZADO">Personalizado (configuración global activa)</option>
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
                  syncAllFromParams(selectedScenario.params, {
                    id: selectedScenario.id,
                    name: `${selectedScenario.id} · ${selectedScenario.nombre}`,
                  });
                  navigate('/respuesta-temporal');
                }}
              >
                <Upload size={12} />
                Cargar en simulador
              </button>
            )}
          </div>

          {/* Indicador explícito de fuente de verdad: escenario aislado vs configuración global */}
          {runResult && (
            <div
              className="tabular"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '5px 10px',
                fontSize: 11.5,
                background: isSyncedWithGlobal ? '#ecfdf5' : '#fffbeb',
                borderBottom: `1px solid ${isSyncedWithGlobal ? '#a7f3d0' : '#fde68a'}`,
                color: isSyncedWithGlobal ? '#065f46' : '#92400e',
              }}
            >
              <span>
                {isSyncedWithGlobal ? (
                  <>
                    <strong>Sincronizado con la configuración global:</strong> {runResult.scenario_id} (b = {fmt(runResult.params.b, 3)} m, pₘₐₓ = {fmt(runResult.params.p_max, 1)} dB)
                  </>
                ) : (
                  <>
                    <strong>Vista previa aislada ({runResult.scenario_id}):</strong> b = {fmt(runResult.params.b, 3)} m, pₘₐₓ = {fmt(runResult.params.p_max, 1)} dB · Panel global activo: b = {fmt(params.b, 3)} m, pₘₐₓ = {fmt(params.p_max, 1)} dB
                  </>
                )}
              </span>
              {!isSyncedWithGlobal && (
                <button
                  type="button"
                  className="hz-btn"
                  style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                  onClick={() =>
                    syncAllFromParams(runResult.params, {
                      id: runResult.scenario_id,
                      name: `${runResult.scenario_id} · ${runResult.nombre}`,
                    })
                  }
                >
                  Sincronizar panel global
                </button>
              )}
            </div>
          )}

          {runResult && <FourStatesBar states={runResult.estados_operativos} />}

          {runResult && (
            <div style={{ padding: '6px 10px', fontSize: 12, color: '#334155', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
              <strong>{runResult.scenario_id} · {runResult.nombre}:</strong> {runResult.descripcion}{' '}
              <span className="tabular" style={{ color: '#0d2b45' }}>
                (ID: {runResult.experiment_id} · {runResult.metricas.regimen_orbita ?? runResult.trazabilidad.core_version})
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
            <div style={{ padding: '6px 10px', borderTop: '1px solid #e2e8f0', background: '#ffffff', overflowX: 'auto' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>Mₘᵢₙ peor caso [dB]</th>
                    <th>Mₘₐₓ [dB]</th>
                    <th>M medio [dB]</th>
                    <th>Bloqueo geom. [s]</th>
                    <th>Bajo 0 dB [s]</th>
                    <th>Disp. sim. [%]</th>
                    <th>p req. / apl. [dB]</th>
                    <th>Rango cola p [dB]</th>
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
                      {runResult.metricas.p_tail_min_dB != null && runResult.metricas.p_tail_max_dB != null
                        ? `${fmt(runResult.metricas.p_tail_min_dB, 2)} – ${fmt(runResult.metricas.p_tail_max_dB, 2)}`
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
    </div>
  );
};
