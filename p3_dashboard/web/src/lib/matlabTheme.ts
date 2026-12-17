/* HORIZON Scientific Plot Engine · Estética MATLAB R2024b de publicación */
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
    title: { text: xTitle, standoff: 7, font: { size: 12, color: '#0f172a' } },
    automargin: true,
    showgrid: true,
    gridcolor: '#dde5ef',
    gridwidth: 1,
    zeroline: true,
    zerolinecolor: '#94a3b8',
    zerolinewidth: 1,
    showline: true,
    linecolor: '#334155',
    linewidth: 1.2,
    mirror: 'ticks' as const,
    ticks: 'outside' as const,
    ticklen: 5,
    tickcolor: '#334155',
    tickfont: { size: 11, color: '#1e293b' },
    minor: {
      ticks: 'outside' as const,
      ticklen: 2.5,
      showgrid: true,
      gridcolor: '#f1f5f9',
    },
    showspikes: true,
    spikemode: 'across',
    spikecolor: '#64748b',
    spikethickness: 1,
    spikedash: 'dot',
  };

  const baseYAxis = {
    title: { text: yTitle, standoff: 7, font: { size: 12, color: '#0f172a' } },
    automargin: true,
    showgrid: true,
    gridcolor: '#dde5ef',
    gridwidth: 1,
    zeroline: true,
    zerolinecolor: '#94a3b8',
    zerolinewidth: 1,
    showline: true,
    linecolor: '#334155',
    linewidth: 1.2,
    mirror: 'ticks' as const,
    ticks: 'outside' as const,
    ticklen: 5,
    tickcolor: '#334155',
    tickfont: { size: 11, color: '#1e293b' },
    minor: {
      ticks: 'outside' as const,
      ticklen: 2.5,
      showgrid: true,
      gridcolor: '#f1f5f9',
    },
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
    margin: { l: 64, r: 22, t: 38, b: 50 },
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
      y: 1.05,
      yanchor: 'bottom',
      bgcolor: 'rgba(255,255,255,0.96)',
      bordercolor: '#cbd5e1',
      borderwidth: 1,
      font: { size: 10.5, color: '#0f172a' },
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
