import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { RadioStationAssembly } from './models/LinkEquipment';

interface Props {
  role: 'tx' | 'rx';
  scale: number;
  onSelect: () => void;
}

/** Enlarged engineering view. It reuses the actual station GLB assembly. */
export const StationCadPreview: React.FC<Props> = ({ role, scale, onSelect }) => (
  <div className="hz-cad-preview">
    <div className="hz-cad-preview-head">
      <strong>{role === 'tx' ? 'TX · TRANSMISOR' : 'RX · RECEPTOR'}</strong>
      <button type="button" onClick={onSelect} aria-label={`Inspeccionar ${role.toUpperCase()} en escena`}>Inspeccionar</button>
    </div>
    <div className="hz-cad-preview-scene">
      <Canvas dpr={[1, 1.5]} frameloop="demand" gl={{ antialias: true, powerPreference: 'low-power' }}>
        <color attach="background" args={['#17283b']} />
        <PerspectiveCamera makeDefault fov={38} position={[role === 'tx' ? 5.5 : -5.5, 8.1, 7.5]} />
        <OrbitControls enableDamping minDistance={5} maxDistance={18} target={[0, 6.8, 0]} />
        <ambientLight intensity={0.85} />
        <hemisphereLight args={['#e8f5ff', '#334155', 1.2]} />
        <directionalLight position={[5, 9, 6]} intensity={2.1} color="#ffffff" />
        <directionalLight position={[-5, 4, -4]} intensity={0.8} color="#99d5ff" />
        <RadioStationAssembly xPos={0} hVis={7} facingDir={role === 'tx' ? 1 : -1} equipScale={scale} stationRole={role} />
      </Canvas>
    </div>
    <div className="hz-cad-preview-foot">Cabezal CAD ampliado · escala visual ×{scale}</div>
  </div>
);
