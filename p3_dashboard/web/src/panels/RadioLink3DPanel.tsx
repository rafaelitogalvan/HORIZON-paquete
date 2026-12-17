import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Box, ChevronDown, Eye, Layers, RotateCcw, Ruler, Sliders, X } from 'lucide-react';
import {
  RfScene3D,
  type CameraPreset,
  type MeasurePoints,
  type SceneVisibility,
  type SelectedRfObject,
} from '../three/RfScene3D';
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
  { id: 'isometrica', label: 'General' },
  { id: 'longitudinal', label: 'Longitudinal' },
  { id: 'superior', label: 'Superior' },
  { id: 'transversal', label: 'Transversal' },
  { id: 'detalle', label: 'Detalle' },
  { id: 'tx', label: 'Tx' },
  { id: 'rx', label: 'Rx' },
];

export const RadioLink3DPanel: React.FC = () => {
  const navigate = useNavigate();
  const webglOk = useMemo(() => detectWebGL(), []);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(webglOk ? '3d' : '2d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometrica');
  const [resetCounter, setResetCounter] = useState(0);
  const [scaleEy, setScaleEy] = useState<number>(5);
  const [equipScale, setEquipScale] = useState<number>(6);
  const [hVis, setHVis] = useState<number>(8);
  const [selectedObject, setSelectedObject] = useState<SelectedRfObject>(null);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<MeasurePoints>({ p1: null, p2: null });
  const [visibility, setVisibility] = useState<SceneVisibility>({
    los: true,
    fresnel: true,
    fresnel60: true,
    obstacle: true,
    clearance: true,
    grid: true,
    contact: true,
    dimensions: true,
    crossSection: false,
  });

  const fpsElRef = useRef<HTMLSpanElement | null>(null);
  const clipWarnRef = useRef<HTMLSpanElement | null>(null);
  const statusDomRef = useRef<HTMLSpanElement | null>(null);
  const hLiveDomRef = useRef<HTMLSpanElement | null>(null);

  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const params = useHorizonStore((s) => s.params);
  const setSelectedBlock = useHorizonStore((s) => s.setSelectedBlock);

  const handleSelectObject = (obj: SelectedRfObject) => {
    setSelectedObject(obj);
    if (obj === 'tx') setSelectedBlock('tx');
    else if (obj === 'rx') setSelectedBlock('margen');
    else if (obj === 'obstacle' || obj === 'fresnel') setSelectedBlock('canal');
  };

  const handleMeasureClick = (pt: [number, number, number]) => {
    setMeasurePoints((prev) => {
      if (!prev.p1 || (prev.p1 && prev.p2)) return { p1: pt, p2: null };
      return { p1: prev.p1, p2: pt };
    });
  };

  const measureDelta = useMemo(() => {
    const { p1, p2 } = measurePoints;
    if (!p1 || !p2) return null;
    const dx = Math.abs(p2[0] - p1[0]);
    const dyScaled = Math.abs(p2[1] - p1[1]);
    const dyPhys = dyScaled / Math.max(scaleEy, 1);
    const dz = Math.abs(p2[2] - p1[2]);
    const dist3d = Math.sqrt(dx * dx + dyPhys * dyPhys + dz * dz);
    return { dx, dyPhys, dz, dist3d };
  }, [measurePoints, scaleEy]);

  if (viewMode === '2d') {
    return (
      <div className="hz-panel">
        <div className="hz-panel-toolbar">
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
      {/* Única cinta CAD superior limpia en 1 sola fila */}
      <div className="hz-panel-toolbar" style={{ padding: '4px 10px', flexWrap: 'nowrap', overflowX: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {CAMERA_BUTTONS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              className={`hz-btn ${cameraPreset === cam.id ? 'hz-btn-primary' : ''}`}
              style={{ height: 25, padding: '0 7px', fontSize: 11.5 }}
              onClick={() => setCameraPreset(cam.id)}
            >
              {cam.label}
            </button>
          ))}
          <button
            type="button"
            className="hz-btn hz-btn-icon"
            style={{ height: 25, width: 25 }}
            onClick={() => setResetCounter((c) => c + 1)}
            title="Restablecer cámara"
          >
            <RotateCcw size={12} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          <button
            type="button"
            className={`hz-btn ${measureMode ? 'hz-btn-primary' : ''}`}
            style={{ height: 25, padding: '0 8px', fontSize: 11.5 }}
            onClick={() => {
              setMeasureMode((m) => !m);
              if (measureMode) setMeasurePoints({ p1: null, p2: null });
            }}
            title="Medición punto a punto"
          >
            <Ruler size={12} />
            Medir
          </button>

          {/* Capas agrupadas en menú desplegable */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button type="button" className="hz-btn" style={{ height: 25, padding: '0 8px', fontSize: 11.5 }}>
                <Eye size={12} />
                Capas
                <ChevronDown size={11} />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="hz-dropdown-content" sideOffset={6} align="end">
                {(
                  [
                    ['los', 'Línea de vista (LoS)'],
                    ['fresnel', '1.ª zona de Fresnel'],
                    ['fresnel60', 'Referencia 60 % Fresnel'],
                    ['obstacle', 'Obstáculo dinámico'],
                    ['clearance', 'Cota de despeje'],
                    ['dimensions', 'Cotas métricas'],
                    ['crossSection', 'Plano de corte transversal'],
                    ['contact', 'Indicador de contacto h = 0'],
                    ['grid', 'Cuadrícula de terreno'],
                  ] as [keyof SceneVisibility, string][]
                ).map(([key, label]) => (
                  <DropdownMenu.CheckboxItem
                    key={key}
                    className="hz-dropdown-item"
                    checked={visibility[key]}
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(checked) =>
                      setVisibility((prev) => ({ ...prev, [key]: Boolean(checked) }))
                    }
                  >
                    <span>{label}</span>
                    <strong style={{ color: '#0d2b45' }}>{visibility[key] ? '✓' : ''}</strong>
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Escalas agrupadas */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button type="button" className="hz-btn" style={{ height: 26 }}>
                <Sliders size={12} />
                Escala ({scaleEy}×)
                <ChevronDown size={11} />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="hz-dropdown-content" sideOffset={6} align="end" style={{ padding: 10, minWidth: 220 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Exageración transversal (Ey):</span>
                    <select className="hz-select" value={scaleEy} onChange={(e) => setScaleEy(Number(e.target.value))}>
                      <option value={1}>1×</option>
                      <option value={5}>5×</option>
                      <option value={10}>10×</option>
                      <option value={20}>20×</option>
                    </select>
                  </label>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Altura visual LoS [m]:</span>
                    <input
                      type="number"
                      className="hz-num-input"
                      style={{ width: 54 }}
                      value={hVis}
                      min={3}
                      max={25}
                      step={1}
                      onChange={(e) => setHVis(Math.max(3, parseFloat(e.target.value) || 8))}
                    />
                  </label>
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Escala de equipos:</span>
                    <select className="hz-select" value={equipScale} onChange={(e) => setEquipScale(Number(e.target.value))}>
                      <option value={1}>1×</option>
                      <option value={4}>4×</option>
                      <option value={6}>6×</option>
                      <option value={10}>10×</option>
                    </select>
                  </label>
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <button
            type="button"
            className="hz-btn"
            style={{ height: 26 }}
            onClick={() => navigate('/perfil-2d')}
            title="Abrir página dedicada del perfil longitudinal 2D"
          >
            <Layers size={12} />
            Perfil 2D
          </button>
        </div>
      </div>

      {/* Área 3D protagonista (> 92 % del viewport del panel) */}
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
          selectedObject={selectedObject}
          onSelectObject={handleSelectObject}
          measureMode={measureMode}
          measurePoints={measurePoints}
          onMeasureClick={handleMeasureClick}
          fpsElRef={fpsElRef}
          clipWarnRef={clipWarnRef}
          statusDomRef={statusDomRef}
          hLiveDomRef={hLiveDomRef}
        />

        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            background: 'rgba(255,255,255,0.90)',
            border: '1px solid #cbd5e1',
            borderRadius: 4,
            padding: '3px 8px',
            pointerEvents: 'none',
          }}
        >
          <span ref={statusDomRef} className="tabular" style={{ fontSize: 11, fontWeight: 600, color: '#0d2b45' }}>
            Trayectoria directa libre
          </span>
        </div>

        {(selectedObject || measureMode || measureDelta) && (
          <div
            className="tabular"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              maxWidth: 270,
              background: 'rgba(255,255,255,0.95)',
              border: '1px solid #cbd5e1',
              borderRadius: 5,
              padding: '7px 10px',
              fontSize: 11,
              color: '#0f172a',
              boxShadow: '0 4px 14px rgba(15,23,42,0.10)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <strong style={{ color: '#0d2b45' }}>
                {measureMode ? 'Medición CAD' : 'Inspector de objeto 3D'}
              </strong>
              <button
                type="button"
                className="hz-icon-btn"
                style={{ height: 18, width: 18 }}
                onClick={() => {
                  setSelectedObject(null);
                  setMeasurePoints({ p1: null, p2: null });
                  setMeasureMode(false);
                }}
              >
                <X size={10} />
              </button>
            </div>
            {measureMode && !measureDelta && (
              <div style={{ color: '#475569' }}>
                {measurePoints.p1 ? 'Seleccione el 2.º punto en la escena…' : 'Haga clic en dos puntos para medir distancias físicas.'}
              </div>
            )}
            {measureDelta && (
              <div>
                ΔX = {fmt(measureDelta.dx, 2)} m · ΔY fís. = {fmt(measureDelta.dyPhys, 3)} m · ΔZ = {fmt(measureDelta.dz, 2)} m
                <br />
                <strong>Distancia D = {fmt(measureDelta.dist3d, 3)} m</strong>
              </div>
            )}
            {!measureMode && selectedObject === 'tx' && (
              <div>Estación Tx fija · f = {fmt(params.f_ghz, 1)} GHz · Ø ref. = 0,30 m · Techo pₘₐₓ = {fmt(params.p_max, 1)} dB</div>
            )}
            {!measureMode && selectedObject === 'rx' && (
              <div>Estación Rx fija · filtro τ = {fmt(params.tau, 2)} s · M₀ = {fmt(params.M0, 1)} dB</div>
            )}
            {!measureMode && selectedObject === 'obstacle' && (
              <div>Obstáculo dinámico · b = {fmt(params.b, 3)} m · a = {fmt(params.a, 2)} m · T = {fmt(params.T, 1)} s</div>
            )}
            {!measureMode && selectedObject === 'fresnel' && (
              <div>1.ª Zona de Fresnel · F₁ máx = {lp ? fmt(lp.F1_mid_m, 3) : '—'} m · 0,6 F₁ = {lp ? fmt(lp.clearance_60_m, 3) : '—'} m</div>
            )}
          </div>
        )}

        <div
          className="tabular"
          style={{
            position: 'absolute',
            left: 10,
            bottom: 10,
            maxWidth: 'calc(100% - 140px)',
            background: 'rgba(255,255,255,0.92)',
            border: '1px solid #cbd5e1',
            borderRadius: 4,
            padding: '4px 8px',
            fontSize: 10.5,
            color: '#0f172a',
            pointerEvents: 'none',
            lineHeight: 1.35,
          }}
        >
          <div>
            d = {lp ? fmt(lp.d_m, 0) : '—'} m · F₁ = {lp ? fmt(lp.F1_mid_m, 3) : '—'} m · 0,6 F₁ ={' '}
            {lp ? fmt(lp.clearance_60_m, 3) : '—'} m · <span ref={hLiveDomRef}>h(t) = —</span> · Ey={scaleEy}× · <span ref={fpsElRef}>En espera</span>
            <span ref={clipWarnRef} style={{ marginLeft: 8, color: '#a2142f', fontWeight: 600 }} />
          </div>
          <div style={{ fontSize: 9.5, color: '#475569' }}>
            Geometría RF (envolvente física de Fresnel, sin patrón EM ni Ray Tracing) · Clic en objeto para inspeccionar
          </div>
        </div>
      </div>
    </div>
  );
};

export default RadioLink3DPanel;
