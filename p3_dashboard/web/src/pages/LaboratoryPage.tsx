import React, { useState } from 'react';
import { ExperimentalLabPanel } from '../panels/ExperimentalLabPanel';
import { ScientificValidationPanel } from '../panels/ScientificValidationPanel';

export const LaboratoryPage: React.FC = () => {
  const [tab, setTab] = useState<'escenarios' | 'validacion'>('escenarios');

  return (
    <div className="hz-page-fill">
      <div className="hz-panel-toolbar" style={{ background: '#f8fafc' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`hz-btn ${tab === 'escenarios' ? 'hz-btn-primary' : ''}`}
            onClick={() => setTab('escenarios')}
          >
            Escenarios experimentales (ESC-01 a ESC-08) y Comparador
          </button>
          <button
            type="button"
            className={`hz-btn ${tab === 'validacion' ? 'hz-btn-primary' : ''}`}
            onClick={() => setTab('validacion')}
          >
            Validación matemática independiente (12 pruebas)
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {tab === 'escenarios' ? <ExperimentalLabPanel /> : <ScientificValidationPanel />}
      </div>
    </div>
  );
};
