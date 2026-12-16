import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Play, Sliders } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';

interface RepMetric {
  rep: number;
  grupo: string;
  datafile_id: number;
  centro_s: number;
  rmse_dB: number;
  mae_dB: number;
  max_err_dB: number;
  profundidad_obs_dB: number;
  profundidad_pred_dB: number;
  duracion_obs_s: number;
  duracion_pred_s: number;
  segundo_minimo: { t_s: number; profundidad_dB: number } | null;
}

interface ExperimentalPayload {
  available: boolean;
  estado?: string;
  doi?: string;
  license?: string;
  model_id: string;
  params: Record<string, number>;
  rep_selected: number;
  t: number[];
  y_obs: number[];
  y_sm41: number[];
  y_pred: number[];
  residuals: number[];
  scatter_obs: number[];
  scatter_pred: number[];
  metrics_by_rep: RepMetric[];
  aggregates: {
    rmse_calibracion_dB: number;
    rmse_prueba_dB: number;
    nota_canva: string;
  };
  sensitivity: { param: string; base: number; rmse_menos_20: number; rmse_mas_20: number; delta_rmse_dB: number }[];
  calibrated_params?: Record<string, number>;
}

interface CompareModelsPayload {
  available: boolean;
  rep_selected: number;
  t: number[];
  y_obs: number[];
  y_sm41: number[];
  y_pred_gauss: number[];
  y_pred_horizon: number[];
  aggregates: {
    gauss_cal_rmse_dB: number;
    gauss_test_rmse_dB: number;
    horizon_cal_rmse_dB: number;
    horizon_test_rmse_dB: number;
    rep4_gauss_rmse_dB: number;
    rep5_gauss_rmse_dB: number;
    nota: string;
  };
  comparativa_reps: {
    rep: number;
    grupo: string;
    gauss_rmse_dB: number;
    horizon_rmse_dB: number;
    delta_rmse_dB: number;
  }[];
}

const DEFAULT_MODEL_PARAMS: Record<string, Record<string, number>> = {
  gaussiano: { A: 9.33338, sigma: 0.226088 },
  filtro_horizon: { DeltaL: 14.0, tau: 0.18, D: 0.45 },
};

export const ExperimentalContrastPanel: React.FC = () => {
  const [modelId, setModelId] = useState<'gaussiano' | 'filtro_horizon'>('gaussiano');
  const [repIndex, setRepIndex] = useState<number>(4);
  const [expParams, setExpParams] = useState<Record<string, number>>(DEFAULT_MODEL_PARAMS.gaussiano);
  const [chartView, setChartView] = useState<'temporal' | 'scatter' | 'cal_test' | 'compare_models'>('temporal');
  const [payload, setPayload] = useState<ExperimentalPayload | null>(null);
  const [comparePayload, setComparePayload] = useState<CompareModelsPayload | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchEval = useCallback(
    async (mid: string, rep: number, p: Record<string, number>) => {
      setBusy(true);
      try {
        const res = await fetch('/api/experimental', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model_id: mid, rep_index: rep, params: p }),
        });
        const data: ExperimentalPayload = await res.json();
        setPayload(data);
      } finally {
        setBusy(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchEval(modelId, repIndex, expParams);
  }, [modelId, repIndex, expParams, fetchEval]);

  const fetchComparison = useCallback(async (rep: number) => {
    setBusy(true);
    try {
      const res = await fetch('/api/experimental/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rep_index: rep }),
      });
      if (res.ok) {
        setComparePayload(await res.json());
      }
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (chartView === 'compare_models') {
      void fetchComparison(repIndex);
    }
  }, [chartView, repIndex, fetchComparison]);

  const handleModelSwitch = (nextModel: 'gaussiano' | 'filtro_horizon') => {
    setModelId(nextModel);
    setExpParams({ ...DEFAULT_MODEL_PARAMS[nextModel] });
  };

  const handleCalibrate = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/experimental/calibrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: modelId }),
      });
      const data: ExperimentalPayload = await res.json();
      if (data.calibrated_params) {
        setExpParams(data.calibrated_params);
      }
      setPayload(data);
    } finally {
      setBusy(false);
    }
  };

  const { data, layout, plotTitle } = useMemo(() => {
    if (!payload?.available) {
      return { data: [] as Data[], layout: matlabLayout('Tiempo [s]', 'Cambio [dB]'), plotTitle: 'Contraste experimental — 26 GHz' };
    }

    if (chartView === 'compare_models' && comparePayload?.available) {
      return {
        plotTitle: `Gaussiano frente a Filtro HORIZON (Repetición ${comparePayload.rep_selected} · partición idéntica 1–3 / 4–5)`,
        data: [
          { x: comparePayload.t, y: comparePayload.y_obs, name: 'Medición 26 GHz [dB]', mode: 'lines', line: { color: '#cbd5e1', width: 1 } },
          { x: comparePayload.t, y: comparePayload.y_sm41, name: 'Media móvil (41)', mode: 'lines', line: { color: MATLAB_COLORS.slate, width: 1.4 } },
          { x: comparePayload.t, y: comparePayload.y_pred_gauss, name: 'Modelo gaussiano (cal. 1–3)', mode: 'lines', line: { color: MATLAB_COLORS.orange, width: 1.8, dash: 'dash' } },
          { x: comparePayload.t, y: comparePayload.y_pred_horizon, name: 'Filtro HORIZON (cal. 1–3)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        ] as Data[],
        layout: matlabLayout('Tiempo t [s]', 'Potencia relativa [dB]'),
      };
    }

    if (chartView === 'scatter') {
      const minV = Math.min(...payload.scatter_obs, ...payload.scatter_pred);
      const maxV = Math.max(...payload.scatter_obs, ...payload.scatter_pred);
      return {
        plotTitle: `Observado frente a predicho (Repetición ${payload.rep_selected})`,
        data: [
          {
            x: payload.scatter_pred,
            y: payload.scatter_obs,
            mode: 'markers',
            name: 'Muestras (diezmadas 1:4)',
            marker: { size: 4, color: MATLAB_COLORS.blue, opacity: 0.55 },
          },
          {
            x: [minV, maxV],
            y: [minV, maxV],
            mode: 'lines',
            name: 'Identidad y = x',
            line: { color: MATLAB_COLORS.crimson, width: 1.5, dash: 'dash' },
          },
        ] as Data[],
        layout: matlabLayout('Cambio relativo predicho [dB]', 'Cambio relativo observado [dB]', undefined, { hovermode: 'closest' }),
      };
    }

    if (chartView === 'cal_test') {
      const reps = payload.metrics_by_rep;
      const sens = payload.sensitivity;
      return {
        plotTitle: 'Desempeño por repetición (calibración 1–3 frente a prueba 4–5) y sensibilidad (±20 %)',
        data: [
          {
            type: 'bar',
            x: reps.map((r) => `Rep ${r.rep} (${r.grupo === 'Calibración' ? 'Cal.' : 'Prueba'})`),
            y: reps.map((r) => r.rmse_dB),
            name: 'RMSE [dB]',
            marker: { color: reps.map((r) => (r.grupo === 'Calibración' ? MATLAB_COLORS.blue : MATLAB_COLORS.orange)) },
          },
          {
            type: 'bar',
            x: sens.map((s) => s.param),
            y: sens.map((s) => s.delta_rmse_dB),
            xaxis: 'x2',
            yaxis: 'y2',
            name: 'ΔRMSE (±20 %) [dB]',
            marker: { color: MATLAB_COLORS.green },
          },
        ] as Data[],
        layout: matlabLayout('Repetición', 'RMSE [dB]', undefined, {
          grid: { rows: 2, columns: 1, pattern: 'independent' },
          yaxis: { domain: [0.46, 1.0], title: { text: 'RMSE [dB]', standoff: 6 }, automargin: true },
          xaxis: { domain: [0, 1], anchor: 'y', title: { text: 'Repetición (1–3 calibración · 4–5 prueba)', standoff: 4 }, automargin: true },
          xaxis2: { domain: [0, 1], anchor: 'y2', title: { text: 'Parámetro perturbado ±20 %', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
          yaxis2: { domain: [0.0, 0.34], anchor: 'x2', title: { text: 'ΔRMSE [dB]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
        }),
      };
    }

    return {
      plotTitle: `Medición frente a predicción y residuos (Repetición ${payload.rep_selected})`,
      data: [
        { x: payload.t, y: payload.y_obs, name: 'Medición 26 GHz [dB]', mode: 'lines', line: { color: '#94a3b8', width: 1 } },
        { x: payload.t, y: payload.y_sm41, name: 'Media móvil (41)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.5 } },
        { x: payload.t, y: payload.y_pred, name: 'Predicción del modelo', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.8 } },
        {
          x: payload.t,
          y: payload.residuals,
          name: 'Residuo (obs − pred) [dB]',
          xaxis: 'x2',
          yaxis: 'y2',
          mode: 'lines',
          line: { color: MATLAB_COLORS.green, width: 1.2 },
        },
      ] as Data[],
      layout: matlabLayout('Tiempo t [s]', 'Cambio relativo [dB]', undefined, {
        grid: { rows: 2, columns: 1, pattern: 'independent' },
        yaxis: { domain: [0.36, 1.0], title: { text: 'Potencia relativa [dB]', standoff: 6 }, automargin: true },
        xaxis: { matches: 'x2', showticklabels: false, title: { text: '' } },
        xaxis2: { domain: [0, 1], anchor: 'y2', title: { text: 'Tiempo t [s]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
        yaxis2: { domain: [0.0, 0.28], anchor: 'x2', title: { text: 'Residuo [dB]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
      }),
    };
  }, [payload, comparePayload, chartView]);

  const currentRep = payload?.metrics_by_rep?.find((r) => r.rep === payload.rep_selected);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <select
            className="hz-select"
            value={modelId}
            onChange={(e) => handleModelSwitch(e.target.value as 'gaussiano' | 'filtro_horizon')}
            aria-label="Modelo experimental"
          >
            <option value="gaussiano">Pulso gaussiano (histórico)</option>
            <option value="filtro_horizon">Filtro HORIZON ante un evento</option>
          </select>

          <select
            className="hz-select"
            value={repIndex}
            onChange={(e) => setRepIndex(Number(e.target.value))}
            aria-label="Repetición"
          >
            <option value={1}>Repetición 1 (Calibración)</option>
            <option value={2}>Repetición 2 (Calibración)</option>
            <option value={3}>Repetición 3 (Calibración)</option>
            <option value={4}>Repetición 4 (Prueba)</option>
            <option value={5}>Repetición 5 (Prueba)</option>
          </select>

          {Object.entries(expParams).map(([k, v]) => {
            const sym = k === 'sigma' ? 'σ' : k === 'tau' ? 'τ' : k === 'DeltaL' ? 'ΔL' : k;
            return (
            <label key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5 }}>
              <span>{sym}:</span>
              <input
                type="number"
                className="hz-num-input"
                style={{ width: 62 }}
                value={v}
                step={k === 'sigma' || k === 'tau' || k === 'D' ? 0.01 : 0.1}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (Number.isFinite(val)) {
                    setExpParams((prev) => ({ ...prev, [k]: val }));
                  }
                }}
              />
            </label>
            );
          })}

          <button type="button" className="hz-btn hz-btn-primary" disabled={busy} onClick={() => void handleCalibrate()}>
            <Sliders size={12} />
            Calibrar con repeticiones 1–3
          </button>
          <button
            type="button"
            className="hz-btn"
            disabled={busy}
            onClick={() => void fetchEval(modelId, repIndex, expParams)}
          >
            <Play size={12} />
            Evaluar
          </button>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className={`hz-btn ${chartView === 'temporal' ? 'hz-btn-primary' : ''}`} onClick={() => setChartView('temporal')}>
            Serie y residuos
          </button>
          <button type="button" className={`hz-btn ${chartView === 'scatter' ? 'hz-btn-primary' : ''}`} onClick={() => setChartView('scatter')}>
            Obs. vs Pred.
          </button>
          <button type="button" className={`hz-btn ${chartView === 'cal_test' ? 'hz-btn-primary' : ''}`} onClick={() => setChartView('cal_test')}>
            Cal. vs Prueba
          </button>
          <button
            type="button"
            className={`hz-btn ${chartView === 'compare_models' ? 'hz-btn-primary' : ''}`}
            onClick={() => setChartView('compare_models')}
          >
            Gaussiano vs HORIZON
          </button>
        </div>
      </div>

      {chartView === 'compare_models' && comparePayload?.available && (
        <div className="hz-metrics-bar">
          <span className="hz-metric-item">
            <span className="hz-metric-label">Gaussiano (cal. / prueba)</span>
            <span className="hz-metric-val">
              {fmt(comparePayload.aggregates.gauss_cal_rmse_dB, 4)} / {fmt(comparePayload.aggregates.gauss_test_rmse_dB, 4)} dB
            </span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Filtro HORIZON (cal. / prueba)</span>
            <span className="hz-metric-val">
              {fmt(comparePayload.aggregates.horizon_cal_rmse_dB, 4)} / {fmt(comparePayload.aggregates.horizon_test_rmse_dB, 4)} dB
            </span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Gaussiano Rep 4 / Rep 5</span>
            <span className="hz-metric-val">
              {fmt(comparePayload.aggregates.rep4_gauss_rmse_dB, 4)} / {fmt(comparePayload.aggregates.rep5_gauss_rmse_dB, 4)} dB
            </span>
          </span>
        </div>
      )}

      {payload?.available && currentRep && (
        <div className="hz-metrics-bar">
          <span className="hz-metric-item">
            <span className="hz-metric-label">RMSE rep {currentRep.rep} ({currentRep.grupo})</span>
            <span className="hz-metric-val">{fmt(currentRep.rmse_dB, 2)} dB</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">MAE</span>
            <span className="hz-metric-val">{fmt(currentRep.mae_dB, 2)} dB</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Error máx.</span>
            <span className="hz-metric-val">{fmt(currentRep.max_err_dB, 2)} dB</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Caída obs / pred</span>
            <span className="hz-metric-val">{fmt(currentRep.profundidad_obs_dB, 2)} / {fmt(currentRep.profundidad_pred_dB, 2)} dB</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">Duración obs / pred</span>
            <span className="hz-metric-val">{fmt(currentRep.duracion_obs_s, 2)} / {fmt(currentRep.duracion_pred_s, 2)} s</span>
          </span>
          <span className="hz-metric-item">
            <span className="hz-metric-label">RMSE agregado cal. / prueba</span>
            <span className="hz-metric-val">{fmt(payload.aggregates.rmse_calibracion_dB, 2)} / {fmt(payload.aggregates.rmse_prueba_dB, 2)} dB</span>
          </span>
          {currentRep.segundo_minimo && (
            <span className="hz-metric-item">
              <span className="hz-metric-label">2.º mínimo observado</span>
              <span className="hz-metric-val">{fmt(currentRep.segundo_minimo.profundidad_dB, 2)} dB en t = {fmt(currentRep.segundo_minimo.t_s, 2)} s</span>
            </span>
          )}
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={plotTitle} filename="HORIZON_contraste_26GHz">
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>

      <div
        style={{
          padding: '4px 10px',
          borderTop: '1px solid var(--hz-border)',
          background: 'var(--hz-bg-subtle)',
          fontSize: 11,
          color: '#475569',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <span>Medición de laboratorio en interiores (KU Leuven). No constituye validación de radioenlaces costeros reales.</span>
        <span>Fuente: KU Leuven (DOI: 10.48804/UBHZKF) · Licencia CC BY-NC 4.0</span>
      </div>
    </div>
  );
};
