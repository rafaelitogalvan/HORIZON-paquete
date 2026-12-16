import React, { useMemo, useRef, useState } from 'react';
import { Box, Layers, RotateCcw } from 'lucide-react';
import { RfScene3D, type CameraPreset, type SceneVisibility } from '../three/RfScene3D';
import { RadioLinkPanel } from './RadioLinkPanel';
import { fmt } from '../lib/format';
import { useHorizonStore } from '../store/useHorizonStore';

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'isometrica', label: 'Isométrica' },
  { id: 'longitudinal', label: 'Longitudinal' },
  { id: 'detalle', label: 'Detalle obstáculo' },
  { id: 'tx', label: 'Inspección Tx' },
  { id: 'rx', label: 'Inspección Rx' },
];

export const RadioLink3DPanel: React.FC = () => {
  const webglOk = useMemo(() => detectWebGL(), []);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(webglOk ? '3d' : '2d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometrica');
  const [resetCounter, setResetCounter] = useState(0);
  const [scaleEy, setScaleEy] = useState<number>(5);
  const [equipScale, setEquipScale] = useState<number>(6);
  const [hVis, setHVis] = useState<number>(8);
  const [visibility, setVisibility] = useState<SceneVisibility>({
    los: true,
    fresnel: true,
    fresnel60: true,
    obstacle: true,
    clearance: true,
    grid: true,
    contact: true,
    dimensions: true,
  });

  const fpsElRef = useRef<HTMLSpanElement | null>(null);
  const clipWarnRef = useRef<HTMLSpanElement | null>(null);
  const statusDomRef = useRef<HTMLSpanElement | null>(null);
  const hLiveDomRef = useRef<HTMLSpanElement | null>(null);

  const lp = useHorizonStore((s) => s.simData?.link_profile);

  if (viewMode === '2d') {
    return (
      <div className="hz-panel">
        <div className="hz-panel-toolbar" style={{ padding: '4px 10px' }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>Perfil longitudinal 2D</span>
          {webglOk && (
            <button type="button" className="hz-btn hz-btn-primary" onClick={() => setViewMode('3d')}>
              <Box size={12} />
              Cambiar a visor 3D
            </button>
          )}
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <RadioLinkPanel />
        </div>
      </div>
    );
  }

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
          {CAMERA_BUTTONS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              className={`hz-btn ${cameraPreset === cam.id ? 'hz-btn-primary' : ''}`}
              onClick={() => setCameraPreset(cam.id)}
            >
              {cam.label}
            </button>
          ))}
          <button
            type="button"
            className="hz-btn hz-btn-icon"
            onClick={() => setResetCounter((c) => c + 1)}
            title="Restablecer cámara"
          >
            <RotateCcw size={12} />
          </button>

          <label style={{ fontSize: 11.5, marginLeft: 4 }}>
            Ey:
            <select
              className="hz-select"
              style={{ marginLeft: 3 }}
              value={scaleEy}
              onChange={(e) => setScaleEy(Number(e.target.value))}
              aria-label="Exageración transversal"
            >
              <option value={1}>1×</option>
              <option value={5}>5×</option>
              <option value={10}>10×</option>
              <option value={20}>20×</option>
            </select>
          </label>

          <label style={{ fontSize: 11.5 }}>
            Altura LoS:
            <input
              type="number"
              className="hz-num-input"
              style={{ width: 46, marginLeft: 3 }}
              value={hVis}
              min={3}
              max={25}
              step={1}
              title="Altura de referencia de la LoS (solo visualización)"
              onChange={(e) => setHVis(Math.max(3, parseFloat(e.target.value) || 8))}
            />
          </label>

          <label style={{ fontSize: 11.5 }}>
            Equipos:
            <select
              className="hz-select"
              style={{ marginLeft: 3 }}
              value={equipScale}
              onChange={(e) => setEquipScale(Number(e.target.value))}
              aria-label="Escala visual de equipos"
            >
              <option value={1}>1×</option>
              <option value={4}>4×</option>
              <option value={6}>6×</option>
              <option value={10}>10×</option>
            </select>
          </label>
        </div>

        <button type="button" className="hz-btn" onClick={() => setViewMode('2d')}>
          <Layers size={12} />
          Vista 2D
        </button>
      </div>

      {/* Capas de visibilidad + estado físico separado */}
      <div className="hz-metrics-bar" style={{ gap: 10, justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 11.5 }}>
          {(
            [
              ['los', 'LoS'],
              ['fresnel', '1.ª Fresnel'],
              ['fresnel60', '60 % Fresnel'],
              ['obstacle', 'Obstáculo'],
              ['clearance', 'Despeje'],
              ['dimensions', 'Cotas'],
              ['contact', 'Contacto'],
              ['grid', 'Cuadrícula'],
            ] as [keyof SceneVisibility, string][]
          ).map(([key, label]) => (
            <label key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={visibility[key]}
                onChange={(e) => setVisibility((prev) => ({ ...prev, [key]: e.target.checked }))}
              />
              {label}
            </label>
          ))}
        </div>

        <span ref={statusDomRef} className="tabular" style={{ fontSize: 11.5, fontWeight: 600, color: '#0d2b45' }}>
          Trayectoria directa libre
        </span>
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <RfScene3D
          hVis={hVis}
          scaleEy={scaleEy}
          equipScale={equipScale}
          obsWidth={4.5}
          obsDepth={4.5}
          cameraPreset={cameraPreset}
          resetCounter={resetCounter}
          visibility={visibility}
          fpsElRef={fpsElRef}
          clipWarnRef={clipWarnRef}
          statusDomRef={statusDomRef}
          hLiveDomRef={hLiveDomRef}
        />

        {/* Cotas y telemetría geométrica discreta (sin CDN) */}
        <div
          className="tabular"
          style={{
            position: 'absolute',
            left: 8,
            bottom: 8,
            background: 'rgba(255,255,255,0.92)',
            border: '1px solid #cbd5e1',
            borderRadius: 4,
            padding: '4px 8px',
            fontSize: 11,
            color: '#0f172a',
            pointerEvents: 'none',
            lineHeight: 1.45,
          }}
        >
          <div>
            d = {lp ? fmt(lp.d_m, 0) : '—'} m · F₁ máx = {lp ? fmt(lp.F1_mid_m, 3) : '—'} m · 0,6 F₁ ={' '}
            {lp ? fmt(lp.clearance_60_m, 3) : '—'} m · <span ref={hLiveDomRef}>h(t) = —</span> · Ey = {scaleEy}×, Eh ={' '}
            {equipScale}× · <span ref={fpsElRef}>-- FPS</span>
            <span ref={clipWarnRef} style={{ marginLeft: 8, color: '#a2142f', fontWeight: 600 }} />
          </div>
          <div style={{ fontSize: 10, color: '#475569' }}>
            Geometría RF (envolvente de Fresnel, no patrón de radiación EM) · Referencia mecánica Ø 0,30 m
          </div>
        </div>
      </div>
    </div>
  );
};

export default RadioLink3DPanel;
