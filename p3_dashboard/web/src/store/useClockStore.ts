import { create } from 'zustand';

interface ClockState {
  tSim: number;
  running: boolean;
  speed: number;
  cursorT: number;
  setTSim: (t: number, syncCursorNow?: boolean) => void;
  setCursorT: (t: number) => void;
  setRunning: (running: boolean) => void;
  setSpeed: (speed: number) => void;
  jumpToEvent: (t: number) => void;
  resetClock: () => void;
}

export const useClockStore = create<ClockState>((set) => ({
  tSim: 0.0,
  running: false,
  speed: 1.0,
  cursorT: 0.0,

  setTSim: (t, syncCursorNow = false) =>
    set((s) => ({
      tSim: t,
      cursorT: syncCursorNow || !s.running ? t : s.cursorT,
    })),

  setCursorT: (cursorT) => set({ cursorT }),

  setRunning: (running) =>
    set((s) => ({
      running,
      cursorT: running ? s.cursorT : s.tSim,
    })),

  setSpeed: (speed) => set({ speed }),

  jumpToEvent: (t) =>
    set({
      running: false,
      tSim: t,
      cursorT: t,
    }),

  resetClock: () =>
    set({
      running: false,
      tSim: 0.0,
      cursorT: 0.0,
    }),
}));
