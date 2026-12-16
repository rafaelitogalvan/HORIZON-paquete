import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import {
  Copy,
  Download,
  Edit3,
  GitCompare,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
import { ScientificPlot } from './ScientificPlot';

const OVERLAY_COLORS = [MATLAB_COLORS.navy, MATLAB_COLORS.orange, MATLAB_COLORS.green, MATLAB_COLORS.purple];

export const ExperimentExplorer: React.FC = () => {
  const {
    params,
    lens,
    simData,
    activeExperimentId,
    activeExperimentName,
    syncAllFromParams,
    toggleExplorer,
  } = useHorizonStore();

  const [experiments, setExperiments] = useState<SavedExperiment[]>([]);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reload = async () => {
    const rows = await listExperiments();
    setExperiments(rows);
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
    const seriesSrc =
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
        M_min_v0_dB: seriesSrc.M_min,
        M_steady_v1_dB: simData.v1.M_steady_min,
        p_final_dB: simData.v1.p_final,
        outage_v0_pct: seriesSrc.outage_pct,
        blocked_pct: simData.v0_lenses.piecewise.blockage_pct,
        F1_mid_m: simData.link_profile.F1_mid_m,
        period_v1: simData.v1.period,
      },
      series: {
        t: seriesSrc.t,
        h: seriesSrc.h,
        M: seriesSrc.M,
      },
    };
    await saveExperiment(exp);
    await reload();
    flash('Experimento guardado en IndexedDB.');
  };

  const handleRenameSubmit = async (id: string) => {
    await renameExperiment(id, editingName);
    setEditingId(null);
    await reload();
  };

  const handleDuplicate = async (id: string) => {
    await duplicateExperiment(id);
    await reload();
    flash('Experimento duplicado.');
  };

  const handleDelete = async (id: string) => {
    await deleteExperiment(id);
    setSelectedForCompare((prev) => prev.filter((x) => x !== id));
    await reload();
  };

  const handleExportAll = () => {
    const json = exportExperimentsJson(experiments);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'HORIZON_experimentos.json';
    a.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await importExperimentsJson(text);
      await reload();
      flash(`Importados ${count} experimento(s).`);
    } catch {
      flash('Archivo JSON inválido.');
    }
    e.target.value = '';
  };

  const toggleSelectCompare = (id: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedItems = useMemo(
    () => experiments.filter((e) => selectedForCompare.includes(e.id)),
    [experiments, selectedForCompare]
  );

  const overlayPlot = useMemo(() => {
    const traces: Data[] = comparedItems.map((exp, idx) => ({
      x: exp.series.t,
      y: exp.series.M,
      name: exp.nombre,
      mode: 'lines',
      line: { color: OVERLAY_COLORS[idx % OVERLAY_COLORS.length], width: 2 },
    }));
    if (traces.length > 0) {
      traces.push({
        x: [0, Math.max(...comparedItems.map((e) => e.params.T))],
        y: [0, 0],
        name: 'Umbral 0 dB',
        mode: 'lines',
        line: { color: MATLAB_COLORS.crimson, width: 1.1, dash: 'dot' },
      });
    }
    return {
      data: traces,
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
    };
  }, [comparedItems]);

  return (
    <>
      <aside
        aria-label="Explorador de experimentos"
        style={{
          width: 280,
          minWidth: 260,
          borderRight: '1px solid #cbd5e1',
          background: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 10px',
            borderBottom: '1px solid #e2e8f0',
            background: '#ffffff',
          }}
        >
          <strong style={{ fontSize: 12.5, color: '#0d2b45' }}>Experimentos ({experiments.length})</strong>
          <button type="button" className="hz-btn hz-btn-icon" onClick={toggleExplorer} title="Ocultar explorador">
            <X size={13} />
          </button>
        </div>

        <div style={{ padding: 8, display: 'flex', flexWrap: 'wrap', gap: 5, borderBottom: '1px solid #e2e8f0' }}>
          <button
            type="button"
            className="hz-btn hz-btn-primary"
            disabled={!simData}
            onClick={() => void handleSaveCurrent()}
            title="Guardar configuración y resultados actuales"
          >
            <Save size={12} />
            Guardar actual
          </button>
          <button
            type="button"
            className="hz-btn"
            disabled={comparedItems.length < 2}
            onClick={() => setShowCompareModal(true)}
            title="Superponer curvas de los experimentos marcados"
          >
            <GitCompare size={12} />
            Superponer ({comparedItems.length})
          </button>
          <button type="button" className="hz-btn" onClick={handleExportAll} disabled={experiments.length === 0} title="Exportar todos en JSON">
            <Download size={12} />
          </button>
          <button type="button" className="hz-btn" onClick={() => fileInputRef.current?.click()} title="Importar experimentos JSON">
            <Upload size={12} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => void handleImportFile(e)}
          />
        </div>

        {notice && (
          <div style={{ padding: '4px 10px', fontSize: 11, background: '#ecfdf5', color: '#065f46', borderBottom: '1px solid #a7f3d0' }}>
            {notice}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {experiments.length === 0 ? (
            <div style={{ fontSize: 11.5, color: '#64748b', padding: 8, lineHeight: 1.5 }}>
              Aún no hay experimentos guardados. Pulse <strong>Guardar actual</strong> para almacenar parámetros, métricas y curvas localmente en IndexedDB.
            </div>
          ) : (
            experiments.map((exp) => {
              const isActive = activeExperimentId === exp.id;
              const isChecked = selectedForCompare.includes(exp.id);
              return (
                <div
                  key={exp.id}
                  style={{
                    background: '#ffffff',
                    border: `1px solid ${isActive ? '#0d2b45' : '#e2e8f0'}`,
                    borderRadius: 5,
                    padding: 8,
                    fontSize: 11.5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelectCompare(exp.id)}
                      aria-label={`Seleccionar ${exp.nombre} para comparar`}
                    />
                    {editingId === exp.id ? (
                      <input
                        type="text"
                        value={editingName}
                        autoFocus
                        style={{ flex: 1, fontSize: 11.5, padding: '1px 4px', border: '1px solid #0d2b45', borderRadius: 3 }}
                        onChange={(e) => setEditingName(e.target.value)}
                        onBlur={() => void handleRenameSubmit(exp.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleRenameSubmit(exp.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                      />
                    ) : (
                      <span
                        style={{ flex: 1, fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        title={exp.nombre}
                      >
                        {exp.nombre}
                      </span>
                    )}
                  </div>

                  <div className="tabular" style={{ color: '#475569', fontSize: 10.8, marginBottom: 5 }}>
                    b = {fmt(exp.params.b, 3)} m · Mₘᵢₙ v0 = {fmt(exp.metricas.M_min_v0_dB, 2)} dB · p = {fmt(exp.metricas.p_final_dB, 2)} dB
                  </div>

                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="hz-btn"
                      style={{ height: 22, padding: '0 6px', fontSize: 10.5 }}
                      onClick={() => syncAllFromParams(exp.params, { id: exp.id, name: exp.nombre })}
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
                      onClick={() => void handleDuplicate(exp.id)}
                    >
                      <Copy size={11} />
                    </button>
                    <button
                      type="button"
                      className="hz-btn hz-btn-icon"
                      style={{ height: 22, width: 22 }}
                      title="Eliminar"
                      onClick={() => void handleDelete(exp.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {showCompareModal && comparedItems.length >= 2 && (
        <div
          role="dialog"
          aria-label="Comparación de experimentos guardados"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              width: 'min(960px, 94vw)',
              height: 'min(640px, 88vh)',
              background: '#ffffff',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid #e2e8f0' }}>
              <strong style={{ fontSize: 13, color: '#0d2b45' }}>Superposición de experimentos guardados</strong>
              <button type="button" className="hz-btn hz-btn-icon" onClick={() => setShowCompareModal(false)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 240, padding: 8 }}>
              <ScientificPlot data={overlayPlot.data} layout={overlayPlot.layout} />
            </div>
            <div style={{ padding: '8px 12px', borderTop: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th>Experimento</th>
                    <th>b [m]</th>
                    <th>a [m]</th>
                    <th>pₘₐₓ [dB]</th>
                    <th>Mₘᵢₙ v0 [dB]</th>
                    <th>M v1 [dB]</th>
                    <th>p apl. [dB]</th>
                    <th>Período APC</th>
                  </tr>
                </thead>
                <tbody>
                  {comparedItems.map((e) => (
                    <tr key={e.id}>
                      <td>{e.nombre}</td>
                      <td>{fmt(e.params.b, 3)}</td>
                      <td>{fmt(e.params.a, 2)}</td>
                      <td>{fmt(e.params.p_max, 1)}</td>
                      <td>{fmt(e.metricas.M_min_v0_dB, 2)}</td>
                      <td>{fmt(e.metricas.M_steady_v1_dB, 2)}</td>
                      <td>{fmt(e.metricas.p_final_dB, 2)}</td>
                      <td>P{e.metricas.period_v1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
