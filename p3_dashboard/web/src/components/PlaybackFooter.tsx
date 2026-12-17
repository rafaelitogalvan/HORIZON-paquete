import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown, Pause, Play, RotateCcw } from 'lucide-react';
import { fmt } from '../lib/format';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';

export const PlaybackFooter: React.FC<{ showPlayback?: boolean }> = ({ showPlayback = true }) => {
  const tSim = useClockStore((s) => s.tSim);
  const running = useClockStore((s) => s.running);
  const speed = useClockStore((s) => s.speed);
  const setTSim = useClockStore((s) => s.setTSim);
  const setRunning = useClockStore((s) => s.setRunning);
  const setSpeed = useClockStore((s) => s.setSpeed);
  const jumpToEvent = useClockStore((s) => s.jumpToEvent);
  const resetClock = useClockStore((s) => s.resetClock);

  const T = useHorizonStore((s) => s.params.T);
  const simData = useHorizonStore((s) => s.simData);
  const isComputing = useHorizonStore((s) => s.isComputing);
  const activeExperimentName = useHorizonStore((s) => s.activeExperimentName);

  const pw = simData?.v0_lenses.piecewise;
  const hNow = pw ? interpSeries(pw.t, pw.h, tSim) : null;
  const mNow = pw ? interpSeries(pw.t, pw.M, tSim) : null;

  const events: { label: string; t: number }[] = [];
  if (pw) {
    pw.guard_crossings.forEach(([tc, kind]) => {
      events.push({
        label: kind === 'entrada_bloqueo' ? 'Entrada de bloqueo' : 'Salida de bloqueo',
        t: tc,
      });
    });
    events.push({ label: 'Margen mínimo Mₘᵢₙ', t: pw.t_M_min });
    pw.neg_intervals.forEach(([tStart, tEnd], idx) => {
      events.push({ label: `Cruce 0 dB ↓${idx > 0 ? idx + 1 : ''}`, t: tStart });
      events.push({ label: `Cruce 0 dB ↑${idx > 0 ? idx + 1 : ''}`, t: tEnd });
    });
  }

  return (
    <>
      {showPlayback && (
        <div className="hz-timeline-bar" aria-label="Control de reloj físico simulado">
        <div className="hz-timeline-controls">
          <button
            type="button"
            className="hz-btn hz-btn-primary"
            style={{ height: 24, padding: '0 8px' }}
            disabled={!pw}
            onClick={() => setRunning(!running)}
          >
            {running ? <Pause size={12} /> : <Play size={12} />}
            <span>{running ? 'Pausar' : 'Reproducir'}</span>
          </button>
          <button
            type="button"
            className="hz-btn hz-btn-icon"
            style={{ height: 24, width: 24 }}
            onClick={resetClock}
            title="Reiniciar t = 0 s"
          >
            <RotateCcw size={12} />
          </button>
          <select
            className="hz-select"
            style={{ height: 24, fontSize: 11 }}
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            aria-label="Velocidad de simulación"
          >
            <option value={0.25}>0,25×</option>
            <option value={0.5}>0,5×</option>
            <option value={1}>1,0×</option>
            <option value={2}>2,0×</option>
          </select>
          <span className="tabular" style={{ fontSize: 11.5, minWidth: 68 }}>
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

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {events.length > 0 && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button type="button" className="hz-btn" style={{ height: 24, fontSize: 11 }}>
                  <span>Eventos ({events.length})</span>
                  <ChevronDown size={11} />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content className="hz-dropdown-content" sideOffset={6} align="end">
                  {events.map((ev, i) => (
                    <DropdownMenu.Item
                      key={`${ev.label}-${i}`}
                      className="hz-dropdown-item tabular"
                      onSelect={() => jumpToEvent(ev.t)}
                    >
                      <span>{ev.label}</span>
                      <strong>{fmt(ev.t, 3)} s</strong>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}

          <span className="tabular hz-timeline-readout" style={{ fontSize: 11.5, color: '#0f172a', whiteSpace: 'nowrap' }}>
            {hNow !== null && mNow !== null
              ? `h = ${fmt(hNow, 3)} m · M = ${fmt(mNow, 2)} dB`
              : 'Sin datos'}
          </span>
        </div>
      </div>
      )}

      <footer className="hz-statusbar">
        <div className="hz-status-group">
          <span>{isComputing ? 'Calculando…' : 'Listo'}</span>
          <span>{simData ? `${fmt(simData.compute_ms, 1)} ms` : '— ms'}</span>
          <span>{activeExperimentName}</span>
        </div>
        <div className="hz-status-group">
          <span>HORIZON-Core v1.1.0 · es-CO</span>
        </div>
      </footer>
    </>
  );
};
