import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { fmt } from '../lib/format';
import { regimeLabel } from '../lib/labels';
import { useHorizonStore } from '../store/useHorizonStore';

const BLOCK_EQUATIONS: Record<string, { title: string; eq: string; desc: string }> = {
  tx: {
    title: 'Transmisor RF',
    eq: 'Pₜₓ,ₖ = Pₜₓ,₀ + pₖ [dB],  pₖ ∈ [pₘᵢₙ, pₘₐₓ]',
    desc: 'Emisor fijo con refuerzo discreto suministrado por el lazo APC.',
  },
  canal: {
    title: 'Canal y obstrucción periódica',
    eq: 'h(t) = b + a·cos(2πt / T);  u(h) = r si h < 0,  1 si h ≥ 0',
    desc: 'Guarda geométrica en h = 0 m y referencia de difracción ITU-R P.526-15.',
  },
  filtro: {
    title: 'Filtro pasabajas de potencia lineal',
    eq: 'τ · dx/dt = u(h(t)) − x(t);  ρ = exp(−T / τ)',
    desc: 'Integración exponencial exacta por tramos sobre potencia lineal normalizada.',
  },
  margen: {
    title: 'Cálculo de margen de enlace',
    eq: 'M(t) = M₀ + 10·log₁₀(x(t)) − Aₐ  [dB]',
    desc: 'Convierte la potencia filtrada a decibelios y evalúa el umbral de servicio en 0 dB.',
  },
  apc: {
    title: 'Controlador adaptativo de potencia (APC)',
    eq: 'pₖ₊₁ = sat(pₖ + K · tanh((mᵣ − Mₖ) / Eₛ))',
    desc: 'Lazo discreto ciclo a ciclo con bifurcación flip interior en K/Eₛ = 2 y saturación dura.',
  },
  decision: {
    title: 'Evaluación operativa',
    eq: 'Estable si Mₘᵢₙ ≥ 0 dB y sin oscilación flip',
    desc: 'Evalúa si el servicio se sostiene sin refuerzo o mediante ajuste de APC.',
  },
};

export const FunctionalDiagramPanel: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const simData = useHorizonStore((s) => s.simData);
  const selectedBlock = useHorizonStore((s) => s.selectedBlock);
  const setSelectedBlock = useHorizonStore((s) => s.setSelectedBlock);

  const pw = simData?.v0_lenses.piecewise;
  const v1 = simData?.v1;
  const statusTxt = v1 ? regimeLabel(v1.regime_code, v1.estado_operativo) : '—';

  const nodes: Node[] = useMemo(() => {
    const baseStyle = (id: string, accent: string): React.CSSProperties => ({
      background: selectedBlock === id ? '#e6f0f7' : '#ffffff',
      border: `1.5px solid ${selectedBlock === id ? '#0d2b45' : accent}`,
      borderRadius: 6,
      padding: '8px 10px',
      fontSize: 11.5,
      width: 168,
      color: '#0f172a',
    });

    return [
      {
        id: 'tx',
        position: { x: 20, y: 35 },
        data: { label: `Transmisor\n${fmt(params.f_ghz, 1)} GHz · +${v1 ? fmt(v1.p_final, 2) : '0,00'} dB` },
        style: baseStyle('tx', '#0d2b45'),
      },
      {
        id: 'canal',
        position: { x: 220, y: 35 },
        data: { label: `Canal y obstrucción\nb = ${fmt(params.b, 3)} m · a = ${fmt(params.a, 2)} m` },
        style: baseStyle('canal', '#0072bd'),
      },
      {
        id: 'filtro',
        position: { x: 420, y: 35 },
        data: { label: `Filtro de potencia\nτ = ${fmt(params.tau, 2)} s · ΔL = ${fmt(params.DeltaL, 1)} dB` },
        style: baseStyle('filtro', '#d95319'),
      },
      {
        id: 'margen',
        position: { x: 620, y: 35 },
        data: { label: `Margen M(t)\nMₘᵢₙ = ${pw ? fmt(pw.M_min, 2) : '—'} dB` },
        style: baseStyle('margen', '#0d2b45'),
      },
      {
        id: 'decision',
        position: { x: 820, y: 35 },
        data: { label: `Estado operativo\n${statusTxt}` },
        style: baseStyle('decision', '#008073'),
      },
      {
        id: 'apc',
        position: { x: 420, y: 155 },
        data: { label: `Controlador APC\nK/Eₛ = ${fmt(params.K / params.Es, 2)} · pₘₐₓ = ${fmt(params.p_max, 1)} dB` },
        style: baseStyle('apc', '#008073'),
      },
    ];
  }, [params, pw, statusTxt, selectedBlock]);

  const edges: Edge[] = useMemo(
    () => [
      { id: 'e1', source: 'tx', target: 'canal', label: 'pₖ', markerEnd: { type: MarkerType.ArrowClosed } },
      { id: 'e2', source: 'canal', target: 'filtro', label: 'u(t)', markerEnd: { type: MarkerType.ArrowClosed } },
      { id: 'e3', source: 'filtro', target: 'margen', label: 'x(t)', markerEnd: { type: MarkerType.ArrowClosed } },
      { id: 'e4', source: 'margen', target: 'decision', label: 'M(t)', markerEnd: { type: MarkerType.ArrowClosed } },
      {
        id: 'e5',
        source: 'margen',
        target: 'apc',
        label: 'eₖ = mᵣ − Mₖ',
        style: { stroke: '#008073', strokeDasharray: '5 3' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#008073' },
      },
      {
        id: 'e6',
        source: 'apc',
        target: 'tx',
        label: 'pₖ₊₁',
        style: { stroke: '#008073', strokeDasharray: '5 3' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#008073' },
      },
    ],
    []
  );

  const info = BLOCK_EQUATIONS[selectedBlock] ?? BLOCK_EQUATIONS.canal;

  return (
    <div className="hz-panel">
      <div className="hz-metrics-bar" style={{ justifyContent: 'space-between' }}>
        <span>
          <strong>{info.title}:</strong> <span className="tabular">{info.eq}</span>
        </span>
        <span style={{ color: '#64748b', fontSize: 11.5 }}>{info.desc}</span>
      </div>
      <div className="hz-panel-body" style={{ padding: 0 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => setSelectedBlock(node.id)}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={18} size={1} color="#e2e8f0" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
};
