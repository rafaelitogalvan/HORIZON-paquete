import React from 'react';

interface StationProps {
  xPos: number;
  hVis: number;
  facingDir: 1 | -1; // +1 mira hacia +X (Tx), -1 mira hacia -X (Rx)
  equipScale: number;
}

/**
 * Conjunto procedimental de estación fija 26 GHz (referencia geométrica: antena de 0,30 m):
 * BasePlate + Mast (Ø 0,114 m) + MountBracket + OutdoorUnit (0,24×0,24×0,09 m) + MicrowaveAntenna (Ø 0,30 m, prof 0,09 m).
 */
export const RadioStationAssembly: React.FC<StationProps> = ({
  xPos,
  hVis,
  facingDir,
  equipScale,
}) => {
  const mastRadius = 0.057 * Math.min(equipScale, 4);
  const baseW = 0.65 * Math.min(equipScale, 3);

  return (
    <group position={[xPos, 0, 0]}>
      {/* BasePlate estructural */}
      <mesh position={[0, 0.06, 0]} receiveShadow castShadow>
        <boxGeometry args={[baseW, 0.12, baseW]} />
        <meshStandardMaterial color="#475569" metalness={0.4} roughness={0.65} />
      </mesh>

      {/* Mast metálico galvanizado */}
      <mesh position={[0, hVis * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[mastRadius, mastRadius, hVis, 20]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Cabezal RF a altura de la LoS (ampliado por equipScale para visibilidad en enlaces de 200+ m) */}
      <group position={[0, hVis, 0]} scale={[equipScale, equipScale, equipScale]}>
        {/* MountBracket (abrazadera al mástil) */}
        <mesh position={[facingDir * 0.06, 0, 0]} castShadow>
          <boxGeometry args={[0.12, 0.10, 0.12]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.45} />
        </mesh>

        {/* OutdoorUnit (ODU 0,24 × 0,24 × 0,09 m) */}
        <mesh position={[facingDir * 0.14, 0, 0]} castShadow>
          <boxGeometry args={[0.09, 0.24, 0.24]} />
          <meshStandardMaterial color="#64748b" metalness={0.45} roughness={0.55} />
        </mesh>

        {/* MicrowaveAntenna: carcasa posterior */}
        <mesh
          position={[facingDir * 0.21, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.15, 0.09, 0.06, 28]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.45} />
        </mesh>

        {/* MicrowaveAntenna: radomo plano Ø 0,30 m, prof 0,03 m */}
        <mesh
          position={[facingDir * 0.255, 0, 0]}
          rotation={[0, 0, -facingDir * (Math.PI / 2)]}
          castShadow
        >
          <cylinderGeometry args={[0.152, 0.152, 0.03, 32]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.05} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
};
