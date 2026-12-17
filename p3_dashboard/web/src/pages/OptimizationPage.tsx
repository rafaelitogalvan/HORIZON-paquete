import React, { useState } from 'react';
import { OptimizationPanel } from '../panels/OptimizationPanel';
import { AdvancedMsPanel } from '../panels/AdvancedMsPanel';

export const OptimizationPage: React.FC = () => {
  const [mode, setMode] = useState<'pareto' | 'robusta'>('pareto');

  return (
    <div className="hz-page-fill">
      <div className="hz-panel-toolbar" style={{ background: '#f8fafc' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`hz-btn ${mode === 'pareto' ? 'hz-btn-primary' : ''}`}
            onClick={() => setMode('pareto')}
          >
            Síntesis inversa y Frente de Pareto
          </button>
          <button
            type="button"
            className={`hz-btn ${mode === 'robusta' ? 'hz-btn-primary' : ''}`}
            onClick={() => setMode('robusta')}
          >
            Optimización robusta bajo incertidumbre
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {mode === 'pareto' ? <OptimizationPanel /> : <AdvancedMsPanel initialTab="optimizacion_robusta" singleTabMode />}
      </div>
    </div>
  );
};
