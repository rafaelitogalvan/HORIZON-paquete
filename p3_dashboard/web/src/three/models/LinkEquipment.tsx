import React from 'react';

interface StationProps {
  xPos: number;
  hVis: number;
  facingDir: 1 | -1; // +1 mira hacia +X (Tx), -1 mira hacia -X (Rx)
  equipScale: number;
  stationRole: 'tx' | 'rx';
}

/**
 * Ensamble CAD procedimental de estación fija de microondas 26 GHz
 * Referencia geométrica: antena parabólica con radomo Ø 0,30 m (tipo punto a punto 24,25–26,50 GHz).
 * Nota: modelo estrictamente geométrico; no incorpora patrón de radiación electromagnético en el motor.
 */
export const RadioStationAssembly: React.FC<StationProps> = ({
  xPos,
  hVis,
  facingDir,
  equipScale,
  stationRole,
}) => {
  const mastScale = Math.min(equipScale, 3.6);
  const mastRadius = 0.057 * mastScale;
  const baseW = 0.72 * Math.min(equipScale, 2.8);
  const accentColor = stationRole === 'tx' ? '#0d2b45' : '#008073';

  return (
    <group position={[xPos, 0, 0]}>
      {/* Zapata de concreto / base estructural */}
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 1.25, 0.16, baseW * 1.25]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.08} roughness={0.88} />
      </mesh>

      {/* Brida metálica anclada con pernos */}
      <mesh position={[0, 0.19, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW * 0.72, 0.06, baseW * 0.72]} />
        <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.45} />
      </mesh>
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx * baseW * 0.27, 0.24, bz * baseW * 0.27]} castShadow>
          <cylinderGeometry args={[0.025 * mastScale * 0.5, 0.025 * mastScale * 0.5, 0.05, 8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* Mástil tubular de acero galvanizado */}
      <mesh position={[0, hVis * 0.5 + 0.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[mastRadius, mastRadius * 1.06, hVis + 0.3, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.32} />
      </mesh>

      {/* Tapa superior del mástil con anillo identificador discreto */}
      <mesh position={[0, hVis + 0.32, 0]} castShadow>
        <cylinderGeometry args={[mastRadius * 1.08, mastRadius * 1.08, 0.06, 20]} />
        <meshStandardMaterial color={accentColor} metalness={0.35} roughness={0.5} />
      </mesh>

      {/* Cabezal RF a altura de la LoS */}
      <group position={[0, hVis, 0]} scale={[equipScale, equipScale, equipScale]}>
        {/* Doble abrazadera de montaje al mástil (MountBracket superior e inferior) */}
        <mesh position={[facingDir * 0.03, 0.07, 0]} castShadow>
          <boxGeometry args={[0.14, 0.035, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.38} />
        </mesh>
        <mesh position={[facingDir * 0.03, -0.07, 0]} castShadow>
          <boxGeometry args={[0.14, 0.035, 0.13]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.38} />
        </mesh>
        {/* Pletina vertical de ajuste azimut/elevación */}
        <mesh position={[facingDir * 0.085, 0, 0]} castShadow>
          <boxGeometry args={[0.028, 0.20, 0.12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* Unidad exterior de radio (ODU 0,23 × 0,23 × 0,085 m) */}
        <mesh position={[facingDir * 0.145, 0, 0]} castShadow>
          <boxGeometry args={[0.085, 0.23, 0.23]} />
          <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.48} />
        </mesh>

        {/* Aletas disipadoras posteriores de la ODU */}
        {[-0.08, -0.04, 0, 0.04, 0.08].map((zOff, idx) => (
          <mesh key={idx} position={[facingDir * 0.10, 0, zOff]} castShadow>
            <boxGeometry args={[0.018, 0.21, 0.012]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
          </mesh>
        ))}

        {/* Collarín de guía de onda / alimentador */}
        <mesh
          position={[facingDir * 0.20, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.055, 0.068, 0.045, 24]} />
          <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.38} />
        </mesh>

        {/* Reflector parabólico posterior y cubierta protectora (shroud) */}
        <mesh
          position={[facingDir * 0.245, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.155, 0.075, 0.065, 32]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.42} />
        </mesh>

        {/* Aro perimetral del shroud */}
        <mesh
          position={[facingDir * 0.285, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.16, 0.156, 0.022, 36]} />
          <meshStandardMaterial color={accentColor} metalness={0.3} roughness={0.55} />
        </mesh>

        {/* Radomo plano frontal Ø 0,30 m */}
        <mesh
          position={[facingDir * 0.298, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.151, 0.151, 0.014, 36]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.04} roughness={0.55} />
        </mesh>
      </group>
    </group>
  );
};
