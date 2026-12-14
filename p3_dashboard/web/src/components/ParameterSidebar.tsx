import React from 'react';
import * as Slider from '@radix-ui/react-slider';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useHorizonStore } from '../store/useHorizonStore';
import type { SimulationParams } from '../types/horizon';

interface ParamDef {
  key: keyof SimulationParams;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  group: 'geom' | 'filter' | 'apc' | 'rf';
}

const PARAM_DEFS: ParamDef[] = [
  { key: 'b', label: 'Holgura nominal b', unit: 'm', min: -1.15, max: 1.15, step: 0.005, group: 'geom' },
  { key: 'a', label: 'Amplitud obstáculo a', unit: 'm', min: 0.0, max: 0.90, step: 0.01, group: 'geom' },
  { key: 'T', label: 'Período T', unit: 's', min: 1.0, max: 10.0, step: 0.1, group: 'geom' },
  { key: 'tau', label: 'Constante filtro τ', unit: 's', min: 0.05, max: 1.0, step: 0.01, group: 'filter' },
  { key: 'DeltaL', label: 'Pérdida bloqueo ΔL', unit: 'dB', min: 5.0, max: 35.0, step: 0.5, group: 'filter' },
  { key: 'M0', label: 'Margen nominal M₀', unit: 'dB', min: 5.0, max: 25.0, step: 0.5, group: 'filter' },
  { key: 'Aa', label: 'Atenuación adicional Aₐ', unit: 'dB', min: 0.0, max: 10.0, step: 0.2, group: 'filter' },
  { key: 'eps', label: 'Suavizado tanh ε', unit: 'm', min: 0.01, max: 0.30, step: 0.01, group: 'filter' },
  { key: 'K', label: 'Ganancia APC K', unit: 'dB', min: 0.2, max: 7.0, step: 0.1, group: 'apc' },
  { key: 'Es', label: 'Escala de error Eₛ', unit: 'dB', min: 0.5, max: 4.0, step: 0.1, group: 'apc' },
  { key: 'mr', label: 'Margen objetivo mᵣ', unit: 'dB', min: 0.0, max: 10.0, step: 0.2, group: 'apc' },
  { key: 'p_max', label: 'Techo de potencia pₘₐₓ', unit: 'dB', min: 2.0, max: 18.0, step: 0.5, group: 'apc' },
  { key: 'p_min', label: 'Piso de potencia pₘᵢₙ', unit: 'dB', min: 0.0, max: 5.0, step: 0.2, group: 'apc' },
  { key: 'f_ghz', label: 'Frecuencia portadora f', unit: 'GHz', min: 3.5, max: 60.0, step: 0.5, group: 'rf' },
  { key: 'd_m', label: 'Distancia del enlace d', unit: 'm', min: 50.0, max: 2000.0, step: 10.0, group: 'rf' },
];

const GROUP_LABELS: Record<ParamDef['group'], string> = {
  geom: 'Geometría y obstrucción',
  filter: 'Canal y filtro de potencia',
  apc: 'Controlador adaptativo (APC)',
  rf: 'Enlace RF y zona de Fresnel',
};

const BLOCK_GROUP_FILTER: Record<string, ParamDef['group'][]> = {
  tx: ['rf', 'apc'],
  canal: ['geom', 'rf'],
  filtro: ['filter'],
  margen: ['filter', 'geom'],
  apc: ['apc'],
  decision: ['geom', 'apc'],
};

export const ParameterSidebar: React.FC = () => {
  const { params, setParam, resetParams, selectedBlock } = useHorizonStore();
  const [filterByBlock, setFilterByBlock] = React.useState(false);

  const visibleGroups: ParamDef['group'][] = filterByBlock
    ? BLOCK_GROUP_FILTER[selectedBlock] ?? ['geom', 'filter', 'apc', 'rf']
    : ['geom', 'filter', 'apc', 'rf'];

  return (
    <aside className="hz-sidebar" aria-label="Parámetros del modelo">
      <div className="hz-sidebar-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <SlidersHorizontal size={14} />
          Parámetros
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="hz-btn"
            style={{ height: 22, padding: '0 6px', fontSize: 11 }}
            onClick={() => setFilterByBlock((v) => !v)}
            title="Filtrar parámetros del bloque seleccionado"
          >
            {filterByBlock ? 'Todos' : 'Por bloque'}
          </button>
          <button
            type="button"
            className="hz-btn hz-btn-icon"
            style={{ height: 22, width: 22 }}
            onClick={resetParams}
            title="Restablecer parámetros base"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      <div className="hz-sidebar-scroll">
        {visibleGroups.map((grp) => (
          <div key={grp}>
            <div className="hz-section-title">{GROUP_LABELS[grp]}</div>
            {PARAM_DEFS.filter((d) => d.group === grp).map((def) => {
              const val = params[def.key];
              return (
                <div className="hz-param" key={def.key}>
                  <div className="hz-param-top">
                    <label className="hz-param-label" htmlFor={`param-${def.key}`}>
                      {def.label}
                    </label>
                    <span className="hz-param-input-group">
                      <input
                        id={`param-${def.key}`}
                        type="number"
                        className="hz-num-input"
                        value={val}
                        min={def.min}
                        max={def.max}
                        step={def.step}
                        onChange={(e) => {
                          const next = parseFloat(e.target.value);
                          if (Number.isFinite(next)) setParam(def.key, next);
                        }}
                      />
                      <span className="hz-unit">{def.unit}</span>
                    </span>
                  </div>
                  <Slider.Root
                    className="hz-slider-root"
                    value={[val]}
                    min={def.min}
                    max={def.max}
                    step={def.step}
                    onValueChange={([v]) => {
                      if (v !== undefined) setParam(def.key, v);
                    }}
                  >
                    <Slider.Track className="hz-slider-track">
                      <Slider.Range className="hz-slider-range" />
                    </Slider.Track>
                    <Slider.Thumb className="hz-slider-thumb" aria-label={def.label} />
                  </Slider.Root>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </aside>
  );
};
