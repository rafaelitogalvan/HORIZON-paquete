import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  Environment,
  GizmoHelper,
  GizmoViewport,
  Grid,
  Lightformer,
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
      const fovRad = (32 * Math.PI) / 180;
      const hFov = 2 * Math.atan(Math.tan(fovRad / 2) * aspect);
      const fitDist = (dM * 0.64) / Math.max(Math.tan(hFov / 2), 0.28);
      camera.position.set(dM * 0.24, hVis + Math.max(16, fitDist * 0.24), Math.max(fitDist * 0.92, dM * 0.74));
      ctrl.target.set(0, hVis * 0.58 - dM * 0.055, 0);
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

  // Meridianos longitudinales y anillos transversales científicos de la envolvente F1
  const fresnelLines = useMemo(() => {
    if (!lp) return { topPts: [] as [number, number, number][], botPts: [] as [number, number, number][], f60BotPts: [] as [number, number, number][], ribs: [] as [number, number, number][][] };
    const topPts: [number, number, number][] = [];
    const botPts: [number, number, number][] = [];
    const f60BotPts: [number, number, number][] = [];
    for (let i = 0; i < lp.x_m.length; i++) {
      const x = lp.x_m[i] - halfD;
      const r = lp.f1_upper_m[i] * scaleEy;
      topPts.push([x, hVis + r, 0]);
      botPts.push([x, hVis - r, 0]);
      f60BotPts.push([x, hVis - 0.6 * r, 0]);
    }
    const ribs: [number, number, number][][] = [];
    const ribFracs = [0.2, 0.35, 0.5, 0.65, 0.8];
    const segs = 36;
    for (const frac of ribFracs) {
      const idx = Math.min(lp.x_m.length - 1, Math.round(frac * (lp.x_m.length - 1)));
      const x = lp.x_m[idx] - halfD;
      const rPhys = lp.f1_upper_m[idx];
      const rY = rPhys * scaleEy;
      const ring: [number, number, number][] = [];
      for (let s = 0; s <= segs; s++) {
        const th = (2 * Math.PI * s) / segs;
        ring.push([x, hVis + rY * Math.sin(th), rPhys * Math.cos(th)]);
      }
      ribs.push(ring);
    }
    return { topPts, botPts, f60BotPts, ribs };
  }, [lp, halfD, hVis, scaleEy]);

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
  const losColor = hCursor < 0 ? '#ef4444' : hCursor < f1Mid ? '#f59e0b' : '#10b981';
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

      {/* Cotas físicas CAD en contraste técnico */}
      {visibility.dimensions && (
        <group>
          <Line
            points={[
              [-halfD, 0.25, dimZ],
              [halfD, 0.25, dimZ],
            ]}
            color="#38bdf8"
            lineWidth={1.4}
          />
          <Line
            points={[
              [-halfD, 0.25, 0],
              [-halfD, 0.25, dimZ + 1.4],
            ]}
            color="#64748b"
            lineWidth={1}
          />
          <Line
            points={[
              [halfD, 0.25, 0],
              [halfD, 0.25, dimZ + 1.4],
            ]}
            color="#64748b"
            lineWidth={1}
          />
          <Line
            points={[
              [obsX - obsWidth * 0.78, hVis, 0],
              [obsX - obsWidth * 0.78, hVis - f1Mid * scaleEy, 0],
            ]}
            color="#38bdf8"
            lineWidth={2}
          />
        </group>
      )}

      {/* Plano de corte transversal en s = s_obs */}
      {(visibility.crossSection || cameraPreset === 'transversal') && (
        <group>
          <mesh position={[obsX, hVis * 0.7, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[Math.max(12, obsDepth * 3), hVis * 1.8]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.10} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <Line points={sectionPoints.f1Pts} color="#38bdf8" lineWidth={2.0} />
          <Line points={sectionPoints.f60Pts} color="#f59e0b" lineWidth={1.6} dashed dashSize={0.35} gapSize={0.2} />
        </group>
      )}

      {/* 1.ª zona de Fresnel física translúcida con meridianos y costillas científicas */}
      {visibility.fresnel && fresnelGeom && (
        <group>
          <mesh
            geometry={fresnelGeom}
            onClick={(e) => handleSurfacePick('fresnel', e)}
          >
            <meshPhysicalMaterial
              color={selectedObject === 'fresnel' ? '#7dd3fc' : '#38bdf8'}
              transparent
              opacity={selectedObject === 'fresnel' ? Math.min(0.42, fresnelOpacity + 0.12) : fresnelOpacity}
              roughness={0.18}
              metalness={0.08}
              clearcoat={0.5}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {fresnelLines.topPts.length > 1 && (
            <>
              <Line points={fresnelLines.topPts} color="#38bdf8" lineWidth={1.25} transparent opacity={0.75} />
              <Line points={fresnelLines.botPts} color="#38bdf8" lineWidth={1.25} transparent opacity={0.75} />
              {fresnelLines.ribs.map((ring, idx) => (
                <Line key={`rib-${idx}`} points={ring} color="#7dd3fc" lineWidth={0.9} transparent opacity={0.45} />
              ))}
            </>
          )}
        </group>
      )}

      {/* Referencia 60 % de Fresnel (envolvente interna translúcida limpia sin wireframe) */}
      {visibility.fresnel60 && fresnel60Geom && (
        <group>
          <mesh geometry={fresnel60Geom}>
            <meshStandardMaterial
              color="#f59e0b"
              transparent
              opacity={0.15}
              roughness={0.3}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {fresnelLines.f60BotPts.length > 1 && (
            <Line points={fresnelLines.f60BotPts} color="#f59e0b" lineWidth={1.15} dashed dashSize={1.6} gapSize={1.0} />
          )}
        </group>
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
        <cylinderGeometry args={[0.28, 0.28, 1, 12]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.4} />
      </mesh>

      {/* Aro indicador de evento de contacto h(t) = 0 */}
      <mesh ref={contactRingRef} position={[obsX, hVis, 0]} rotation={[0, Math.PI / 2, 0]} visible={false}>
        <torusGeometry args={[1.6, 0.16, 12, 32]} />
        <meshStandardMaterial color="#f59e0b" emissive="#ef4444" emissiveIntensity={0.7} />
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
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      frameloop={running ? 'always' : 'demand'}
      style={{ width: '100%', height: '100%', background: 'linear-gradient(180deg, #131f2f 0%, #22344a 58%, #152130 100%)' }}
    >
      <fog attach="fog" args={['#1d2d40', dM * 1.45, dM * 4.2]} />

      {/* Iluminación de estudio PBR offline mediante Lightformers (sin CDN externo) */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.2} position={[0, 12, 8]} scale={[20, 8, 1]} color="#f0f9ff" />
        <Lightformer intensity={1.4} position={[-14, 6, -8]} scale={[14, 6, 1]} color="#bae6fd" />
        <Lightformer intensity={1.1} position={[14, 5, -6]} scale={[12, 5, 1]} color="#fef3c7" />
        <Lightformer intensity={0.6} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color="#1e293b" />
      </Environment>

      {isOrtho ? (
        <OrthographicCamera makeDefault position={[0, props.hVis, dM]} near={0.1} far={5000} />
      ) : (
        <PerspectiveCamera
          makeDefault
          fov={32}
          near={0.1}
          far={5000}
          position={[dM * 0.28, props.hVis + 32, dM * 0.78]}
        />
      )}

      <hemisphereLight args={['#e0f2fe', '#1e293b', 0.72]} />
      <ambientLight intensity={0.38} />
      <directionalLight position={[dM * 0.4, 95, 65]} intensity={1.35} color="#ffffff" castShadow />
      <directionalLight position={[-dM * 0.35, 45, -55]} intensity={0.55} color="#93c5fd" />

      {/* Terreno CAD técnico oscuro estilo CST/ParaView */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow onClick={handleTerrainClick}>
        <planeGeometry args={[dM * 5.0, dM * 4.0]} />
        <meshStandardMaterial color="#182434" roughness={0.86} metalness={0.14} />
      </mesh>

      {props.visibility.grid && (
        <Grid
          args={[dM * 1.9, dM * 1.1]}
          cellSize={10}
          cellThickness={0.55}
          cellColor="#2c415c"
          sectionSize={50}
          sectionThickness={1.15}
          sectionColor="#4e6f96"
          fadeDistance={dM * 2.8}
          position={[0, 0.015, 0]}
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
