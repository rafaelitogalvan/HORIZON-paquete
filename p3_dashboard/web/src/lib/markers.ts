import { fmt } from './format';

export type ActiveSeriesId = 'M' | 'x' | 'u' | 'h';

export interface SeriesMeta {
  id: ActiveSeriesId;
  label: string;
  unit: string;
  decimals: number;
}

export const SERIES_META: Record<ActiveSeriesId, SeriesMeta> = {
  M: { id: 'M', label: 'Margen M(t)', unit: 'dB', decimals: 3 },
  x: { id: 'x', label: 'Potencia filtrada x(t)', unit: '–', decimals: 4 },
  u: { id: 'u', label: 'Entrada al filtro u(t)', unit: '–', decimals: 4 },
  h: { id: 'h', label: 'Despeje h(t)', unit: 'm', decimals: 3 },
};

export interface MarkerReadout {
  dt_s: number;
  v1: number;
  v2: number;
  dv: number;
  ratio: number | null;
  unit: string;
  summary: string;
}

export function computeMarkerReadout(
  seriesId: ActiveSeriesId,
  t1: number,
  v1: number,
  t2: number,
  v2: number
): MarkerReadout {
  const meta = SERIES_META[seriesId];
  const dt = t2 - t1;
  const dv = v2 - v1;
  const ratio = seriesId === 'x' && Math.abs(v1) > 1e-12 ? v2 / v1 : null;

  let summary = `Δt = ${fmt(dt, 3)} s · Δ${seriesId} = ${fmt(dv, meta.decimals)}${meta.unit === '–' ? '' : ` ${meta.unit}`}`;
  if (ratio !== null) {
    summary += ` · x₂/x₁ = ${fmt(ratio, 3)}`;
  }

  return { dt_s: dt, v1, v2, dv, ratio, unit: meta.unit, summary };
}

export interface SeriesEventHit {
  label: string;
  t: number;
  value: number;
}

export function findExtremaAndCrossings(
  ts: number[],
  ys: number[],
  threshold: number
): { max: SeriesEventHit; min: SeriesEventHit; crossings: SeriesEventHit[] } {
  if (!ts.length || !ys.length) {
    const z = { label: '—', t: 0, value: 0 };
    return { max: z, min: z, crossings: [] };
  }
  let idxMax = 0;
  let idxMin = 0;
  for (let i = 1; i < ys.length; i++) {
    if (ys[i] > ys[idxMax]) idxMax = i;
    if (ys[i] < ys[idxMin]) idxMin = i;
  }

  const crossings: SeriesEventHit[] = [];
  for (let i = 0; i < ys.length - 1; i++) {
    const a = ys[i] - threshold;
    const b = ys[i + 1] - threshold;
    if ((a < 0 && b >= 0) || (a >= 0 && b < 0)) {
      const denom = ys[i + 1] - ys[i];
      const alpha = Math.abs(denom) > 1e-15 ? (threshold - ys[i]) / denom : 0;
      const tc = ts[i] + alpha * (ts[i + 1] - ts[i]);
      crossings.push({
        label: a >= 0 ? 'Cruce descendente' : 'Cruce ascendente',
        t: tc,
        value: threshold,
      });
    }
  }

  return {
    max: { label: 'Máximo', t: ts[idxMax], value: ys[idxMax] },
    min: { label: 'Mínimo', t: ts[idxMin], value: ys[idxMin] },
    crossings,
  };
}
