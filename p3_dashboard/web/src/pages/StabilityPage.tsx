import React, { useEffect, useState } from 'react';
import type { Data } from 'plotly.js-dist-min';
import { RefreshCw } from 'lucide-react';
import { MathFormula } from '../components/MathFormula';
import { PlotFrame } from '../components/PlotFrame';
import { ScientificPlot } from '../components/ScientificPlot';
import { PerformanceRadarPanel } from '../panels/PerformanceRadarPanel';
import { fmt } from '../lib/format';
import { MATLAB_COLORS, matlabLayout } from '../lib/matlabTheme';
import { useHorizonStore } from '../store/useHorizonStore';

export const StabilityPage: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const setParam = useHorizonStore((s) => s.setParam);
  const paramsSignature = useHorizonStore((s) => s.paramsSignature);
  const [ctrlData, setCtrlData] = useState<any>(null);
  const [boundData, setBoundData] = useState<any>(null);
  const [selectedBoundary, setSelectedBoundary] = useState<string>('FR-06');
  const [probeData, setProbeData] = useState<any>(null);
  const [probeBusy, setProbeBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const probeBoundary = async (boundaryId: string) => {
    setSelectedBoundary(boundaryId);
    setProbeBusy(true);
    try {
      const resp = await fetch('/api/ms/boundary-probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ params, boundary_id: boundaryId }),
      });
      if (resp.ok) setProbeData(await resp.json());
    } finally {
      setProbeBusy(false);
    }
  };

  const loadData = async () => {
    setBusy(true);
    try {
      const [cResp, bResp] = await Promise.all([
        fetch('/api/ms/controller', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        }),
        fetch('/api/ms/boundaries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        }),
      ]);
      if (cResp.ok) setCtrlData(await cResp.json());
      if (bResp.ok) setBoundData(await bResp.json());
      void probeBoundary(selectedBoundary);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsSignature]);

  const boundPlotData: Data[] = boundData?.curva_fronteras
    ? [
        { x: boundData.curva_fronteras.b, y: boundData.curva_fronteras.M_v0, name: 'Lazo abierto (v0)', mode: 'lines', line: { color: MATLAB_COLORS.navy, width: 2 } },
        { x: boundData.curva_fronteras.b, y: boundData.curva_fronteras.M_v1, name: 'Con controlador APC (v1)', mode: 'lines', line: { color: MATLAB_COLORS.green, width: 2 } },
        { x: [boundData.curva_fronteras.b[0], boundData.curva_fronteras.b[boundData.curva_fronteras.b.length - 1]], y: [0, 0], name: 'Umbral servicio (0 dB)', mode: 'lines', line: { color: MATLAB_COLORS.crimson, dash: 'dot', width: 1.2 } },
        { x: [boundData.curva_fronteras.b[0], boundData.curva_fronteras.b[boundData.curva_fronteras.b.length - 1]], y: [params.mr, params.mr], name: 'Margen objetivo mᵣ', mode: 'lines', line: { color: MATLAB_COLORS.orange, dash: 'dash', width: 1.2 } },
      ]
    : [];

  return (
    <div className="hz-page-scroll">
      <div className="hz-panel-toolbar" style={{ borderRadius: 6, border: '1px solid var(--hz-border-strong)' }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: '#0d2b45' }}>
          Equilibrios locales, multiplicador de estabilidad, seis fronteras de operación y desempeño
        </span>
        <button type="button" className="hz-btn hz-btn-primary" disabled={busy} onClick={() => void loadData()}>
          <RefreshCw size={12} />
          {busy ? 'Calculando…' : 'Recalcular estabilidad'}
        </button>
      </div>

      <div className="hz-grid-2">
        <div className="hz-card">
          <div className="hz-card-header">
            <span>Análisis formal del equilibrio y multiplicador APC</span>
          </div>
          {ctrlData ? (
            <div style={{ padding: 12, fontSize: 12, lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div><strong>Punto fijo p*:</strong> {fmt(ctrlData.punto_fijo_p_star_dB, 4)} dB</div>
                <div><strong>Derivada F′(p*):</strong> {fmt(ctrlData.derivada_local_en_p_star, 4)}</div>
                <div><strong>Período detectado:</strong> P{ctrlData.periodo_detectado}</div>
                <div><strong>Lyapunov discreto:</strong> {fmt(ctrlData.lyapunov_discreto, 4)}</div>
              </div>
              <div>
                <strong>Mapa discreto APC:</strong>
                <MathFormula
                  block
                  tex="p_{k+1} = \mathrm{sat}_{[p_{\min},\,p_{\max}]}\!\left(p_k + K\tanh\!\left(\frac{m_r - M_k}{E_s}\right)\right)"
                />
              </div>
              <div>
                <strong>Derivada interior:</strong>
                <MathFormula
                  block
                  tex="F'(p^*) = 1 - \frac{K}{E_s}\operatorname{sech}^2\!\left(\frac{m_r - (M_{\mathrm{base}} + p^*)}{E_s}\right)"
                />
              </div>
              <div><strong>Clasificación dinámica:</strong> {ctrlData.clasificacion_dinamica}</div>
              <div style={{ fontSize: 11.5, color: '#475569', background: '#f8fafc', padding: 8, borderRadius: 4, border: '1px solid #e2e8f0' }}>
                {ctrlData.nota_saturacion}
              </div>
            </div>
          ) : (
            <div style={{ padding: 16, color: '#64748b' }}>Calculando equilibrio…</div>
          )}
        </div>

        <div className="hz-card" style={{ minHeight: 340 }}>
          <PerformanceRadarPanel />
        </div>
      </div>

      <div className="hz-card">
        <div className="hz-card-header">
          <span>Fronteras de operación sobre el despeje nominal b (lazo abierto v0 frente a APC v1)</span>
        </div>
        <div style={{ height: 340 }}>
          <PlotFrame title="Margen mínimo frente a despeje nominal b" filename="HORIZON_fronteras_operacion">
            <ScientificPlot
              data={boundPlotData}
              layout={matlabLayout('Despeje nominal b [m]', 'Margen mínimo [dB]')}
            />
          </PlotFrame>
        </div>
        {boundData && (
          <div className="hz-table-wrap" style={{ padding: 10 }}>
            <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Frontera</th>
                  <th>Ecuación / criterio</th>
                  <th>Umbral</th>
                  <th>Actual</th>
                  <th>Estado</th>
                  <th>Verif.</th>
                  <th>Explorar</th>
                </tr>
              </thead>
              <tbody>
                {boundData.fronteras.map((f: any) => (
                  <tr
                    key={f.id}
                    style={{ background: selectedBoundary === f.id ? '#e6f0f7' : undefined }}
                  >
                    <td><strong>{f.id}</strong></td>
                    <td>{f.nombre}</td>
                    <td><code>{f.ecuacion}</code></td>
                    <td>{fmt(f.umbral, 4)} {f.unidad}</td>
                    <td>{fmt(f.valor_actual, 4)}</td>
                    <td>{f.estado}</td>
                    <td style={{ color: f.verificado ? '#065f46' : '#991b1b', fontWeight: 600 }}>
                      {f.verificado ? 'Sí' : 'No'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`hz-btn ${selectedBoundary === f.id ? 'hz-btn-primary' : ''}`}
                        style={{ height: 22, fontSize: 11, padding: '0 7px' }}
                        onClick={() => void probeBoundary(f.id)}
                      >
                        Lados ±δ
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="hz-card">
        <div className="hz-card-header">
          <span>Explorador interactivo de fronteras dinámicas ({selectedBoundary})</span>
          {probeData && (
            <span className="tabular" style={{ fontSize: 11, color: '#475569' }}>
              Mecanismo: {probeData.mechanism}
            </span>
          )}
        </div>
        {probeBusy && !probeData ? (
          <div style={{ padding: 14, color: '#64748b' }}>Sondeando vecindad de frontera…</div>
        ) : probeData ? (
          <div className="hz-table-wrap" style={{ padding: 10 }}>
            <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th>Posición respecto a frontera</th>
                  <th>{probeData.param_key}</th>
                  <th>Mₘᵢₙ v0 [dB]</th>
                  <th>Mₑբ v1 [dB]</th>
                  <th>Bloqueo [s]</th>
                  <th>p* [dB]</th>
                  <th>F′(p*)</th>
                  <th>Estabilidad / saturación</th>
                  <th>Cargar</th>
                </tr>
              </thead>
              <tbody>
                {probeData.sides.map((s: any) => (
                  <tr key={s.side}>
                    <td><strong>{s.side}</strong></td>
                    <td>{fmt(s.param_value, 4)}</td>
                    <td>{fmt(s.M_min_v0_dB, 3)}</td>
                    <td>{fmt(s.M_eff_v1_dB, 3)}</td>
                    <td>{fmt(s.blockage_duration_s, 3)}</td>
                    <td>{s.period === 2 ? `[${fmt(s.p_tail_min_dB, 2)}, ${fmt(s.p_tail_max_dB, 2)}]` : fmt(s.p_final_dB, 3)}</td>
                    <td>{fmt(s.deriv_fp, 4)}</td>
                    <td>
                      {s.stability_label} · {s.saturated ? 'Saturado en pₘₐₓ' : 'Interior'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="hz-btn"
                        style={{ height: 22, fontSize: 11, padding: '0 7px' }}
                        onClick={() => setParam(s.param_key, s.param_value)}
                      >
                        Aplicar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
};
