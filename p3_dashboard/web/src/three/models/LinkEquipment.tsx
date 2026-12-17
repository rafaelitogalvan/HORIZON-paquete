import React, { Component, Suspense, useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';

interface StationProps {
  xPos: number;
  hVis: number;
  facingDir: 1 | -1; // +1 mira hacia +X (Tx), -1 mira hacia -X (Rx)
  equipScale: number;
  stationRole: 'tx' | 'rx';
  selected?: boolean;
  onSelect?: (role: 'tx' | 'rx', point: [number, number, number]) => void;
}

class GlbErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const BlenderHeadGltf: React.FC<{
  facingDir: 1 | -1;
  selected: boolean;
}> = ({ facingDir, selected }) => {
  const gltf = useGLTF('/models/vhlp1_head.glb');
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (selected && mesh.material instanceof THREE.MeshStandardMaterial) {
          const m = mesh.material.clone();
          m.emissive.set('#d95319');
          m.emissiveIntensity = 0.22;
          mesh.material = m;
        }
      }
    });
    return root;
  }, [gltf.scene, selected]);

  // En vhlp1_head.glb v3 el collarín al mástil está en x = -0.315 m y la antena apunta hacia +X
  return (
    <group
      position={[facingDir * 0.315, 0, 0]}
      rotation={[0, facingDir === 1 ? 0 : Math.PI, 0]}
    >
      <primitive object={cloned} />
    </group>
  );
};

const BlenderFootingGltf: React.FC<{ mastScale: number }> = ({ mastScale }) => {
  const gltf = useGLTF('/models/mast_footing.glb');
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return root;
  }, [gltf.scene]);

  return (
    <group scale={[mastScale * 1.15, mastScale * 1.15, mastScale * 1.15]}>
      <primitive object={cloned} />
    </group>
  );
};

const ProceduralHeadFallback: React.FC<{
  facingDir: 1 | -1;
  accentColor: string;
  selected: boolean;
}> = ({ facingDir, accentColor, selected }) => {
  const { dishGeom, shroudGeom } = useMemo(() => {
    const dishPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const r = 0.03 + (0.14 * i) / 12;
      dishPts.push(new THREE.Vector2(r, 0.045 * (r / 0.17) ** 2));
    }
    const shroudPts = [
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.168, 0.042),
      new THREE.Vector2(0.174, 0.095),
      new THREE.Vector2(0.164, 0.095),
    ];
    return {
      dishGeom: new THREE.LatheGeometry(dishPts, 32),
      shroudGeom: new THREE.LatheGeometry(shroudPts, 32),
    };
  }, []);

  return (
    <>
      <mesh position={[facingDir * 0.14, 0, 0]} castShadow>
        <boxGeometry args={[0.11, 0.16, 0.14]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh geometry={dishGeom} position={[facingDir * 0.24, 0, 0]} rotation={[0, 0, -facingDir * (Math.PI / 2)]} castShadow>
        <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh geometry={shroudGeom} position={[facingDir * 0.22, 0, 0]} rotation={[0, 0, -facingDir * (Math.PI / 2)]} castShadow>
        <meshStandardMaterial
          color={accentColor}
          emissive={selected ? '#d95319' : '#000000'}
          emissiveIntensity={selected ? 0.25 : 0}
          metalness={0.42}
          roughness={0.44}
        />
      </mesh>
    </>
  );
};

/**
 * Ensamble CAD de estación fija de microondas 26 GHz (referencia geométrica Ø 0,30 m, 24,25–26,50 GHz).
 * Carga activos PBR reales (.glb) modelados en Blender 4.2 con mástil tubular parametrizado dinámicamente.
 * Geometría mecánica sin cálculo de patrón EM.
 */
export const RadioStationAssembly: React.FC<StationProps> = React.memo(({
  xPos,
  hVis,
  facingDir,
  equipScale,
  stationRole,
  selected = false,
  onSelect,
}) => {
  const mastScale = Math.min(equipScale, 3.6);
  const mastRadius = 0.048 * mastScale;
  const accentColor = selected ? '#d95319' : stationRole === 'tx' ? '#0d2b45' : '#008073';

  // Geometría de torre metálica reticulada piramidal (celosía CAD con 4 montantes y arriostramiento en X)
  const latticeGeometry = useMemo(() => {
    const levels = 5;
    const baseHalf = 0.42 * mastScale;
    const topHalf = 0.14 * mastScale;
    const hTower = Math.max(2.0, hVis - 0.18);
    const pts: number[] = [];
    const pushSeg = (a: [number, number, number], b: [number, number, number]) => {
      pts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    };
    const ringAt = (frac: number): [number, number, number][] => {
      const y = 0.16 + frac * hTower;
      const hw = baseHalf + (topHalf - baseHalf) * frac;
      return [
        [-hw, y, -hw],
        [hw, y, -hw],
        [hw, y, hw],
        [-hw, y, hw],
      ];
    };
    for (let lv = 0; lv < levels; lv++) {
      const r0 = ringAt(lv / levels);
      const r1 = ringAt((lv + 1) / levels);
      for (let i = 0; i < 4; i++) {
        const ni = (i + 1) % 4;
        // Montantes inclinados de esquina
        pushSeg(r0[i], r1[i]);
        // Travesaños horizontales
        pushSeg(r1[i], r1[ni]);
        // Diagonales en X por cara
        pushSeg(r0[i], r1[ni]);
        pushSeg(r0[ni], r1[i]);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geom;
  }, [hVis, mastScale]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    e.stopPropagation();
    onSelect(stationRole, [e.point.x, e.point.y, e.point.z]);
  };

  return (
    <group position={[xPos, 0, 0]} onClick={handleClick}>
      {/* Base de concreto estructural */}
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.05 * mastScale, 0.16, 1.05 * mastScale]} />
        <meshStandardMaterial color="#64748b" metalness={0.18} roughness={0.78} />
      </mesh>

      {/* Zapata anclada con cartelas y pernos (Blender GLB) */}
      <GlbErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <BlenderFootingGltf mastScale={mastScale} />
        </Suspense>
      </GlbErrorBoundary>

      {/* Torre metálica reticulada (celosía de 4 patas + arriostramiento X) */}
      <lineSegments geometry={latticeGeometry}>
        <lineBasicMaterial color="#64748b" />
      </lineSegments>

      {/* Mástil central de soporte al cabezal */}
      <mesh position={[0, hVis * 0.5 + 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[mastRadius * 0.72, mastRadius * 0.85, hVis + 0.24, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.28} />
      </mesh>

      {/* Anillo identificador superior Tx / Rx */}
      <mesh position={[0, hVis + 0.33, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.18, mastRadius * 1.18, 0.07, 20]} />
        <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.45} />
      </mesh>

      {/* Cabezal parabólico + ODU + guía de onda (Blender GLB) en línea de vista hVis */}
      <group position={[0, hVis, 0]} scale={[equipScale, equipScale, equipScale]}>
        <GlbErrorBoundary
          fallback={<ProceduralHeadFallback facingDir={facingDir} accentColor={accentColor} selected={selected} />}
        >
          <Suspense
            fallback={<ProceduralHeadFallback facingDir={facingDir} accentColor={accentColor} selected={selected} />}
          >
            <BlenderHeadGltf facingDir={facingDir} selected={selected} />
          </Suspense>
        </GlbErrorBoundary>
      </group>
    </group>
  );
});

export const BlenderObstacleCarriage: React.FC<{
  matRef: React.RefObject<THREE.MeshStandardMaterial | null>;
  opacity: number;
}> = ({ matRef, opacity }) => {
  const gltf = useGLTF('/models/obstacle_carriage.glb');
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return root;
  }, [gltf.scene]);

  return (
    <GlbErrorBoundary
      fallback={
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            ref={matRef}
            color="#334155"
            roughness={0.55}
            metalness={0.25}
            transparent={opacity < 0.99}
            opacity={opacity}
          />
        </mesh>
      }
    >
      <group>
        <primitive object={cloned} />
        {/* Envolvente semitransparente de estado físico dinámico */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.98, 0.98, 0.98]} />
          <meshStandardMaterial
            ref={matRef}
            color="#334155"
            roughness={0.48}
            metalness={0.22}
            transparent
            opacity={Math.min(0.42, opacity)}
          />
        </mesh>
      </group>
    </GlbErrorBoundary>
  );
};

try {
  useGLTF.preload('/models/vhlp1_head.glb');
  useGLTF.preload('/models/mast_footing.glb');
  useGLTF.preload('/models/obstacle_carriage.glb');
} catch {
  // Silencioso en entornos sin WebGL/DOM de assets
}
