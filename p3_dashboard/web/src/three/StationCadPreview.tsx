import React from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RadioStationAssembly } from './models/LinkEquipment';
import { useThemeStore } from '../store/useThemeStore';

interface Props {
  role: 'tx' | 'rx';
  scale: number;
  onSelect: () => void;
}

/** Vista CAD de estudio ampliada que reutiliza los activos GLB reales de la estación. */
export const StationCadPreview: React.FC<Props> = ({ role, scale, onSelect }) => {
  const dir = role === 'tx' ? 1 : -1;
  const theme = useThemeStore((s) => s.theme);
  return (
    <div className="hz-cad-preview">
      <div className="hz-cad-preview-head">
        <strong>{role === 'tx' ? 'TX · 26 GHz' : 'RX · 26 GHz'}</strong>
        <button type="button" onClick={onSelect} aria-label={`Inspeccionar ${role.toUpperCase()} en escena`}>
          Foco
        </button>
      </div>
      <div className="hz-cad-preview-scene">
        <Canvas
          dpr={[1, 1.5]}
          frameloop="demand"
          gl={{ antialias: true, powerPreference: 'low-power', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
        >
          <color attach="background" args={[theme === 'dark' ? '#0f1827' : '#f1f5f9']} />
          <Environment resolution={128} frames={1}>
            <Lightformer intensity={2.4} position={[3, 6, 4]} scale={[8, 4, 1]} color="#f0f9ff" />
            <Lightformer intensity={1.3} position={[-4, 3, -3]} scale={[6, 4, 1]} color="#bae6fd" />
          </Environment>
          <PerspectiveCamera makeDefault fov={34} position={[dir * 5.2, 8.2, 6.8]} />
          <OrbitControls enableDamping minDistance={4} maxDistance={16} target={[dir * 0.45, 7.0, 0]} />
          <ambientLight intensity={0.45} />
          <hemisphereLight args={['#e8f5ff', '#1e293b', 0.9]} />
          <directionalLight position={[5, 10, 6]} intensity={1.8} color="#ffffff" />
          <directionalLight position={[-5, 4, -4]} intensity={0.75} color="#7dd3fc" />
          <RadioStationAssembly xPos={0} hVis={7} facingDir={dir} equipScale={scale} stationRole={role} />
        </Canvas>
      </div>
      <div className="hz-cad-preview-foot">
        <span>GLB CAD · Ø 0,30 m</span>
        <span>×{scale}</span>
      </div>
    </div>
  );
};
