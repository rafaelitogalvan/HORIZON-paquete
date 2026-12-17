import React, { useMemo } from 'react';
import { MathFormula } from '../components/MathFormula';
import { fmt } from '../lib/format';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

/**
 * Escena técnica de detalle sincronizada del fenómeno de obstrucción en s = s_obs.
 * Muestra en tiempo real la sección transversal F1 (100 %), 0,6 F1 (60 %), la línea de vista LoS,
 * la penetración dinámica del obstáculo h(t) y un osciloscopio sincronizado de M(t).
 */
export const ObstructionDetailPanel: React.FC = () => {
  const tSim = useClockStore((s) => s.tSim);
  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const pw = useHorizonStore((s) => s.simData?.v0_lenses.piecewise);
  const params = useHorizonStore((s) => s.params);

  const f1 = lp?.F1_mid_m ?? 0.759;
  const f60 = 0.6 * f1;
  const hNow = pw ? interpSeries(pw.t, pw.h, tSim) : params.b;
  const mNow = pw ? interpSeries(pw.t, pw.M, tSim) : params.M0;
  const xNow = pw ? interpSeries(pw.t, pw.x, tSim) : 1.0;

  const blocked = hNow < 0;
  const intrF60 = hNow < f60;
  const intrF1 = hNow < f1;
  const clearanceRatio = f1 > 1e-6 ? hNow / f1 : 0;

  // Coordenadas SVG de sección transversal (centro LoS en cy = 104, escala r1 = 62 px)
  const cx = 132;
  const cy = 104;
  const r1Px = 64;
  const r60Px = r1Px * 0.6;
  const pxPerMeter = r1Px / Math.max(f1, 0.25);
  // Tope del obstáculo: y = cy + hNow * pxPerMeter (h > 0 está debajo de LoS; h < 0 sobrepasa LoS hacia arriba)
  const crestY = Math.max(20, Math.min(186, cy + hNow * pxPerMeter));
  const obsColor = blocked ? '#ef4444' : intrF60 ? '#f59e0b' : intrF1 ? '#38bdf8' : '#10b981';

  // Sparkline sincronizado de M(t) en [0, T]
  const sparkPath = useMemo(() => {
    if (!pw || pw.t.length < 2) return '';
    const w = 236;
    const h = 58;
    const mMin = Math.min(-6, ...pw.M);
    const mMax = Math.max(16, ...pw.M);
    const span = Math.max(1, mMax - mMin);
    const step = Math.max(1, Math.floor(pw.t.length / 120));
    const pts: string[] = [];
    for (let i = 0; i < pw.t.length; i += step) {
      const px = (pw.t[i] / Math.max(params.T, 0.1)) * w;
      const py = h - ((pw.M[i] - mMin) / span) * h;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [pw, params.T]);

  const sparkZeroY = useMemo(() => {
    if (!pw || pw.M.length < 2) return 44;
    const mMin = Math.min(-6, ...pw.M);
    const mMax = Math.max(16, ...pw.M);
    return 58 - ((0 - mMin) / Math.max(1, mMax - mMin)) * 58;
  }, [pw]);

  const cursorX = (Math.min(tSim, params.T) / Math.max(params.T, 0.1)) * 236;

  return (
    <aside
      aria-label="Escena de detalle de obstrucción sincronizada"
      style={{
        width: '100%',
        flexShrink: 0,
        background: '#111a26',
        borderLeft: '1px solid #263447',
        display: 'flex',
        flexDirection: 'column',
        color: '#e6edf6',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          padding: '7px 10px',
          background: '#0d141e',
          borderBottom: '1px solid #263447',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.45px',
          textTransform: 'uppercase',
          color: '#7dd3fc',
        }}
      >
        <span>Detalle transversal · s = {lp ? fmt(lp.obstacle_x_m, 0) : '100'} m</span>
        <span
          className="tabular"
          style={{
            fontSize: 10,
            padding: '1px 5px',
            borderRadius: 2,
            background: blocked ? 'rgba(239,68,68,0.22)' : intrF1 ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)',
            color: obsColor,
            border: `1px solid ${obsColor}`,
          }}
        >
          {blocked ? 'BLOQUEO' : intrF60 ? 'INTR. 60%' : intrF1 ? 'INTR. F₁' : 'LIBRE'}
        </span>
      </div>

      {/* Sección transversal CAD sincronizada */}
      <div style={{ padding: '8px 8px 4px', background: '#142030', borderBottom: '1px solid #263447' }}>
        <svg viewBox="0 0 264 202" width="100%" style={{ display: 'block', background: 'radial-gradient(circle at 50% 50%, #1c2d42 0%, #101925 100%)', border: '1px solid #293b52', borderRadius: 3 }}>
          <defs>
            <clipPath id="hzF1Clip">
              <circle cx={cx} cy={cy} r={r1Px} />
            </clipPath>
          </defs>

          {/* Cuadrícula de sección */}
          {[40, 72, 104, 136, 168].map((y) => (
            <line key={`gy-${y}`} x1="8" y1={y} x2="256" y2={y} stroke="#223349" strokeWidth="0.7" />
          ))}
          {[68, 100, 132, 164, 196].map((x) => (
            <line key={`gx-${x}`} x1={x} y1="8" x2={x} y2="194" stroke="#223349" strokeWidth="0.7" />
          ))}

          {/* Envolvente 100% F1 */}
          <circle cx={cx} cy={cy} r={r1Px} fill="rgba(56, 189, 248, 0.14)" stroke="#38bdf8" strokeWidth="1.5" />
          {/* Envolvente 60% F1 */}
          <circle cx={cx} cy={cy} r={r60Px} fill="rgba(245, 158, 11, 0.10)" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="4 3" />

          {/* Área de penetración del obstáculo dentro de F1 */}
          {crestY < cy + r1Px && (
            <rect
              x={cx - 46}
              y={crestY}
              width="92"
              height={Math.max(0, 194 - crestY)}
              fill={blocked ? 'rgba(239, 68, 68, 0.28)' : 'rgba(245, 158, 11, 0.22)'}
              clipPath="url(#hzF1Clip)"
            />
          )}

          {/* Estructura del obstáculo móvil */}
          <rect
            x={cx - 42}
            y={crestY}
            width="84"
            height={Math.max(8, 194 - crestY)}
            fill="#243244"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          {/* Arriostramiento diagonal CAD */}
          {194 - crestY > 24 && (
            <g stroke="#475569" strokeWidth="0.9">
              <line x1={cx - 40} y1={crestY + 6} x2={cx + 40} y2={192} />
              <line x1={cx + 40} y1={crestY + 6} x2={cx - 40} y2={192} />
            </g>
          )}
          {/* Cresta superior calibrada h(t) */}
          <rect x={cx - 44} y={crestY} width="88" height="4.5" fill={obsColor} />

          {/* Eje y mira de línea de vista (LoS) */}
          <line x1="16" y1={cy} x2="248" y2={cy} stroke={blocked ? '#ef4444' : '#10b981'} strokeWidth="1.1" strokeDasharray="5 3" />
          <circle cx={cx} cy={cy} r="3.2" fill={blocked ? '#ef4444' : '#10b981'} stroke="#0b1119" strokeWidth="1" />

          {/* Cota dinámica h(t) */}
          <line x1={cx + 58} y1={cy} x2={cx + 58} y2={crestY} stroke="#e2e8f0" strokeWidth="1.2" />
          <line x1={cx + 53} y1={cy} x2={cx + 63} y2={cy} stroke="#e2e8f0" strokeWidth="1.2" />
          <line x1={cx + 53} y1={crestY} x2={cx + 63} y2={crestY} stroke="#e2e8f0" strokeWidth="1.2" />
          <text x={cx + 66} y={(cy + crestY) * 0.5 + 3} fill="#f8fafc" fontSize="9.5" fontFamily="Consolas, monospace" fontWeight="700">
            h={hNow >= 0 ? '+' : ''}{fmt(hNow, 2)}m
          </text>

          {/* Etiquetas de envolventes */}
          <text x="12" y="20" fill="#38bdf8" fontSize="9" fontFamily="Consolas, monospace">100% F₁ ({fmt(f1, 3)} m)</text>
          <text x="12" y="33" fill="#f59e0b" fontSize="9" fontFamily="Consolas, monospace">60% F₁ ({fmt(f60, 3)} m)</text>
          <text x="206" y={cy - 5} fill="#10b981" fontSize="9" fontFamily="Consolas, monospace">LoS</text>
        </svg>
      </div>

      {/* Lecturas instantáneas sincronizadas */}
      <div style={{ padding: '8px 10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, borderBottom: '1px solid #263447', fontSize: 11 }}>
        <div style={{ background: '#0b1119', border: '1px solid #223044', borderRadius: 3, padding: '5px 7px' }}>
          <div style={{ fontSize: 9.5, color: '#93a4ba', textTransform: 'uppercase' }}>Despeje h(t)</div>
          <div className="tabular" style={{ fontSize: 13, fontWeight: 700, color: obsColor }}>
            {hNow >= 0 ? '+' : ''}{fmt(hNow, 3)} m
          </div>
        </div>
        <div style={{ background: '#0b1119', border: '1px solid #223044', borderRadius: 3, padding: '5px 7px' }}>
          <div style={{ fontSize: 9.5, color: '#93a4ba', textTransform: 'uppercase' }}>Razón h / F₁</div>
          <div className="tabular" style={{ fontSize: 13, fontWeight: 700, color: '#e0f2fe' }}>
            {fmt(clearanceRatio * 100, 1)} %
          </div>
        </div>
        <div style={{ background: '#0b1119', border: '1px solid #223044', borderRadius: 3, padding: '5px 7px' }}>
          <div style={{ fontSize: 9.5, color: '#93a4ba', textTransform: 'uppercase' }}>Margen M(t)</div>
          <div className="tabular" style={{ fontSize: 13, fontWeight: 700, color: mNow < 0 ? '#f87171' : '#34d399' }}>
            {fmt(mNow, 2)} dB
          </div>
        </div>
        <div style={{ background: '#0b1119', border: '1px solid #223044', borderRadius: 3, padding: '5px 7px' }}>
          <div style={{ fontSize: 9.5, color: '#93a4ba', textTransform: 'uppercase' }}>Potencia x(t)</div>
          <div className="tabular" style={{ fontSize: 13, fontWeight: 700, color: '#bae6fd' }}>
            {fmt(xNow, 4)}
          </div>
        </div>
      </div>

      {/* Mini osciloscopio sincronizado de M(t) */}
      <div style={{ padding: '8px 10px', borderBottom: '1px solid #263447' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#93a4ba', marginBottom: 4 }}>
          <span>RESPUESTA FILTRADA M(t)</span>
          <span className="tabular" style={{ color: '#38bdf8' }}>t = {fmt(tSim, 2)} s</span>
        </div>
        <svg viewBox="0 0 236 62" width="100%" style={{ display: 'block', background: '#0b1119', border: '1px solid #223044', borderRadius: 3 }}>
          <line x1="0" y1={sparkZeroY} x2="236" y2={sparkZeroY} stroke="#ef4444" strokeWidth="0.8" strokeDasharray="3 2" />
          {sparkPath && <polyline points={sparkPath} fill="none" stroke="#38bdf8" strokeWidth="1.6" />}
          <line x1={cursorX} y1="0" x2={cursorX} y2="62" stroke="#f59e0b" strokeWidth="1.3" />
        </svg>
      </div>

      {/* Referencia matemática compacta */}
      <div style={{ padding: '8px 10px', fontSize: 10.5, color: '#93a4ba', lineHeight: 1.5 }}>
        <div style={{ marginBottom: 4, color: '#cbd5e1', fontWeight: 600 }}>Criterio geométrico (sin EM/Ray Tracing)</div>
        <div style={{ background: '#0b1119', border: '1px solid #223044', borderRadius: 3, padding: '5px 7px', color: '#e2e8f0' }}>
          <MathFormula tex="F_1(s) = \sqrt{\frac{\lambda\,s\,(d-s)}{d}}" />
        </div>
      </div>
    </aside>
  );
};
