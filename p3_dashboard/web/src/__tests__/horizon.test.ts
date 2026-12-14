import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, useHorizonStore } from '../store/useHorizonStore';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { buildFresnelTubeGeometry, computeFresnelMeshMaxRadius } from '../three/fresnelGeometry';
import { computeMarkerReadout, findExtremaAndCrossings } from '../lib/markers';
import { paramLabel, regimeLabel } from '../lib/labels';
import { fmt, fmtExp } from '../lib/format';

describe('HORIZON Frontend Engineering State & Theme', () => {
  it('mantiene parámetros base exactos de HORIZON-Core (Es = 2 dB, a = 0.60 m, tau = 0.25 s)', () => {
    expect(DEFAULT_PARAMS.b).toBeCloseTo(0.439, 6);
    expect(DEFAULT_PARAMS.a).toBeCloseTo(0.60, 6);
    expect(DEFAULT_PARAMS.tau).toBeCloseTo(0.25, 6);
    expect(DEFAULT_PARAMS.Es).toBeCloseTo(2.0, 6);
    expect(DEFAULT_PARAMS.Aa).toBeCloseTo(0.0, 6);
  });

  it('genera layout MATLAB con fondo blanco y etiquetas en español', () => {
    const layout = matlabLayout('Tiempo t [s]', 'Margen M(t) [dB]', 'Respuesta temporal');
    expect(layout.paper_bgcolor).toBe('#ffffff');
    expect(layout.plot_bgcolor).toBe('#ffffff');
    expect(MATLAB_COLORS.navy).toBe('#0D2B45');
  });

  it('permite cambiar espacio de trabajo y marcadores sin mutaciones inválidas', () => {
    const store = useHorizonStore.getState();
    store.setMarkers(1.1, 2.2);
    expect(useHorizonStore.getState().marker1T).toBe(1.1);
    expect(useHorizonStore.getState().marker2T).toBe(2.2);
  });

  it('construye malla tubular de Fresnel 3D cuyo radio máximo coincide con F1_max * scaleEy', () => {
    const dM = 200;
    const f1Max = 0.75929;
    const xM = [0, 50, 100, 150, 200];
    const radiiM = xM.map((s) => f1Max * Math.sqrt((4 * s * (dM - s)) / (dM * dM)));
    const hVis = 8;
    const scaleEy = 10;

    const maxR = computeFresnelMeshMaxRadius(radiiM, scaleEy);
    expect(maxR).toBeCloseTo(f1Max * scaleEy, 5);

    const geom = buildFresnelTubeGeometry(xM, radiiM, dM, hVis, scaleEy, 32);
    const pos = geom.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);

    let meshMaxR = 0;
    for (let i = 0; i < pos.count; i++) {
      const dy = pos.getY(i) - hVis;
      const dz = pos.getZ(i);
      const r = Math.hypot(dy, dz);
      if (r > meshMaxR) meshMaxR = r;
    }
    expect(meshMaxR).toBeCloseTo(f1Max * scaleEy, 4);
    geom.dispose();
  });

  it('calcula lecturas de marcadores M1/M2 respetando unidades físicas por serie', () => {
    const mRead = computeMarkerReadout('M', 0.5, 15.0, 2.0, 0.012);
    expect(mRead.unit).toBe('dB');
    expect(mRead.ratio).toBeNull();
    expect(mRead.summary).toContain('dB');

    const xRead = computeMarkerReadout('x', 0.5, 1.0, 2.0, 0.0316);
    expect(xRead.unit).toBe('–');
    expect(xRead.ratio).toBeCloseTo(0.0316, 4);
    expect(xRead.summary).toContain('x₂/x₁');
    expect(xRead.summary).not.toContain('dB');

    const hRead = computeMarkerReadout('h', 0.0, 1.039, 2.0, -0.161);
    expect(hRead.unit).toBe('m');
    expect(hRead.ratio).toBeNull();
    expect(hRead.summary).toContain('m');
    expect(hRead.summary).not.toContain('dB');

    const extrema = findExtremaAndCrossings([0, 1, 2, 3], [1, -1, -0.5, 1], 0);
    expect(extrema.min.t).toBe(1);
    expect(extrema.crossings.length).toBe(2);
  });

  it('traduce regímenes y parámetros sin exponer guiones bajos al usuario', () => {
    const codes = ['ESTABLE_LIBRE', 'RESCATADO_APC', 'SATURADO_BORDE', 'SATURADO_CAIDA', 'FLIP_P2', 'FLIP_OSC'];
    for (const c of codes) {
      expect(regimeLabel(c)).not.toContain('_');
    }
    const keys = ['b', 'a', 'T', 'tau', 'DeltaL', 'M0', 'Aa', 'K', 'Es', 'mr', 'p_max', 'p_min', 'b_crit', 'p_k', 'M_k', 'e_k'];
    for (const k of keys) {
      expect(paramLabel(k)).not.toContain('_');
    }
  });

  it('formatea números en español colombiano (es-CO) con coma decimal', () => {
    expect(fmt(0.759, 3)).toBe('0,759');
    expect(fmt(16.1327, 2)).toBe('16,13');
    expect(fmt(null, 2)).toBe('—');
    expect(fmtExp(1.125e-7, 2)).toContain(',');
  });
});
