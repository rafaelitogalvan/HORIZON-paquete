import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, useHorizonStore } from '../store/useHorizonStore';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';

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
});
