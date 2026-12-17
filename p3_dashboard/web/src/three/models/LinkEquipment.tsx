import React from 'react';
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
 * Ensamble CAD procedimental de estación fija de microondas 26 GHz
 * Referencia geométrica: antena parabólica con radomo Ø 0,30 m (punto a punto 24,25–26,50 GHz).
 * Geometría meramente mecánica; el motor no calcula patrón de radiación electromagnético.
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

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    e.stopPropagation();
    onSelect(stationRole, [e.point.x, e.point.y, e.point.z]);
  };

  return (
    <group position={[xPos, 0, 0]} onClick={handleClick}>
      {/* Zapata de concreto armado + pedestal */}
      <mesh position={[0, 0.09, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 1.32, 0.18, baseW * 1.32]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.08} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.21, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 0.85, 0.06, baseW * 0.85]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.25} roughness={0.65} />
      </mesh>

      {/* Brida metálica anclada con pernos */}
      <mesh position={[0, 0.27, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 0.68, 0.06, baseW * 0.68]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.38} />
      </mesh>
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx * baseW * 0.25, 0.32, bz * baseW * 0.25]} castShadow>
          <cylinderGeometry args={[0.025 * mastScale * 0.5, 0.025 * mastScale * 0.5, 0.06, 8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}

      {/* Collarín estabilizador a media altura del mástil */}
      <mesh position={[0, hVis * 0.52, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.45, mastRadius * 1.45, 0.14, 18]} />
        <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Mástil tubular de acero galvanizado */}
      <mesh position={[0, hVis * 0.5 + 0.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[mastRadius, mastRadius * 1.08, hVis + 0.3, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.28} />
      </mesh>

      {/* Bajante coaxial / guía de onda paralelo al mástil */}
      <mesh position={[-facingDir * (mastRadius * 1.25), hVis * 0.5 + 0.1, 0]}>
        <cylinderGeometry args={[mastRadius * 0.22, mastRadius * 0.22, hVis, 10]} />
        <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.55} />
      </mesh>

      {/* Tapa superior del mástil con anillo identificador */}
      <mesh position={[0, hVis + 0.34, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.15, mastRadius * 1.15, 0.08, 20]} />
        <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.45} />
      </mesh>

      {/* Cabezal RF a altura de la LoS */}
      <group position={[0, hVis, 0]} scale={[equipScale, equipScale, equipScale]}>
        {/* Doble abrazadera de montaje al mástil */}
        <mesh position={[facingDir * 0.03, 0.075, 0]} castShadow>
          <boxGeometry args={[0.14, 0.036, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.36} />
        </mesh>
        <mesh position={[facingDir * 0.03, -0.075, 0]} castShadow>
          <boxGeometry args={[0.14, 0.036, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.36} />
        </mesh>
        {/* Pletina de elevación/azimut */}
        <mesh position={[facingDir * 0.088, 0, 0]} castShadow>
          <boxGeometry args={[0.03, 0.21, 0.125]} />
          <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.38} />
        </mesh>

        {/* Unidad exterior de radio (ODU 0,23 × 0,23 × 0,085 m) */}
        <mesh position={[facingDir * 0.148, 0, 0]} castShadow>
          <boxGeometry args={[0.088, 0.23, 0.23]} />
          <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.42} />
        </mesh>

        {/* Aletas disipadoras posteriores de la ODU */}
        {[-0.08, -0.04, 0, 0.04, 0.08].map((zOff, idx) => (
          <mesh key={idx} position={[facingDir * 0.102, 0, zOff]} castShadow>
            <boxGeometry args={[0.02, 0.21, 0.012]} />
            <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.32} />
          </mesh>
        ))}

        {/* Collarín de guía de onda */}
        <mesh
          position={[facingDir * 0.205, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.056, 0.07, 0.048, 24]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
        </mesh>

        {/* Reflector parabólico posterior y cubierta protectora (shroud) */}
        <mesh
          position={[facingDir * 0.25, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.156, 0.078, 0.068, 36]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.52} roughness={0.36} />
        </mesh>

        {/* Aro perimetral del shroud */}
        <mesh
          position={[facingDir * 0.29, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.162, 0.158, 0.024, 36]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={selected ? '#d95319' : '#000000'}
            emissiveIntensity={selected ? 0.3 : 0}
            metalness={0.35}
            roughness={0.48}
          />
        </mesh>

        {/* Radomo plano frontal Ø 0,30 m */}
        <mesh
          position={[facingDir * 0.304, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.151, 0.151, 0.015, 36]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.05} roughness={0.52} />
        </mesh>
      </group>
    </group>
  );
});
