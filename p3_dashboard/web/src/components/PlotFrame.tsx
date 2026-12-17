import React, { useRef, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import Plotly from 'plotly.js-dist-min';
import { Check, ChevronDown, Copy, Download, Maximize2, Minimize2 } from 'lucide-react';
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
      scale: format === 'png' ? 3 : 1,
    });
  };

  const handleExportVectorPdf = async () => {
    const el = getPlotEl();
    if (!el) return;
    const svgDataUrl = await Plotly.toImage(el, { format: 'svg', width: 1120, height: 640 });
    const rawSvg = decodeURIComponent(svgDataUrl.replace(/^data:image\/svg\+xml[^,]*,/, ''));
    const resp = await fetch('/api/export/figure-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, svg: rawSvg }),
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${filename}.pdf`;
    a.click();
  };

  const handleExportMat = async () => {
    const el = getPlotEl() as (HTMLElement & { data?: Array<Record<string, unknown>> }) | null;
    const variables: Record<string, number[]> = {};
    if (el?.data) {
      el.data.forEach((t, idx) => {
        if (t.visible === 'legendonly' || t.visible === false) return;
        const base = String(t.name ?? `serie_${idx + 1}`).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 24);
        if (Array.isArray(t.x)) {
          const xs = (t.x as unknown[]).map(Number).filter(Number.isFinite);
          if (xs.length) variables[`${base}_x`] = xs;
        }
        if (Array.isArray(t.y)) {
          const ys = (t.y as unknown[]).map(Number).filter(Number.isFinite);
          if (ys.length) variables[`${base}_y`] = ys;
        }
      });
    }
    const resp = await fetch('/api/export/mat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename,
        variables: Object.keys(variables).length ? variables : null,
      }),
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${filename}.mat`;
    a.click();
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
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button type="button" className="hz-icon-btn hz-icon-btn-txt" title="Exportar figura o datos">
                {copied ? <Check size={11} /> : <Download size={11} />}
                <span>Exportar</span>
                <ChevronDown size={10} />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="hz-dropdown-content" sideOffset={4} align="end">
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleCopy()}>
                  <Copy size={12} style={{ marginRight: 6 }} />
                  Copiar imagen PNG
                </DropdownMenu.Item>
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleExportImg('svg')}>
                  Descargar vector SVG
                </DropdownMenu.Item>
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleExportVectorPdf()}>
                  Descargar PDF vectorial
                </DropdownMenu.Item>
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleExportImg('png')}>
                  Descargar PNG (3600×2100)
                </DropdownMenu.Item>
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={handleExportCsv}>
                  Exportar datos CSV
                </DropdownMenu.Item>
                <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleExportMat()}>
                  Exportar matriz MATLAB (.mat)
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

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
