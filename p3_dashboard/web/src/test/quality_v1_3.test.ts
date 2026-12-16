import { describe, expect, it } from 'vitest';
import {
  deleteExperiment,
  duplicateExperiment,
  exportExperimentsJson,
  importExperimentsJson,
  listExperiments,
  renameExperiment,
  saveExperiment,
  type SavedExperiment,
} from '../lib/experimentDb';
import { DEFAULT_PARAMS, serializeParams, validateSimulationParams } from '../store/useHorizonStore';

describe('HORIZON v1.3.0 — Validación y gestor de experimentos', () => {
  it('rechaza p_min >= p_max y acepta parámetros físicos válidos', () => {
    expect(validateSimulationParams(DEFAULT_PARAMS)).toBeNull();
    expect(validateSimulationParams({ ...DEFAULT_PARAMS, p_min: 12, p_max: 12 })).not.toBeNull();
    expect(validateSimulationParams({ ...DEFAULT_PARAMS, p_min: 14, p_max: 10 })).not.toBeNull();
    expect(serializeParams(DEFAULT_PARAMS)).toBe(serializeParams({ ...DEFAULT_PARAMS }));
  });

  it('guarda, renombra, duplica, exporta, importa y elimina experimentos', async () => {
    const sample: SavedExperiment = {
      id: 'EXP-TEST-1',
      nombre: 'Caso base 26 GHz',
      modelo: 'v0 + v1',
      lens: 'piecewise',
      metodo_numerico: 'Analítico por tramos',
      core_version: 'HORIZON-Core v1.1.0',
      fecha_utc: '2026-12-16T19:00:00Z',
      params: { ...DEFAULT_PARAMS },
      metricas: {
        M_min_v0_dB: 0.012,
        M_steady_v1_dB: 3.0,
        p_final_dB: 2.988,
        outage_v0_pct: 0.0,
        blocked_pct: 23.9,
        F1_mid_m: 0.759,
        period_v1: 1,
      },
      series: { t: [0, 1, 2], h: [1.0, 0.4, -0.1], M: [15.0, 12.0, 0.02] },
    };

    await saveExperiment(sample);
    let list = await listExperiments();
    expect(list.some((e) => e.id === 'EXP-TEST-1')).toBe(true);

    await renameExperiment('EXP-TEST-1', 'Caso base renombrado');
    list = await listExperiments();
    expect(list.find((e) => e.id === 'EXP-TEST-1')?.nombre).toBe('Caso base renombrado');

    const copy = await duplicateExperiment('EXP-TEST-1');
    expect(copy).not.toBeNull();
    expect(copy?.nombre).toContain('(copia)');

    const json = exportExperimentsJson(list);
    await deleteExperiment('EXP-TEST-1');
    if (copy) await deleteExperiment(copy.id);

    const imported = await importExperimentsJson(json);
    expect(imported).toBeGreaterThanOrEqual(1);
  });
});
