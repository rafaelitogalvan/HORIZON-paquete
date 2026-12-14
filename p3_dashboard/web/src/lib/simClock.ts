import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

let started = false;
let rafId = 0;

/** Interpolación lineal sobre arreglos numéricos calculados por HORIZON-Core (sin duplicar ecuaciones). */
export function interpSeries(xs: number[] | undefined, ys: number[] | undefined, xq: number): number {
  if (!xs || !ys || xs.length === 0 || ys.length === 0) return 0;
  if (xq <= xs[0]) return ys[0];
  if (xq >= xs[xs.length - 1]) return ys[ys.length - 1];
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= xq) lo = mid;
    else hi = mid;
  }
  const denom = xs[hi] - xs[lo];
  if (denom <= 1e-15) return ys[lo];
  const alpha = (xq - xs[lo]) / denom;
  return ys[lo] + alpha * (ys[hi] - ys[lo]);
}

export function startSimClock(): () => void {
  if (started) return () => {};
  started = true;
  let lastTs: number | null = null;
  let lastCursorSync = 0;

  const tick = (ts: number) => {
    const clk = useClockStore.getState();
    if (clk.running) {
      if (lastTs !== null) {
        const dtReal = Math.min((ts - lastTs) / 1000.0, 0.08);
        const T = Math.max(useHorizonStore.getState().params.T, 0.1);
        const nextT = (clk.tSim + dtReal * clk.speed) % T;
        const syncCursor = ts - lastCursorSync >= 83; // ~12 Hz máximo para cursores Plotly
        if (syncCursor) lastCursorSync = ts;
        clk.setTSim(nextT, syncCursor);
      }
      lastTs = ts;
    } else {
      lastTs = null;
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(rafId);
    started = false;
  };
}
