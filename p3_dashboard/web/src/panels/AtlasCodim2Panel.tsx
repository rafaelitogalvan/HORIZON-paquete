import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { regimeLabel } from '../lib/labels';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

const TURBO_SCALE: [number, string][] = [
  [0.0, '#30123b'],
  [0.1, '#4145ab'],
  [0.2, '#4675ed'],
  [0.3, '#39a2fc'],
  [0.4, '#1bcfd4'],
  [0.5, '#24eca6'],
  [0.6, '#61fc6c'],
  [0.7, '#a4fc3b'],
  [0.8, '#e1dd37'],
  [0.9, '#fb9b2a'],
  [1.0, '#d23105'],
];

type ScientificPalette = 'Viridis' | 'Cividis' | 'Turbo';

function getColorscale(pal: ScientificPalette): string | [number, string][] {
  return pal === 'Turbo' ? TURBO_SCALE : pal;
}

type AtlasMode =
  | 'codim2_v1'
  | 'surface_ba'
  | 'surface_v1'
  | 'outage_ba'
  | 'codim2_v0'
  | 'feasible_v1'
  | 'continuation'
  | 'gallery';

export const AtlasCodim2Panel: React.FC<{ only2D?: boolean }> = ({ only2D = false }) => {
  const atlasData = useHorizonStore((s) => s.atlasData);
  const atlasParamsSignature = useHorizonStore((s) => s.atlasParamsSignature);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const runAtlas = useHorizonStore((s) => s.runAtlas);
  const isStale = Boolean(atlasData && atlasParamsSignature && atlasParamsSignature !== paramsSignature);
  const cancelAtlas = useHorizonStore((s) => s.cancelAtlas);
  const sweepProgress = useHorizonStore((s) => s.sweepProgress);
  const sweepStage = useHorizonStore((s) => s.sweepStage);
  const isComputing = useHorizonStore((s) => s.isComputing);
  const params = useHorizonStore((s) => s.params);
  const patchParams = useHorizonStore((s) => s.patchParams);
  const v1 = useHorizonStore((s) => s.simData?.v1);
  const constraints = useHorizonStore((s) => s.advisorConstraints);

  const [mode, setMode] = useState<AtlasMode>('codim2_v1');
  const [palette, setPalette] = useState<ScientificPalette>('Viridis');
  const [showSlice, setShowSlice] = useState<boolean>(true);

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const activeScale = useMemo(() => getColorscale(palette), [palette]);

  const { data, layout, title, sliceData, sliceLayout, sliceTitle } = useMemo(() => {
    if (!atlasData) {
      return {
        data: [] as Data[],
        layout: matlabLayout('Holgura b [m]', 'Parámetro'),
        title: 'Atlas de regímenes',
        sliceData: [] as Data[],
        sliceLayout: matlabLayout('b [m]', 'Valor'),
        sliceTitle: 'Corte paramétrico 1D',
      };
    }
    const cm = atlasData.codim2;
    const findNearestIdx = (arr: number[], target: number) =>
      arr.reduce((best, val, idx) => (Math.abs(val - target) < Math.abs(arr[best] - target) ? idx : best), 0);

    if (mode === 'codim2_v1') {
      const rIdx = findNearestIdx(cm.ratio, params.K / params.Es);
      const mSlice = cm.z_Msteady_v1 ? cm.z_Msteady_v1[rIdx] : [];
      return {
        title: 'Mapa de regímenes codimensión 2 (b frente a K/Eₛ) · clic para simular punto',
        data: [
          {
            type: 'heatmap',
            x: cm.b,
            y: cm.ratio,
            z: cm.z_regime_v1,
            zmin: -0.5,
            zmax: 4.5,
            colorscale: [
              [0.0, '#a2142f'],
              [0.2, '#a2142f'],
              [0.2, '#d95319'],
              [0.4, '#d95319'],
              [0.4, '#7e2f8e'],
              [0.6, '#7e2f8e'],
              [0.6, '#008073'],
              [0.8, '#008073'],
              [0.8, '#0072bd'],
              [1.0, '#0072bd'],
            ],
            colorbar: {
              tickvals: [0, 1, 2, 3, 4],
              ticktext: ['Sat. pérdida', 'Sat. margen', 'Período 2', 'APC óptimo', 'Sin refuerzo'],
              len: 0.85,
            },
          },
          {
            x: [cm.b[0], cm.b[cm.b.length - 1]],
            y: [2.0, 2.0],
            mode: 'lines',
            name: 'Frontera flip K/Eₛ = 2',
            line: { color: '#f4b544', width: 2.2, dash: 'dash' },
          },
          {
            x: [params.b],
            y: [params.K / params.Es],
            mode: 'markers',
            name: 'Punto actual',
            marker: { size: 11, color: '#ffffff', line: { color: '#0f172a', width: 2 } },
          },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Razón de ganancia K / Eₛ', undefined, { hovermode: 'closest' }),
        sliceTitle: `Corte 1D en K/Eₛ ≈ ${fmt(cm.ratio[rIdx], 2)}`,
        sliceData: mSlice.length
          ? ([
              { x: cm.b, y: mSlice, name: 'M estacionario APC [dB]', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
              { x: [cm.b[0], cm.b[cm.b.length - 1]], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.2 } },
            ] as Data[])
          : ([] as Data[]),
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Margen estacionario [dB]'),
      };
    }

    if (mode === 'surface_ba') {
      const aIdx = findNearestIdx(cm.a, params.a);
      return {
        title: 'Superficie 3D e isolíneas de margen mínimo filtrado Mₘᵢₙ(b, a) [dB]',
        data: [
          {
            type: 'surface',
            x: cm.b,
            y: cm.a,
            z: cm.z_Mmin_ba,
            colorscale: activeScale,
            contours: {
              z: { show: true, usecolormap: true, highlightcolor: '#0f172a', project: { z: true } },
            },
            colorbar: { title: { text: 'Mₘᵢₙ [dB]' }, len: 0.72, thickness: 14, x: 0.96 },
          },
        ] as Data[],
        layout: {
          autosize: true,
          paper_bgcolor: '#ffffff',
          margin: { l: 12, r: 12, t: 12, b: 12 },
          separators: ',.',
          scene: {
            aspectmode: 'cube',
            camera: { eye: { x: 1.9, y: 1.8, z: 1.35 } },
            xaxis: { title: { text: 'b [m]' } },
            yaxis: { title: { text: 'a [m]' } },
            zaxis: { title: { text: 'Mₘᵢₙ [dB]' } },
          },
        },
        sliceTitle: `Corte 1D en a ≈ ${fmt(cm.a[aIdx], 2)} m`,
        sliceData: [
          { x: cm.b, y: cm.z_Mmin_ba[aIdx], name: 'Mₘᵢₙ(b) [dB]', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
          { x: [cm.b[0], cm.b[cm.b.length - 1]], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Mₘᵢₙ [dB]'),
      };
    }

    if (mode === 'surface_v1' && cm.z_Msteady_v1) {
      const rIdx = findNearestIdx(cm.ratio, params.K / params.Es);
      return {
        title: 'Superficie 3D e isolíneas de margen estacionario con APC M(b, K/Eₛ) [dB]',
        data: [
          {
            type: 'surface',
            x: cm.b,
            y: cm.ratio,
            z: cm.z_Msteady_v1,
            colorscale: activeScale,
            contours: {
              z: { show: true, usecolormap: true, highlightcolor: '#0f172a', project: { z: true } },
            },
            colorbar: { title: { text: 'M [dB]' }, len: 0.72, thickness: 14, x: 0.96 },
          },
        ] as Data[],
        layout: {
          autosize: true,
          paper_bgcolor: '#ffffff',
          margin: { l: 12, r: 12, t: 12, b: 12 },
          separators: ',.',
          scene: {
            aspectmode: 'cube',
            camera: { eye: { x: 1.9, y: 1.8, z: 1.35 } },
            xaxis: { title: { text: 'b [m]' } },
            yaxis: { title: { text: 'K / Eₛ' } },
            zaxis: { title: { text: 'M estacionario [dB]' } },
          },
        },
        sliceTitle: `Corte 1D en K/Eₛ ≈ ${fmt(cm.ratio[rIdx], 2)}`,
        sliceData: [
          { x: cm.b, y: cm.z_Msteady_v1[rIdx], name: 'M(b) APC [dB]', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
          { x: [cm.b[0], cm.b[cm.b.length - 1]], y: [params.mr, params.mr], name: 'Objetivo mᵣ', mode: 'lines', line: { color: MATLAB_COLORS.orange, dash: 'dash', width: 1.2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'M estacionario [dB]'),
      };
    }

    if (mode === 'outage_ba' && cm.z_outage_ba) {
      const aIdx = findNearestIdx(cm.a, params.a);
      return {
        title: 'Duración analítica bajo umbral M(t) < 0 dB por período [s]',
        data: [
          {
            type: 'contour',
            x: cm.b,
            y: cm.a,
            z: cm.z_outage_ba,
            colorscale: activeScale,
            contours: { coloring: 'heatmap', showlabels: true },
            colorbar: { title: { text: 'Duración [s]' }, len: 0.85 },
          },
          { x: cm.a, y: cm.a, mode: 'lines', name: 'Contacto b = a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Amplitud del obstáculo a [m]', undefined, { hovermode: 'closest' }),
        sliceTitle: `Corte 1D de duración en a ≈ ${fmt(cm.a[aIdx], 2)} m`,
        sliceData: [
          { x: cm.b, y: cm.z_outage_ba[aIdx], name: 'Duración < 0 dB [s]', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Duración [s]'),
      };
    }

    if (mode === 'feasible_v1' && cm.z_Msteady_v1 && cm.z_amp_v1) {
      const rIdx = findNearestIdx(cm.ratio, params.K / params.Es);
      const zFeas = cm.z_Msteady_v1.map((row, j) =>
        row.map((mVal, i) => {
          const amp = cm.z_amp_v1![j][i];
          return mVal >= constraints.M_min_req && amp <= constraints.max_osc_db ? 1 : 0;
        })
      );
      return {
        title: `Región factible (M ≥ ${fmt(constraints.M_min_req, 1)} dB y oscilación ≤ ${fmt(constraints.max_osc_db, 2)} dB)`,
        data: [
          {
            type: 'heatmap',
            x: cm.b,
            y: cm.ratio,
            z: zFeas,
            colorscale: [
              [0, '#f1f5f9'],
              [1, '#008073'],
            ],
            colorbar: { tickvals: [0, 1], ticktext: ['No factible', 'Factible'], len: 0.7 },
          },
          {
            x: [params.b],
            y: [params.K / params.Es],
            mode: 'markers',
            name: 'Punto actual',
            marker: { size: 10, color: '#0d2b45', line: { color: '#ffffff', width: 2 } },
          },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Razón de ganancia K / Eₛ', undefined, { hovermode: 'closest' }),
        sliceTitle: `Corte 1D de amplitud de oscilación en K/Eₛ ≈ ${fmt(cm.ratio[rIdx], 2)}`,
        sliceData: [
          { x: cm.b, y: cm.z_amp_v1[rIdx], name: 'Amplitud oscilación [dB]', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Oscilación [dB]'),
      };
    }

    if (mode === 'codim2_v0') {
      const aIdx = findNearestIdx(cm.a, params.a);
      return {
        title: 'Potencia requerida [dB] y fronteras de contacto geométrico b = ±a',
        data: [
          {
            type: 'contour',
            x: cm.b,
            y: cm.a,
            z: cm.z_preq_ba,
            colorscale: activeScale,
            contours: { coloring: 'heatmap', showlabels: true },
            colorbar: { title: { text: 'p req. [dB]' }, len: 0.85 },
          },
          { x: cm.a, y: cm.a, mode: 'lines', name: 'Contacto b = a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
          { x: cm.a.map((v) => -v), y: cm.a, mode: 'lines', name: 'Contacto b = −a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Amplitud del obstáculo a [m]', undefined, { hovermode: 'closest' }),
        sliceTitle: `Corte 1D de potencia requerida en a ≈ ${fmt(cm.a[aIdx], 2)} m`,
        sliceData: [
          { x: cm.b, y: cm.z_preq_ba[aIdx], name: 'p requerida [dB]', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'p req. [dB]'),
      };
    }

    if (mode === 'continuation') {
      const c = atlasData.continuation;
      return {
        title: `Continuación ida y vuelta en b (diferencia máxima = ${fmtExp(c.max_hysteresis_pw_dB, 2)} dB · sin histéresis)`,
        data: [
          { x: c.b, y: c.pw_fwd, name: 'Por tramos (ida)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
          { x: c.b.filter((_, i) => i % 3 === 0), y: c.pw_rev.filter((_, i) => i % 3 === 0), name: 'Por tramos (vuelta)', mode: 'markers', marker: { size: 5, color: MATLAB_COLORS.orange } },
          { x: c.b_smooth, y: c.sm_fwd, name: 'Suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.6, dash: 'dash' } },
          { x: [-1.15, 1.15], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.1, dash: 'dot' } },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Margen mínimo Mₘᵢₙ [dB]'),
        sliceTitle: 'Duración relativa bajo umbral vs b',
        sliceData: [
          { x: c.b, y: c.pw_outage_pct, name: 'Indisponibilidad simulada [%]', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.9 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Indisponibilidad [%]'),
      };
    }

    const paletteGallery = [MATLAB_COLORS.green, MATLAB_COLORS.blue, MATLAB_COLORS.crimson];
    return {
      title: 'Galería interactiva de escenarios: Visible, Alterna y Sombra',
      data: atlasData.gallery.map((g, idx) => ({
        x: g.t,
        y: g.M,
        name: `${g.label} · Mₘᵢₙ = ${fmt(g.M_min, 2)} dB`,
        mode: 'lines',
        line: { color: paletteGallery[idx % paletteGallery.length], width: 1.9 },
      })) as Data[],
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
      sliceTitle: 'Resumen de mínimos por escenario',
      sliceData: [
        {
          type: 'bar',
          x: atlasData.gallery.map((g) => g.label),
          y: atlasData.gallery.map((g) => g.M_min),
          name: 'Mₘᵢₙ [dB]',
          marker: { color: paletteGallery },
        },
      ] as Data[],
      sliceLayout: matlabLayout('Escenario', 'Mₘᵢₙ [dB]'),
    };
  }, [atlasData, mode, activeScale, params.b, params.a, params.K, params.Es, params.mr, constraints.M_min_req, constraints.max_osc_db]);

  const currentRegime = v1 ? regimeLabel(v1.regime_code, v1.estado_operativo) : '—';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {(
            (only2D
              ? [
                  ['codim2_v1', 'Regímenes (b, K/Eₛ)'],
                  ['outage_ba', 'Duración < 0 dB'],
                  ['codim2_v0', 'Potencia y b = ±a'],
                  ['feasible_v1', 'Región factible'],
                  ['continuation', 'Ida y vuelta'],
                  ['gallery', 'Galería'],
                ]
              : [
                  ['codim2_v1', 'Regímenes (b, K/Eₛ)'],
                  ['surface_ba', '3D Mₘᵢₙ(b, a)'],
                  ['surface_v1', '3D M(b, K/Eₛ)'],
                  ['outage_ba', 'Duración < 0 dB'],
                  ['codim2_v0', 'Potencia y b = ±a'],
                  ['feasible_v1', 'Región factible'],
                  ['continuation', 'Ida y vuelta'],
                  ['gallery', 'Galería'],
                ]) as [AtlasMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`hz-btn ${mode === id ? 'hz-btn-primary' : ''}`}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {mode !== 'codim2_v1' && mode !== 'feasible_v1' && mode !== 'continuation' && mode !== 'gallery' && (
            <select
              className="hz-select"
              value={palette}
              onChange={(e) => setPalette(e.target.value as ScientificPalette)}
              aria-label="Paleta científica"
              title="Paleta perceptual uniforme para mapas continuos y superficies 3D"
            >
              <option value="Viridis">Viridis</option>
              <option value="Cividis">Cividis</option>
              <option value="Turbo">Turbo</option>
            </select>
          )}
          <button
            type="button"
            className={`hz-btn ${showSlice ? 'hz-btn-primary' : ''}`}
            onClick={() => setShowSlice((v) => !v)}
            title="Mostrar u ocultar corte paramétrico 1D asociado"
          >
            Corte 1D
          </button>
          {isComputing && sweepProgress > 0 && sweepProgress < 100 && (
            <>
              <span className="tabular" style={{ fontSize: 11, color: '#475569' }}>
                {sweepStage} ({sweepProgress} %)
              </span>
              <button type="button" className="hz-btn" onClick={cancelAtlas} title="Cancelar barrido">
                <X size={12} />
                Cancelar
              </button>
            </>
          )}
          <button
            type="button"
            className={`hz-btn ${isStale ? 'hz-btn-primary' : ''}`}
            onClick={() => void runAtlas()}
          >
            <RefreshCw size={12} />
            {isStale ? 'Desactualizado · Recalcular' : 'Recalcular'}
          </button>
        </div>
      </div>

      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">Punto actual</span>
          <span className="hz-metric-val">b = {fmt(params.b, 3)} m · a = {fmt(params.a, 2)} m · K/Eₛ = {fmt(params.K / params.Es, 2)}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Régimen</span>
          <span className="hz-metric-val">{currentRegime}</span>
        </span>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: showSlice ? 'minmax(0, 1.75fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
          gap: 8,
          padding: 8,
        }}
      >
        <div className="hz-card" style={{ height: '100%' }}>
          <PlotFrame title={title} filename="HORIZON_atlas_regimenes">
            {atlasData ? (
              <ScientificPlot
                data={data}
                layout={layout}
                onPointClick={(x, y) => {
                  if (mode === 'codim2_v1' || mode === 'feasible_v1' || mode === 'surface_v1') {
                    const newK = Number((y * params.Es).toFixed(3));
                    patchParams({ b: Number(x.toFixed(3)), K: Math.min(7.0, Math.max(0.2, newK)) });
                  } else if (mode === 'codim2_v0' || mode === 'outage_ba' || mode === 'surface_ba') {
                    patchParams({ b: Number(x.toFixed(3)), a: Math.min(0.9, Math.max(0.05, Number(y.toFixed(3)))) });
                  } else if (mode === 'continuation') {
                    patchParams({ b: Number(x.toFixed(3)) });
                  }
                }}
              />
            ) : (
              <div className="hz-plot-loading">
                <div className="hz-plot-loading-badge">Calculando Atlas de regímenes codimensión 2…</div>
                <span className="tabular" style={{ fontSize: 11.5, color: '#64748b' }}>
                  {sweepStage ? `${sweepStage} (${sweepProgress} %)` : 'Ejecutando barrido paramétrico en HORIZON-Core'}
                </span>
              </div>
            )}
          </PlotFrame>
        </div>
        {showSlice && (
          <div className="hz-card" style={{ height: '100%' }}>
            <PlotFrame title={sliceTitle} filename="HORIZON_atlas_corte_1d">
              {atlasData ? (
                <ScientificPlot data={sliceData} layout={sliceLayout} />
              ) : (
                <div className="hz-plot-loading">
                  <span className="tabular" style={{ fontSize: 11.5, color: '#64748b' }}>Esperando corte paramétrico 1D…</span>
                </div>
              )}
            </PlotFrame>
          </div>
        )}
      </div>
    </div>
  );
};
