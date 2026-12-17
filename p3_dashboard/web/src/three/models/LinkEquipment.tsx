import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';

interface StationProps {
  xPos: number;
  hVis: number;
  facingDir: 1 | -1; // +1 mira hacia +X (Tx), -1 mira hacia -X (Rx)
  equipScale: number;
  stationRole: 'tx' | 'rx';
  selected?: boolean;
  onSelect?: (role: 'tx' | 'rx', point: [number, number, number]) => void;
}

/**
 * Ensamble CAD de estación fija de microondas 26 GHz (Ø 0,30 m, banda 24,25–26,50 GHz).
 * Geometría de reflector parabólico torneada por revolución (LatheGeometry), ODU con aletas disipadoras,
 * guía de onda curvada (TubeGeometry), doble abrazadera al mástil galvanizado y zapata estructural.
 * Nota: geometría meramente mecánica; el motor no calcula patrón de radiación EM.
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
  const mastRadius = 0.057 * mastScale;
  const baseW = 0.78 * Math.min(equipScale, 2.8);
  const accentColor = selected ? '#d95319' : stationRole === 'tx' ? '#0d2b45' : '#008073';

  // Perfil parabólico CAD torneado (y = eje local de radiación)
  const { dishGeom, shroudGeom, feedCableGeom } = useMemo(() => {
    const dishPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const r = 0.03 + (0.126 * i) / 12;
      const y = 0.045 * (r / 0.156) ** 2;
      dishPts.push(new THREE.Vector2(r, y));
    }
    const dish = new THREE.LatheGeometry(dishPts, 36);

    const shroudPts = [
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.156, 0.042),
      new THREE.Vector2(0.162, 0.088),
      new THREE.Vector2(0.154, 0.090),
      new THREE.Vector2(0.150, 0.046),
    ];
    const shroud = new THREE.LatheGeometry(shroudPts, 36);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(facingDir * 0.12, -0.09, 0),
      new THREE.Vector3(facingDir * 0.03, -0.18, 0.02),
      new THREE.Vector3(-facingDir * 0.04, -0.45, 0.02),
    ]);
    const cable = new THREE.TubeGeometry(curve, 16, 0.012, 8, false);

    return { dishGeom: dish, shroudGeom: shroud, feedCableGeom: cable };
  }, [facingDir]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    e.stopPropagation();
    onSelect(stationRole, [e.point.x, e.point.y, e.point.z]);
  };

  return (
    <group position={[xPos, 0, 0]} onClick={handleClick}>
      {/* Zapata estructural de concreto + pedestal */}
      <mesh position={[0, 0.09, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 1.32, 0.18, baseW * 1.32]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.08} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.21, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 0.85, 0.06, baseW * 0.85]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.25} roughness={0.65} />
      </mesh>

      {/* Brida metálica anclada con 4 pernos */}
      <mesh position={[0, 0.27, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 0.68, 0.06, baseW * 0.68]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
      </mesh>
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx * baseW * 0.25, 0.32, bz * baseW * 0.25]} castShadow>
          <cylinderGeometry args={[0.024 * mastScale * 0.5, 0.024 * mastScale * 0.5, 0.06, 8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.88} roughness={0.28} />
        </mesh>
      ))}

      {/* Collarín estabilizador intermedio */}
      <mesh position={[0, hVis * 0.52, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.42, mastRadius * 1.42, 0.14, 18]} />
        <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.32} />
      </mesh>

      {/* Mástil tubular galvanizado */}
      <mesh position={[0, hVis * 0.5 + 0.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[mastRadius, mastRadius * 1.08, hVis + 0.3, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.84} roughness={0.26} />
      </mesh>

      {/* Bajante coaxial paralelo al mástil */}
      <mesh position={[-facingDir * (mastRadius * 1.24), hVis * 0.5 + 0.1, 0]}>
        <cylinderGeometry args={[mastRadius * 0.20, mastRadius * 0.20, hVis, 10]} />
        <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.5} />
      </mesh>

      {/* Remate superior del mástil */}
      <mesh position={[0, hVis + 0.34, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.15, mastRadius * 1.15, 0.08, 20]} />
        <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.45} />
      </mesh>

      {/* Cabezal RF de microondas a altura LoS */}
      <group position={[0, hVis, 0]} scale={[equipScale, equipScale, equipScale]}>
        {/* Doble abrazadera de montaje */}
        <mesh position={[facingDir * 0.03, 0.075, 0]} castShadow>
          <boxGeometry args={[0.14, 0.036, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.34} />
        </mesh>
        <mesh position={[facingDir * 0.03, -0.075, 0]} castShadow>
          <boxGeometry args={[0.14, 0.036, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.34} />
        </mesh>
        {/* Pletina de elevación/azimut */}
        <mesh position={[facingDir * 0.088, 0, 0]} castShadow>
          <boxGeometry args={[0.03, 0.21, 0.125]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.36} />
        </mesh>

        {/* Unidad exterior de radio (ODU 0,23 × 0,23 × 0,088 m) */}
        <mesh position={[facingDir * 0.148, 0, 0]} castShadow>
          <boxGeometry args={[0.088, 0.23, 0.23]} />
          <meshStandardMaterial color="#64748b" metalness={0.58} roughness={0.4} />
        </mesh>

        {/* Aletas disipadoras de la ODU */}
        {[-0.08, -0.04, 0, 0.04, 0.08].map((zOff, idx) => (
          <mesh key={idx} position={[facingDir * 0.102, 0, zOff]} castShadow>
            <boxGeometry args={[0.02, 0.21, 0.012]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}

        {/* Puente coaxial curvo ODU → mástil */}
        <mesh geometry={feedCableGeom} castShadow>
          <meshStandardMaterial color="#0f172a" metalness={0.35} roughness={0.6} />
        </mesh>

        {/* Collarín alimentador de guía de onda */}
        <mesh
          position={[facingDir * 0.205, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.056, 0.07, 0.048, 24]} />
          <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
        </mesh>

        {/* Reflector parabólico torneado + shroud */}
        <mesh
          geometry={dishGeom}
          position={[facingDir * 0.228, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.28} />
        </mesh>

        <mesh
          geometry={shroudGeom}
          position={[facingDir * 0.212, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <meshStandardMaterial
            color={accentColor}
            emissive={selected ? '#d95319' : '#000000'}
            emissiveIntensity={selected ? 0.3 : 0}
            metalness={0.42}
            roughness={0.44}
          />
        </mesh>

        {/* Radomo plano frontal Ø 0,30 m */}
        <mesh
          position={[facingDir * 0.304, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.152, 0.152, 0.014, 36]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.04} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
});
