import React, { useEffect, useMemo, useRef } from 'react';
import Plotly, { type Config, type Data, type Layout } from 'plotly.js-dist-min';
import esLocale from 'plotly.js-locales/es';
import { MATLAB_CONFIG } from '../lib/matlabTheme';
import { useThemeStore, type HorizonTheme } from '../store/useThemeStore';

let localeRegistered = false;
if (!localeRegistered && typeof Plotly?.register === 'function') {
  Plotly.register(esLocale);
  localeRegistered = true;
}

function adaptAxis(axis: Record<string, unknown> | undefined, theme: HorizonTheme): Record<string, unknown> | undefined {
  if (!axis) return axis;
  const isDark = theme === 'dark';
  const grid = isDark ? '#1e293b' : '#e2e8f0';
  const minorGrid = isDark ? '#152033' : '#f1f5f9';
  const line = isDark ? '#334155' : '#64748b';
  const text = isDark ? '#e2e8f0' : '#0f172a';
  const titleObj = typeof axis.title === 'object' && axis.title !== null ? (axis.title as Record<string, unknown>) : undefined;
  return {
    ...axis,
    gridcolor: grid,
    zerolinecolor: isDark ? '#475569' : '#94a3b8',
    linecolor: line,
    tickcolor: line,
    tickfont: { ...(axis.tickfont as Record<string, unknown> | undefined), color: isDark ? '#94a3b8' : '#334155' },
    minor: axis.minor ? { ...(axis.minor as Record<string, unknown>), gridcolor: minorGrid } : undefined,
    title: titleObj ? { ...titleObj, font: { ...(titleObj.font as Record<string, unknown> | undefined), color: text } } : axis.title,
  };
}

function applyThemeToLayout(layout: Partial<Layout>, theme: HorizonTheme): Partial<Layout> {
  const isDark = theme === 'dark';
  const bg = isDark ? '#111927' : '#ffffff';
  const text = isDark ? '#f1f5f9' : '#0f172a';
  const legendBg = isDark ? 'rgba(24, 34, 53, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  const legendBorder = isDark ? '#334155' : '#cbd5e1';
  const raw = layout as Record<string, unknown>;

  const themed: Record<string, unknown> = {
    ...raw,
    paper_bgcolor: bg,
    plot_bgcolor: bg,
    font: { ...(raw.font as Record<string, unknown> | undefined), color: text },
    legend: raw.legend
      ? {
          ...(raw.legend as Record<string, unknown>),
          bgcolor: legendBg,
          bordercolor: legendBorder,
          font: { ...((raw.legend as Record<string, unknown>).font as Record<string, unknown> | undefined), color: text },
        }
      : undefined,
  };

  if (raw.xaxis) themed.xaxis = adaptAxis(raw.xaxis as Record<string, unknown>, theme);
  if (raw.yaxis) themed.yaxis = adaptAxis(raw.yaxis as Record<string, unknown>, theme);
  if (raw.xaxis2) themed.xaxis2 = adaptAxis(raw.xaxis2 as Record<string, unknown>, theme);
  if (raw.yaxis2) themed.yaxis2 = adaptAxis(raw.yaxis2 as Record<string, unknown>, theme);
  if (raw.polar) {
    const p = raw.polar as Record<string, unknown>;
    themed.polar = {
      ...p,
      bgcolor: bg,
      angularaxis: { ...(p.angularaxis as Record<string, unknown> | undefined), linecolor: isDark ? '#334155' : '#94a3b8', gridcolor: isDark ? '#1e293b' : '#e2e8f0' },
      radialaxis: { ...(p.radialaxis as Record<string, unknown> | undefined), linecolor: isDark ? '#334155' : '#94a3b8', gridcolor: isDark ? '#1e293b' : '#e2e8f0' },
    };
  }
  if (raw.scene) {
    const sc = raw.scene as Record<string, unknown>;
    themed.scene = {
      ...sc,
      bgcolor: bg,
      xaxis: { ...(sc.xaxis as Record<string, unknown> | undefined), gridcolor: isDark ? '#1e293b' : '#e2e8f0', color: text },
      yaxis: { ...(sc.yaxis as Record<string, unknown> | undefined), gridcolor: isDark ? '#1e293b' : '#e2e8f0', color: text },
      zaxis: { ...(sc.zaxis as Record<string, unknown> | undefined), gridcolor: isDark ? '#1e293b' : '#e2e8f0', color: text },
    };
  }
  return themed as Partial<Layout>;
}

interface ScientificPlotProps {
  data: Data[];
  layout: Partial<Layout>;
  config?: Partial<Config>;
  onPointClick?: (x: number, y: number) => void;
  onRelayout?: (ev: Record<string, unknown>) => void;
  className?: string;
}

export const ScientificPlot: React.FC<ScientificPlotProps> = ({
  data,
  layout,
  config,
  onPointClick,
  onRelayout,
  className,
}) => {
  const theme = useThemeStore((s) => s.theme);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickRef = useRef(onPointClick);
  const relayoutRef = useRef(onRelayout);
  clickRef.current = onPointClick;
  relayoutRef.current = onRelayout;

  const themedLayout = useMemo(() => applyThemeToLayout(layout, theme), [layout, theme]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    void Plotly.react(el, data, themedLayout, { ...MATLAB_CONFIG, ...config });

    const plotlyEl = el as unknown as {
      on?: (ev: string, cb: (e: unknown) => void) => void;
      removeAllListeners?: (ev: string) => void;
    };

    const handleClick = (ev: { points?: Array<{ x?: unknown; y?: unknown }> }) => {
      if (!clickRef.current || !ev.points || ev.points.length === 0) return;
      const pt = ev.points[0];
      const xNum = Number(pt.x);
      const yNum = Number(pt.y);
      if (Number.isFinite(xNum) && Number.isFinite(yNum)) {
        clickRef.current(xNum, yNum);
      }
    };

    const handleRelayout = (ev: Record<string, unknown>) => {
      if (relayoutRef.current && ev) {
        relayoutRef.current(ev);
      }
    };

    if (plotlyEl.removeAllListeners) {
      plotlyEl.removeAllListeners('plotly_click');
      plotlyEl.removeAllListeners('plotly_relayout');
    }
    if (plotlyEl.on) {
      plotlyEl.on('plotly_click', handleClick as (e: unknown) => void);
      plotlyEl.on('plotly_relayout', handleRelayout as (e: unknown) => void);
    }
  }, [data, themedLayout, config]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (el.offsetWidth > 24 && el.offsetHeight > 24) {
          Plotly.Plots.resize(el);
        }
      });
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      Plotly.purge(el);
    };
  }, []);

  return <div ref={containerRef} className={className ?? 'hz-plot-inner'} />;
};
