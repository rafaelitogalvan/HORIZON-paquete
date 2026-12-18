import React, { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { FourStatesBar } from '../components/FourStatesBar';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { fmt } from '../lib/format';
import { regimeLabel } from '../lib/labels';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const ApcLoopPanel: React.FC = () => {
  const simData = useHorizonStore((s) => s.simData);
  const params = useHorizonStore((s) => s.params);
  const v1 = simData?.v1;
  const [focusOperation, setFocusOperation] = useState(false);

  const { data, layout } = useMemo(() => {
    if (!v1) return { data: [] as Data[], layout: matlabLayout('Ciclo discreto k', 'Nivel [dB]') };
    const n = Math.min(80, v1.k.length);
    const traces: Data[] = [
      {
        x: v1.k.slice(0, n),
        y: v1.p_tx.slice(0, n),
        name: 'Refuerzo pₖ [dB]',
        mode: 'lines+markers',
        marker: { size: 4 },
        line: { color: MATLAB_COLORS.navy, width: 1.8 },
      },
      {
        x: v1.k.slice(0, n),
        y: v1.M_cycle.slice(0, n),
        name: 'Margen Mₖ [dB]',
        mode: 'lines',
        line: { color: MATLAB_COLORS.green, width: 1.8 },
      },
      {
        x: v1.k.slice(0, n),
        y: v1.error_cycle.slice(0, n),
        name: 'Error eₖ = mᵣ − Mₖ',
        mode: 'lines',
        line: { color: MATLAB_COLORS.crimson, width: 1.3, dash: 'dot' },
      },
      {
        x: [0, n - 1],
        y: [params.mr, params.mr],
        name: `Objetivo mᵣ (${fmt(params.mr, 1)} dB)`,
        mode: 'lines',
        line: { color: MATLAB_COLORS.blue, width: 1.2, dash: 'dashdot' },
      },
      {
        x: [0, n - 1],
        y: [params.p_max, params.p_max],
        name: 'Techo pₘₐₓ',
        mode: 'lines',
        line: { color: MATLAB_COLORS.orange, width: 1.2, dash: 'dash' },
      },
    ];
    const operatingValues = [...v1.p_tx.slice(0, n), ...v1.M_cycle.slice(0, n), ...v1.error_cycle.slice(0, n), params.mr];
    const opMin = Math.min(...operatingValues);
    const opMax = Math.max(...operatingValues);
    const pad = Math.max(0.5, (opMax - opMin) * 0.15);
    return {
      data: traces,
      layout: matlabLayout('Ciclo discreto k', 'Nivel [dB]', undefined, focusOperation ? { yaxis: { range: [opMin - pad, opMax + pad] } } : undefined),
    };
  }, [v1, params.p_max, params.mr, focusOperation]);

  const opState = v1 ? regimeLabel(v1.regime_code, v1.estado_operativo) : '—';
  const sinApc = v1 ? (v1.servicio_sin_apc ?? v1.M_base_v0 >= 0) : null;

  return (
    <div className="hz-panel">
      <FourStatesBar states={simData?.estados_operativos_v1} compact />
      <div className="hz-metrics-bar">
        <span className="hz-metric-item">
          <span className="hz-metric-label">Estado operativo</span>
          <span className="hz-metric-val">{opState}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Servicio sin APC</span>
          <span className="hz-metric-val">{sinApc === null ? '—' : sinApc ? 'Sí' : 'No'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p* final</span>
          <span className="hz-metric-val">{v1 ? `${fmt(v1.p_final, 3)} dB` : '—'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">p requerida</span>
          <span className="hz-metric-val">{v1 ? `${fmt(v1.p_req, 3)} dB` : '—'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">Período</span>
          <span className="hz-metric-val">{v1 ? v1.period : '—'}</span>
        </span>
        <span className="hz-metric-item">
          <span className="hz-metric-label">K / Eₛ</span>
          <span className="hz-metric-val">{fmt(params.K / params.Es, 2)}</span>
        </span>
      </div>
      <div className="hz-panel-toolbar">
        <span>Escala de análisis del controlador</span>
        <button type="button" className={`hz-btn ${focusOperation ? 'hz-btn-primary' : ''}`} onClick={() => setFocusOperation((value) => !value)}>
          {focusOperation ? 'Ver escala completa y techo' : 'Ampliar rango operativo'}
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <PlotFrame
          title="Evolución discreta del controlador adaptativo de potencia (APC)"
          filename="HORIZON_controlador_APC"
        >
          <ScientificPlot data={data} layout={layout} />
        </PlotFrame>
      </div>
    </div>
  );
};
