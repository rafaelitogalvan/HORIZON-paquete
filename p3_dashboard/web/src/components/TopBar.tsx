import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Activity,
  Compass,
  Download,
  FlaskConical,
  FolderKanban,
  GitBranch,
  LayoutGrid,
  LineChart,
  Maximize,
  Minimize,
  PanelRight,
  Radio,
  Sliders,
} from 'lucide-react';
import { useHorizonStore } from '../store/useHorizonStore';
import type { LayoutPresetId, WorkspaceSpace } from '../types/horizon';

interface TopBarProps {
  onApplyPreset: (preset: LayoutPresetId) => void;
  onOpenPanel: (panelId: string, title: string) => void;
  onSaveLayout: () => void;
  onRestoreLayout: () => void;
  onExportCsv: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const SPACES: { id: WorkspaceSpace; label: string; icon: React.ReactNode }[] = [
  { id: 'radioenlace', label: 'Radioenlace', icon: <Radio size={14} /> },
  { id: 'simulacion', label: 'Simulación', icon: <Activity size={14} /> },
  { id: 'dinamica', label: 'Dinámica no lineal', icon: <GitBranch size={14} /> },
  { id: 'atlas', label: 'Atlas de regímenes', icon: <Compass size={14} /> },
  { id: 'optimizacion', label: 'Optimización', icon: <Sliders size={14} /> },
  { id: 'laboratorio', label: 'Laboratorio', icon: <FlaskConical size={14} /> },
  { id: 'analisis_ms', label: 'Análisis M&S', icon: <LineChart size={14} /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  onApplyPreset,
  onOpenPanel,
  onSaveLayout,
  onRestoreLayout,
  onExportCsv,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const { activeSpace, setActiveSpace, sidebarOpen, toggleSidebar, explorerOpen, toggleExplorer } = useHorizonStore();

  return (
    <header className="hz-header">
      <div className="hz-brand">
        <svg viewBox="0 0 64 64" width="22" height="22" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="10" fill="#0D2B45" />
          <line x1="10" y1="32" x2="54" y2="32" stroke="#00A896" strokeWidth="2.6" strokeDasharray="4 3" />
          <path d="M12 32 C22 14, 42 14, 52 32 C42 50, 22 50, 12 32 Z" stroke="#D98A16" strokeWidth="2.6" fill="none" />
          <circle cx="12" cy="32" r="3.5" fill="#FFFFFF" />
          <circle cx="52" cy="32" r="3.5" fill="#FFFFFF" />
        </svg>
        <span>HORIZON</span>
      </div>

      <nav className="hz-nav" aria-label="Espacios de trabajo">
        {SPACES.map((sp) => (
          <button
            key={sp.id}
            type="button"
            className={`hz-nav-btn ${activeSpace === sp.id ? 'active' : ''}`}
            onClick={() => setActiveSpace(sp.id)}
          >
            {sp.icon}
            {sp.label}
          </button>
        ))}
      </nav>

      <div className="hz-header-actions">
        <button
          type="button"
          className={`hz-btn ${explorerOpen ? 'hz-btn-primary' : ''}`}
          onClick={toggleExplorer}
          title="Mostrar u ocultar explorador de experimentos guardados"
        >
          <FolderKanban size={13} />
          Experimentos
        </button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="hz-btn">
              <LayoutGrid size={13} />
              Distribuciones
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="hz-dropdown-content" sideOffset={6} align="end">
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('perfil_temporal')}>
                Perfil del enlace y respuesta temporal
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('comparacion_modelos')}>
                Comparación de modelos
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('estabilidad')}>
                Análisis de estabilidad
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('bifurcaciones')}>
                Bifurcaciones
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('barridos_atlas')}>
                Barridos paramétricos y Atlas
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('optimizacion')}>
                Optimización y Pareto
              </DropdownMenu.Item>
              <DropdownMenu.Separator style={{ height: 1, background: '#e2e8f0', margin: '4px 0' }} />
              <DropdownMenu.Item
                className="hz-dropdown-item"
                onSelect={() => onOpenPanel('performance_radar', 'Radar de desempeño normalizado')}
              >
                Abrir Radar de desempeño normalizado
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={onSaveLayout}>
                Guardar distribución actual
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={onRestoreLayout}>
                Restaurar distribución guardada
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <button type="button" className="hz-btn" onClick={onExportCsv} title="Exportar CSV del experimento activo">
          <Download size={13} />
          CSV
        </button>

        <button
          type="button"
          className="hz-btn hz-btn-icon"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa del área de trabajo'}
          aria-label="Pantalla completa"
        >
          {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
        </button>

        <button
          type="button"
          className={`hz-btn hz-btn-icon ${sidebarOpen ? 'hz-btn-primary' : ''}`}
          onClick={toggleSidebar}
          title="Mostrar u ocultar panel de parámetros"
          aria-label="Mostrar u ocultar parámetros"
        >
          <PanelRight size={14} />
        </button>
      </div>
    </header>
  );
};
