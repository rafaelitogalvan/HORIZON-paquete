import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt, fmtExp } from '../lib/format';
import { regimeLabel } from '../lib/labels';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

type AtlasMode =
  | 'codim2_v1'
  | 'surface_ba'
  | 'surface_v1'
  | 'outage_ba'
  | 'codim2_v0'
  | 'feasible_v1'
  | 'continuation'
  | 'gallery';

export const AtlasCodim2Panel: React.FC = () => {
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

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const { data, layout, title } = useMemo(() => {
    if (!atlasData) {
      return { data: [] as Data[], layout: matlabLayout('Holgura b [m]', 'Parámetro'), title: 'Atlas de regímenes' };
    }
    const cm = atlasData.codim2;

    if (mode === 'codim2_v1') {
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
            x: [params.b],
            y: [params.K / params.Es],
            mode: 'markers',
            name: 'Punto actual',
            marker: { size: 11, color: '#ffffff', line: { color: '#0f172a', width: 2 } },
          },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Razón de ganancia K / Eₛ', undefined, { hovermode: 'closest' }),
      };
    }

    if (mode === 'surface_ba') {
      return {
        title: 'Superficie 3D de margen mínimo filtrado Mₘᵢₙ(b, a) [dB]',
        data: [
          {
            type: 'surface',
            x: cm.b,
            y: cm.a,
            z: cm.z_Mmin_ba,
            colorscale: 'Viridis',
            colorbar: { title: { text: 'Mₘᵢₙ [dB]' }, len: 0.78 },
          },
        ] as Data[],
        layout: {
          autosize: true,
          paper_bgcolor: '#ffffff',
          margin: { l: 8, r: 8, t: 10, b: 8 },
          separators: ',.',
          scene: {
            xaxis: { title: { text: 'b [m]' } },
            yaxis: { title: { text: 'a [m]' } },
            zaxis: { title: { text: 'Mₘᵢₙ [dB]' } },
          },
        },
      };
    }

    if (mode === 'surface_v1' && cm.z_Msteady_v1) {
      return {
        title: 'Superficie 3D de margen estacionario con APC M(b, K/Eₛ) [dB]',
        data: [
          {
            type: 'surface',
            x: cm.b,
            y: cm.ratio,
            z: cm.z_Msteady_v1,
            colorscale: 'Portland',
            colorbar: { title: { text: 'M [dB]' }, len: 0.78 },
          },
        ] as Data[],
        layout: {
          autosize: true,
          paper_bgcolor: '#ffffff',
          margin: { l: 8, r: 8, t: 10, b: 8 },
          separators: ',.',
          scene: {
            xaxis: { title: { text: 'b [m]' } },
            yaxis: { title: { text: 'K / Eₛ' } },
            zaxis: { title: { text: 'M estacionario [dB]' } },
          },
        },
      };
    }

    if (mode === 'outage_ba' && cm.z_outage_ba) {
      return {
        title: 'Duración analítica bajo umbral M(t) < 0 dB por período [s]',
        data: [
          {
            type: 'contour',
            x: cm.b,
            y: cm.a,
            z: cm.z_outage_ba,
            colorscale: 'Reds',
            contours: { coloring: 'heatmap', showlabels: true },
            colorbar: { title: { text: 'Duración [s]' }, len: 0.85 },
          },
          { x: cm.a, y: cm.a, mode: 'lines', name: 'Contacto b = a', line: { color: '#0f172a', dash: 'dash', width: 1.4 } },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Amplitud del obstáculo a [m]', undefined, { hovermode: 'closest' }),
      };
    }

    if (mode === 'feasible_v1' && cm.z_Msteady_v1 && cm.z_amp_v1) {
      // Máscara de factibilidad por umbral sobre los arreglos devueltos (sin duplicar física)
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
      };
    }

    if (mode === 'codim2_v0') {
      return {
        title: 'Potencia requerida [dB] y fronteras de contacto geométrico b = ±a',
        data: [
          {
            type: 'contour',
            x: cm.b,
            y: cm.a,
            z: cm.z_preq_ba,
            colorscale: 'YlGnBu',
            contours: { coloring: 'heatmap', showlabels: true },
            colorbar: { title: { text: 'p req. [dB]' }, len: 0.85 },
          },
          { x: cm.a, y: cm.a, mode: 'lines', name: 'Contacto b = a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
          { x: cm.a.map((v) => -v), y: cm.a, mode: 'lines', name: 'Contacto b = −a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
        ] as Data[],
        layout: matlabLayout('Holgura nominal b [m]', 'Amplitud del obstáculo a [m]', undefined, { hovermode: 'closest' }),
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
      };
    }

    const palette = [MATLAB_COLORS.green, MATLAB_COLORS.blue, MATLAB_COLORS.crimson];
    return {
      title: 'Galería interactiva de escenarios: Visible, Alterna y Sombra',
      data: atlasData.gallery.map((g, idx) => ({
        x: g.t,
        y: g.M,
        name: `${g.label} · Mₘᵢₙ = ${fmt(g.M_min, 2)} dB`,
        mode: 'lines',
        line: { color: palette[idx % palette.length], width: 1.9 },
      })) as Data[],
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]'),
    };
  }, [atlasData, mode, params.b, params.K, params.Es, constraints.M_min_req, constraints.max_osc_db]);

  const currentRegime = v1 ? regimeLabel(v1.regime_code, v1.estado_operativo) : '—';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {(
            [
              ['codim2_v1', 'Regímenes (b, K/Eₛ)'],
              ['surface_ba', '3D Mₘᵢₙ(b, a)'],
              ['surface_v1', '3D M(b, K/Eₛ)'],
              ['outage_ba', 'Duración < 0 dB'],
              ['codim2_v0', 'Potencia y b = ±a'],
              ['feasible_v1', 'Región factible'],
              ['continuation', 'Ida y vuelta'],
              ['gallery', 'Galería'],
            ] as [AtlasMode, string][]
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

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={title} filename="HORIZON_atlas_regimenes">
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
        </PlotFrame>
      </div>
    </div>
  );
};
