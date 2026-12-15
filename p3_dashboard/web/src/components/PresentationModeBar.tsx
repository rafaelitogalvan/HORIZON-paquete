import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';
import type { SimulationParams, WorkspaceSpace } from '../types/horizon';

interface PresentationStep {
  num: number;
  titulo: string;
  espacio: WorkspaceSpace;
  texto: string;
  patch?: Partial<SimulationParams>;
  tSim?: number;
  play?: boolean;
}

const STEPS: PresentationStep[] = [
  {
    num: 1,
    titulo: '1. Geometría del radioenlace',
    espacio: 'radioenlace',
    texto: 'Enlace fijo de 26 GHz a 200 m (F₁ máx = 0,759 m). El despeje nominal b mide la altura libre entre el obstáculo y la línea de vista (LoS).',
    patch: { b: 0.70, a: 0.60, f_ghz: 26, d_m: 200 },
    tSim: 0,
    play: false,
  },
  {
    num: 2,
    titulo: '2. Movimiento del obstáculo',
    espacio: 'radioenlace',
    texto: 'El obstáculo oscila periódicamente según h(t) = b + a·cos(2πt/T). Con b = 0,60 m = a ocurre el primer contacto puntual con la línea de vista.',
    patch: { b: 0.60, a: 0.60 },
    tSim: 1.5,
    play: true,
  },
  {
    num: 3,
    titulo: '3. Contacto y bloqueo',
    espacio: 'radioenlace',
    texto: 'Con despeje nominal b = 0,439 m, el obstáculo cruza h = 0 m en t = 1,52 s y bloquea la LoS hasta t = 2,48 s (h = −0,161 m en t = 2,00 s).',
    patch: { b: 0.439, a: 0.60 },
    tSim: 2.0,
    play: false,
  },
  {
    num: 4,
    titulo: '4. Respuesta temporal',
    espacio: 'simulacion',
    texto: 'Aunque la línea de vista se bloquea durante 0,96 s, el margen filtrado desciende progresivamente y roza 0,01 dB sin caer bajo el umbral de 0 dB.',
    patch: { b: 0.439, a: 0.60, tau: 0.25 },
    tSim: 2.48,
    play: false,
  },
  {
    num: 5,
    titulo: '5. Efecto del filtro',
    espacio: 'simulacion',
    texto: 'El filtro pasabajas de primer orden (τ = 0,25 s) actúa sobre la potencia lineal normalizada x(t), suavizando la caída frente a la pérdida instantánea.',
    patch: { b: 0.50, a: 0.60, tau: 0.25 },
    tSim: 2.0,
    play: false,
  },
  {
    num: 6,
    titulo: '6. Acción del APC',
    espacio: 'dinamica',
    texto: 'Con b = 0,20 m el lazo abierto cae bajo 0 dB. El controlador adaptativo APC (K = 3 dB, Eₛ = 2 dB) inyecta +7,25 dB y recupera el objetivo de 3 dB.',
    patch: { b: 0.20, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, mr: 3.0 },
    tSim: 0,
    play: false,
  },
  {
    num: 7,
    titulo: '7. Atlas de regímenes',
    espacio: 'atlas',
    texto: 'El plano (b, K/Eₛ) separa las zonas sin refuerzo, APC óptimo, saturación y oscilación de período 2 al cruzar la frontera analítica K/Eₛ = 2.',
    patch: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0 },
    tSim: 0,
    play: false,
  },
  {
    num: 8,
    titulo: '8. Optimización',
    espacio: 'optimizacion',
    texto: 'El frente de Pareto no dominado compara elevar el despeje nominal frente a reforzar potencia con APC, sin alternativas redundantes.',
    patch: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0 },
    tSim: 0,
    play: false,
  },
  {
    num: 9,
    titulo: '9. Decisión final',
    espacio: 'laboratorio',
    texto: 'El Laboratorio y la Validación matemática consolidan métricas reproducibles, 4 estados operativos separados y reporte exportable para la decisión.',
    patch: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0 },
    tSim: 0,
    play: false,
  },
];

interface PresentationModeBarProps {
  onExit: () => void;
}

export const PresentationModeBar: React.FC<PresentationModeBarProps> = ({ onExit }) => {
  const { params, activeSpace, patchParams, setActiveSpace } = useHorizonStore();
  const { setRunning, jumpToEvent } = useClockStore();
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  // Guardar copia exacta de los parámetros y espacio originales al entrar
  const savedRef = useRef<{ params: SimulationParams; space: WorkspaceSpace } | null>(null);
  if (!savedRef.current) {
    savedRef.current = { params: { ...params }, space: activeSpace };
  }

  const applyStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(STEPS.length - 1, idx));
    setStepIdx(clamped);
    const st = STEPS[clamped];
    setActiveSpace(st.espacio);
    if (st.patch) patchParams(st.patch);
    if (st.tSim !== undefined) jumpToEvent(st.tSim);
    setRunning(Boolean(st.play));
  };

  useEffect(() => {
    applyStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setInterval(() => {
      setStepIdx((cur) => {
        if (cur >= STEPS.length - 1) {
          setAutoPlay(false);
          return cur;
        }
        const nxt = cur + 1;
        const st = STEPS[nxt];
        setActiveSpace(st.espacio);
        if (st.patch) patchParams(st.patch);
        if (st.tSim !== undefined) jumpToEvent(st.tSim);
        setRunning(Boolean(st.play));
        return nxt;
      });
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoPlay, patchParams, setActiveSpace, setRunning, jumpToEvent]);

  const handleExit = () => {
    setAutoPlay(false);
    setRunning(false);
    if (savedRef.current) {
      patchParams(savedRef.current.params);
      setActiveSpace(savedRef.current.space);
    }
    onExit();
  };

  const current = STEPS[stepIdx];

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '6px 14px',
        background: '#0d2b45',
        color: '#ffffff',
        borderBottom: '1px solid #091e32',
        fontSize: 12,
      }}
      aria-label="Modo presentación guiada"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        <span
          style={{
            background: '#00a896',
            color: '#ffffff',
            fontWeight: 700,
            padding: '2px 7px',
            borderRadius: 4,
            whiteSpace: 'nowrap',
            fontSize: 11,
          }}
        >
          Modo presentación · {current.num}/{STEPS.length}
        </span>
        <strong style={{ whiteSpace: 'nowrap' }}>{current.titulo}:</strong>
        <span style={{ color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={current.texto}>
          {current.texto}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          className="hz-btn"
          disabled={stepIdx === 0}
          onClick={() => applyStep(stepIdx - 1)}
          title="Paso anterior"
        >
          <ChevronLeft size={13} />
          Anterior
        </button>
        <button
          type="button"
          className="hz-btn"
          onClick={() => setAutoPlay((v) => !v)}
          title={autoPlay ? 'Pausar secuencia automática' : 'Avance automático'}
        >
          {autoPlay ? <Pause size={13} /> : <Play size={13} />}
          {autoPlay ? 'Pausar' : 'Auto'}
        </button>
        <button
          type="button"
          className="hz-btn"
          disabled={stepIdx === STEPS.length - 1}
          onClick={() => applyStep(stepIdx + 1)}
          title="Siguiente paso"
        >
          Siguiente
          <ChevronRight size={13} />
        </button>
        <button type="button" className="hz-btn" onClick={() => applyStep(0)} title="Reiniciar secuencia">
          <RotateCcw size={13} />
        </button>
        <button
          type="button"
          className="hz-btn"
          style={{ background: '#b91c1c', color: '#fff', borderColor: '#b91c1c' }}
          onClick={handleExit}
          title="Salir y restaurar los parámetros originales del usuario"
        >
          <X size={13} />
          Salir
        </button>
      </div>
    </div>
  );
};
