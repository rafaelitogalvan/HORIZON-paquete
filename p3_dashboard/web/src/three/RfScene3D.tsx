import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  Edges,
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
import { RadioStationAssembly } from './models/LinkEquipment';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';
import { useThemeStore, type HorizonTheme } from '../store/useThemeStore';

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
  calloutDomRef?: React.RefObject<HTMLDivElement | null>;
  calloutHRef?: React.RefObject<HTMLSpanElement | null>;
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

/**
 * Genera una malla 3D de cresta/relieve topográfico normalizada en [-0.5, +0.5]^3
 * con la cumbre exacta calibrada en (0, +0.5, 0) para alineación estricta con h(t).
 */
function buildRidgeObstructionGeometry(): THREE.BufferGeometry {
  const segX = 14;
  const segZ = 18;
  const positions: number[] = [];
  const indices: number[] = [];

  const heightAt = (nx: number, nz: number): number => {
    // Cresta principal en x=0 con perfil de loma realista a lo largo de Z
    const ridgeMain = Math.exp(-Math.pow(nx / 0.32, 2)) * (0.62 + 0.38 * Math.exp(-Math.pow((nz + 0.08) / 0.28, 2)));
    const shoulder = 0.48 * Math.exp(-Math.pow((nx - 0.18) / 0.25, 2) - Math.pow((nz - 0.26) / 0.22, 2));
    const flank = 0.22 * Math.exp(-Math.pow((nx + 0.22) / 0.28, 2) - Math.pow((nz + 0.24) / 0.26, 2));
    const base = 0.14;
    const raw = Math.min(1.0, base + 0.86 * Math.max(ridgeMain, shoulder, flank));
    // Suavizado en los bordes para apoyar limpio sobre la base
    const edgeX = Math.max(0, 1 - Math.pow(Math.abs(nx) * 2, 4));
    const edgeZ = Math.max(0, 1 - Math.pow(Math.abs(nz) * 2, 4));
    const h = 0.08 + (raw - 0.08) * (0.25 + 0.75 * edgeX * edgeZ);
    return h;
  };

  // Normalizar para que el pico máximo sea exactamente y = +0.5 (base en y = -0.5)
  let maxH = 0;
  const gridH: number[][] = [];
  for (let iz = 0; iz <= segZ; iz++) {
    const row: number[] = [];
    const nz = iz / segZ - 0.5;
    for (let ix = 0; ix <= segX; ix++) {
      const nx = ix / segX - 0.5;
      const h = heightAt(nx, nz);
      if (h > maxH) maxH = h;
      row.push(h);
    }
    gridH.push(row);
  }

  const cols = segX + 1;
  // Vértices superiores (superficie en relieve)
  for (let iz = 0; iz <= segZ; iz++) {
    const nz = iz / segZ - 0.5;
    for (let ix = 0; ix <= segX; ix++) {
      const nx = ix / segX - 0.5;
      const y = -0.5 + (gridH[iz][ix] / maxH);
      positions.push(nx, y, nz);
    }
  }
  const topCount = (segX + 1) * (segZ + 1);
  // Vértices inferiores (base plana en y = -0.5)
  for (let iz = 0; iz <= segZ; iz++) {
    const nz = iz / segZ - 0.5;
    for (let ix = 0; ix <= segX; ix++) {
      const nx = ix / segX - 0.5;
      positions.push(nx, -0.5, nz);
    }
  }

  // Triángulos de la superficie superior
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = (iz + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Faldas laterales (cerrar el volumen)
  for (let ix = 0; ix < segX; ix++) {
    // Frente (iz = 0)
    const t0 = ix;
    const t1 = ix + 1;
    indices.push(t0, t1, topCount + t0, t1, topCount + t1, topCount + t0);
    // Fondo (iz = segZ)
    const f0 = segZ * cols + ix;
    const f1 = f0 + 1;
    indices.push(f0, topCount + f0, f1, f1, topCount + f0, topCount + f1);
  }
  for (let iz = 0; iz < segZ; iz++) {
    // Izquierda (ix = 0)
    const l0 = iz * cols;
    const l1 = (iz + 1) * cols;
    indices.push(l0, topCount + l0, l1, l1, topCount + l0, topCount + l1);
    // Derecha (ix = segX)
    const r0 = iz * cols + segX;
    const r1 = (iz + 1) * cols + segX;
    indices.push(r0, r1, topCount + r0, r1, topCount + r1, topCount + r0);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

const ThemeSceneSync: React.FC<{ theme: HorizonTheme; dM: number }> = ({ theme, dM }) => {
  const { scene, invalidate } = useThree();
  useEffect(() => {
    const bgHex = theme === 'dark' ? '#0b111e' : '#f1f5f9';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, dM * 1.7, dM * 4.8);
    invalidate();
  }, [theme, dM, scene, invalidate]);
  return null;
};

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
      const fovRad = (31 * Math.PI) / 180;
      const hFov = 2 * Math.atan(Math.tan(fovRad / 2) * aspect);
      const fitDist = (dM * 0.57) / Math.max(Math.tan(hFov / 2), 0.28);
      camera.position.set(dM * 0.20, hVis + Math.max(14, fitDist * 0.21), Math.max(fitDist * 0.86, dM * 0.66));
      ctrl.target.set(0, hVis * 0.56, 0);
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
  theme: HorizonTheme;
  visibility: SceneVisibility;
  selectedObject: SelectedRfObject;
  onSelectObject: (obj: SelectedRfObject, point?: [number, number, number]) => void;
  measureMode: boolean;
  onMeasureClick: (point: [number, number, number]) => void;
  fpsElRef: React.RefObject<HTMLSpanElement | null>;
  clipWarnRef: React.RefObject<HTMLSpanElement | null>;
  statusDomRef: React.RefObject<HTMLSpanElement | null>;
  hLiveDomRef: React.RefObject<HTMLSpanElement | null>;
  calloutDomRef?: React.RefObject<HTMLDivElement | null>;
  calloutHRef?: React.RefObject<HTMLSpanElement | null>;
}> = ({
  hVis,
  scaleEy,
  obsWidth,
  obsDepth,
  fresnelOpacity,
  obstacleOpacity,
  cameraPreset,
  theme,
  visibility,
  selectedObject,
  onSelectObject,
  measureMode,
  onMeasureClick,
  fpsElRef,
  clipWarnRef,
  statusDomRef,
  hLiveDomRef,
  calloutDomRef,
  calloutHRef,
}) => {
  const lp = useHorizonStore((s) => s.simData?.link_profile);
  const pw = useHorizonStore((s) => s.simData?.v0_lenses.piecewise);
  const running = useClockStore((s) => s.running);
  const { camera, size, invalidate } = useThree();
  const projVecRef = useRef(new THREE.Vector3());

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

  const ridgeGeom = useMemo(() => buildRidgeObstructionGeometry(), []);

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
      ridgeGeom.dispose();
    };
  }, [fresnelGeom, fresnel60Geom, ridgeGeom]);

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
      obsGroupRef.current.scale.set(obsWidth * 2.8, topVis, obsDepth * 3.6);
      obsGroupRef.current.position.set(obsX, topVis * 0.5, 0);
    }
    if (obsMatRef.current) {
      obsMatRef.current.color.set(blocked ? '#dc2626' : '#d9822b');
      obsMatRef.current.emissive.set(selectedObject === 'obstacle' ? '#f59e0b' : '#000000');
      obsMatRef.current.emissiveIntensity = selectedObject === 'obstacle' ? 0.22 : 0;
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
    if (calloutHRef?.current) {
      const sign = hNow >= 0 ? '+' : '';
      calloutHRef.current.textContent = `h(t) = ${sign}${hNow.toFixed(3).replace('.', ',')} m`;
    }
    if (calloutDomRef?.current) {
      if (!visibility.clearance || cameraPreset === 'tx' || cameraPreset === 'rx') {
        calloutDomRef.current.style.opacity = '0';
      } else {
        const v = projVecRef.current.set(obsX + 8.5, (hVis + topVis) * 0.5, 0);
        v.project(camera);
        const px = (v.x * 0.5 + 0.5) * size.width;
        const py = (-v.y * 0.5 + 0.5) * size.height;
        const clampedX = Math.max(12, Math.min(size.width - 155, px + 8));
        const clampedY = Math.max(58, Math.min(size.height - 118, py));
        calloutDomRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translateY(-50%)`;
        calloutDomRef.current.style.opacity = '1';
      }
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
    invalidate();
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
  const topVisCursor = Math.max(0.08, hVis - scaleEy * hCursor);
  const losColor = hCursor < 0 ? '#ef4444' : theme === 'dark' ? '#10b981' : '#059669';
  const dimLineColor = theme === 'dark' ? '#e2e8f0' : '#0f172a';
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
        <group renderOrder={3}>
          <Line
            points={[
              [-halfD, hVis, 0],
              [halfD, hVis, 0],
            ]}
            color={losColor}
            lineWidth={2.0}
            dashed
            dashSize={2.4}
            gapSize={1.3}
          />
          <mesh position={[obsX, hVis, 0]}>
            <sphereGeometry args={[0.52, 16, 16]} />
            <meshStandardMaterial color={losColor} emissive={losColor} emissiveIntensity={0.35} />
          </mesh>
        </group>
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

      {/* 1.ª zona de Fresnel física translúcida (100% cian/azul suave) */}
      {visibility.fresnel && fresnelGeom && (
        <group renderOrder={1}>
          <mesh
            geometry={fresnelGeom}
            renderOrder={1}
            onClick={(e) => handleSurfacePick('fresnel', e)}
          >
            <meshPhysicalMaterial
              color={selectedObject === 'fresnel' ? '#7dd3fc' : theme === 'dark' ? '#38bdf8' : '#0284c7'}
              transparent
              opacity={selectedObject === 'fresnel' ? Math.min(0.32, fresnelOpacity + 0.08) : Math.min(0.16, fresnelOpacity)}
              roughness={0.2}
              metalness={0.05}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {fresnelLines.topPts.length > 1 && (
            <>
              <Line points={fresnelLines.topPts} color={theme === 'dark' ? '#38bdf8' : '#0284c7'} lineWidth={1.25} transparent opacity={0.78} />
              <Line points={fresnelLines.botPts} color={theme === 'dark' ? '#38bdf8' : '#0284c7'} lineWidth={1.25} transparent opacity={0.78} />
              {fresnelLines.ribs.map((ring, idx) => (
                <Line key={`rib-${idx}`} points={ring} color={theme === 'dark' ? '#7dd3fc' : '#0284c7'} lineWidth={0.85} transparent opacity={0.35} />
              ))}
            </>
          )}
        </group>
      )}

      {/* Referencia 60 % de Fresnel (envolvente interna verde esmeralda) */}
      {visibility.fresnel60 && fresnel60Geom && (
        <group renderOrder={2}>
          <mesh geometry={fresnel60Geom} renderOrder={2}>
            <meshStandardMaterial
              color="#10b981"
              transparent
              opacity={0.22}
              roughness={0.3}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {fresnelLines.f60BotPts.length > 1 && (
            <Line points={fresnelLines.f60BotPts} color="#10b981" lineWidth={1.15} dashed dashSize={1.6} gapSize={1.0} />
          )}
        </group>
      )}

      {/* Obstáculo 3D en relieve ámbar/ocre con aristas sutiles */}
      {visibility.obstacle && (
        <group ref={obsGroupRef} onClick={(e) => handleSurfacePick('obstacle', e)}>
          <mesh geometry={ridgeGeom} castShadow receiveShadow>
            <meshStandardMaterial
              ref={obsMatRef}
              color="#d9822b"
              roughness={0.65}
              metalness={0.1}
              transparent={obstacleOpacity < 0.99}
              opacity={obstacleOpacity}
            />
            <Edges threshold={18} color={theme === 'dark' ? '#f59e0b' : '#b45309'} />
          </mesh>
        </group>
      )}

      {/* Cota vertical técnica desde la cresta exacta hasta el eje LoS + Callout CSS2D */}
      {visibility.clearance && (
        <group>
          <Line
            points={[
              [obsX + 5.2, topVisCursor, 0],
              [obsX + 5.2, hVis, 0],
            ]}
            color={dimLineColor}
            lineWidth={1.6}
          />
          <Line
            points={[
              [obsX, hVis, 0],
              [obsX + 7.2, hVis, 0],
            ]}
            color={dimLineColor}
            lineWidth={1.1}
          />
          <Line
            points={[
              [obsX, topVisCursor, 0],
              [obsX + 7.2, topVisCursor, 0],
            ]}
            color={dimLineColor}
            lineWidth={1.1}
          />
        </group>
      )}

      {/* Ref invisible para compatibilidad con actualización imperativa */}
      <mesh ref={clearanceMeshRef} visible={false}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
        <meshBasicMaterial visible={false} />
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
  const theme = useThemeStore((s) => s.theme);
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
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: theme === 'dark' ? 1.08 : 1.02 }}
      frameloop={running ? 'always' : 'demand'}
      style={{ width: '100%', height: '100%', background: 'var(--bg-canvas)' }}
    >
      <ThemeSceneSync theme={theme} dM={dM} />

      {/* Iluminación de estudio PBR offline mediante Lightformers (sin CDN externo) */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={theme === 'dark' ? 2.2 : 1.6} position={[0, 12, 8]} scale={[20, 8, 1]} color="#f0f9ff" />
        <Lightformer intensity={1.4} position={[-14, 6, -8]} scale={[14, 6, 1]} color="#bae6fd" />
        <Lightformer intensity={1.1} position={[14, 5, -6]} scale={[12, 5, 1]} color="#fef3c7" />
        <Lightformer intensity={0.6} position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} color={theme === 'dark' ? '#1e293b' : '#cbd5e1'} />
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

      <hemisphereLight
        args={theme === 'dark' ? ['#e0f2fe', '#1e293b', 0.75] : ['#ffffff', '#cbd5e1', 1.15]}
      />
      <ambientLight intensity={theme === 'dark' ? 0.42 : 0.65} />
      <directionalLight position={[dM * 0.4, 95, 65]} intensity={theme === 'dark' ? 1.35 : 1.5} color="#ffffff" castShadow />
      <directionalLight position={[-dM * 0.35, 45, -55]} intensity={theme === 'dark' ? 0.55 : 0.45} color="#93c5fd" />

      {/* Terreno CAD reactivo al tema */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow onClick={handleTerrainClick}>
        <planeGeometry args={[dM * 5.0, dM * 4.0]} />
        <meshStandardMaterial color={theme === 'dark' ? '#0f1827' : '#f1f5f9'} roughness={0.9} metalness={0.08} />
      </mesh>

      {props.visibility.grid && (
        <Grid
          args={[dM * 1.8, dM * 1.0]}
          cellSize={10}
          cellThickness={0.5}
          cellColor={theme === 'dark' ? '#1e293b' : '#cbd5e1'}
          sectionSize={50}
          sectionThickness={1.0}
          sectionColor={theme === 'dark' ? '#334155' : '#94a3b8'}
          fadeDistance={dM * 2.6}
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
        theme={theme}
        visibility={props.visibility}
        selectedObject={props.selectedObject}
        onSelectObject={props.onSelectObject}
        measureMode={props.measureMode}
        onMeasureClick={props.onMeasureClick}
        fpsElRef={props.fpsElRef}
        clipWarnRef={props.clipWarnRef}
        statusDomRef={props.statusDomRef}
        hLiveDomRef={props.hLiveDomRef}
        calloutDomRef={props.calloutDomRef}
        calloutHRef={props.calloutHRef}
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
