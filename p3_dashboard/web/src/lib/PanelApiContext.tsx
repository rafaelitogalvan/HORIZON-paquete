import React, { createContext, useContext } from 'react';
import type { DockviewPanelApi } from 'dockview';

const PanelApiContext = createContext<DockviewPanelApi | null>(null);

export const PanelApiProvider: React.FC<{
  api: DockviewPanelApi;
  children: React.ReactNode;
}> = ({ api, children }) => (
  <PanelApiContext.Provider value={api}>{children}</PanelApiContext.Provider>
);

export function usePanelApi(): DockviewPanelApi | null {
  return useContext(PanelApiContext);
}
