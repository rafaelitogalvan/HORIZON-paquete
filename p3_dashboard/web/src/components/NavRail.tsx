import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Box,
  ChevronDown,
  ChevronRight,
  Compass,
  Cpu,
  FlaskConical,
  FolderKanban,
  Gauge,
  GitBranch,
  GitCompare,
  Layers,
  LayoutGrid,
  LineChart,
  Mountain,
  Orbit,
  Radio,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { ROUTE_CATEGORIES, ROUTES, type RouteCategoryId } from '../config/routes';
import { useHorizonStore } from '../store/useHorizonStore';

const ICON_MAP: Record<string, React.ReactNode> = {
  'radioenlace-3d': <Box size={15} />,
  'perfil-2d': <Radio size={15} />,
  'arquitectura': <Cpu size={15} />,
  'respuesta-temporal': <Activity size={15} />,
  'comparacion': <GitCompare size={15} />,
  'contraste-26ghz': <LineChart size={15} />,
  'apc': <Gauge size={15} />,
  'estabilidad': <ShieldCheck size={15} />,
  'planos-fase': <Orbit size={15} />,
  'bifurcaciones': <GitBranch size={15} />,
  'atlas': <Compass size={15} />,
  'superficies-3d': <Mountain size={15} />,
  'optimizacion': <Sliders size={15} />,
  'laboratorio': <FlaskConical size={15} />,
  'sensibilidad-mc': <Layers size={15} />,
  'experimentos': <FolderKanban size={15} />,
  'multipanel': <LayoutGrid size={15} />,
};

export const NavRail: React.FC = () => {
  const navExpanded = useHorizonStore((s) => s.navExpanded);
  const setNavExpanded = useHorizonStore((s) => s.setNavExpanded);
  const { pathname } = useLocation();
  const [collapsedCats, setCollapsedCats] = useState<Partial<Record<RouteCategoryId, boolean>>>({});

  const toggleCat = (id: RouteCategoryId) => {
    setCollapsedCats((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLinkClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 1120 && navExpanded) {
      setNavExpanded(false);
    }
  };

  return (
    <aside
      className={`hz-rail ${navExpanded ? '' : 'collapsed'}`}
      aria-label="Navegación principal"
    >
      {ROUTE_CATEGORIES.map((cat) => {
        const items = ROUTES.filter((r) => r.category === cat.id);
        const isCatClosed = Boolean(collapsedCats[cat.id]) && navExpanded;
        return (
          <div key={cat.id} className="hz-rail-section">
            {navExpanded && (
              <button
                type="button"
                className="hz-rail-cat-btn"
                onClick={() => toggleCat(cat.id)}
                aria-expanded={!isCatClosed}
              >
                <span>{cat.label}</span>
                {isCatClosed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
              </button>
            )}
            {!isCatClosed &&
              items.map((item) => {
                const isActive =
                  pathname === item.path || (pathname === '/' && item.path === '/radioenlace-3d');
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    onClick={handleLinkClick}
                    title={item.title}
                    className={`hz-rail-link ${isActive ? 'active' : ''}`}
                  >
                    <span style={{ flexShrink: 0, display: 'inline-flex' }}>{ICON_MAP[item.id]}</span>
                    {navExpanded && <span>{item.shortTitle}</span>}
                  </NavLink>
                );
              })}
          </div>
        );
      })}
    </aside>
  );
};
