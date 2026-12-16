import React from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { fmt } from '../lib/format';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

export const TimelineBar: React.FC = () => {
  const tSim = useClockStore((s) => s.tSim);
  const running = useClockStore((s) => s.running);
  const speed = useClockStore((s) => s.speed);
  const setTSim = useClockStore((s) => s.setTSim);
  const setRunning = useClockStore((s) => s.setRunning);
  const setSpeed = useClockStore((s) => s.setSpeed);
  const jumpToEvent = useClockStore((s) => s.jumpToEvent);
  const resetClock = useClockStore((s) => s.resetClock);

  const T = useHorizonStore((s) => s.params.T);
  const pw = useHorizonStore((s) => s.simData?.v0_lenses.piecewise);

  const hNow = pw ? interpSeries(pw.t, pw.h, tSim) : null;
  const mNow = pw ? interpSeries(pw.t, pw.M, tSim) : null;

  const eventChips: { label: string; t: number }[] = [];
  if (pw) {
    pw.guard_crossings.forEach(([tc, kind]) => {
      eventChips.push({
        label: kind === 'entrada_bloqueo' ? 'Entrada bloqueo' : 'Salida bloqueo',
        t: tc,
      });
    });
    eventChips.push({ label: 'Mₘᵢₙ', t: pw.t_M_min });
    pw.neg_intervals.forEach(([tStart, tEnd], idx) => {
      eventChips.push({ label: `0 dB ↓${idx > 0 ? idx + 1 : ''}`, t: tStart });
      eventChips.push({ label: `0 dB ↑${idx > 0 ? idx + 1 : ''}`, t: tEnd });
    });
  }

  return (
    <div className="hz-timeline-bar" aria-label="Línea de tiempo física simulada">
      <div className="hz-timeline-controls">
        <button
          type="button"
          className="hz-btn hz-btn-primary"
          style={{ height: 24, padding: '0 8px' }}
          disabled={!pw}
          onClick={() => setRunning(!running)}
        >
          {running ? <Pause size={12} /> : <Play size={12} />}
          {running ? 'Pausar' : 'Reproducir'}
        </button>
        <button
          type="button"
          className="hz-btn hz-btn-icon"
          style={{ height: 24, width: 24 }}
          onClick={resetClock}
          title="Reiniciar tiempo a 0 s"
        >
          <RotateCcw size={12} />
        </button>
        <select
          className="hz-select"
          style={{ height: 24, fontSize: 11.5 }}
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
          aria-label="Velocidad de reproducción"
        >
          <option value={0.25}>0,25×</option>
          <option value={0.5}>0,5×</option>
          <option value={1}>1,0×</option>
          <option value={2}>2,0×</option>
        </select>

        <span className="tabular" style={{ fontSize: 11.5, minWidth: 74 }}>
          t = {fmt(tSim, 3)} s
        </span>
      </div>

      <input
        type="range"
        className="hz-timeline-slider"
        min={0}
        max={T}
        step={0.001}
        disabled={!pw}
        value={Math.min(tSim, T)}
        aria-label="Selector temporal"
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          if (Number.isFinite(val)) setTSim(val, true);
        }}
      />

      <div className="hz-timeline-events">
        {eventChips.slice(0, 6).map((ev, i) => (
          <button
            key={`${ev.label}-${i}`}
            type="button"
            className="hz-event-chip"
            onClick={() => jumpToEvent(ev.t)}
            title={`Ir a t = ${fmt(ev.t, 3)} s`}
          >
            {ev.label} ({fmt(ev.t, 2)} s)
          </button>
        ))}
        <span className="tabular" style={{ fontSize: 11, color: '#475569', whiteSpace: 'nowrap' }}>
          {hNow !== null && mNow !== null
            ? `h = ${fmt(hNow, 3)} m · M = ${fmt(mNow, 2)} dB`
            : 'Sin datos calculados'}
        </span>
      </div>
    </div>
  );
};
