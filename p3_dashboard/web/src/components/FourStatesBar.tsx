import React from 'react';
import { fmt } from '../lib/format';
import type { FourOperationalStates } from '../types/horizon';

const BADGE_STYLE: Record<string, React.CSSProperties> = {
  ok: { background: '#e6f4f1', color: '#065f46', border: '1px solid #99d5c9' },
  warn: { background: '#fef3c7', color: '#92400e', border: '1px solid #f59e0b' },
  error: { background: '#fee2e2', color: '#991b1b', border: '1px solid #f87171' },
  neutral: { background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' },
};

export const FourStatesBar: React.FC<{ states?: FourOperationalStates; compact?: boolean }> = ({
  states,
  compact = false,
}) => {
  if (!states) return null;
  const { A_servicio: a, B_objetivo: b, C_control: c, D_estabilidad: d } = states;

  const items = [
    {
      key: 'A',
      title: 'A. Servicio',
      status: a.estado,
      nivel: a.nivel,
      meta: `Mₘᵢₙ = ${fmt(a.margen_min_dB, 2)} dB · Disp. ${fmt(a.disponibilidad_simulada_pct, 1)} %`,
      tooltip: a.criterio,
    },
    {
      key: 'B',
      title: 'B. Objetivo',
      status: b.estado,
      nivel: b.nivel,
      meta: `mᵣ = ${fmt(b.margen_objetivo_dB, 1)} dB · Déficit ${fmt(b.deficit_objetivo_dB, 2)} dB`,
      tooltip: b.criterio,
    },
    {
      key: 'C',
      title: 'C. Control',
      status: c.estado,
      nivel: c.nivel,
      meta: c.aplica
        ? `p = ${fmt(c.p_aplicada_dB, 2)} / ${fmt(c.p_max_dB, 1)} dB`
        : 'Sin controlador APC',
      tooltip: c.criterio,
    },
    {
      key: 'D',
      title: 'D. Estabilidad',
      status: d.estado,
      nivel: d.nivel,
      meta: d.aplica && d.periodo !== undefined
        ? `Período ${d.periodo} · λ = ${fmt(d.indicador, 2)}`
        : d.aplica
          ? `ρ = ${d.indicador !== null ? d.indicador.toExponential(1).replace('.', ',') : '—'}`
          : 'Modelo estático',
      tooltip: `${d.criterio}. ${d.hipotesis}`,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        gap: 6,
        padding: compact ? '4px 8px' : '6px 10px',
        background: '#f8fafc',
        borderBottom: '1px solid #e2e8f0',
      }}
      aria-label="Estados operativos separados en cuatro ejes"
    >
      {items.map((it) => (
        <div
          key={it.key}
          title={it.tooltip}
          style={{
            ...BADGE_STYLE[it.nivel],
            borderRadius: 5,
            padding: compact ? '4px 6px' : '5px 8px',
            fontSize: 11,
            lineHeight: 1.3,
            overflow: 'hidden',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 10.5, opacity: 0.85 }}>{it.title}</div>
          <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {it.status}
          </div>
          {!compact && (
            <div className="tabular" style={{ fontSize: 10.5, opacity: 0.9, marginTop: 1 }}>
              {it.meta}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
