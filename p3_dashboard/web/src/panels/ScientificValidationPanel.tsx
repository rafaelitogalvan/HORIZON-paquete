import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, XCircle, MinusCircle } from 'lucide-react';
import { useHorizonStore } from '../store/useHorizonStore';

interface ValidationTestRow {
  id: string;
  nombre: string;
  estado: 'APROBADA' | 'FALLIDA' | 'NO_APLICA';
  valor_esperado: string;
  valor_calculado: string;
  error: string;
  tolerancia: string;
  formula: string;
  detalle: string;
}

interface ValidationPayload {
  resumen: {
    total: number;
    aprobadas: number;
    fallidas: number;
    no_aplica: number;
  };
  pruebas: ValidationTestRow[];
  difraccion_doc: {
    norma: string;
    ecuaciones: string[];
    verificacion_grazing: string;
    supuestos: string[];
    distincion_perdidas: { modelo: string; formulacion: string; uso: string }[];
    regla_no_doble_conteo: string;
  };
  compute_ms?: number;
}

export const ScientificValidationPanel: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const [data, setData] = useState<ValidationPayload | null>(null);
  const [busy, setBusy] = useState(false);

  const runValidation = async () => {
    setBusy(true);
    try {
      const resp = await fetch('/api/validation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (resp.ok) {
        setData(await resp.json());
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void runValidation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="hz-panel">
      <div className="hz-panel-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ fontSize: 12.5, color: '#0d2b45' }}>Validación matemática independiente (12 pruebas)</strong>
          {data && (
            <span className="tabular" style={{ fontSize: 11.5, color: '#334155' }}>
              Aprobadas: <strong>{data.resumen.aprobadas}</strong> · Fallidas: <strong>{data.resumen.fallidas}</strong> · No aplica: <strong>{data.resumen.no_aplica}</strong>
            </span>
          )}
        </div>
        <button type="button" className="hz-btn hz-btn-primary" disabled={busy} onClick={() => void runValidation()}>
          <Play size={12} />
          {busy ? 'Validando…' : 'Ejecutar 12 pruebas'}
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data && (
          <>
            <div className="hz-table-wrap">
              <table className="hz-table tabular" style={{ fontSize: 11, tableLayout: 'fixed', width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ width: 58 }}>ID</th>
                    <th style={{ width: '18%' }}>Prueba</th>
                    <th style={{ width: 82 }}>Estado</th>
                    <th style={{ width: '20%' }}>Esperado</th>
                    <th style={{ width: '20%' }}>Calculado</th>
                    <th style={{ width: 76 }}>Error</th>
                    <th>Fórmula / criterio</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pruebas.map((p) => (
                    <tr key={p.id} title={p.detalle}>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{p.id}</strong></td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{p.nombre}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontWeight: 600,
                            color:
                              p.estado === 'APROBADA'
                                ? '#065f46'
                                : p.estado === 'FALLIDA'
                                  ? '#991b1b'
                                  : '#475569',
                          }}
                        >
                          {p.estado === 'APROBADA' && <CheckCircle2 size={12} />}
                          {p.estado === 'FALLIDA' && <XCircle size={12} />}
                          {p.estado === 'NO_APLICA' && <MinusCircle size={12} />}
                          {p.estado === 'NO_APLICA' ? 'No aplica' : p.estado === 'APROBADA' ? 'Aprobada' : 'Fallida'}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{p.valor_esperado}</td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{p.valor_calculado}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{p.error}</td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{p.formula}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 6, padding: 10, fontSize: 12 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#0d2b45' }}>
                Documentación de difracción ({data.difraccion_doc.norma}) y distinción de pérdidas
              </summary>
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div><strong>Verificación rasante:</strong> {data.difraccion_doc.verificacion_grazing}</div>
                <div>
                  <strong>Ecuaciones verificadas:</strong>
                  <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                    {data.difraccion_doc.ecuaciones.map((eq) => (
                      <li key={eq}><code>{eq}</code></li>
                    ))}
                  </ul>
                </div>
                <table className="hz-table" style={{ fontSize: 11.5 }}>
                  <thead>
                    <tr>
                      <th>Modelo</th>
                      <th>Formulación de pérdida</th>
                      <th>Rol en el simulador</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.difraccion_doc.distincion_perdidas.map((d) => (
                      <tr key={d.modelo}>
                        <td><strong>{d.modelo}</strong></td>
                        <td>{d.formulacion}</td>
                        <td>{d.uso}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ color: '#065f46', fontWeight: 600 }}>{data.difraccion_doc.regla_no_doble_conteo}</div>
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
};
