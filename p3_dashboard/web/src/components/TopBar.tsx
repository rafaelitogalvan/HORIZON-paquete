import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Activity,
  Compass,
  Download,
  FlaskConical,
  FolderKanban,
  GitBranch,
  HelpCircle,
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
  onOpenShortcuts: () => void;
}

const SPACES: { id: WorkspaceSpace; label: string; icon: React.ReactNode; shortcut: string }[] = [
  { id: 'radioenlace', label: 'Radioenlace', icon: <Radio size={14} />, shortcut: 'Alt+1' },
  { id: 'simulacion', label: 'Simulación', icon: <Activity size={14} />, shortcut: 'Alt+2' },
  { id: 'dinamica', label: 'Dinámica no lineal', icon: <GitBranch size={14} />, shortcut: 'Alt+3' },
  { id: 'atlas', label: 'Atlas de regímenes', icon: <Compass size={14} />, shortcut: 'Alt+4' },
  { id: 'optimizacion', label: 'Optimización', icon: <Sliders size={14} />, shortcut: 'Alt+5' },
  { id: 'laboratorio', label: 'Laboratorio', icon: <FlaskConical size={14} />, shortcut: 'Alt+6' },
  { id: 'analisis_ms', label: 'Análisis M&S', icon: <LineChart size={14} />, shortcut: 'Alt+7' },
];

const SPECIALIZED_VIEWS: { preset: LayoutPresetId; label: string }[] = [
  { preset: 'solo_radio_link', label: 'Escena 3D CAD / Perfil RF' },
  { preset: 'solo_functional_diagram', label: 'Arquitectura funcional (Simulink)' },
  { preset: 'solo_temporal_response', label: 'Respuesta temporal y marcadores' },
  { preset: 'solo_model_compare', label: 'Comparación de modelos' },
  { preset: 'solo_experimental_contrast', label: 'Contraste experimental 26 GHz' },
  { preset: 'solo_apc_loop', label: 'Lazo controlador APC' },
  { preset: 'solo_nonlinear_phase', label: 'Telaraña y mapa estroboscópico' },
  { preset: 'solo_bifurcation', label: 'Bifurcación flip y Lyapunov' },
  { preset: 'solo_atlas_codim2', label: 'Atlas de regímenes y superficies 3D' },
  { preset: 'solo_optimization', label: 'Optimización y frente de Pareto' },
  { preset: 'solo_experimental_lab', label: 'Laboratorio experimental' },
  { preset: 'solo_scientific_validation', label: 'Validación matemática (12 pruebas)' },
  { preset: 'solo_advanced_ms', label: 'Sensibilidad global, Monte Carlo y robustez' },
  { preset: 'solo_performance_radar', label: 'Radar de desempeño normalizado' },
];

export const TopBar: React.FC<TopBarProps> = ({
  onApplyPreset,
  onOpenPanel,
  onSaveLayout,
  onRestoreLayout,
  onExportCsv,
  isFullscreen,
  onToggleFullscreen,
  onOpenShortcuts,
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
            title={`${sp.label} (${sp.shortcut})`}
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
          title="Mostrar u ocultar explorador de experimentos (Ctrl+E)"
        >
          <FolderKanban size={13} />
          Experimentos
        </button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="hz-btn" title="Distribuciones generales y subpáginas especializadas">
              <LayoutGrid size={13} />
              Distribuciones
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="hz-dropdown-content"
              sideOffset={6}
              align="end"
              style={{ maxHeight: '78vh', overflowY: 'auto', minWidth: 265 }}
            >
              <div style={{ padding: '4px 8px', fontSize: 10.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Vistas generales acoplables
              </div>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('perfil_temporal')}>
                Perfil del enlace y respuesta temporal
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('comparacion_modelos')}>
                Comparación de modelos y 26 GHz
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('estabilidad')}>
                Análisis de estabilidad
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('bifurcaciones')}>
                Bifurcaciones y fase
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('barridos_atlas')}>
                Barridos paramétricos y Atlas
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => onApplyPreset('optimizacion')}>
                Optimización y Pareto
              </DropdownMenu.Item>

              <DropdownMenu.Separator style={{ height: 1, background: '#e2e8f0', margin: '5px 0' }} />
              <div style={{ padding: '4px 8px', fontSize: 10.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Subpáginas especializadas (100 % área)
              </div>
              {SPECIALIZED_VIEWS.map((sv) => (
                <DropdownMenu.Item
                  key={sv.preset}
                  className="hz-dropdown-item"
                  onSelect={() => onApplyPreset(sv.preset)}
                >
                  {sv.label}
                </DropdownMenu.Item>
              ))}

              <DropdownMenu.Separator style={{ height: 1, background: '#e2e8f0', margin: '5px 0' }} />
              <DropdownMenu.Item
                className="hz-dropdown-item"
                onSelect={() => onOpenPanel('performance_radar', 'Radar de desempeño normalizado')}
              >
                Añadir Radar como pestaña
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
          onClick={onOpenShortcuts}
          title="Atajos de teclado y ayuda técnica (?)"
          aria-label="Atajos de teclado"
        >
          <HelpCircle size={14} />
        </button>

        <button
          type="button"
          className="hz-btn hz-btn-icon"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa (F)' : 'Pantalla completa del área de trabajo (F)'}
          aria-label="Pantalla completa"
        >
          {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
        </button>

        <button
          type="button"
          className={`hz-btn hz-btn-icon ${sidebarOpen ? 'hz-btn-primary' : ''}`}
          onClick={toggleSidebar}
          title="Mostrar u ocultar panel de parámetros (Ctrl+B)"
          aria-label="Mostrar u ocultar parámetros"
        >
          <PanelRight size={14} />
        </button>
      </div>
    </header>
  );
};
