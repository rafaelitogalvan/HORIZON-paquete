import React, { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
import type { Config, Data, Layout } from 'plotly.js-dist-min';
import { MATLAB_CONFIG } from '../lib/matlabTheme';

interface ScientificPlotProps {
  data: Data[];
  layout: Partial<Layout>;
  config?: Partial<Config>;
  onPointClick?: (x: number, y: number) => void;
  className?: string;
}

export const ScientificPlot: React.FC<ScientificPlotProps> = ({
  data,
  layout,
  config,
  onPointClick,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    void Plotly.react(el, data, layout, { ...MATLAB_CONFIG, ...config });

    const handleClick = (ev: { points?: Array<{ x?: unknown; y?: unknown }> }) => {
      if (!clickHandlerRef.current || !ev.points || ev.points.length === 0) return;
      const pt = ev.points[0];
      const xNum = Number(pt.x);
      const yNum = Number(pt.y);
      if (Number.isFinite(xNum) && Number.isFinite(yNum)) {
        clickHandlerRef.current(xNum, yNum);
      }
    };

    const plotlyEl = el as unknown as {
      on?: (ev: string, cb: (e: unknown) => void) => void;
      removeAllListeners?: (ev: string) => void;
    };
    if (plotlyEl.removeAllListeners) plotlyEl.removeAllListeners('plotly_click');
    if (plotlyEl.on) plotlyEl.on('plotly_click', handleClick as (e: unknown) => void);
  }, [data, layout, config]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth > 20 && el.offsetHeight > 20) {
        Plotly.Plots.resize(el);
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      Plotly.purge(el);
    };
  }, []);

  return <div ref={containerRef} className={className ?? 'hz-plot-fill'} />;
};
