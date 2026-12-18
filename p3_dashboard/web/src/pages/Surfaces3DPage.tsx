import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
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

type Palette = 'Viridis' | 'Cividis' | 'Turbo';

export const Surfaces3DPage: React.FC = () => {
  const atlasData = useHorizonStore((s) => s.atlasData);
  const atlasParamsSignature = useHorizonStore((s) => s.atlasParamsSignature);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const runAtlas = useHorizonStore((s) => s.runAtlas);
  const cancelAtlas = useHorizonStore((s) => s.cancelAtlas);
  const isComputing = useHorizonStore((s) => s.isComputing);
  const sweepProgress = useHorizonStore((s) => s.sweepProgress);
  const sweepStage = useHorizonStore((s) => s.sweepStage);
  const params = useHorizonStore((s) => s.params);

  const [surfaceMode, setSurfaceMode] = useState<'ba' | 'v1'>('ba');
  const [palette, setPalette] = useState<Palette>('Viridis');
  const [showSlice, setShowSlice] = useState<boolean>(true);
  const isStale = Boolean(atlasData && atlasParamsSignature && atlasParamsSignature !== paramsSignature);

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const colorscale = palette === 'Turbo' ? TURBO_SCALE : palette;

  const { surfData, surfLayout, surfTitle, sliceData, sliceLayout, sliceTitle } = useMemo(() => {
    const cm = atlasData?.codim2;
    if (!cm) {
      return {
        surfData: [] as Data[],
        surfLayout: {},
        surfTitle: 'Superficies paramétricas 3D',
        sliceData: [] as Data[],
        sliceLayout: matlabLayout('b [m]', 'M [dB]'),
        sliceTitle: 'Corte paramétrico 1D',
      };
    }

    const nearest = (arr: number[], target: number) =>
      arr.reduce((best, v, idx) => (Math.abs(v - target) < Math.abs(arr[best] - target) ? idx : best), 0);

    if (surfaceMode === 'v1' && cm.z_Msteady_v1) {
      const rIdx = nearest(cm.ratio, params.K / params.Es);
      return {
        surfTitle: 'Superficie 3D e isolíneas de margen estacionario APC M(b, K/Eₛ) [dB]',
        surfData: [
          {
            type: 'surface',
            x: cm.b,
            y: cm.ratio,
            z: cm.z_Msteady_v1,
            colorscale,
            contours: { z: { show: true, usecolormap: true, highlightcolor: '#0f172a', project: { z: true } } },
            colorbar: { title: { text: 'M [dB]' }, len: 0.78, thickness: 15 },
          },
        ] as Data[],
        surfLayout: {
          autosize: true,
          paper_bgcolor: '#ffffff',
          margin: { l: 16, r: 16, t: 12, b: 12 },
          separators: ',.',
          scene: {
            aspectmode: 'cube',
            camera: { eye: { x: 1.65, y: 1.55, z: 1.2 } },
            xaxis: { title: { text: 'Holgura b [m]' } },
            yaxis: { title: { text: 'K / Eₛ' } },
            zaxis: { title: { text: 'M estacionario [dB]' } },
          },
        },
        sliceTitle: `Corte 1D en K/Eₛ ≈ ${fmt(cm.ratio[rIdx], 2)}`,
        sliceData: [
          { x: cm.b, y: cm.z_Msteady_v1[rIdx], name: 'M estacionario APC [dB]', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
          { x: [cm.b[0], cm.b[cm.b.length - 1]], y: [params.mr, params.mr], name: 'Objetivo mᵣ', mode: 'lines', line: { color: MATLAB_COLORS.orange, dash: 'dash', width: 1.2 } },
        ] as Data[],
        sliceLayout: matlabLayout('Holgura nominal b [m]', 'Margen estacionario [dB]'),
      };
    }

    const aIdx = nearest(cm.a, params.a);
    return {
      surfTitle: 'Superficie 3D e isolíneas de margen mínimo filtrado Mₘᵢₙ(b, a) [dB]',
      surfData: [
        {
          type: 'surface',
          x: cm.b,
          y: cm.a,
          z: cm.z_Mmin_ba,
          colorscale,
          contours: { z: { show: true, usecolormap: true, highlightcolor: '#0f172a', project: { z: true } } },
          colorbar: { title: { text: 'Mₘᵢₙ [dB]' }, len: 0.78, thickness: 15 },
        },
      ] as Data[],
      surfLayout: {
        autosize: true,
        paper_bgcolor: '#ffffff',
        margin: { l: 16, r: 16, t: 12, b: 12 },
        separators: ',.',
        scene: {
          aspectmode: 'cube',
          camera: { eye: { x: 1.65, y: 1.55, z: 1.2 } },
          xaxis: { title: { text: 'Holgura b [m]' } },
          yaxis: { title: { text: 'Amplitud a [m]' } },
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
  }, [atlasData, surfaceMode, colorscale, params.a, params.K, params.Es, params.mr]);

  return (
    <div className="hz-page-fill">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`hz-btn ${surfaceMode === 'ba' ? 'hz-btn-primary' : ''}`}
            onClick={() => setSurfaceMode('ba')}
          >
            Superficie Mₘᵢₙ(b, a)
          </button>
          <button
            type="button"
            className={`hz-btn ${surfaceMode === 'v1' ? 'hz-btn-primary' : ''}`}
            onClick={() => setSurfaceMode('v1')}
          >
            Superficie M(b, K/Eₛ)
          </button>
          <select
            className="hz-select"
            value={palette}
            onChange={(e) => setPalette(e.target.value as Palette)}
            aria-label="Paleta científica"
          >
            <option value="Viridis">Viridis</option>
            <option value="Cividis">Cividis</option>
            <option value="Turbo">Turbo</option>
          </select>
          <button
            type="button"
            className={`hz-btn ${showSlice ? 'hz-btn-primary' : ''}`}
            onClick={() => setShowSlice((v) => !v)}
          >
            Corte 1D
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {isComputing && sweepProgress > 0 && sweepProgress < 100 && (
            <>
              <span className="tabular" style={{ fontSize: 11, color: '#475569' }}>
                {sweepStage} ({sweepProgress} %)
              </span>
              <button type="button" className="hz-btn" onClick={cancelAtlas}>
                <X size={12} />
                Cancelar
              </button>
            </>
          )}
          <button type="button" className={`hz-btn ${isStale ? 'hz-btn-primary' : ''}`} onClick={() => void runAtlas()}>
            <RefreshCw size={12} />
            {isStale ? 'Desactualizado · Recalcular' : 'Recalcular'}
          </button>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: showSlice ? '1.45fr 1fr' : '1fr',
          gap: 10,
          padding: 10,
        }}
      >
        <div className="hz-card" style={{ height: '100%' }}>
          <PlotFrame title={surfTitle} filename="HORIZON_superficie_3d">
            {atlasData?.codim2 ? (
              <ScientificPlot data={surfData} layout={surfLayout} />
            ) : (
              <div className="hz-plot-loading">
                <div className="hz-plot-loading-badge">Calculando superficie paramétrica 3D…</div>
                <span className="tabular" style={{ fontSize: 11.5, color: '#64748b' }}>
                  {sweepStage ? `${sweepStage} (${sweepProgress} %)` : 'Generando malla codimensión 2 en HORIZON-Core'}
                </span>
              </div>
            )}
          </PlotFrame>
        </div>
        {showSlice && (
          <div className="hz-card" style={{ height: '100%' }}>
            <PlotFrame title={sliceTitle} filename="HORIZON_corte_1d">
              {atlasData?.codim2 ? (
                <ScientificPlot data={sliceData} layout={sliceLayout} />
              ) : (
                <div className="hz-plot-loading">
                  <span className="tabular" style={{ fontSize: 11.5, color: '#64748b' }}>Esperando corte 1D…</span>
                </div>
              )}
            </PlotFrame>
          </div>
        )}
      </div>
    </div>
  );
};
