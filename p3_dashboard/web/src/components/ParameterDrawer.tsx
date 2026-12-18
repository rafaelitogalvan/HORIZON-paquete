import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as Slider from '@radix-ui/react-slider';
import { Calculator, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { findRouteDef, type ParamGroup } from '../config/routes';
import { fmt } from '../lib/format';
import { useHorizonStore } from '../store/useHorizonStore';
import type { SimulationParams } from '../types/horizon';

interface ParamDef {
  key: keyof SimulationParams;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  group: ParamGroup;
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

const GROUP_LABELS: Record<ParamGroup, string> = {
  geom: 'Geometría y obstrucción',
  filter: 'Canal y filtro de potencia',
  apc: 'Controlador adaptativo (APC)',
  rf: 'Enlace RF y zona de Fresnel',
};

export const ParameterDrawer: React.FC = () => {
  const { pathname } = useLocation();
  const route = findRouteDef(pathname);
  const {
    params,
    setParam,
    resetParams,
    sidebarOpen,
    setSidebarOpen,
    sidebarWidth,
    setSidebarWidth,
  } = useHorizonStore();

  const [showAllGroups, setShowAllGroups] = useState(false);
  const [lbInputs, setLbInputs] = useState({
    p_tx_dbm: 10.0,
    g_tx_dbi: 34.0,
    g_rx_dbi: 34.0,
    l_misc_db: 2.0,
    rx_sens_dbm: -68.0,
  });
  const [lbResult, setLbResult] = useState<{
    results: { fspl_db: number; p_rx_dbm: number; M0_calc_db: number; M0_applicable_db: number };
    loss_separation: { nominales_db: number; adicionales_Aa_db: number; dinamicas_bloqueo_db: number };
    warnings: string[];
  } | null>(null);
  const [lbBusy, setLbBusy] = useState(false);

  const dragStartRef = useRef<{ x: number; w: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = dragStartRef.current.x - e.clientX;
      setSidebarWidth(dragStartRef.current.w + dx);
    };
    const onUp = () => {
      dragStartRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [setSidebarWidth]);

  if (!sidebarOpen) return null;

  const visibleGroups: ParamGroup[] = showAllGroups
    ? ['geom', 'filter', 'apc', 'rf']
    : route.paramGroups;

  const computeLinkBudget = async () => {
    setLbBusy(true);
    try {
      const resp = await fetch('/api/rf/link-budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...lbInputs,
          f_ghz: params.f_ghz,
          d_m: params.d_m,
          aa_current_db: params.Aa,
          delta_l_current_db: params.DeltaL,
        }),
      });
      if (resp.ok) setLbResult(await resp.json());
    } finally {
      setLbBusy(false);
    }
  };

  return (
    <>
      <div className="hz-inspector-backdrop" onClick={() => setSidebarOpen(false)} />
      <aside
        className="hz-sidebar"
        style={{ width: sidebarWidth }}
        aria-label="Inspector contextual de parámetros"
      >
        <div
          className="hz-resize-handle"
          title="Arrastrar para redimensionar ancho"
          onMouseDown={(e) => {
            dragStartRef.current = { x: e.clientX, w: sidebarWidth };
          }}
        />

        <div className="hz-sidebar-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SlidersHorizontal size={13} />
            <span>{showAllGroups ? 'Todos los parámetros' : `Contextuales (${route.shortTitle})`}</span>
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className="hz-btn"
              style={{ height: 22, padding: '0 6px', fontSize: 10.5 }}
              onClick={() => setShowAllGroups((v) => !v)}
              title="Alternar entre parámetros de la página actual y catálogo completo"
            >
              {showAllGroups ? 'Contexto' : 'Todos'}
            </button>
            <button
              type="button"
              className="hz-btn hz-btn-icon"
              style={{ height: 22, width: 22 }}
              onClick={resetParams}
              title="Restablecer parámetros base"
            >
              <RotateCcw size={11} />
            </button>
            <button
              type="button"
              className="hz-btn hz-btn-icon"
              style={{ height: 22, width: 22 }}
              onClick={() => setSidebarOpen(false)}
              title="Cerrar inspector"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        <div className="hz-sidebar-scroll">
          {visibleGroups.map((grp) => (
            <details key={grp} className="hz-param-group" open>
              <summary className="hz-param-summary">{GROUP_LABELS[grp]}</summary>
              <div style={{ paddingTop: 4 }}>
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
            </details>
          ))}

          {/* Calculadora opcional de presupuesto RF */}
          <details className="hz-param-group">
            <summary className="hz-param-summary" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Calculator size={12} />
              Presupuesto RF (M₀ opcional)
            </summary>
            <div style={{ paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.5 }}>
              <div style={{ fontSize: 10.8, color: '#a5b6c8', lineHeight: 1.4 }}>
                Calcula M₀ con Friis para f = {fmt(params.f_ghz, 1)} GHz y d = {fmt(params.d_m, 0)} m.
              </div>
              {(
                [
                  ['p_tx_dbm', 'Potencia Tx', 'dBm'],
                  ['g_tx_dbi', 'Ganancia Tx', 'dBi'],
                  ['g_rx_dbi', 'Ganancia Rx', 'dBi'],
                  ['l_misc_db', 'Pérdidas misc. Lₘ', 'dB'],
                  ['rx_sens_dbm', 'Sensibilidad Rx', 'dBm'],
                ] as const
              ).map(([k, label, unit]) => (
                <div key={k} className="hz-param-top">
                  <label className="hz-param-label" htmlFor={`lb-${k}`}>
                    {label}
                  </label>
                  <span className="hz-param-input-group">
                    <input
                      id={`lb-${k}`}
                      type="number"
                      className="hz-num-input"
                      value={lbInputs[k]}
                      step={0.5}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) setLbInputs((prev) => ({ ...prev, [k]: v }));
                      }}
                    />
                    <span className="hz-unit">{unit}</span>
                  </span>
                </div>
              ))}

              <button
                type="button"
                className="hz-btn hz-btn-primary"
                disabled={lbBusy}
                onClick={() => void computeLinkBudget()}
              >
                {lbBusy ? 'Calculando…' : 'Calcular presupuesto RF'}
              </button>

              {lbResult && (
                <div
                  className="tabular"
                  style={{
                    background: '#0b1119',
                    border: '1px solid #2c4155',
                    borderRadius: 3,
                    padding: 8,
                    fontSize: 11,
                    color: '#e7eff7',
                    lineHeight: 1.5,
                  }}
                >
                  <div>FSPL: <strong style={{ color: '#67d6fa' }}>{fmt(lbResult.results.fspl_db, 2)} dB</strong> · Pᵣₓ: <strong style={{ color: '#67d6fa' }}>{fmt(lbResult.results.p_rx_dbm, 2)} dBm</strong></div>
                  <div>M₀ calculado: <strong style={{ color: '#28c889' }}>{fmt(lbResult.results.M0_calc_db, 2)} dB</strong></div>
                  {lbResult.warnings.map((w, i) => (
                    <div key={i} style={{ color: '#f4b544', marginTop: 3, fontSize: 10.5 }}>
                      {w}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="hz-btn"
                    style={{ marginTop: 6, width: '100%' }}
                    onClick={() => setParam('M0', Number(lbResult.results.M0_applicable_db.toFixed(2)))}
                  >
                    Aplicar M₀ = {fmt(lbResult.results.M0_applicable_db, 2)} dB
                  </button>
                </div>
              )}
            </div>
          </details>
        </div>
      </aside>
    </>
  );
};
