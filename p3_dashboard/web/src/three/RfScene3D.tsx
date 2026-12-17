import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  GizmoHelper,
  GizmoViewport,
  Grid,
  Line,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { buildFresnelTubeGeometry } from './fresnelGeometry';
import { BlenderObstacleCarriage, RadioStationAssembly } from './models/LinkEquipment';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

export type CameraPreset =
  | 'isometrica'
  | 'longitudinal'
  | 'superior'
  | 'transversal'
  | 'detalle'
  | 'tx'
  | 'rx';

export type SelectedRfObject = 'tx' | 'rx' | 'obstacle' | 'fresnel' | null;

export interface SceneVisibility {
  tx: boolean;
  rx: boolean;
  los: boolean;
  fresnel: boolean;
  fresnel60: boolean;
  obstacle: boolean;
  clearance: boolean;
  grid: boolean;
  contact: boolean;
  dimensions: boolean;
  crossSection: boolean;
}

export interface MeasurePoints {
  p1: [number, number, number] | null;
  p2: [number, number, number] | null;
}

interface RfSceneProps {
  hVis: number;
  scaleEy: number;
  equipScale: number;
  obsWidth: number;
  obsDepth: number;
  fresnelOpacity: number;
  obstacleOpacity: number;
  cameraPreset: CameraPreset;
  resetCounter: number;
  visibility: SceneVisibility;
  selectedObject: SelectedRfObject;
  onSelectObject: (obj: SelectedRfObject, point?: [number, number, number]) => void;
  measureMode: boolean;
  measurePoints: MeasurePoints;
  onMeasureClick: (point: [number, number, number]) => void;
  fpsElRef: React.RefObject<HTMLSpanElement | null>;
  clipWarnRef: React.RefObject<HTMLSpanElement | null>;
  statusDomRef: React.RefObject<HTMLSpanElement | null>;
  hLiveDomRef: React.RefObject<HTMLSpanElement | null>;
}

declare global {
  interface Window {
    __HORIZON_DEBUG__?: {
      tSim: number;
      hMotor: number;
      obstacleTopPhys: number;
      blocked: boolean;
      fresnelIntrusion: boolean;
      serviceLoss: boolean;
      cameraPreset: CameraPreset;
    };
  }
}

const CameraRig: React.FC<{
  preset: CameraPreset;
  dM: number;
  hVis: number;
  obsX: number;
  equipScale: number;
  f1Mid: number;
  scaleEy: number;
  resetCounter: number;
}> = ({ preset, dM, hVis, obsX, equipScale, f1Mid, scaleEy, resetCounter }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const halfD = dM * 0.5;

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (preset === 'longitudinal') {
      camera.position.set(0, hVis * 0.68, Math.max(dM * 0.95, 60));
      ctrl.target.set(0, hVis * 0.68, 0);
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const ortho = camera as THREE.OrthographicCamera;
        const spanX = dM * 1.14;
        ortho.zoom = Math.max(1.2, size.width / spanX);
        ortho.updateProjectionMatrix();
      }
    } else if (preset === 'superior') {
      camera.position.set(0, Math.max(120, dM * 0.75), 0.01);
      ctrl.target.set(0, hVis * 0.5, 0);
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const ortho = camera as THREE.OrthographicCamera;
        const spanX = dM * 1.14;
        ortho.zoom = Math.max(1.2, size.width / spanX);
        ortho.updateProjectionMatrix();
      }
    } else if (preset === 'transversal') {
      camera.position.set(obsX - 42, hVis * 0.68, 0);
      ctrl.target.set(obsX, hVis * 0.68, 0);
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const ortho = camera as THREE.OrthographicCamera;
        const spanY = Math.max(12, hVis + f1Mid * scaleEy * 2.5);
        ortho.zoom = Math.max(4, size.height / spanY);
        ortho.updateProjectionMatrix();
      }
    } else if (preset === 'detalle') {
      camera.position.set(obsX + 18, hVis + 6, 22);
      ctrl.target.set(obsX, hVis - 0.8, 0);
    } else if (preset === 'tx') {
      const dist = Math.max(3.6, equipScale * 1.25);
      camera.position.set(-halfD + dist * 0.95, hVis + dist * 0.42, dist * 1.05);
      ctrl.target.set(-halfD + 0.15 * equipScale, hVis - 0.1 * equipScale, 0);
    } else if (preset === 'rx') {
      const dist = Math.max(3.6, equipScale * 1.25);
      camera.position.set(halfD - dist * 0.95, hVis + dist * 0.42, dist * 1.05);
      ctrl.target.set(halfD - 0.15 * equipScale, hVis - 0.1 * equipScale, 0);
    } else {
      const aspect = Math.max(0.8, size.width / Math.max(size.height, 1));
      const fovRad = (36 * Math.PI) / 180;
      const hFov = 2 * Math.atan(Math.tan(fovRad / 2) * aspect);
      const fitDist = (dM * 0.62) / Math.max(Math.tan(hFov / 2), 0.32);
      camera.position.set(dM * 0.26, hVis + Math.max(18, fitDist * 0.28), Math.max(fitDist * 0.92, dM * 0.72));
      ctrl.target.set(0, hVis * 0.65, 0);
    }
    ctrl.update();
  }, [preset, dM, halfD, hVis, obsX, equipScale, f1Mid, scaleEy, resetCounter, camera, size.width, size.height]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.495}
    />
  );
};

const DynamicRfElements: React.FC<{
  hVis: number;
  scaleEy: number;
  obsWidth: number;
  obsDepth: number;
  fresnelOpacity: number;
  obstacleOpacity: number;
  cameraPreset: CameraPreset;
  visibility: SceneVisibility;
  selectedObject: SelectedRfObject;
  onSelectObject: (obj: SelectedRfObject, point?: [number, number, number]) => void;
  measureMode: boolean;
  onMeasureClick: (point: [number, number, number]) => void;
  fpsElRef: React.RefObject<HTMLSpanElement | null>;
  clipWarnRef: React.RefObject<HTMLSpanElement | null>;
  statusDomRef: React.RefObject<HTMLSpanElement | null>;
  hLiveDomRef: React.RefObject<HTMLSpanElement | null>;
}> = ({
  hVis,
  scaleEy,
  obsWidth,
  obsDepth,
  fresnelOpacity,
  obstacleOpacity,
  cameraPreset,
  visibility,
  selectedObject,
  onSelectObject,
  measureMode,
  onMeasureClick,
  fpsElRef,
  clipWarnRef,
  statusDomRef,
  hLiveDomRef,
}) => {
  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const pw = useHorizonStore((s) => s.simData?.v0_lenses.piecewise);
  const running = useClockStore((s) => s.running);

  const obsGroupRef = useRef<THREE.Group | null>(null);
  const obsMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const contactRingRef = useRef<THREE.Mesh | null>(null);
  const clearanceMeshRef = useRef<THREE.Mesh | null>(null);
  const frameCountRef = useRef(0);
  const lastFpsTsRef = useRef(performance.now());

  const dM = lp?.d_m ?? 200;
  const halfD = dM * 0.5;
  const obsX = (lp?.obstacle_x_m ?? dM * 0.5) - halfD;
  const f1Mid = lp?.F1_mid_m ?? 0.759;

  const fresnelGeom = useMemo(() => {
    if (!lp) return null;
    return buildFresnelTubeGeometry(lp.x_m, lp.f1_upper_m, lp.d_m, hVis, scaleEy, 48);
  }, [lp, hVis, scaleEy]);

  const fresnel60Geom = useMemo(() => {
    if (!lp) return null;
    const r60 = lp.f1_upper_m.map((v) => v * 0.6);
    return buildFresnelTubeGeometry(lp.x_m, r60, lp.d_m, hVis, scaleEy, 48);
  }, [lp, hVis, scaleEy]);

  // Geometría circular de sección transversal F1 y 0.6*F1 en s = s_obs
  const sectionPoints = useMemo(() => {
    const segs = 48;
    const f1Pts: [number, number, number][] = [];
    const f60Pts: [number, number, number][] = [];
    const r1 = f1Mid * scaleEy;
    const r60 = 0.6 * f1Mid * scaleEy;
    for (let i = 0; i <= segs; i++) {
      const th = (2 * Math.PI * i) / segs;
      f1Pts.push([obsX, hVis + r1 * Math.sin(th), f1Mid * Math.cos(th)]);
      f60Pts.push([obsX, hVis + r60 * Math.sin(th), 0.6 * f1Mid * Math.cos(th)]);
    }
    return { f1Pts, f60Pts };
  }, [obsX, hVis, f1Mid, scaleEy]);

  useEffect(() => {
    return () => {
      fresnelGeom?.dispose();
      fresnel60Geom?.dispose();
    };
  }, [fresnelGeom, fresnel60Geom]);

  const updateDynamicRefs = () => {
    const tSim = useClockStore.getState().tSim;
    const hNow = pw ? interpSeries(pw.t, pw.h, tSim) : 0.439;
    const mNow = pw ? interpSeries(pw.t, pw.M, tSim) : 15.0;
    const blocked = hNow < 0;
    const intrusion = hNow < f1Mid;
    const serviceLoss = mNow < 0;

    const topPhys = hVis - hNow;
    const topVisRaw = hVis - scaleEy * hNow;
    const clipped = topVisRaw < 0.08;
    const topVis = Math.max(0.08, topVisRaw);

    if (obsGroupRef.current) {
      obsGroupRef.current.scale.set(obsWidth, topVis, obsDepth);
      obsGroupRef.current.position.set(obsX, topVis * 0.5, 0);
    }
    if (obsMatRef.current) {
      obsMatRef.current.color.set(blocked ? '#a2142f' : intrusion ? '#d97706' : '#334155');
      obsMatRef.current.emissive.set(selectedObject === 'obstacle' ? '#d95319' : '#000000');
      obsMatRef.current.emissiveIntensity = selectedObject === 'obstacle' ? 0.25 : 0;
    }
    if (contactRingRef.current) {
      contactRingRef.current.visible = visibility.contact && Math.abs(hNow) < 0.08;
    }
    if (clearanceMeshRef.current) {
      const gap = Math.abs(hVis - topVis);
      clearanceMeshRef.current.visible = visibility.clearance && gap > 0.05;
      clearanceMeshRef.current.scale.set(0.18, gap, 0.18);
      clearanceMeshRef.current.position.set(obsX + obsWidth * 0.65, (hVis + topVis) * 0.5, 0);
    }

    if (clipWarnRef.current) {
      clipWarnRef.current.textContent = clipped ? 'Por debajo del terreno visible' : '';
    }
    if (hLiveDomRef.current) {
      const sign = hNow >= 0 ? '+' : '';
      hLiveDomRef.current.textContent = `h(t) = ${sign}${hNow.toFixed(3).replace('.', ',')} m`;
    }
    if (statusDomRef.current) {
      const tags: string[] = [];
      tags.push(blocked ? 'Bloqueo geométrico' : 'Trayectoria directa libre');
      if (intrusion) tags.push('Intrusión en 1.ª zona de Fresnel');
      if (serviceLoss) tags.push('Pérdida de servicio (M < 0 dB)');
      statusDomRef.current.textContent = tags.join(' · ');
    }

    window.__HORIZON_DEBUG__ = {
      tSim,
      hMotor: hNow,
      obstacleTopPhys: topPhys,
      blocked,
      fresnelIntrusion: intrusion,
      serviceLoss,
      cameraPreset,
    };
  };

  useEffect(() => {
    updateDynamicRefs();
    if (!running && fpsElRef.current) {
      fpsElRef.current.textContent = 'En espera';
    }
  });

  useFrame(() => {
    updateDynamicRefs();
    if (!running) return;
    frameCountRef.current += 1;
    const now = performance.now();
    if (now - lastFpsTsRef.current >= 500) {
      const fps = Math.round((frameCountRef.current * 1000) / (now - lastFpsTsRef.current));
      if (fpsElRef.current) fpsElRef.current.textContent = `${fps} FPS`;
      frameCountRef.current = 0;
      lastFpsTsRef.current = now;
    }
  });

  const cursorT = useClockStore((s) => s.cursorT);
  const hCursor = pw ? interpSeries(pw.t, pw.h, cursorT) : 0.439;
  const losColor = hCursor < 0 ? '#a2142f' : hCursor < f1Mid ? '#d97706' : '#008073';
  const dimZ = Math.max(5.5, obsDepth * 1.45);

  const handleSurfacePick = (obj: SelectedRfObject, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const pt: [number, number, number] = [e.point.x, e.point.y, e.point.z];
    if (measureMode) {
      onMeasureClick(pt);
    } else {
      onSelectObject(obj, pt);
    }
  };

  return (
    <>
      {visibility.los && (
        <Line
          points={[
            [-halfD, hVis, 0],
            [halfD, hVis, 0],
          ]}
          color={losColor}
          lineWidth={2.3}
        />
      )}

      {/* Cotas físicas CAD */}
      {visibility.dimensions && (
        <group>
          <Line
            points={[
              [-halfD, 0.25, dimZ],
              [halfD, 0.25, dimZ],
            ]}
            color="#0d2b45"
            lineWidth={1.5}
          />
          <Line
            points={[
              [-halfD, 0.25, 0],
              [-halfD, 0.25, dimZ + 1.2],
            ]}
            color="#64748b"
            lineWidth={1}
          />
          <Line
            points={[
              [halfD, 0.25, 0],
              [halfD, 0.25, dimZ + 1.2],
            ]}
            color="#64748b"
            lineWidth={1}
          />
          <Line
            points={[
              [obsX - obsWidth * 0.75, hVis, 0],
              [obsX - obsWidth * 0.75, hVis - f1Mid * scaleEy, 0],
            ]}
            color="#0072bd"
            lineWidth={2}
          />
        </group>
      )}

      {/* Plano de corte transversal en s = s_obs */}
      {(visibility.crossSection || cameraPreset === 'transversal') && (
        <group>
          <mesh position={[obsX, hVis * 0.7, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[Math.max(12, obsDepth * 3), hVis * 1.8]} />
            <meshBasicMaterial color="#0072bd" transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <Line points={sectionPoints.f1Pts} color="#0072bd" lineWidth={1.8} />
          <Line points={sectionPoints.f60Pts} color="#edb120" lineWidth={1.5} dashed dashSize={0.35} gapSize={0.2} />
        </group>
      )}

      {/* 1.ª zona de Fresnel física */}
      {visibility.fresnel && fresnelGeom && (
        <mesh
          geometry={fresnelGeom}
          onClick={(e) => handleSurfacePick('fresnel', e)}
        >
          <meshStandardMaterial
            color={selectedObject === 'fresnel' ? '#0ea5e9' : '#0072bd'}
            transparent
            opacity={selectedObject === 'fresnel' ? Math.min(0.45, fresnelOpacity + 0.12) : fresnelOpacity}
            roughness={0.45}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Referencia 60 % de Fresnel */}
      {visibility.fresnel60 && fresnel60Geom && (
        <mesh geometry={fresnel60Geom}>
          <meshStandardMaterial
            color="#edb120"
            transparent
            opacity={0.16}
            wireframe
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Obstáculo CAD estructural parametrizable (Blender GLB + envolvente dinámica) */}
      {visibility.obstacle && (
        <group ref={obsGroupRef} onClick={(e) => handleSurfacePick('obstacle', e)}>
          <React.Suspense
            fallback={
              <mesh castShadow receiveShadow>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial
                  ref={obsMatRef}
                  color="#334155"
                  roughness={0.55}
                  metalness={0.25}
                  transparent={obstacleOpacity < 0.99}
                  opacity={obstacleOpacity}
                />
              </mesh>
            }
          >
            <BlenderObstacleCarriage matRef={obsMatRef} opacity={obstacleOpacity} />
          </React.Suspense>
        </group>
      )}

      {/* Cota visual de despeje entre LoS y obstáculo */}
      <mesh ref={clearanceMeshRef}>
        <cylinderGeometry args={[0.35, 0.35, 1, 12]} />
        <meshStandardMaterial color="#0d2b45" />
      </mesh>

      {/* Aro indicador de evento de contacto h(t) = 0 */}
      <mesh ref={contactRingRef} position={[obsX, hVis, 0]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <torusGeometry args={[1.4, 0.14, 12, 32]} />
        <meshStandardMaterial color="#d95319" />
      </mesh>
    </>
  );
};

export const RfScene3D: React.FC<RfSceneProps> = (props) => {
  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const running = useClockStore((s) => s.running);
  const dM = lp?.d_m ?? 200;
  const halfD = dM * 0.5;
  const obsX = (lp?.obstacle_x_m ?? dM * 0.5) - halfD;
  const f1Mid = lp?.F1_mid_m ?? 0.759;

  const isOrtho =
    props.cameraPreset === 'longitudinal' ||
    props.cameraPreset === 'superior' ||
    props.cameraPreset === 'transversal';

  const handleTerrainClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const pt: [number, number, number] = [e.point.x, e.point.y, e.point.z];
    if (props.measureMode) {
      props.onMeasureClick(pt);
    } else {
      props.onSelectObject(null);
    }
  };

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      frameloop={running ? 'always' : 'demand'}
      style={{ width: '100%', height: '100%', background: '#eef3f8' }}
    >
      <fog attach="fog" args={['#eef3f8', dM * 1.4, dM * 4.2]} />

      {isOrtho ? (
        <OrthographicCamera makeDefault position={[0, props.hVis, dM]} near={0.1} far={5000} />
      ) : (
        <PerspectiveCamera
          makeDefault
          fov={36}
          near={0.1}
          far={5000}
          position={[dM * 0.26, props.hVis + 36, dM * 0.85]}
        />
      )}

      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.68]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[dM * 0.4, 95, 65]} intensity={0.95} castShadow />
      <directionalLight position={[-dM * 0.35, 45, -55]} intensity={0.38} />

      {/* Terreno CAD extendido con niebla suave (sin bordes rectangulares abruptos) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow onClick={handleTerrainClick}>
        <planeGeometry args={[dM * 5.0, dM * 4.0]} />
        <meshStandardMaterial color="#eef3f8" roughness={0.96} />
      </mesh>

      {props.visibility.grid && (
        <Grid
          args={[dM * 1.8, dM * 1.0]}
          cellSize={10}
          cellThickness={0.55}
          cellColor="#cbd5e1"
          sectionSize={50}
          sectionThickness={1.05}
          sectionColor="#94a3b8"
          fadeDistance={dM * 2.8}
          position={[0, 0.01, 0]}
        />
      )}

      {/* Estaciones fijas Tx y Rx con ensamble CAD de microondas */}
      {props.visibility.tx && (
        <RadioStationAssembly
          xPos={-halfD}
          hVis={props.hVis}
          facingDir={1}
          equipScale={props.equipScale}
          stationRole="tx"
          selected={props.selectedObject === 'tx'}
          onSelect={(role, pt) => {
            if (props.measureMode) props.onMeasureClick(pt);
            else props.onSelectObject(role, pt);
          }}
        />
      )}
      {props.visibility.rx && (
        <RadioStationAssembly
          xPos={halfD}
          hVis={props.hVis}
          facingDir={-1}
          equipScale={props.equipScale}
          stationRole="rx"
          selected={props.selectedObject === 'rx'}
          onSelect={(role, pt) => {
            if (props.measureMode) props.onMeasureClick(pt);
            else props.onSelectObject(role, pt);
          }}
        />
      )}

      <DynamicRfElements
        hVis={props.hVis}
        scaleEy={props.scaleEy}
        obsWidth={props.obsWidth}
        obsDepth={props.obsDepth}
        fresnelOpacity={props.fresnelOpacity}
        obstacleOpacity={props.obstacleOpacity}
        cameraPreset={props.cameraPreset}
        visibility={props.visibility}
        selectedObject={props.selectedObject}
        onSelectObject={props.onSelectObject}
        measureMode={props.measureMode}
        onMeasureClick={props.onMeasureClick}
        fpsElRef={props.fpsElRef}
        clipWarnRef={props.clipWarnRef}
        statusDomRef={props.statusDomRef}
        hLiveDomRef={props.hLiveDomRef}
      />

      {/* Línea y puntos de herramienta de medición punto a punto */}
      {props.measurePoints.p1 && (
        <mesh position={props.measurePoints.p1}>
          <sphereGeometry args={[0.45, 12, 12]} />
          <meshBasicMaterial color="#d95319" />
        </mesh>
      )}
      {props.measurePoints.p2 && (
        <mesh position={props.measurePoints.p2}>
          <sphereGeometry args={[0.45, 12, 12]} />
          <meshBasicMaterial color="#0d2b45" />
        </mesh>
      )}
      {props.measurePoints.p1 && props.measurePoints.p2 && (
        <Line points={[props.measurePoints.p1, props.measurePoints.p2]} color="#d95319" lineWidth={2.2} />
      )}

      <CameraRig
        preset={props.cameraPreset}
        dM={dM}
        hVis={props.hVis}
        obsX={obsX}
        equipScale={props.equipScale}
        f1Mid={f1Mid}
        scaleEy={props.scaleEy}
        resetCounter={props.resetCounter}
      />

      {/* Gizmo de orientación CAD interactivo */}
      <GizmoHelper alignment="bottom-right" margin={[62, 62]}>
        <GizmoViewport
          axisColors={['#a2142f', '#008073', '#0072bd']}
          labelColor="#ffffff"
          labels={['X', 'Y', 'Z']}
        />
      </GizmoHelper>
    </Canvas>
  );
};
