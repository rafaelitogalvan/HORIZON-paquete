import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Data } from 'plotly.js-dist-min';
import { Copy, Download, Edit3, GitCompare, Save, Trash2, Upload } from 'lucide-react';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import {
  deleteExperiment,
  duplicateExperiment,
  exportExperimentsJson,
  importExperimentsJson,
  listExperiments,
  renameExperiment,
  saveExperiment,
  type SavedExperiment,
} from '../lib/experimentDb';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

const COLORS = [MATLAB_COLORS.navy, MATLAB_COLORS.orange, MATLAB_COLORS.green, MATLAB_COLORS.purple];

export const ExperimentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { params, lens, simData, activeExperimentId, activeExperimentName, syncAllFromParams } = useHorizonStore();
  const [experiments, setExperiments] = useState<SavedExperiment[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reload = async () => {
    const rows = await listExperiments();
    setExperiments(rows);
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => rows.some((r) => r.id === id));
      return valid.length ? valid : rows.slice(0, 2).map((r) => r.id);
    });
  };

  useEffect(() => {
    void reload();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleSaveCurrent = async () => {
    if (!simData) return;
    const src =
      lens === 'smooth'
        ? simData.v0_lenses.smooth
        : lens === 'linear'
          ? simData.v0_lenses.linear
          : simData.v0_lenses.piecewise;
    const exp: SavedExperiment = {
      id: `EXP-${Date.now().toString(36).toUpperCase()}`,
      nombre: `${activeExperimentName} (b = ${fmt(params.b, 3)} m)`,
      modelo: `v0 (${lens}) + v1 APC`,
      lens,
      metodo_numerico: simData.solver,
      core_version: 'HORIZON-Core v1.1.0',
      fecha_utc: new Date().toISOString(),
      params: { ...params },
      metricas: {
        M_min_v0_dB: src.M_min,
        M_steady_v1_dB: simData.v1.M_steady_min,
        p_final_dB: simData.v1.p_final,
        outage_v0_pct: src.outage_pct,
        blocked_pct: simData.v0_lenses.piecewise.blockage_pct,
        F1_mid_m: simData.link_profile.F1_mid_m,
        period_v1: simData.v1.period,
      },
      series: { t: src.t, h: src.h, M: src.M },
    };
    await saveExperiment(exp);
    await reload();
    flash('Experimento guardado localmente en IndexedDB.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const n = await importExperimentsJson(await file.text());
      await reload();
      flash(`Importados ${n} experimento(s).`);
    } catch {
      flash('Archivo JSON inválido.');
    }
    e.target.value = '';
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compared = useMemo(
    () => experiments.filter((e) => selectedIds.includes(e.id)),
    [experiments, selectedIds]
  );

  const overlayPlot = useMemo(() => {
    const traces: Data[] = compared.map((exp, idx) => ({
      x: exp.series.t,
      y: exp.series.M,
      name: exp.nombre,
      mode: 'lines',
      line: { color: COLORS[idx % COLORS.length], width: 2 },
    }));
    if (traces.length > 0) {
      traces.push({
        x: [0, Math.max(...compared.map((e) => e.params.T))],
        y: [0, 0],
        name: 'Umbral 0 dB',
        mode: 'lines',
        line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.2 },
      });
    }
    return {
      data: traces,
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
    };
  }, [compared]);

  return (
    <div className="hz-page-scroll hz-experiments-page">
      <div className="hz-panel-toolbar" style={{ borderRadius: 4, border: '1px solid var(--hz-chrome-border)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <strong>Repositorio local de experimentos (IndexedDB · {experiments.length})</strong>
          {notice && <span style={{ color: '#28c889', fontWeight: 600 }}>{notice}</span>}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="hz-btn hz-btn-primary" disabled={!simData} onClick={() => void handleSaveCurrent()}>
            <Save size={13} />
            Guardar corrida actual
          </button>
          <button
            type="button"
            className="hz-btn"
            disabled={experiments.length === 0}
            onClick={() => {
              const blob = new Blob([exportExperimentsJson(experiments)], { type: 'application/json;charset=utf-8' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'HORIZON_experimentos.json';
              a.click();
            }}
          >
            <Download size={13} />
            Exportar JSON
          </button>
          <button type="button" className="hz-btn" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} />
            Importar JSON
          </button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => void handleImport(e)} />
        </div>
      </div>

      <div className="hz-grid-2 hz-experiments-workspace">
        <div className="hz-card">
          <div className="hz-card-header">
            <span>Corridas almacenadas (marque hasta 4 para superponer)</span>
            <span className="tabular">{experiments.length} registro(s)</span>
          </div>
          <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column' }}>
          {experiments.length === 0 ? (
            <div className="hz-experiments-empty">
              <strong>No hay experimentos guardados aún.</strong>
              <p>Guarde la corrida calculada para conservar parámetros, métricas y la serie M(t) en IndexedDB local y superponer curvas.</p>
              {simData && (
                <div className="tabular" style={{ fontSize: 11.5, color: '#0d2b45', background: '#e1effa', padding: '5px 8px', borderRadius: 3, width: '100%' }}>
                  Sesión activa: b = {fmt(params.b, 3)} m · Mₘᵢₙ v0 = {fmt(simData.v0_lenses.piecewise.M_min, 2)} dB · p* = {fmt(simData.v1.p_final, 2)} dB
                </div>
              )}
              <button type="button" className="hz-btn hz-btn-primary" disabled={!simData} onClick={() => void handleSaveCurrent()}>
                <Save size={13} /> Guardar corrida actual
              </button>
            </div>
          ) : (
            <div className="hz-table-wrap">
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th style={{ width: 28 }}>Comp.</th>
                    <th>Nombre</th>
                    <th>Estado</th>
                    <th>b [m]</th>
                    <th>Mₘᵢₙ v0</th>
                    <th>p apl.</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {experiments.map((exp) => {
                    const mMin = exp.metricas.M_min_v0_dB;
                    const badgeClass = mMin < 0 ? 'hz-badge-crit' : mMin < 3 ? 'hz-badge-warn' : 'hz-badge-ok';
                    const badgeLabel = mMin < 0 ? 'Obstruido' : mMin < 3 ? 'Crítico' : 'Libre';
                    return (
                    <tr key={exp.id} style={{ background: activeExperimentId === exp.id ? 'var(--hz-bg-active)' : undefined }}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(exp.id)}
                          onChange={() => toggleSelect(exp.id)}
                        />
                      </td>
                      <td>
                        {editingId === exp.id ? (
                          <input
                            type="text"
                            value={editingName}
                            autoFocus
                            style={{ width: '100%', fontSize: 11.5, padding: '2px 4px', border: '1px solid var(--accent-primary)', borderRadius: 3 }}
                            onChange={(e) => setEditingName(e.target.value)}
                            onBlur={() => {
                              void renameExperiment(exp.id, editingName).then(reload);
                              setEditingId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                void renameExperiment(exp.id, editingName).then(reload);
                                setEditingId(null);
                              }
                            }}
                          />
                        ) : (
                          <strong>{exp.nombre}</strong>
                        )}
                      </td>
                      <td><span className={`hz-badge ${badgeClass}`}>{badgeLabel}</span></td>
                      <td>{fmt(exp.params.b, 3)}</td>
                      <td>{fmt(exp.metricas.M_min_v0_dB, 2)} dB</td>
                      <td>{fmt(exp.metricas.p_final_dB, 2)} dB</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="hz-btn"
                            style={{ height: 22, padding: '0 7px', fontSize: 11 }}
                            onClick={() => {
                              syncAllFromParams(exp.params, { id: exp.id, name: exp.nombre });
                              navigate('/respuesta-temporal');
                            }}
                          >
                            Cargar
                          </button>
                          <button
                            type="button"
                            className="hz-btn hz-btn-icon"
                            style={{ height: 22, width: 22 }}
                            title="Renombrar"
                            onClick={() => {
                              setEditingId(exp.id);
                              setEditingName(exp.nombre);
                            }}
                          >
                            <Edit3 size={11} />
                          </button>
                          <button
                            type="button"
                            className="hz-btn hz-btn-icon"
                            style={{ height: 22, width: 22 }}
                            title="Duplicar"
                            onClick={() => void duplicateExperiment(exp.id).then(reload)}
                          >
                            <Copy size={11} />
                          </button>
                          <button
                            type="button"
                            className="hz-btn hz-btn-icon"
                            style={{ height: 22, width: 22 }}
                            title="Eliminar"
                            onClick={() => void deleteExperiment(exp.id).then(reload)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>

        <div className="hz-card" style={{ minHeight: 420 }}>
          <PlotFrame
            title={`Superposición comparativa (${compared.length} seleccionadas)`}
            filename="HORIZON_experimentos_superpuestos"
          >
            {compared.length > 0 ? (
              <ScientificPlot data={overlayPlot.data} layout={overlayPlot.layout} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#64748b', gap: 6 }}>
                <GitCompare size={16} />
                <span>Seleccione uno o más experimentos para superponer sus curvas M(t).</span>
              </div>
            )}
          </PlotFrame>
        </div>
      </div>
    </div>
  );
};
