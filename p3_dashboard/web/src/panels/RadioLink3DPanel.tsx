import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Box, ChevronDown, Crosshair, Eye, FolderTree, Layers, RotateCcw, Ruler, Sliders, X } from 'lucide-react';
import { MathFormula } from '../components/MathFormula';
import { ObstructionDetailPanel } from './ObstructionDetailPanel';
import { StationCadPreview } from '../three/StationCadPreview';
import {
  RfScene3D,
  type CameraPreset,
  type MeasurePoints,
  type SceneVisibility,
  type SelectedRfObject,
} from '../three/RfScene3D';
import { RadioLinkPanel } from './RadioLinkPanel';
import { fmt } from '../lib/format';
import { usePanelApi } from '../lib/PanelApiContext';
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
  { id: 'longitudinal', label: 'Long.' },
  { id: 'superior', label: 'Sup.' },
  { id: 'transversal', label: 'Transv.' },
  { id: 'detalle', label: 'Detalle' },
  { id: 'tx', label: 'Tx' },
  { id: 'rx', label: 'Rx' },
];

export const RadioLink3DPanel: React.FC = () => {
  const navigate = useNavigate();
  const panelApi = usePanelApi();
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
  const [fresnelOpacity, setFresnelOpacity] = useState<number>(0.22);
  const [obstacleOpacity, setObstacleOpacity] = useState<number>(0.90);
  const [treeOpen, setTreeOpen] = useState<boolean>(false);
  const [showDetailPane, setShowDetailPane] = useState<boolean>(
    () => !panelApi && typeof window !== 'undefined' && window.innerWidth >= 1120
  );
  const [dockTab, setDockTab] = useState<'all' | 'equip' | 'detail'>('all');
  const [cadDockWidth, setCadDockWidth] = useState<number>(316);
  const cadDragRef = useRef<{ x: number; w: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!cadDragRef.current) return;
      const dx = cadDragRef.current.x - e.clientX;
      setCadDockWidth(Math.max(252, Math.min(440, cadDragRef.current.w + dx)));
    };
    const onUp = () => {
      cadDragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);
  const [visibility, setVisibility] = useState<SceneVisibility>({
    tx: true,
    rx: true,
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

  const isolateObject = (target: 'tx' | 'rx' | 'obstacle' | 'fresnel') => {
    setSelectedObject(target);
    setVisibility((prev) => ({
      ...prev,
      tx: target === 'tx',
      rx: target === 'rx',
      obstacle: target === 'obstacle' || target === 'fresnel',
      fresnel: target === 'fresnel',
      fresnel60: target === 'fresnel',
      los: true,
    }));
  };

  const restoreAllVisibility = () => {
    setVisibility({
      tx: true,
      rx: true,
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
  };

  const fpsElRef = useRef<HTMLSpanElement | null>(null);
  const clipWarnRef = useRef<HTMLSpanElement | null>(null);
  const statusDomRef = useRef<HTMLSpanElement | null>(null);
  const hLiveDomRef = useRef<HTMLSpanElement | null>(null);
  const calloutDomRef = useRef<HTMLDivElement | null>(null);
  const calloutHRef = useRef<HTMLSpanElement | null>(null);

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
      <div className="hz-panel-toolbar" style={{ padding: '3px 8px', flexWrap: 'nowrap', overflowX: 'auto' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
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
          <span className="hz-tb-sep" aria-hidden="true" />

          <button
            type="button"
            className={`hz-btn ${showDetailPane ? 'hz-btn-primary' : ''}`}
            style={{ height: 25, padding: '0 7px', fontSize: 11.5 }}
            onClick={() => setShowDetailPane((v) => !v)}
            title="Mostrar u ocultar escena de detalle sincronizada de la obstrucción"
          >
            <Crosshair size={12} />
            <span className="hz-btn-label-md">Detalle Sync</span>
          </button>

          <button
            type="button"
            className={`hz-btn ${treeOpen ? 'hz-btn-primary' : ''}`}
            style={{ height: 25, padding: '0 8px', fontSize: 11.5 }}
            onClick={() => setTreeOpen((v) => !v)}
            title="Árbol de objetos CAD, aislamiento y transparencia"
          >
            <FolderTree size={12} />
            Árbol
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
                    ['tx', 'Estación transmisora Tx'],
                    ['rx', 'Estación receptora Rx'],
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
                    <strong style={{ color: '#18b9ef' }}>{visibility[key] ? '✓' : ''}</strong>
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Escalas agrupadas */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button type="button" className="hz-btn" style={{ height: 25, padding: '0 7px', fontSize: 11.5 }}>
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
            style={{ height: 25, padding: '0 7px', fontSize: 11.5 }}
            onClick={() => navigate('/perfil-2d')}
            title="Abrir página dedicada del perfil longitudinal 2D"
          >
            <Layers size={12} />
            <span className="hz-btn-label-md">Perfil 2D</span>
          </button>
        </div>
      </div>

      {/* Área 3D protagonista + escena de detalle sincronizada */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
        <RfScene3D
          hVis={hVis}
          scaleEy={scaleEy}
          equipScale={equipScale}
          obsWidth={4.5}
          obsDepth={4.5}
          fresnelOpacity={fresnelOpacity}
          obstacleOpacity={obstacleOpacity}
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
          calloutDomRef={calloutDomRef}
          calloutHRef={calloutHRef}
        />

        {/* Callout técnico proyectado en 2D junto a la cota vertical de obstrucción */}
        <div
          ref={calloutDomRef}
          className="hz-3d-callout"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: 12,
            opacity: 0,
            transition: 'opacity 0.12s ease',
          }}
        >
          <div className="hz-3d-callout-title">Obstrucción:</div>
          <div>
            <strong ref={calloutHRef}>h(t) = +{fmt(params.b, 3)} m</strong>
          </div>
          <div style={{ opacity: 0.88 }}>0,6 F₁ = {lp ? fmt(lp.clearance_60_m, 3) : '0,456'} m</div>
        </div>

        <div
          className="hz-3d-hud"
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            padding: '5px 9px',
            pointerEvents: 'none',
          }}
        >
          <span ref={statusDomRef} className="tabular" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)' }}>
            Trayectoria directa libre
          </span>
          <div className="tabular" style={{ marginTop: 3, color: 'var(--text-secondary)', fontSize: 10, letterSpacing: '0.03em' }}>
            ESCALA VISUAL · equipos ×{equipScale} · altura ×{scaleEy}
          </div>
        </div>

        {treeOpen && (
          <div
            style={{
              position: 'absolute',
              top: 42,
              left: 10,
              width: 248,
              maxHeight: 'calc(100% - 104px)',
              overflowY: 'auto',
              background: 'rgba(15, 23, 34, 0.96)',
              border: '1px solid #334a66',
              borderRadius: 4,
              padding: '8px 10px',
              fontSize: 11.5,
              color: '#e2e8f0',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              zIndex: 25,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ color: '#7dd3fc' }}>Árbol de objetos CAD</strong>
              <button type="button" className="hz-btn" style={{ height: 20, fontSize: 10.5, padding: '0 6px' }} onClick={restoreAllVisibility}>
                Restaurar
              </button>
            </div>
            {(
              [
                ['tx', 'Transmisor Tx (GLB)', true],
                ['rx', 'Receptor Rx (GLB)', true],
                ['obstacle', 'Obstáculo móvil (GLB)', true],
                ['fresnel', '1.ª Zona de Fresnel F₁', true],
                ['fresnel60', 'Envolvente 0,6 F₁', false],
                ['los', 'Trayectoria LoS', false],
                ['crossSection', 'Sección transversal', false],
                ['dimensions', 'Cotas métricas CAD', false],
              ] as [keyof SceneVisibility, string, boolean][]
            ).map(([k, lbl, canIsolate]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid #f1f5f9' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={visibility[k]}
                    onChange={(e) => setVisibility((p) => ({ ...p, [k]: e.target.checked }))}
                  />
                  <span>{lbl}</span>
                </label>
                {canIsolate && (
                  <button
                    type="button"
                    className="hz-icon-btn"
                    style={{ height: 18, fontSize: 10, padding: '0 5px' }}
                    onClick={() => isolateObject(k as 'tx' | 'rx' | 'obstacle' | 'fresnel')}
                  >
                    Aislar
                  </button>
                )}
              </div>
            ))}
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                <span>Opacidad Fresnel</span>
                <input
                  type="range"
                  min={0.04}
                  max={0.45}
                  step={0.02}
                  value={fresnelOpacity}
                  onChange={(e) => setFresnelOpacity(parseFloat(e.target.value))}
                  style={{ width: 96 }}
                />
              </label>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                <span>Opacidad obstáculo</span>
                <input
                  type="range"
                  min={0.15}
                  max={1.0}
                  step={0.05}
                  value={obstacleOpacity}
                  onChange={(e) => setObstacleOpacity(parseFloat(e.target.value))}
                  style={{ width: 96 }}
                />
              </label>
            </div>
          </div>
        )}

        {(selectedObject || measureMode || measureDelta) && (
          <div
            className="tabular"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              maxWidth: 274,
              background: 'rgba(13, 20, 30, 0.94)',
              border: '1px solid #3a546d',
              borderRadius: 4,
              padding: '8px 10px',
              fontSize: 11,
              color: '#e7eff7',
              boxShadow: '0 8px 22px rgba(0, 0, 0, 0.42)',
              zIndex: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <strong style={{ color: '#67d6fa' }}>
                {measureMode ? 'Medición CAD' : 'Inspector de objeto 3D'}
              </strong>
              <button
                type="button"
                className="hz-btn hz-btn-icon"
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
              <div style={{ color: '#a5b6c8' }}>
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
              <div>
                <div>Obstáculo dinámico · b = {fmt(params.b, 3)} m · a = {fmt(params.a, 2)} m · T = {fmt(params.T, 1)} s</div>
                <div style={{ marginTop: 4 }}>
                  <MathFormula tex="h(t) = b + a \cos\!\left(\frac{2\pi t}{T}\right)" />
                </div>
              </div>
            )}
            {!measureMode && selectedObject === 'fresnel' && (
              <div>
                <div>1.ª Zona de Fresnel · F₁ máx = {lp ? fmt(lp.F1_mid_m, 3) : '—'} m · 0,6 F₁ = {lp ? fmt(lp.clearance_60_m, 3) : '—'} m</div>
                <div style={{ marginTop: 4 }}>
                  <MathFormula tex="F_1(s) = \sqrt{\frac{\lambda\,s\,(d-s)}{d}}" />
                </div>
              </div>
            )}
            {!measureMode && (
              <div style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="hz-btn"
                  style={{ height: 21, fontSize: 10.5, padding: '0 7px' }}
                  onClick={() => setSelectedObject(null)}
                >
                  Cerrar inspector
                </button>
              </div>
            )}
          </div>
        )}

        <div
          className="tabular hz-3d-hud"
          style={{
            position: 'absolute',
            left: 10,
            bottom: 10,
            maxWidth: 'calc(100% - 140px)',
            padding: '5px 9px',
            fontSize: 10.5,
            color: 'var(--text-primary)',
            pointerEvents: 'none',
            lineHeight: 1.4,
          }}
        >
          <div>
            d = {lp ? fmt(lp.d_m, 0) : '—'} m · F₁ = {lp ? fmt(lp.F1_mid_m, 3) : '—'} m · 0,6 F₁ ={' '}
            {lp ? fmt(lp.clearance_60_m, 3) : '—'} m · <span ref={hLiveDomRef} style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>h(t) = —</span> · Ey={scaleEy}× · <span ref={fpsElRef}>En espera</span>
            <span ref={clipWarnRef} style={{ marginLeft: 8, color: 'var(--series-threshold)', fontWeight: 600 }} />
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-secondary)' }}>
            Geometría RF física (100 % y 60 % de Fresnel, sin campos EM ni Ray Tracing) · Clic en objeto para inspeccionar
          </div>
        </div>
      </div>
      {showDetailPane && (
        <>
          <div
            className="hz-cad-splitter"
            title="Arrastrar para ajustar el ancho del panel CAD"
            onMouseDown={(e) => {
              cadDragRef.current = { x: e.clientX, w: cadDockWidth };
            }}
          />
          <aside
            className="hz-cad-inspector"
            style={{ width: cadDockWidth, flexBasis: cadDockWidth }}
            aria-label="Inspección CAD del radioenlace"
          >
          <div className="hz-cad-inspector-head">
            <span className="hz-cad-inspector-title">Inspección CAD · Tx / Rx</span>
            <div className="hz-cad-tabs" role="tablist" aria-label="Vista de inspección CAD">
              <button type="button" className={`hz-cad-tab ${dockTab === 'all' ? 'active' : ''}`} onClick={() => setDockTab('all')}>
                Todo
              </button>
              <button type="button" className={`hz-cad-tab ${dockTab === 'equip' ? 'active' : ''}`} onClick={() => setDockTab('equip')}>
                Tx/Rx
              </button>
              <button type="button" className={`hz-cad-tab ${dockTab === 'detail' ? 'active' : ''}`} onClick={() => setDockTab('detail')}>
                Corte
              </button>
            </div>
          </div>
          {(dockTab === 'all' || dockTab === 'equip') && (
            <div className="hz-cad-preview-stack">
              <StationCadPreview role="tx" scale={equipScale} onSelect={() => { setSelectedObject('tx'); setCameraPreset('tx'); }} />
              <StationCadPreview role="rx" scale={equipScale} onSelect={() => { setSelectedObject('rx'); setCameraPreset('rx'); }} />
            </div>
          )}
          {(dockTab === 'all' || dockTab === 'detail') && <ObstructionDetailPanel compact={dockTab === 'all'} />}
          </aside>
        </>
      )}
      </div>
    </div>
  );
};

export default RadioLink3DPanel;
