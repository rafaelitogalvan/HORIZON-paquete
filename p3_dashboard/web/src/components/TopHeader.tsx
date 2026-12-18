import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  BookOpen,
  ChevronRight,
  Download,
  HelpCircle,
  Maximize,
  Minimize,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Save,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { findRouteDef } from '../config/routes';
import { saveExperiment } from '../lib/experimentDb';
import { fmt } from '../lib/format';
import { useHorizonStore } from '../store/useHorizonStore';
import { useThemeStore } from '../store/useThemeStore';
import { P3RubricModal } from './P3RubricModal';

interface TopHeaderProps {
  onExportCsv: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenShortcuts: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onExportCsv,
  isFullscreen,
  onToggleFullscreen,
  onOpenShortcuts,
}) => {
  const { pathname } = useLocation();
  const route = findRouteDef(pathname);
  const {
    params,
    lens,
    simData,
    sidebarOpen,
    toggleSidebar,
    navExpanded,
    toggleNav,
    activeExperimentName,
  } = useHorizonStore();
  const [savedFlag, setSavedFlag] = useState(false);
  const [fichaOpen, setFichaOpen] = useState(false);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const handleQuickSave = async () => {
    if (!simData) return;
    const src =
      lens === 'smooth'
        ? simData.v0_lenses.smooth
        : lens === 'linear'
          ? simData.v0_lenses.linear
          : simData.v0_lenses.piecewise;
    await saveExperiment({
      id: `EXP-${Date.now().toString(36).toUpperCase()}`,
      nombre: `${activeExperimentName} (b = ${fmt(params.b, 3)} m)`,
      modelo: `v0 (${lens}) + v1 APC`,
      lens,
      metodo_numerico: simData.solver,
      core_version: 'HORIZON-Core v1.1.0',
      fecha_utc: new Date().toISOString(),
      params: { ...params },
      metricas: {
        M_min_v0_dB: src.M_min,
        M_steady_v1_dB: simData.v1.M_steady_min,
        p_final_dB: simData.v1.p_final,
        outage_v0_pct: src.outage_pct,
        blocked_pct: simData.v0_lenses.piecewise.blockage_pct,
        F1_mid_m: simData.link_profile.F1_mid_m,
        period_v1: simData.v1.period,
      },
      series: { t: src.t, h: src.h, M: src.M },
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleExportFullMat = async () => {
    const safeName = activeExperimentName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const resp = await fetch('/api/export/mat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ params, filename: `HORIZON_${safeName}` }),
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `HORIZON_${safeName}.mat`;
    a.click();
  };

  return (
    <header className="hz-topbar">
      <div className="hz-topbar-left">
        <button
          type="button"
          className={`hz-btn hz-btn-icon ${navExpanded ? 'hz-btn-primary' : ''}`}
          onClick={toggleNav}
          title="Plegar o desplegar navegación lateral"
          aria-label="Alternar navegación"
        >
          <PanelLeft size={14} />
        </button>

        <Link to="/radioenlace-3d" className="hz-brand">
          <svg viewBox="0 0 64 64" width="20" height="20" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="60" height="60" rx="10" fill="#0d2b45" stroke="#38bdf8" strokeWidth="2.5" />
            <line x1="10" y1="32" x2="54" y2="32" stroke="#10b981" strokeWidth="2.6" strokeDasharray="4 3" />
            <path d="M12 32 C22 14, 42 14, 52 32 C42 50, 22 50, 12 32 Z" stroke="#38bdf8" strokeWidth="2.6" fill="rgba(56,189,248,0.14)" />
            <circle cx="12" cy="32" r="3.5" fill="#FFFFFF" />
            <circle cx="52" cy="32" r="3.5" fill="#FFFFFF" />
          </svg>
          <span>HORIZON</span>
          <span className="hz-brand-tag">RF STUDIO</span>
        </Link>

        <div className="hz-breadcrumb" aria-label="Ubicación actual">
          <span className="hz-breadcrumb-cat">{route.categoryLabel}</span>
          <ChevronRight size={12} className="hz-breadcrumb-cat" />
          <strong>{route.title}</strong>
        </div>
      </div>

      <div className="hz-topbar-right">
        <div className="hz-status-pill tabular" title={activeExperimentName}>
          <span className="hz-led-dot" aria-hidden="true" />
          <span>b = {fmt(params.b, 3)} m</span>
          <span>·</span>
          <span>f = {fmt(params.f_ghz, 1)} GHz</span>
          {simData && (
            <>
              <span>·</span>
              <span>Mₘᵢₙ v0 = {fmt(simData.v0_lenses.piecewise.M_min, 2)} dB</span>
            </>
          )}
        </div>

        <button
          type="button"
          className={`hz-btn ${sidebarOpen ? 'hz-btn-primary' : ''}`}
          onClick={toggleSidebar}
          title="Abrir o cerrar inspector contextual de parámetros (Ctrl+B)"
          aria-label="Parámetros"
        >
          <SlidersHorizontal size={13} />
          <span className="hz-btn-label-sm">Parámetros</span>
        </button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="hz-btn" title="Acciones rápidas">
              <MoreHorizontal size={14} />
              <span className="hz-btn-label-sm">{savedFlag ? 'Guardado' : 'Acciones'}</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="hz-dropdown-content" sideOffset={6} align="end">
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleQuickSave()}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Save size={13} />
                  Guardar corrida actual (IndexedDB)
                </span>
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={onExportCsv}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Download size={13} />
                  Exportar serie activa (CSV)
                </span>
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => void handleExportFullMat()}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Download size={13} />
                  Exportar corrida completa (.mat)
                </span>
              </DropdownMenu.Item>
              <DropdownMenu.Separator style={{ height: 1, background: '#2c4155', margin: '4px 0' }} />
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={() => setFichaOpen(true)}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <BookOpen size={13} />
                  Ficha P3 · Roadmap TRL y Manual
                </span>
              </DropdownMenu.Item>
              <DropdownMenu.Item className="hz-dropdown-item" onSelect={onOpenShortcuts}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <HelpCircle size={13} />
                  Atajos de teclado (?)
                </span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <button
          type="button"
          className="hz-theme-switch"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label="Cambiar tema claro u oscuro"
          aria-pressed={theme === 'light'}
        >
          <span className={`hz-theme-opt ${theme === 'light' ? 'active' : ''}`} aria-hidden="true">
            <Sun size={12} />
          </span>
          <span className={`hz-theme-opt ${theme === 'dark' ? 'active' : ''}`} aria-hidden="true">
            <Moon size={12} />
          </span>
        </button>

        <button
          type="button"
          className="hz-btn hz-btn-icon"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)'}
          aria-label="Pantalla completa"
        >
          {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
        </button>
      </div>
      <P3RubricModal open={fichaOpen} onClose={() => setFichaOpen(false)} />
    </header>
  );
};
