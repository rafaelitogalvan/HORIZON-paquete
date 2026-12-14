/* Tema centralizado de figuras científicas estilo MATLAB para Plotly.js */
import type { Config, Layout } from 'plotly.js-dist-min';

export const MATLAB_COLORS = {
  blue: '#0072BD',
  orange: '#D95319',
  gold: '#EDB120',
  purple: '#7E2F8E',
  green: '#008073',
  cyan: '#4DBEEE',
  crimson: '#A2142F',
  navy: '#0D2B45',
  slate: '#64748B',
};

export function matlabLayout(
  xTitle: string,
  yTitle: string,
  _ignoredTitle?: string,
  extra?: Partial<Layout>
): Partial<Layout> {
  const baseXAxis = {
    title: { text: xTitle, standoff: 6 },
    automargin: true,
    showgrid: true,
    gridcolor: '#e5eaf0',
    gridwidth: 1,
    zeroline: true,
    zerolinecolor: '#cbd5e1',
    showline: true,
    linecolor: '#64748b',
    linewidth: 1,
    mirror: true,
    ticks: 'outside',
    ticklen: 4,
    tickcolor: '#64748b',
  };

  const baseYAxis = {
    title: { text: yTitle, standoff: 6 },
    automargin: true,
    showgrid: true,
    gridcolor: '#e5eaf0',
    gridwidth: 1,
    zeroline: true,
    zerolinecolor: '#cbd5e1',
    showline: true,
    linecolor: '#64748b',
    linewidth: 1,
    mirror: true,
    ticks: 'outside',
    ticklen: 4,
    tickcolor: '#64748b',
  };

  const extraObj = (extra ?? {}) as Record<string, unknown>;
  const mergedX = extraObj.xaxis
    ? { ...baseXAxis, ...(extraObj.xaxis as Record<string, unknown>) }
    : baseXAxis;
  const mergedY = extraObj.yaxis
    ? { ...baseYAxis, ...(extraObj.yaxis as Record<string, unknown>) }
    : baseYAxis;

  return {
    autosize: true,
    paper_bgcolor: '#ffffff',
    plot_bgcolor: '#ffffff',
    margin: { l: 60, r: 20, t: 14, b: 48 },
    separators: ',.',
    font: {
      family: 'Inter, Segoe UI, system-ui, sans-serif',
      size: 11.5,
      color: '#0f172a',
    },
    legend: {
      orientation: 'h',
      x: 0,
      xanchor: 'left',
      y: 1.02,
      yanchor: 'bottom',
      bgcolor: 'rgba(255,255,255,0.92)',
      bordercolor: '#e2e8f0',
      borderwidth: 1,
      font: { size: 10.5 },
    },
    hovermode: 'x unified',
    ...extra,
    xaxis: mergedX,
    yaxis: mergedY,
  };
}

export const MATLAB_CONFIG: Partial<Config> = {
  responsive: true,
  displaylogo: false,
  displayModeBar: false,
  locale: 'es',
};
