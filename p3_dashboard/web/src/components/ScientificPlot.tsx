import React, { useEffect, useRef } from 'react';
import Plotly, { type Config, type Data, type Layout } from 'plotly.js-dist-min';
import esLocale from 'plotly.js-locales/es';
import { MATLAB_CONFIG } from '../lib/matlabTheme';

let localeRegistered = false;
if (!localeRegistered && typeof Plotly?.register === 'function') {
  Plotly.register(esLocale);
  localeRegistered = true;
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickRef = useRef(onPointClick);
  const relayoutRef = useRef(onRelayout);
  clickRef.current = onPointClick;
  relayoutRef.current = onRelayout;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    void Plotly.react(el, data, layout, { ...MATLAB_CONFIG, ...config });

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
  }, [data, layout, config]);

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
