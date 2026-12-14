import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

type AtlasMode = 'codim2_v1' | 'surface_3d' | 'codim2_v0' | 'continuation' | 'gallery';

export const AtlasCodim2Panel: React.FC = () => {
  const { atlasData, runAtlas, params, patchParams } = useHorizonStore();
  const [mode, setMode] = useState<AtlasMode>('codim2_v1');

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const { data, layout } = useMemo(() => {
    if (!atlasData) return { data: [] as Data[], layout: matlabLayout('Holgura b [m]', 'Parámetro') };

    if (mode === 'codim2_v1') {
      const cm = atlasData.codim2;
      return {
        data: [
          {
            type: 'heatmap',
            x: cm.b,
            y: cm.ratio,
            z: cm.z_regime_v1,
            colorscale: [
              [0, '#a2142f'],
              [0.25, '#d95319'],
              [0.5, '#7e2f8e'],
              [0.75, '#008073'],
              [1, '#0072bd'],
            ],
            colorbar: {
              tickvals: [0, 1, 2, 3, 4],
              ticktext: ['Sat. caída', 'Sat. borde', 'Flip P2', 'APC estable', 'Libre'],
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
        layout: matlabLayout(
          'Holgura nominal b [m]',
          'Razón de ganancia K / Eₛ',
          'Mapa de regímenes codimensión 2 (b frente a K/Eₛ) · clic para simular punto',
          { hovermode: 'closest' }
        ),
      };
    }

    if (mode === 'surface_3d') {
      const cm = atlasData.codim2;
      return {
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
          margin: { l: 8, r: 8, t: 30, b: 8 },
          title: { text: 'Superficie 3D de margen mínimo filtrado Mₘᵢₙ(b, a) [dB]', font: { size: 12.5 } },
          scene: {
            xaxis: { title: { text: 'b [m]' } },
            yaxis: { title: { text: 'a [m]' } },
            zaxis: { title: { text: 'Mₘᵢₙ [dB]' } },
          },
        },
      };
    }

    if (mode === 'codim2_v0') {
      const cm = atlasData.codim2;
      return {
        data: [
          {
            type: 'contour',
            x: cm.b,
            y: cm.a,
            z: cm.z_preq_ba,
            colorscale: 'YlGnBu',
            contours: { coloring: 'heatmap', showlabels: true },
            colorbar: { title: { text: 'p_req [dB]' }, len: 0.85 },
          },
          { x: cm.a, y: cm.a, mode: 'lines', name: 'Contacto b = a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
          { x: cm.a.map((v) => -v), y: cm.a, mode: 'lines', name: 'Contacto b = −a', line: { color: '#ffffff', dash: 'dash', width: 1.6 } },
        ] as Data[],
        layout: matlabLayout(
          'Holgura nominal b [m]',
          'Amplitud del obstáculo a [m]',
          'Mapa de potencia requerida p_req(b, a) y fronteras de contacto b = ±a',
          { hovermode: 'closest' }
        ),
      };
    }

    if (mode === 'continuation') {
      const c = atlasData.continuation;
      return {
        data: [
          { x: c.b, y: c.pw_fwd, name: 'Por tramos (ida)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
          { x: c.b.filter((_, i) => i % 3 === 0), y: c.pw_rev.filter((_, i) => i % 3 === 0), name: 'Por tramos (vuelta)', mode: 'markers', marker: { size: 5, color: MATLAB_COLORS.orange } },
          { x: c.b_smooth, y: c.sm_fwd, name: 'Suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.6, dash: 'dash' } },
          { x: [-1.15, 1.15], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 1.1, dash: 'dot' } },
        ] as Data[],
        layout: matlabLayout(
          'Holgura nominal b [m]',
          'Margen mínimo Mₘᵢₙ [dB]',
          `Continuación ida y vuelta en b (diferencia máxima = ${c.max_hysteresis_pw_dB.toExponential(2)} dB · sin histéresis)`
        ),
      };
    }

    // Galería de 3 escenarios (Visible, Alterna, Sombra)
    const palette = [MATLAB_COLORS.green, MATLAB_COLORS.blue, MATLAB_COLORS.crimson];
    return {
      data: atlasData.gallery.map((g, idx) => ({
        x: g.t,
        y: g.M,
        name: `${g.label} · Mₘᵢₙ=${g.M_min.toFixed(2)} dB`,
        mode: 'lines',
        line: { color: palette[idx % palette.length], width: 1.9 },
      })) as Data[],
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', 'Galería interactiva de escenarios: Visible, Alterna y Sombra'),
    };
  }, [atlasData, mode, params.b, params.K, params.Es]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {(
            [
              ['codim2_v1', 'Regímenes (b, K/Eₛ)'],
              ['surface_3d', 'Superficie 3D'],
              ['codim2_v0', 'Potencia y b = ±a'],
              ['continuation', 'Barrido ida/vuelta'],
              ['gallery', 'Galería de escenarios'],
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
        <button type="button" className="hz-btn" onClick={() => void runAtlas()}>
          <RefreshCw size={12} />
          Recalcular Atlas
        </button>
      </div>

      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot
          data={data}
          layout={layout}
          onPointClick={(x, y) => {
            if (mode === 'codim2_v1') {
              const newK = Number((y * params.Es).toFixed(3));
              patchParams({ b: Number(x.toFixed(3)), K: Math.min(7.0, Math.max(0.2, newK)) });
            } else if (mode === 'codim2_v0') {
              patchParams({ b: Number(x.toFixed(3)), a: Math.min(0.9, Math.max(0.05, Number(y.toFixed(3)))) });
            } else if (mode === 'continuation') {
              patchParams({ b: Number(x.toFixed(3)) });
            }
          }}
        />
      </div>
    </div>
  );
};
