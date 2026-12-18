import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { MathFormula } from '../components/MathFormula';
import { fmt } from '../lib/format';
import { regimeLabel } from '../lib/labels';
import { interpSeries } from '../lib/simClock';
import { useClockStore } from '../store/useClockStore';
import { useHorizonStore } from '../store/useHorizonStore';
import type { SimulationParams } from '../types/horizon';

interface BlockMeta {
  code: string;
  title: string;
  eq: string;
  tex: string;
  io: string;
  desc: string;
  editableKeys: { key: keyof SimulationParams; label: string; unit: string; min: number; max: number; step: number }[];
}

const BLOCK_META: Record<string, BlockMeta> = {
  tx: {
    code: 'TX',
    title: 'Transmisor RF (26 GHz)',
    eq: 'Pₜₓ,ₖ = Pₜₓ,₀ + pₖ [dB],  pₖ ∈ [pₘᵢₙ, pₘₐₓ]',
    tex: 'P_{\\mathrm{tx},k} = P_{\\mathrm{tx},0} + p_k\\;[\\mathrm{dB}],\\quad p_k \\in [p_{\\min}, p_{\\max}]',
    io: 'Entrada: pₖ [dB] · Salida: señal nominal f, d',
    desc: 'Estación transmisora fija con refuerzo discreto suministrado por el lazo APC.',
    editableKeys: [
      { key: 'f_ghz', label: 'Frecuencia f', unit: 'GHz', min: 1.0, max: 60.0, step: 0.5 },
      { key: 'd_m', label: 'Distancia d', unit: 'm', min: 20.0, max: 2000.0, step: 10.0 },
      { key: 'p_max', label: 'Techo pₘₐₓ', unit: 'dB', min: 1.0, max: 20.0, step: 0.5 },
    ],
  },
  canal: {
    code: 'CH',
    title: 'Canal y obstrucción periódica',
    eq: 'h(t) = b + a·cos(2πt / T);  u(h) = 10^(−ΔL/10) si h < 0,  1 si h ≥ 0',
    tex: 'h(t) = b + a\\cos\\!\\left(\\frac{2\\pi t}{T}\\right),\\quad u(h)=\\begin{cases}10^{-\\Delta L/10}, & h<0 \\\\ 1, & h\\ge 0\\end{cases}',
    io: 'Entrada: t [s] · Salida: u(t) [–], h(t) [m]',
    desc: 'Guarda geométrica no suave en h = 0 m con referencia ITU-R P.526-15.',
    editableKeys: [
      { key: 'b', label: 'Holgura b', unit: 'm', min: -1.15, max: 1.15, step: 0.005 },
      { key: 'a', label: 'Amplitud a', unit: 'm', min: 0.0, max: 1.0, step: 0.01 },
      { key: 'T', label: 'Período T', unit: 's', min: 1.0, max: 12.0, step: 0.1 },
    ],
  },
  filtro: {
    code: 'LPF',
    title: 'Filtro pasabajas de potencia',
    eq: 'τ · dx/dt = u(h(t)) − x(t);  ρ = exp(−T / τ)',
    tex: '\\tau\\frac{\\mathrm{d}x}{\\mathrm{d}t} = u(h(t)) - x(t),\\qquad \\rho = e^{-T/\\tau}',
    io: 'Entrada: u(t) [–] · Salida: x(t) [–]',
    desc: 'Integración exponencial exacta por tramos en escala de potencia lineal normalizada.',
    editableKeys: [
      { key: 'tau', label: 'Constante τ', unit: 's', min: 0.04, max: 1.5, step: 0.01 },
      { key: 'DeltaL', label: 'Bloqueo ΔL', unit: 'dB', min: 2.0, max: 40.0, step: 0.5 },
    ],
  },
  margen: {
    code: 'MAR',
    title: 'Cálculo de margen de enlace',
    eq: 'M(t) = M₀ + 10·log₁₀(x(t)) − Aₐ  [dB]',
    tex: 'M(t) = M_0 + 10\\log_{10}\\!\\big(x(t)\\big) - A_a\\;[\\mathrm{dB}]',
    io: 'Entrada: x(t) [–] · Salida: M(t) [dB]',
    desc: 'Convierte la potencia filtrada a decibelios frente al umbral de servicio 0 dB.',
    editableKeys: [
      { key: 'M0', label: 'Margen nominal M₀', unit: 'dB', min: 2.0, max: 35.0, step: 0.5 },
      { key: 'Aa', label: 'Atenuación Aₐ', unit: 'dB', min: 0.0, max: 15.0, step: 0.2 },
    ],
  },
  apc: {
    code: 'APC',
    title: 'Controlador adaptativo (APC)',
    eq: 'pₖ₊₁ = sat_[pₘᵢₙ, pₘₐₓ](pₖ + K·tanh((mᵣ − Mₖ) / Eₛ))',
    tex: 'p_{k+1} = \\mathrm{sat}_{[p_{\\min},p_{\\max}]}\\!\\left(p_k + K\\tanh\\!\\left(\\frac{m_r - M_k}{E_s}\\right)\\right)',
    io: 'Entrada: eₖ = mᵣ − Mₖ [dB] · Salida: pₖ₊₁ [dB]',
    desc: 'Mapa discreto ciclo a ciclo; equilibrio interior pierde estabilidad en K/Eₛ = 2.',
    editableKeys: [
      { key: 'K', label: 'Ganancia K', unit: 'dB', min: 0.2, max: 8.0, step: 0.1 },
      { key: 'Es', label: 'Escala Eₛ', unit: 'dB', min: 0.4, max: 5.0, step: 0.1 },
      { key: 'mr', label: 'Objetivo mᵣ', unit: 'dB', min: 0.0, max: 12.0, step: 0.2 },
    ],
  },
  decision: {
    code: 'OP',
    title: 'Evaluación operativa',
    eq: 'Disponible si Mₘᵢₙ ≥ 0 dB · Estable si |F′(p*)| < 1',
    tex: '\\mathrm{Disponible}\\iff M_{\\min}\\ge 0\\;\\mathrm{dB},\\qquad \\mathrm{Estable}\\iff |F\'(p^*)|<1',
    io: 'Entrada: M(t), pₖ [dB] · Salida: estado A–D',
    desc: 'Evalúa disponibilidad de servicio, cumplimiento de mᵣ, saturación y régimen dinámico.',
    editableKeys: [],
  },
};

interface SimulinkNodeData extends Record<string, unknown> {
  code: string;
  title: string;
  metric: string;
  sub: string;
  accent: string;
  selected: boolean;
  role: 'forward' | 'tx' | 'margen' | 'apc';
}

const handleStyle = (color: string): React.CSSProperties => ({
  background: color,
  border: '1.5px solid #0b1119',
  width: 8,
  height: 8,
});

const SimulinkBlockNode: React.FC<NodeProps<Node<SimulinkNodeData>>> = ({ data }) => (
  <div
    style={{
      width: 196,
      background: data.selected ? '#192b3f' : '#132030',
      border: `${data.selected ? '2px' : '1.5px'} solid ${data.selected ? '#18b9ef' : data.accent}`,
      borderRadius: 5,
      overflow: 'hidden',
      boxShadow: data.selected ? '0 0 0 3px rgba(24, 185, 239, 0.24)' : '0 6px 16px rgba(0, 0, 0, 0.34)',
      fontSize: 12,
      color: '#e7eff7',
    }}
  >
    {data.role !== 'apc' ? (
      <>
        <Handle id="in" type="target" position={Position.Left} style={handleStyle(data.accent)} />
        <Handle id="out" type="source" position={Position.Right} style={handleStyle(data.accent)} />
      </>
    ) : (
      <>
        <Handle id="fb-in" type="target" position={Position.Right} style={handleStyle('#56d8c1')} />
        <Handle id="fb-out" type="source" position={Position.Left} style={handleStyle('#56d8c1')} />
      </>
    )}
    {data.role === 'tx' && <Handle id="fb-in" type="target" position={Position.Bottom} style={handleStyle('#56d8c1')} />}
    {data.role === 'margen' && <Handle id="fb-out" type="source" position={Position.Bottom} style={handleStyle('#56d8c1')} />}

    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 10px',
        background: data.accent,
        color: '#ffffff',
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '0.02em',
      }}
    >
      <span>{data.title}</span>
      <span className="tabular" style={{ opacity: 0.92, fontSize: 10 }}>{data.code}</span>
    </div>
    <div style={{ padding: '9px 10px' }}>
      <div className="tabular" style={{ fontWeight: 700, fontSize: 12.5, color: '#f8fafc' }}>{data.metric}</div>
      <div className="tabular" style={{ fontSize: 10.5, color: '#a5b6c8', marginTop: 4 }}>{data.sub}</div>
    </div>
  </div>
);

const NODE_TYPES = { simulinkBlock: SimulinkBlockNode };

const EDGE_LABEL_STYLE = { fill: '#e7eff7', fontWeight: 600, fontSize: 10.5, fontFamily: 'Consolas, monospace' };
const EDGE_LABEL_BG = { fill: '#0d1724', fillOpacity: 0.96, stroke: '#2c4155', strokeWidth: 1 };

export const FunctionalDiagramPanel: React.FC = () => {
  const params = useHorizonStore((s) => s.params);
  const setParam = useHorizonStore((s) => s.setParam);
  const simData = useHorizonStore((s) => s.simData);
  const selectedBlock = useHorizonStore((s) => s.selectedBlock);
  const setSelectedBlock = useHorizonStore((s) => s.setSelectedBlock);
  const cursorT = useClockStore((s) => s.cursorT);
  const running = useClockStore((s) => s.running);

  const pw = simData?.v0_lenses.piecewise;
  const v1 = simData?.v1;
  const statusTxt = v1 ? regimeLabel(v1.regime_code, v1.estado_operativo) : '—';

  const hNow = pw ? interpSeries(pw.t, pw.h, cursorT) : params.b;
  const uNow = pw ? interpSeries(pw.t, pw.u, cursorT) : 1.0;
  const xNow = pw ? interpSeries(pw.t, pw.x, cursorT) : 1.0;
  const mNow = pw ? interpSeries(pw.t, pw.M, cursorT) : params.M0;

  const nodes: Node<SimulinkNodeData>[] = useMemo(
    () => [
      {
        id: 'tx',
        type: 'simulinkBlock',
        position: { x: 20, y: 34 },
        data: {
          code: 'TX',
          title: 'Transmisor RF',
          metric: `${fmt(params.f_ghz, 1)} GHz · d = ${fmt(params.d_m, 0)} m`,
          sub: `p = +${v1 ? fmt(v1.p_final, 2) : '0,00'} dB (≤ ${fmt(params.p_max, 1)})`,
          accent: '#15436b',
          selected: selectedBlock === 'tx',
          role: 'tx',
        },
      },
      {
        id: 'canal',
        type: 'simulinkBlock',
        position: { x: 300, y: 34 },
        data: {
          code: 'CH',
          title: 'Canal y guarda h = 0',
          metric: `h(t) = ${fmt(hNow, 3)} m`,
          sub: `b = ${fmt(params.b, 3)} m · u = ${fmt(uNow, 3)}`,
          accent: hNow < 0 ? '#b91c1c' : '#0284c7',
          selected: selectedBlock === 'canal',
          role: 'forward',
        },
      },
      {
        id: 'filtro',
        type: 'simulinkBlock',
        position: { x: 580, y: 34 },
        data: {
          code: 'LPF',
          title: 'Filtro de potencia',
          metric: `x(t) = ${fmt(xNow, 4)}`,
          sub: `τ = ${fmt(params.tau, 2)} s · ΔL = ${fmt(params.DeltaL, 1)} dB`,
          accent: '#c2410c',
          selected: selectedBlock === 'filtro',
          role: 'forward',
        },
      },
      {
        id: 'margen',
        type: 'simulinkBlock',
        position: { x: 860, y: 34 },
        data: {
          code: 'MAR',
          title: 'Margen M(t)',
          metric: `M(t) = ${fmt(mNow, 2)} dB`,
          sub: `Mₘᵢₙ = ${pw ? fmt(pw.M_min, 2) : '—'} dB`,
          accent: mNow < 0 ? '#b91c1c' : '#15436b',
          selected: selectedBlock === 'margen',
          role: 'margen',
        },
      },
      {
        id: 'decision',
        type: 'simulinkBlock',
        position: { x: 1140, y: 34 },
        data: {
          code: 'OP',
          title: 'Decisión operativa',
          metric: statusTxt,
          sub: `Bloqueo: ${pw ? fmt(pw.blockage_pct, 1) : '—'} %`,
          accent: '#0f766e',
          selected: selectedBlock === 'decision',
          role: 'forward',
        },
      },
      {
        id: 'apc',
        type: 'simulinkBlock',
        position: { x: 440, y: 236 },
        data: {
          code: 'APC',
          title: 'Controlador discreto',
          metric: `K/Eₛ = ${fmt(params.K / params.Es, 2)} · P${v1?.period ?? 1}`,
          sub: `mᵣ = ${fmt(params.mr, 1)} dB · λ = ${v1 ? fmt(v1.lyapunov, 2) : '—'}`,
          accent: v1?.flip_active ? '#7e2f8e' : '#0f766e',
          selected: selectedBlock === 'apc',
          role: 'apc',
        },
      },
    ],
    [params, pw, v1, statusTxt, selectedBlock, hNow, uNow, xNow, mNow]
  );

  const edges: Edge[] = useMemo(
    () => [
      {
        id: 'e1',
        type: 'smoothstep',
        source: 'tx',
        sourceHandle: 'out',
        target: 'canal',
        targetHandle: 'in',
        label: `pₖ = ${v1 ? fmt(v1.p_final, 2) : '0'} dB`,
        labelStyle: EDGE_LABEL_STYLE,
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [5, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#67d6fa', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#67d6fa' },
      },
      {
        id: 'e2',
        type: 'smoothstep',
        source: 'canal',
        sourceHandle: 'out',
        target: 'filtro',
        targetHandle: 'in',
        label: `u = ${fmt(uNow, 3)}`,
        labelStyle: EDGE_LABEL_STYLE,
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [5, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#67d6fa', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#67d6fa' },
      },
      {
        id: 'e3',
        type: 'smoothstep',
        source: 'filtro',
        sourceHandle: 'out',
        target: 'margen',
        targetHandle: 'in',
        label: `x = ${fmt(xNow, 3)}`,
        labelStyle: EDGE_LABEL_STYLE,
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [5, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#67d6fa', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#67d6fa' },
      },
      {
        id: 'e4',
        type: 'smoothstep',
        source: 'margen',
        sourceHandle: 'out',
        target: 'decision',
        targetHandle: 'in',
        label: `M = ${fmt(mNow, 2)} dB`,
        labelStyle: EDGE_LABEL_STYLE,
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [5, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#67d6fa', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#67d6fa' },
      },
      {
        id: 'e5',
        type: 'smoothstep',
        source: 'margen',
        sourceHandle: 'fb-out',
        target: 'apc',
        targetHandle: 'fb-in',
        label: 'Realimentación eₖ = mᵣ − Mₖ',
        labelStyle: { ...EDGE_LABEL_STYLE, fill: '#56d8c1' },
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#56d8c1', strokeDasharray: '6 4', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#56d8c1' },
      },
      {
        id: 'e6',
        type: 'smoothstep',
        source: 'apc',
        sourceHandle: 'fb-out',
        target: 'tx',
        targetHandle: 'fb-in',
        label: 'Control pₖ₊₁ [dB]',
        labelStyle: { ...EDGE_LABEL_STYLE, fill: '#56d8c1' },
        labelBgStyle: EDGE_LABEL_BG,
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 3,
        animated: running,
        style: { stroke: '#56d8c1', strokeDasharray: '6 4', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#56d8c1' },
      },
    ],
    [v1, uNow, xNow, mNow, running]
  );

  const info = BLOCK_META[selectedBlock] ?? BLOCK_META.canal;

  return (
    <div className="hz-panel">
      {/* Barra compacta superior con selección rápida de bloques */}
      <div className="hz-panel-toolbar" style={{ gap: 6 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <span style={{ fontSize: 11.5, fontWeight: 600 }}>Bloque:</span>
          {Object.entries(BLOCK_META).map(([id, m]) => (
            <button
              key={id}
              type="button"
              className={`hz-btn ${selectedBlock === id ? 'hz-btn-primary' : ''}`}
              style={{ height: 24, padding: '0 8px', fontSize: 11 }}
              onClick={() => setSelectedBlock(id)}
            >
              {m.code}
            </button>
          ))}
        </div>
        <span className="tabular" style={{ fontSize: 11 }}>
          t = {fmt(cursorT, 3)} s · {info.io}
        </span>
      </div>

      {/* Área React Flow con lienzo técnico Graphite/Slate */}
      <div style={{ flex: 1, minHeight: 220, background: '#0e1724' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.14 }}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => setSelectedBlock(node.id)}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={22} size={1.1} color="#24374f" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Inspector interactivo integrado con ecuaciones y edición directa */}
      <div
        style={{
          padding: '9px 14px',
          borderTop: '1px solid #2c4155',
          background: '#111c28',
          color: '#e7eff7',
          fontSize: 11.5,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ minWidth: 280, flex: 1 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <strong style={{ color: '#67d6fa', fontSize: 12.5 }}>{info.title}</strong>
            <span style={{ background: '#0b1119', border: '1px solid #2c4155', borderRadius: 3, padding: '3px 8px', color: '#e7eff7' }}>
              <MathFormula tex={info.tex} />
            </span>
          </div>
          <div style={{ color: '#a5b6c8', fontSize: 11, marginTop: 4 }}>{info.desc}</div>
        </div>

        {info.editableKeys.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            {info.editableKeys.map((ek) => (
              <label key={ek.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#e7eff7' }}>
                <span>{ek.label}:</span>
                <input
                  type="number"
                  className="hz-num-input"
                  style={{ width: 66, background: '#0b1119', borderColor: '#3a546d', color: '#f0f9ff' }}
                  value={params[ek.key]}
                  min={ek.min}
                  max={ek.max}
                  step={ek.step}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) setParam(ek.key, v);
                  }}
                />
                <span style={{ fontSize: 10.5, color: '#a5b6c8' }}>{ek.unit}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
