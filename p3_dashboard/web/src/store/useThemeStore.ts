import { create } from 'zustand';

export type HorizonTheme = 'dark' | 'light';

const STORAGE_KEY = 'horizon-theme';

function readInitialTheme(): HorizonTheme {
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Fallback seguro en entornos sin localStorage (Vitest/SSR)
  }
  return 'dark';
}

export function applyThemeToDom(theme: HorizonTheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

const initialTheme = readInitialTheme();
applyThemeToDom(initialTheme);

interface ThemeStoreState {
  theme: HorizonTheme;
  setTheme: (theme: HorizonTheme) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Silencioso si el almacenamiento está restringido
    }
    applyThemeToDom(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: HorizonTheme = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
}));
