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
  title?: string,
  extra?: Partial<Layout>
): Partial<Layout> {
  return {
    autosize: true,
    paper_bgcolor: '#ffffff',
    plot_bgcolor: '#ffffff',
    margin: { l: 56, r: 24, t: title ? 36 : 16, b: 68 },
    font: {
      family: 'Inter, Segoe UI, system-ui, sans-serif',
      size: 11.5,
      color: '#0f172a',
    },
    title: title
      ? {
          text: title,
          font: { size: 12, color: '#0f172a' },
          x: 0.01,
          xanchor: 'left',
          y: 0.98,
        }
      : undefined,
    xaxis: {
      title: { text: xTitle, standoff: 8 },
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
    },
    yaxis: {
      title: { text: yTitle, standoff: 8 },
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
    },
    legend: {
      orientation: 'h',
      y: -0.24,
      yanchor: 'top',
      x: 0.5,
      xanchor: 'center',
      bgcolor: 'rgba(255,255,255,0.92)',
      bordercolor: '#e2e8f0',
      borderwidth: 1,
      font: { size: 10.5 },
    },
    hovermode: 'x unified',
    ...extra,
  };
}

export const MATLAB_CONFIG: Partial<Config> = {
  responsive: true,
  displaylogo: false,
  locale: 'es',
  modeBarButtonsToRemove: ['lasso2d', 'select2d'],
  toImageButtonOptions: {
    format: 'svg',
    filename: 'HORIZON_figura',
    width: 1100,
    height: 620,
    scale: 2,
  },
};
