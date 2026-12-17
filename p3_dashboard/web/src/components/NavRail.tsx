import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ROUTE_CATEGORIES, ROUTES, type RouteCategoryId } from '../config/routes';
import { useHorizonStore } from '../store/useHorizonStore';
import { RfIconMap } from './RfIcons';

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
      {navExpanded && (
        <div className="hz-rail-header">
          <span>Explorador de modelo</span>
          <span className="tabular" style={{ color: '#56d8c1', fontSize: 9 }}>17 vistas</span>
        </div>
      )}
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
                const IconComp = RfIconMap[item.id];
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    onClick={handleLinkClick}
                    title={item.title}
                    className={`hz-rail-link ${isActive ? 'active' : ''}`}
                  >
                    <span style={{ flexShrink: 0, display: 'inline-flex' }}>
                      {IconComp ? <IconComp size={16} /> : null}
                    </span>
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
