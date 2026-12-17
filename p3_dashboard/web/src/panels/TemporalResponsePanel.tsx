import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Data, Shape } from 'plotly.js-dist-min';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import {
  SERIES_META,
  computeMarkerReadout,
  findExtremaAndCrossings,
  type ActiveSeriesId,
} from '../lib/markers';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';
import { useThemeStore } from '../store/useThemeStore';
import type { LensMode } from '../types/horizon';

export const TemporalResponsePanel: React.FC = () => {
  const theme = useThemeStore((s) => s.theme);
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const lens = useHorizonStore((s) => s.lens);
  const setLens = useHorizonStore((s) => s.setLens);
  const marker1T = useHorizonStore((s) => s.marker1T);
  const marker2T = useHorizonStore((s) => s.marker2T);
  const setMarkers = useHorizonStore((s) => s.setMarkers);

  const cursorT = useClockStore((s) => s.cursorT);
  const jumpToEvent = useClockStore((s) => s.jumpToEvent);

  const [channel, setChannel] = useState<'margin' | 'power'>('margin');
  const [powerScale, setPowerScale] = useState<'linear' | 'log'>('linear');
  const [showSignals, setShowSignals] = useState(false);
  const [activeSeries, setActiveSeries] = useState<ActiveSeriesId>('M');
  const [showFinder, setShowFinder] = useState(false);
  const [searchThreshold, setSearchThreshold] = useState<number>(0.0);

  const pw = simData?.v0_lenses.piecewise;
  const sm = simData?.v0_lenses.smooth;
  const ln = simData?.v0_lenses.linear;
  const it = simData?.v0_lenses.itur;

  const activeLens = lens === 'smooth' ? sm : lens === 'linear' ? ln : pw;

  const seriesY = useMemo(() => {
    if (!activeLens) return [] as number[];
    if (activeSeries === 'x') return activeLens.x;
    if (activeSeries === 'u') return activeLens.u;
    if (activeSeries === 'h') return activeLens.h;
    return activeLens.M;
  }, [activeLens, activeSeries]);

  const v1 = activeLens ? interpSeries(activeLens.t, seriesY, marker1T) : 0;
  const v2 = activeLens ? interpSeries(activeLens.t, seriesY, marker2T) : 0;
  const readout = computeMarkerReadout(activeSeries, marker1T, v1, marker2T, v2);

  const searchResults = useMemo(() => {
    if (!showFinder || !activeLens) return null;
    return findExtremaAndCrossings(activeLens.t, seriesY, searchThreshold);
  }, [showFinder, activeLens, seriesY, searchThreshold]);

  // Shapes: index 0 = M1 (editable), index 1 = M2 (editable), index 2 = cursorT (no editable), resto = cruces de guarda
  const { data, layout } = useMemo(() => {
    if (!pw || !sm || !ln || !it || !activeLens) {
      return { data: [] as Data[], layout: matlabLayout('Tiempo t [s]', 'Margen [dB]') };
    }

    const isDark = theme === 'dark';
    const colPiecewise = isDark ? '#38bdf8' : '#0f172a';
    const colItur = isDark ? '#fb923c' : '#ea580c';
    const colThreshold = isDark ? '#ef4444' : '#dc2626';
    const colCursor = isDark ? '#94a3b8' : '#0d2b45';
    const colGuard = isDark ? '#334155' : '#cbd5e1';

    const baseShapes: Partial<Shape>[] = [
      {
        type: 'line',
        x0: marker1T,
        x1: marker1T,
        y0: 0,
        y1: 1,
        yref: 'paper',
        editable: true,
        line: { color: isDark ? '#38bdf8' : '#0f172a', width: 1.5, dash: 'dash' },
      },
      {
        type: 'line',
        x0: marker2T,
        x1: marker2T,
        y0: 0,
        y1: 1,
        yref: 'paper',
        editable: true,
        line: { color: colItur, width: 1.5, dash: 'dash' },
      },
      {
        type: 'line',
        x0: cursorT,
        x1: cursorT,
        y0: 0,
        y1: 1,
        yref: 'paper',
        editable: false,
        line: { color: colCursor, width: 1.3 },
      },
    ];

    if (channel === 'power') {
      const traces: Data[] = [
        { x: activeLens.t, y: activeLens.u, name: 'Entrada u(t)', mode: 'lines', line: { color: MATLAB_COLORS.slate, width: 1.3, dash: 'dot' } },
        { x: activeLens.t, y: activeLens.x, name: 'Potencia filtrada x(t)', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
        { x: activeLens.t, y: activeLens.h, name: 'Despeje h(t) [m]', xaxis: 'x2', yaxis: 'y2', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.7 } },
      ];
      return {
        data: traces,
        layout: matlabLayout('Tiempo t [s]', 'Potencia [–]', undefined, {
          shapes: baseShapes,
          grid: { rows: 2, columns: 1, pattern: 'independent' },
          yaxis: { domain: [0.42, 1.0], type: powerScale, title: { text: powerScale === 'log' ? 'Potencia log [u, x]' : 'Potencia normalizada [u, x]', standoff: 6 }, automargin: true },
          xaxis: { matches: 'x2', showticklabels: false, title: { text: '' } },
          xaxis2: { domain: [0, 1], anchor: 'y2', title: { text: 'Tiempo t [s]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
          yaxis2: { domain: [0.0, 0.34], anchor: 'x2', title: { text: 'h(t) [m]', standoff: 6 }, automargin: true, showgrid: true, gridcolor: '#e5eaf0', showline: true, linecolor: '#64748b', mirror: true },
        }),
      };
    }

    const traces: Data[] = [];
    if (lens === 'all' || lens === 'piecewise') {
      traces.push({ x: pw.t, y: pw.M, name: 'Por tramos (guarda h = 0)', mode: 'lines', line: { color: colPiecewise, width: 2.1 } });
    }
    if (lens === 'all' || lens === 'smooth') {
      traces.push({ x: sm.t, y: sm.M, name: 'Suave (tanh)', mode: 'lines', line: { color: MATLAB_COLORS.blue, width: 1.6, dash: 'dash' } });
    }
    if (lens === 'all' || lens === 'linear') {
      traces.push({ x: ln.t, y: ln.M, name: 'Linealizado', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 1.5, dash: 'dot' } });
    }
    traces.push({ x: it.t, y: it.M, name: 'ITU-R P.526-15', mode: 'lines', line: { color: colItur, width: 1.5, dash: 'dashdot' } });
    traces.push({ x: [0, params.T], y: [0, 0], name: 'Umbral 0 dB', mode: 'lines', line: { color: colThreshold, width: 1.2, dash: 'dot' } });
    traces.push({
      x: [activeLens.t_M_min],
      y: [activeLens.M_min],
      text: ['Mₘᵢₙ'],
      textposition: 'bottom right',
      textfont: { color: isDark ? '#f1f5f9' : '#0f172a', size: 11 },
      mode: 'markers+text',
      name: 'Mínimo del ciclo',
      marker: {
        size: 8.5,
        symbol: 'diamond',
        color: isDark ? '#ef4444' : '#0f172a',
        line: { color: isDark ? '#f1f5f9' : '#ffffff', width: 1.4 },
      },
    });

    const guardShapes: Partial<Shape>[] = pw.guard_crossings.map(([tc]) => ({
      type: 'line',
      x0: tc,
      x1: tc,
      y0: 0,
      y1: 1,
      yref: 'paper',
      editable: false,
      line: { color: colGuard, width: 1, dash: 'dot' },
    }));

    return {
      data: traces,
      layout: matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', undefined, {
        shapes: [...baseShapes, ...guardShapes],
        annotations: [
          {
            x: (marker1T + marker2T) * 0.5,
            y: 0.16,
            xref: 'x',
            yref: 'paper',
            text: `<b>M1: ${fmt(marker1T, 2)} | M2: ${fmt(marker2T, 2)}</b><br>${readout.summary}`,
            showarrow: false,
            align: 'left',
            bgcolor: isDark ? '#182235' : '#f8fafc',
            bordercolor: isDark ? '#334155' : '#cbd5e1',
            borderwidth: 1,
            borderpad: 6,
            font: { family: 'Consolas, monospace', size: 10.5, color: isDark ? '#f1f5f9' : '#0f172a' },
          },
        ],
      }),
    };
  }, [pw, sm, ln, it, activeLens, channel, powerScale, lens, params.T, marker1T, marker2T, cursorT, theme, readout.summary]);

  const handleRelayout = (ev: Record<string, unknown>) => {
    const s0 = ev['shapes[0].x0'];
    const s1 = ev['shapes[1].x0'];
    if (typeof s0 === 'number' && Number.isFinite(s0)) {
      const clamped = Math.max(0, Math.min(params.T, s0));
      if (Math.abs(clamped - marker1T) > 1e-6) setMarkers(Number(clamped.toFixed(4)), marker2T);
    }
    if (typeof s1 === 'number' && Number.isFinite(s1)) {
      const clamped = Math.max(0, Math.min(params.T, s1));
      if (Math.abs(clamped - marker2T) > 1e-6) setMarkers(marker1T, Number(clamped.toFixed(4)));
    }
  };

  const frameTitle =
    channel === 'power'
      ? 'Potencia lineal normalizada u(t), x(t) y despeje h(t)'
      : 'Respuesta temporal filtrada, cursores sincronizados y marcadores arrastrables';

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <select
            className="hz-select"
            value={lens}
            onChange={(e) => setLens(e.target.value as LensMode)}
            aria-label="Lente del modelo"
          >
            <option value="piecewise">No suave por tramos</option>
            <option value="smooth">No lineal suave (tanh)</option>
            <option value="linear">Linealizado</option>
            <option value="all">Superponer 3 lentes</option>
          </select>
          <button
            type="button"
            className={`hz-btn ${channel === 'margin' ? 'hz-btn-primary' : ''}`}
            onClick={() => {
              setChannel('margin');
              setActiveSeries('M');
            }}
          >
            Margen M(t)
          </button>
          <button
            type="button"
            className={`hz-btn ${channel === 'power' ? 'hz-btn-primary' : ''}`}
            onClick={() => {
              setChannel('power');
              if (activeSeries === 'M') setActiveSeries('x');
            }}
          >
            Potencia u(t), x(t)
          </button>

          <select
            className="hz-select"
            value={activeSeries}
            onChange={(e) => setActiveSeries(e.target.value as ActiveSeriesId)}
            aria-label="Serie activa de marcadores"
            title="Serie inspeccionada por los marcadores M1 y M2"
          >
            <option value="M">Serie M1/M2: M(t) [dB]</option>
            <option value="x">Serie M1/M2: x(t) [–]</option>
            <option value="u">Serie M1/M2: u(t) [–]</option>
            <option value="h">Serie M1/M2: h(t) [m]</option>
          </select>

          {channel === 'power' && (
            <button
              type="button"
              className="hz-btn"
              onClick={() => setPowerScale((s) => (s === 'linear' ? 'log' : 'linear'))}
              title="Alternar escala lineal o logarítmica en potencia"
            >
              Escala: {powerScale === 'log' ? 'Log' : 'Lineal'}
            </button>
          )}
          <button
            type="button"
            className={`hz-btn ${showSignals ? 'hz-btn-primary' : ''}`}
            onClick={() => setShowSignals((v) => !v)}
            title="Explorador cuantitativo de señales y puntos críticos"
          >
            Señales
          </button>
          <button
            type="button"
            className={`hz-btn ${showFinder ? 'hz-btn-primary' : ''}`}
            onClick={() => setShowFinder((v) => !v)}
            title="Localizar máximos, mínimos y cruces de umbral"
          >
            <Search size={12} />
            Buscar
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="tabular">
          <label style={{ fontSize: 11.5 }}>
            M1:
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 56, marginLeft: 4 }}
              value={marker1T}
              step={0.05}
              min={0}
              max={params.T}
              onChange={(e) => setMarkers(parseFloat(e.target.value) || 0, marker2T)}
            />
          </label>
          <label style={{ fontSize: 11.5 }}>
            M2:
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 56, marginLeft: 4 }}
              value={marker2T}
              step={0.05}
              min={0}
              max={params.T}
              onChange={(e) => setMarkers(marker1T, parseFloat(e.target.value) || 0)}
            />
          </label>
          <span style={{ fontSize: 11.5, color: '#475569' }}>{readout.summary}</span>
        </div>
      </div>

      {showFinder && searchResults && (
        <div className="hz-metrics-bar" style={{ gap: 8 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Umbral ({SERIES_META[activeSeries].unit}):</span>
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 58 }}
              value={searchThreshold}
              step={0.1}
              onChange={(e) => setSearchThreshold(parseFloat(e.target.value) || 0)}
            />
          </label>
          <button
            type="button"
            className="hz-btn"
            style={{ height: 22, fontSize: 11 }}
            onClick={() => setMarkers(Number(searchResults.max.t.toFixed(4)), marker2T)}
          >
            Máx: {fmt(searchResults.max.value, 3)} en {fmt(searchResults.max.t, 3)} s
          </button>
          <button
            type="button"
            className="hz-btn"
            style={{ height: 22, fontSize: 11 }}
            onClick={() => setMarkers(Number(searchResults.min.t.toFixed(4)), marker2T)}
          >
            Mín: {fmt(searchResults.min.value, 3)} en {fmt(searchResults.min.t, 3)} s
          </button>
          {searchResults.crossings.slice(0, 4).map((c, idx) => (
            <button
              key={idx}
              type="button"
              className="hz-btn"
              style={{ height: 22, fontSize: 11 }}
              onClick={() => setMarkers(Number(c.t.toFixed(4)), marker2T)}
            >
              {c.label}: {fmt(c.t, 3)} s
            </button>
          ))}
        </div>
      )}

      {showSignals && activeLens && (
        <div className="hz-metrics-bar tabular" style={{ gap: 14, fontSize: 11 }}>
          <span><strong>h(t):</strong> [{fmt(Math.min(...activeLens.h), 3)}, {fmt(Math.max(...activeLens.h), 3)}] m</span>
          <span><strong>u(t):</strong> [{fmt(Math.min(...activeLens.u), 4)}, {fmt(Math.max(...activeLens.u), 4)}]</span>
          <span><strong>x(t):</strong> [{fmt(Math.min(...activeLens.x), 4)}, {fmt(Math.max(...activeLens.x), 4)}]</span>
          <span><strong>M(t):</strong> Mₘᵢₙ = {fmt(activeLens.M_min, 3)} dB en t = {fmt(activeLens.t_M_min, 3)} s</span>
          <span><strong>Cruces h=0:</strong> {pw?.guard_crossings.length ? pw.guard_crossings.map((g) => `${fmt(g[0], 3)} s`).join(', ') : 'Sin cruces'}</span>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame title={frameTitle} filename="HORIZON_respuesta_temporal">
          <ScientificPlot
            data={data}
            layout={layout}
            config={{ edits: { shapePosition: true } }}
            onRelayout={handleRelayout}
            onPointClick={(tClick) => {
              if (tClick >= 0 && tClick <= params.T) jumpToEvent(tClick);
            }}
          />
        </PlotFrame>
      </div>
    </div>
  );
};
