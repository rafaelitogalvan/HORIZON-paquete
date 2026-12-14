import React, { useEffect, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { ScientificPlot } from '../components/ScientificPlot';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const BifurcationPanel: React.FC = () => {
  const { atlasData, runAtlas, params, patchParams } = useHorizonStore();

  useEffect(() => {
    if (!atlasData) void runAtlas();
  }, [atlasData, runAtlas]);

  const { data, layout } = useMemo(() => {
    const bf = atlasData?.bifurcation;
    if (!bf) return { data: [] as Data[], layout: matlabLayout('K / Eₛ', 'Refuerzo p_k [dB]') };
    return {
      data: [
        { x: bf.ratio, y: bf.p_upper, name: 'Rama superior p_k [dB]', mode: 'lines', line: { color: MATLAB_COLORS.purple, width: 2 } },
        { x: bf.ratio, y: bf.p_lower, name: 'Rama inferior p_k [dB]', mode: 'lines', line: { color: MATLAB_COLORS.crimson, width: 2 } },
        { x: bf.ratio, y: bf.lyapunov, name: 'Exponente de Lyapunov', yaxis: 'y2', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 1.3, dash: 'dot' } },
        { x: [2.0, 2.0], y: [0, bf.p_max], name: 'Umbral flip K/Eₛ = 2', mode: 'lines', line: { color: MATLAB_COLORS.orange, width: 1.4, dash: 'dash' } },
      ] as Data[],
      layout: matlabLayout('Razón de ganancia K / Eₛ', 'Refuerzo estacionario p_k [dB]', 'Bifurcación flip del lazo APC y exponente de Lyapunov discreto', {
        yaxis2: { title: { text: 'Lyapunov' }, overlaying: 'y', side: 'right', showgrid: false },
      }),
    };
  }, [atlasData]);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <span style={{ fontSize: 12, color: '#475569' }}>
          Haz clic en cualquier valor de K/Eₛ para cargar ese punto de operación.
        </span>
        <button type="button" className="hz-btn" onClick={() => void runAtlas()}>
          <RefreshCw size={12} />
          Recalcular
        </button>
      </div>
      <div className="hz-panel-body" style={{ padding: 4 }}>
        <ScientificPlot
          data={data}
          layout={layout}
          onPointClick={(ratioX) => {
            const newK = Number((ratioX * params.Es).toFixed(3));
            if (newK >= 0.2 && newK <= 7.0) patchParams({ K: newK });
          }}
        />
      </div>
    </div>
  );
};
