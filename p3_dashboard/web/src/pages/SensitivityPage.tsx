import React, { useState } from 'react';
import { AdvancedMsPanel } from '../panels/AdvancedMsPanel';

export const SensitivityPage: React.FC = () => {
  const [view, setView] = useState<'sensibilidad' | 'trazabilidad'>('sensibilidad');

  return (
    <div className="hz-page-fill">
      <div className="hz-panel-toolbar" style={{ background: '#f8fafc' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`hz-btn ${view === 'sensibilidad' ? 'hz-btn-primary' : ''}`}
            onClick={() => setView('sensibilidad')}
          >
            Sensibilidad global, Histograma y CDF (Monte Carlo)
          </button>
          <button
            type="button"
            className={`hz-btn ${view === 'trazabilidad' ? 'hz-btn-primary' : ''}`}
            onClick={() => setView('trazabilidad')}
          >
            Trazabilidad analítica frente a numérica
          </button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <AdvancedMsPanel key={view} initialTab={view} singleTabMode />
      </div>
    </div>
  );
};
