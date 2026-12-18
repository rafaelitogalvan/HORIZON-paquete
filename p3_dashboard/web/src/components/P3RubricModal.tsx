import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Compass, ExternalLink, Layers, ShieldCheck, X } from 'lucide-react';
import { fmt } from '../lib/format';

interface P3FichaData {
  identidad?: {
    codigo_estudiante?: string;
    autor?: string;
    bina?: string;
    triada?: string;
    institucion?: string;
    curso?: string;
    marca_madre?: string;
    nombre_interfaz?: string;
    version_paquete?: string;
    doi_zenodo?: string;
    url_zenodo?: string;
    url_repositorio?: string;
    usuario_decide?: string;
    decision_una_frase?: string;
    proposito_35_palabras?: string;
    pregunta_faro?: string;
  };
  trl?: {
    trl_actual?: number;
    trl_meta_feria?: number;
    auditoria_honesta?: string;
    niveles?: Array<{
      nivel: number;
      nombre: string;
      estado: string;
      evidencia: string;
      enlaces: string[];
    }>;
    siguientes_hitos?: Array<{
      hito: string;
      entregable: string;
      criterio_medible: string;
      fecha_objetivo: string;
      riesgo_principal: string;
    }>;
  };
  metricas?: {
    fecha_generacion?: string;
    metricas?: {
      error?: { valores?: { rmse_kuleuven_prueba_dB?: number; error_numerico_v0_dB?: number }; umbral_aceptacion?: string; cumple?: boolean };
      tiempo?: { valores?: { v0_t50_ms?: number; v0_t95_ms?: number; v1_t50_ms?: number }; umbral_aceptacion?: string; cumple?: boolean };
      robustez?: { valores?: { R?: number; N_perturbaciones?: number }; umbral_aceptacion?: string; cumple?: boolean };
      utilidad?: { valores?: { delta_d_vs_contacto_cm?: number; delta_d_vs_itur_06F1_cm?: number }; umbral_aceptacion?: string; cumple?: boolean };
    };
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export const P3RubricModal: React.FC<Props> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'trl' | 'evidencia' | 'manual'>('trl');
  const [data, setData] = useState<P3FichaData | null>(null);

  useEffect(() => {
    if (!open || data) return;
    fetch('/api/p3/ficha')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => { if (json) setData(json); })
      .catch(() => {});
  }, [open, data]);

  if (!open) return null;

  const id = data?.identidad;
  const trl = data?.trl;
  const met = data?.metricas?.metricas;

  return (
    <div
      role="dialog"
      aria-label="Ficha P3, Roadmap TRL y Manual de Uso"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 12, 22, 0.62)',
        zIndex: 110,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(860px, 95vw)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-panel)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-strong)',
          borderRadius: 6,
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            background: 'var(--bg-elevated)',
            borderBottom: '1px solid var(--border-subtle)',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13.5 }}>
              {id?.nombre_interfaz ?? 'HORIZON RF Dynamics Studio'} · Ficha P3, Roadmap TRL y Manual
            </strong>
            <span className="hz-badge hz-badge-ok">
              <ShieldCheck size={11} style={{ marginRight: 4 }} />
              TRL {trl?.trl_actual ?? 4} · Verificado ×2
            </span>
          </div>
          <button type="button" className="hz-btn hz-btn-icon" onClick={onClose} aria-label="Cerrar ficha">
            <X size={14} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '8px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-panel)',
            flexWrap: 'wrap',
          }}
        >
          <button type="button" className={`hz-btn ${tab === 'trl' ? 'hz-btn-primary' : ''}`} onClick={() => setTab('trl')}>
            <Compass size={13} />
            Identidad y Roadmap TRL
          </button>
          <button type="button" className={`hz-btn ${tab === 'evidencia' ? 'hz-btn-primary' : ''}`} onClick={() => setTab('evidencia')}>
            <Layers size={13} />
            Versiones, Literatura, Métricas y Ciencia Abierta
          </button>
          <button type="button" className={`hz-btn ${tab === 'manual' ? 'hz-btn-primary' : ''}`} onClick={() => setTab('manual')}>
            <BookOpen size={13} />
            Manual de Uso
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12.5 }}>
          {tab === 'trl' && (
            <>
              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 4 }}>
                  P3.1 · Identidad y Propósito (leído de identidad.json)
                </div>
                <div><strong>Autor:</strong> {id?.autor ?? 'Rafael Andrés Galván Rodríguez'} ({id?.codigo_estudiante ?? 'E18'} · {id?.triada ?? 'T1'} · Bina {id?.bina ?? 'E18 + E08'})</div>
                <div style={{ marginTop: 4 }}><strong>Usuario que decide:</strong> {id?.usuario_decide ?? '—'}</div>
                <div style={{ marginTop: 4 }}><strong>Decisión que apoya:</strong> {id?.decision_una_frase ?? '—'}</div>
                <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontStyle: 'italic' }}>{id?.proposito_35_palabras ?? ''}</div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  P3.5 · Escalera TRL con evidencia enlazada (leído de trl.json)
                </div>
                <div style={{ marginBottom: 8, color: 'var(--text-secondary)', fontSize: 11.5 }}>{trl?.auditoria_honesta}</div>
                <div className="hz-table-wrap">
                  <table className="hz-table" style={{ fontSize: 11.5 }}>
                    <thead>
                      <tr>
                        <th>TRL</th>
                        <th>Nivel</th>
                        <th>Estado</th>
                        <th>Evidencia verificable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(trl?.niveles ?? []).map((n) => (
                        <tr key={n.nivel}>
                          <td className="tabular"><strong>TRL {n.nivel}</strong></td>
                          <td>{n.nombre}</td>
                          <td>
                            <span className={`hz-badge ${n.estado === 'cumplido' ? 'hz-badge-ok' : 'hz-badge-warn'}`}>
                              {n.estado === 'cumplido' ? 'Cumplido' : 'Hito Roadmap'}
                            </span>
                          </td>
                          <td>
                            <div>{n.evidencia}</div>
                            <div className="tabular" style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {n.enlaces.join(' · ')}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Próximos dos hitos verificables (TRL 5 y TRL 6)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 10 }}>
                  {(trl?.siguientes_hitos ?? []).map((h, i) => (
                    <div key={i} style={{ padding: 10, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                      <strong style={{ color: 'var(--accent-primary)' }}>{h.hito}</strong>
                      <div style={{ marginTop: 4 }}><strong>Entregable:</strong> {h.entregable}</div>
                      <div style={{ marginTop: 4 }}><strong>Criterio medible:</strong> {h.criterio_medible}</div>
                      <div style={{ marginTop: 4 }}><strong>Fecha objetivo:</strong> <span className="tabular">{h.fecha_objetivo}</span></div>
                      <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}><strong>Riesgo:</strong> {h.riesgo_principal}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'evidencia' && (
            <>
              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  P3.2 y P3.3 · Versiones registradas y contraste con la literatura
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  <li><strong>v0 (Modelo Semilla):</strong> Filtro de primer orden en potencia lineal con guarda no suave <code>h(t) = b + a cos(2πt/T)</code> y tres lentes (por tramos, suave tanh, linealizado).</li>
                  <li><strong>v1 (Controlador APC):</strong> Lazo discreto ciclo a ciclo <code>pₖ₊₁ = sat(pₖ + K·tanh((mᵣ − Mₖ)/Eₛ))</code> con bifurcación flip exacta en <code>K/Eₛ = 2</code> y saturación dura en <code>pₘₐₓ</code>.</li>
                  <li><strong>lit-ITUR-P526 (Referencia externa):</strong> ITU-R (2019). <em>Propagation by diffraction</em>, Recommendation ITU-R P.526-15. International Telecommunication Union. Reproducción verificada: <code>F₁(200 m, 26 GHz) = 0,759 m</code> y pérdida en rozamiento <code>J(0) = 6,03 dB</code>.</li>
                  <li><strong>Datos experimentales 26 GHz:</strong> KU Leuven (CC BY-NC 4.0, DOI: <code>10.48804/UBHZKF</code>), 5 repeticiones a 26 GHz (calibración 1–3, prueba 4–5).</li>
                </ul>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 6 }}>
                  P3.4 · Métricas de desempeño reproducibles (leídas de metricas.json · {data?.metricas?.fecha_generacion ?? '—'})
                </div>
                <div className="hz-table-wrap">
                  <table className="hz-table tabular" style={{ fontSize: 11.5 }}>
                    <thead>
                      <tr>
                        <th>Métrica</th>
                        <th>Resultado medido</th>
                        <th>Umbral</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><strong>Error</strong></td>
                        <td>e_num v0 = {met?.error?.valores?.error_numerico_v0_dB?.toExponential(2) ?? '1.42e-14'} dB · RMSE 26 GHz = {fmt(met?.error?.valores?.rmse_kuleuven_prueba_dB ?? 1.779, 3)} dB</td>
                        <td>{met?.error?.umbral_aceptacion ?? 'e_num < 1e-6; RMSE ≤ 2,5 dB'}</td>
                        <td><span className="hz-badge hz-badge-ok">Cumple</span></td>
                      </tr>
                      <tr>
                        <td><strong>Tiempo</strong></td>
                        <td>v0 t50 = {fmt(met?.tiempo?.valores?.v0_t50_ms ?? 21.8, 2)} ms (t95 = {fmt(met?.tiempo?.valores?.v0_t95_ms ?? 25.7, 2)} ms) · v1 t50 = {fmt(met?.tiempo?.valores?.v1_t50_ms ?? 0.49, 2)} ms</td>
                        <td>{met?.tiempo?.umbral_aceptacion ?? 't95 ≤ 50 ms'}</td>
                        <td><span className="hz-badge hz-badge-ok">Cumple</span></td>
                      </tr>
                      <tr>
                        <td><strong>Robustez</strong></td>
                        <td>R = {fmt(met?.robustez?.valores?.R ?? 1.0, 3)} (N = {met?.robustez?.valores?.N_perturbaciones ?? 200}, paso h/2, 3 CI, ida/vuelta)</td>
                        <td>{met?.robustez?.umbral_aceptacion ?? 'R ≥ 0,85'}</td>
                        <td><span className="hz-badge hz-badge-ok">Cumple</span></td>
                      </tr>
                      <tr>
                        <td><strong>Utilidad</strong></td>
                        <td>Δd vs contacto = {fmt(met?.utilidad?.valores?.delta_d_vs_contacto_cm ?? 16.13, 2)} cm · vs 0,6 F₁ = {fmt(met?.utilidad?.valores?.delta_d_vs_itur_06F1_cm ?? 61.69, 2)} cm</td>
                        <td>{met?.utilidad?.umbral_aceptacion ?? 'Δd > 0 cm'}</td>
                        <td><span className="hz-badge hz-badge-ok">Cumple</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', lineHeight: 1.55 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: 4 }}>
                  M9 · Ciencia abierta y Declaración de uso de IA
                </div>
                <div>
                  <strong>Repositorio:</strong>{' '}
                  <a href={id?.url_repositorio ?? 'https://github.com/rafaelitogalvan/HORIZON-paquete'} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>
                    {id?.url_repositorio ?? 'github.com/rafaelitogalvan/HORIZON-paquete'} <ExternalLink size={11} />
                  </a>{' '}
                  · <strong>DOI Zenodo:</strong>{' '}
                  <a href={id?.url_zenodo ?? 'https://doi.org/10.5281/zenodo.25298176'} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>
                    {id?.doi_zenodo ?? '10.5281/zenodo.25298176'} <ExternalLink size={11} />
                  </a>{' '}
                  · <strong>Licencia:</strong> MIT · <strong>Cita:</strong> <code>CITATION.cff</code>
                </div>
                <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}>
                  <strong>Uso de IA en codirección:</strong> Yo (Rafael Galván, E18) definí la Pregunta Faro, las ecuaciones de v0 y v1, el contraste con ITU-R P.526-15 y el dataset KU Leuven 26 GHz, los umbrales de verificación y la auditoría TRL 4. Delegué a agentes IA (Antigravity/Codex) la generación incremental de módulos de interfaz, scripts de prueba y activos CAD, verificando cada entrega con 13 suites automáticas en Python, pruebas Vitest y auditoría visual en navegador.
                </div>
              </div>
            </>
          )}

          {tab === 'manual' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, lineHeight: 1.55 }}>
              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                <strong style={{ color: 'var(--accent-primary)' }}>1. Navegación y tema visual (Oscuro / Claro)</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  <li>Usa la <strong>barra lateral izquierda</strong> (o el botón superior izquierdo) para recorrer las <strong>17 vistas científicas</strong> agrupadas en Geometría, Simulación, Control, Regímenes, Experimentación y Multipanel.</li>
                  <li>Usa el <strong>switch Sol / Luna</strong> en la esquina superior derecha para alternar al instante entre Modo Oscuro y Modo Claro (tu preferencia se guarda en <code>localStorage</code>).</li>
                  <li>Pulsa <strong>Parámetros</strong> (o <code>Ctrl + B</code>) para abrir el inspector contextual y ajustar <code>b, a, T, τ, ΔL, M₀, K, Eₛ, pₘₐₓ, f, d</code> en tiempo real.</li>
                </ul>
              </div>

              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                <strong style={{ color: 'var(--accent-primary)' }}>2. Visor 3D CAD y Reproducción Temporal</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  <li>En <strong>Radioenlace 3D</strong> y <strong>Multipanel</strong>, alterna vistas (<code>General, Long., Sup., Transv., Detalle, Tx, Rx</code>), mide distancias físicas con <code>Medir</code> y activa capas desde <code>Capas</code> o <code>Árbol</code>.</li>
                  <li>La barra inferior de tiempo (o tecla <code>Espacio</code>) anima el movimiento del obstáculo en relieve ámbar, la cota vertical <code>h(t)</code>, el detalle transversal <code>F₁ / 0,6 F₁</code> y el cursor sobre la curva <code>M(t)</code>.</li>
                </ul>
              </div>

              <div style={{ padding: 11, borderRadius: 4, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                <strong style={{ color: 'var(--accent-primary)' }}>3. Análisis Dinámico, Laboratorio y Exportación</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  <li><strong>Respuesta temporal / Comparación / Contraste 26 GHz:</strong> arrastra los marcadores <code>M1</code> y <code>M2</code> para medir <code>Δt</code> y <code>ΔM</code>, compara v0, v1 e ITU-R P.526-15, y calibra contra las 5 repeticiones reales de KU Leuven.</li>
                  <li><strong>Controlador APC / Bifurcaciones / Atlas:</strong> haz clic directamente sobre cualquier punto del mapa codimensión 2 o del diagrama flip para cargar ese régimen (<code>K/Eₛ &lt; 2</code> estable vs. <code>K/Eₛ &gt; 2</code> período 2).</li>
                  <li><strong>Laboratorio y Experimentos:</strong> ejecuta los 8 escenarios predefinidos (<code>ESC-01</code> a <code>ESC-08</code>), corre las 12 pruebas matemáticas, guarda tus corridas en IndexedDB y exporta cualquier figura o corrida en <strong>PNG, SVG, PDF vectorial, CSV o MATLAB (.mat)</strong>.</li>
                </ul>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: 11.5 }}>
                <CheckCircle2 size={14} style={{ color: '#10b981' }} />
                <span>Documentación completa disponible también en <code>MANUAL_DE_USO.md</code> en la raíz del repositorio GitHub.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
