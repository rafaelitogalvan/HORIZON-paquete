import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, Line, OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { buildFresnelTubeGeometry } from './fresnelGeometry';
import { RadioStationAssembly } from './models/LinkEquipment';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

export type CameraPreset = 'isometrica' | 'longitudinal' | 'detalle';

export interface SceneVisibility {
  los: boolean;
  fresnel: boolean;
  fresnel60: boolean;
  obstacle: boolean;
  clearance: boolean;
  grid: boolean;
  contact: boolean;
}

interface RfSceneProps {
  hVis: number;
  scaleEy: number;
  equipScale: number;
  obsWidth: number;
  obsDepth: number;
  cameraPreset: CameraPreset;
  resetCounter: number;
  visibility: SceneVisibility;
  fpsElRef: React.RefObject<HTMLSpanElement | null>;
  clipWarnRef: React.RefObject<HTMLSpanElement | null>;
  statusDomRef: React.RefObject<HTMLSpanElement | null>;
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
    };
  }
}

const CameraRig: React.FC<{
  preset: CameraPreset;
  dM: number;
  hVis: number;
  obsX: number;
  resetCounter: number;
}> = ({ preset, dM, hVis, obsX, resetCounter }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (preset === 'longitudinal') {
      camera.position.set(0, hVis, Math.max(dM * 0.9, 60));
      ctrl.target.set(0, hVis, 0);
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const ortho = camera as THREE.OrthographicCamera;
        const spanX = dM * 1.18;
        ortho.zoom = Math.max(1.5, size.width / spanX);
        ortho.updateProjectionMatrix();
      }
    } else if (preset === 'detalle') {
      camera.position.set(obsX + 18, hVis + 6, 22);
      ctrl.target.set(obsX, hVis - 1, 0);
    } else {
      camera.position.set(dM * 0.42, hVis + dM * 0.24, dM * 0.58);
      ctrl.target.set(0, hVis * 0.85, 0);
    }
    ctrl.update();
  }, [preset, dM, hVis, obsX, resetCounter, camera, size.width]);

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
  visibility: SceneVisibility;
  fpsElRef: React.RefObject<HTMLSpanElement | null>;
  clipWarnRef: React.RefObject<HTMLSpanElement | null>;
  statusDomRef: React.RefObject<HTMLSpanElement | null>;
}> = ({ hVis, scaleEy, obsWidth, obsDepth, visibility, fpsElRef, clipWarnRef, statusDomRef }) => {
  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const pw = useHorizonStore((s) => s.simData?.v0_lenses.piecewise);

  const obsMeshRef = useRef<THREE.Mesh | null>(null);
  const obsMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const contactRingRef = useRef<THREE.Mesh | null>(null);
  const clearanceMeshRef = useRef<THREE.Mesh | null>(null);
  const frameCountRef = useRef(0);
  const lastFpsTsRef = useRef(performance.now());

  const dM = lp?.d_m ?? 200;
  const halfD = dM * 0.5;
  const obsX = (lp?.obstacle_x_m ?? dM * 0.5) - halfD;
  const f1Mid = lp?.F1_mid_m ?? 0.759;

  // Malla 3D física de Fresnel (F1 y 0.6*F1) desde los arreglos exactos del motor
  const fresnelGeom = useMemo(() => {
    if (!lp) return null;
    return buildFresnelTubeGeometry(lp.x_m, lp.f1_upper_m, lp.d_m, hVis, scaleEy, 48);
  }, [lp, hVis, scaleEy]);

  const fresnel60Geom = useMemo(() => {
    if (!lp) return null;
    const r60 = lp.f1_upper_m.map((v) => v * 0.6);
    return buildFresnelTubeGeometry(lp.x_m, r60, lp.d_m, hVis, scaleEy, 48);
  }, [lp, hVis, scaleEy]);

  useEffect(() => {
    return () => {
      fresnelGeom?.dispose();
      fresnel60Geom?.dispose();
    };
  }, [fresnelGeom, fresnel60Geom]);

  // Mutar refs en useFrame sin disparar re-render React por fotograma
  const updateDynamicRefs = () => {
    const tSim = useClockStore.getState().tSim;
    const hNow = pw ? interpSeries(pw.t, pw.h, tSim) : 0.439;
    const mNow = pw ? interpSeries(pw.t, pw.M, tSim) : 15.0;
    const blocked = hNow < 0;
    const intrusion = hNow < f1Mid;
    const serviceLoss = mNow < 0;

    // Elevación superior física y visual del obstáculo
    const topPhys = hVis - hNow;
    const topVisRaw = hVis - scaleEy * hNow;
    const clipped = topVisRaw < 0.08;
    const topVis = Math.max(0.08, topVisRaw);

    if (obsMeshRef.current) {
      obsMeshRef.current.scale.set(obsWidth, topVis, obsDepth);
      obsMeshRef.current.position.set(obsX, topVis * 0.5, 0);
    }
    if (obsMatRef.current) {
      obsMatRef.current.color.set(blocked ? '#a2142f' : intrusion ? '#d97706' : '#334155');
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
    };
  };

  useEffect(() => {
    updateDynamicRefs();
  });

  useFrame(() => {
    updateDynamicRefs();
    frameCountRef.current += 1;
    const now = performance.now();
    if (now - lastFpsTsRef.current >= 500) {
      const fps = Math.round((frameCountRef.current * 1000) / (now - lastFpsTsRef.current));
      if (fpsElRef.current) fpsElRef.current.textContent = `${fps} FPS`;
      frameCountRef.current = 0;
      lastFpsTsRef.current = now;
    }
  });

  // Color de la LoS en el instante actual (actualizado reactivamente al pausar/buscar)
  const cursorT = useClockStore((s) => s.cursorT);
  const hCursor = pw ? interpSeries(pw.t, pw.h, cursorT) : 0.439;
  const losColor = hCursor < 0 ? '#a2142f' : hCursor < f1Mid ? '#d97706' : '#008073';

  return (
    <>
      {/* Línea de vista (LoS) */}
      {visibility.los && (
        <Line
          points={[
            [-halfD, hVis, 0],
            [halfD, hVis, 0],
          ]}
          color={losColor}
          lineWidth={2.2}
        />
      )}

      {/* 1.ª zona de Fresnel física */}
      {visibility.fresnel && fresnelGeom && (
        <mesh geometry={fresnelGeom}>
          <meshStandardMaterial
            color="#0072bd"
            transparent
            opacity={0.13}
            roughness={0.5}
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
            opacity={0.14}
            wireframe
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Obstáculo parametrizable sincronizado al reloj */}
      {visibility.obstacle && (
        <mesh ref={obsMeshRef} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial ref={obsMatRef} color="#334155" roughness={0.65} metalness={0.15} />
        </mesh>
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

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      frameloop={running ? 'always' : 'demand'}
      style={{ width: '100%', height: '100%', background: '#f4f7fa' }}
    >
      {props.cameraPreset === 'longitudinal' ? (
        <OrthographicCamera makeDefault position={[0, props.hVis, dM]} near={0.1} far={5000} />
      ) : (
        <PerspectiveCamera makeDefault fov={38} near={0.1} far={5000} position={[dM * 0.42, props.hVis + dM * 0.24, dM * 0.58]} />
      )}

      <ambientLight intensity={0.78} />
      <directionalLight position={[dM * 0.4, 90, 60]} intensity={0.85} castShadow />
      <directionalLight position={[-dM * 0.3, 40, -50]} intensity={0.35} />

      {/* Terreno neutro y cuadrícula métrica opcional */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[dM * 2.2, dM * 1.4]} />
        <meshStandardMaterial color="#eef2f6" roughness={0.95} />
      </mesh>

      {props.visibility.grid && (
        <Grid
          args={[dM * 1.6, dM * 0.9]}
          cellSize={10}
          cellThickness={0.6}
          cellColor="#cbd5e1"
          sectionSize={50}
          sectionThickness={1.1}
          sectionColor="#94a3b8"
          fadeDistance={dM * 2.5}
          position={[0, 0.01, 0]}
        />
      )}

      {/* Estaciones fijas Tx y Rx */}
      <RadioStationAssembly xPos={-halfD} hVis={props.hVis} facingDir={1} equipScale={props.equipScale} />
      <RadioStationAssembly xPos={halfD} hVis={props.hVis} facingDir={-1} equipScale={props.equipScale} />

      <DynamicRfElements
        hVis={props.hVis}
        scaleEy={props.scaleEy}
        obsWidth={props.obsWidth}
        obsDepth={props.obsDepth}
        visibility={props.visibility}
        fpsElRef={props.fpsElRef}
        clipWarnRef={props.clipWarnRef}
        statusDomRef={props.statusDomRef}
      />

      <CameraRig
        preset={props.cameraPreset}
        dM={dM}
        hVis={props.hVis}
        obsX={obsX}
        resetCounter={props.resetCounter}
      />
    </Canvas>
  );
};
