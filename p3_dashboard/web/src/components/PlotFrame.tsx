import React, { useRef, useState } from 'react';
import Plotly from 'plotly.js-dist-min';
import { Check, Copy, Download, Maximize2, Minimize2 } from 'lucide-react';
import { usePanelApi } from '../lib/PanelApiContext';

interface PlotFrameProps {
  title: string;
  filename?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const PlotFrame: React.FC<PlotFrameProps> = ({
  title,
  filename = 'HORIZON_figura',
  actions,
  children,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const panelApi = usePanelApi();
  const [isMax, setIsMax] = useState(false);
  const [copied, setCopied] = useState(false);

  const getPlotEl = (): HTMLElement | null => {
    return hostRef.current?.querySelector('.js-plotly-plot') as HTMLElement | null;
  };

  const handleMaximize = () => {
    if (!panelApi) return;
    if (panelApi.isMaximized()) {
      panelApi.exitMaximized();
      setIsMax(false);
    } else {
      panelApi.maximize();
      setIsMax(true);
    }
  };

  const handleCopy = async () => {
    const el = getPlotEl();
    if (!el) return;
    try {
      const dataUrl = await Plotly.toImage(el, { format: 'png', width: 1200, height: 700, scale: 2 });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Silencioso si el navegador bloquea el portapapeles en contexto no seguro
    }
  };

  const handleExportImg = async (format: 'svg' | 'png') => {
    const el = getPlotEl();
    if (!el) return;
    await Plotly.downloadImage(el, {
      format,
      filename,
      width: 1200,
      height: 700,
      scale: 2,
    });
  };

  const handleExportCsv = () => {
    const el = getPlotEl() as (HTMLElement & { data?: Array<Record<string, unknown>> }) | null;
    if (!el || !el.data) return;
    const visible = el.data.filter(
      (t) => t.visible !== 'legendonly' && t.visible !== false && Array.isArray(t.x) && Array.isArray(t.y)
    );
    if (!visible.length) return;
    const maxLen = Math.max(...visible.map((t) => (t.x as unknown[]).length));
    const headers: string[] = [];
    visible.forEach((t, idx) => {
      const name = String(t.name ?? `serie_${idx + 1}`).replace(/,/g, ' ');
      headers.push(`${name}_x`, `${name}_y`);
    });
    const lines = [headers.join(',')];
    for (let i = 0; i < maxLen; i++) {
      const row: string[] = [];
      visible.forEach((t) => {
        const xs = t.x as unknown[];
        const ys = t.y as unknown[];
        row.push(i < xs.length ? String(xs[i]) : '');
        row.push(i < ys.length ? String(ys[i]) : '');
      });
      lines.push(row.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${filename}.csv`;
    a.click();
  };

  return (
    <div className="hz-plot-frame">
      <div className="hz-plot-header">
        <span className="hz-plot-title" title={title}>
          {title}
        </span>
        <div className="hz-plot-actions">
          {actions}
          <button type="button" className="hz-icon-btn" onClick={() => void handleCopy()} title="Copiar imagen PNG">
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
          <button type="button" className="hz-icon-btn hz-icon-btn-txt" onClick={() => void handleExportImg('svg')} title="Descargar SVG">
            SVG
          </button>
          <button type="button" className="hz-icon-btn hz-icon-btn-txt" onClick={() => void handleExportImg('png')} title="Descargar PNG">
            PNG
          </button>
          <button type="button" className="hz-icon-btn hz-icon-btn-txt" onClick={handleExportCsv} title="Exportar datos CSV">
            <Download size={11} />
            CSV
          </button>
          {panelApi && (
            <button type="button" className="hz-icon-btn" onClick={handleMaximize} title={isMax ? 'Restaurar panel' : 'Maximizar panel'}>
              {isMax ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </button>
          )}
        </div>
      </div>
      <div className="hz-plot-host" ref={hostRef}>
        {children}
      </div>
    </div>
  );
};
