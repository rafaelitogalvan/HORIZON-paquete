import * as THREE from 'three';

/**
 * Construye una malla tubular 3D de la zona de Fresnel a partir de los arreglos
 * físicos x_m y f1_upper_m calculados por HORIZON-Core (sin elipses arbitrarias).
 * La exageración transversal scaleEy se aplica exclusivamente al radio alrededor del eje LoS.
 */
export function buildFresnelTubeGeometry(
  xM: number[],
  radiiM: number[],
  dM: number,
  hVis: number,
  scaleEy: number,
  radialSegments = 48
): THREE.BufferGeometry {
  const n = Math.min(xM.length, radiiM.length);
  const geom = new THREE.BufferGeometry();
  if (n < 2) return geom;

  const halfD = dM * 0.5;
  const cols = radialSegments + 1;
  const positions = new Float32Array(n * cols * 3);
  const normals = new Float32Array(n * cols * 3);
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const xPos = xM[i] - halfD;
    const rad = Math.max(0.0, radiiM[i] * scaleEy);
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (2.0 * Math.PI * j) / radialSegments;
      const ny = Math.cos(theta);
      const nz = Math.sin(theta);
      const idx = (i * cols + j) * 3;
      positions[idx] = xPos;
      positions[idx + 1] = hVis + rad * ny;
      positions[idx + 2] = rad * nz;
      normals[idx] = 0;
      normals[idx + 1] = ny;
      normals[idx + 2] = nz;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function computeFresnelMeshMaxRadius(radiiM: number[], scaleEy: number): number {
  if (!radiiM.length) return 0;
  let mx = 0;
  for (let i = 0; i < radiiM.length; i++) {
    const v = radiiM[i] * scaleEy;
    if (v > mx) mx = v;
  }
  return mx;
}
