declare module 'plotly.js-dist-min' {
  export type Data = Record<string, unknown>;
  export type Layout = Record<string, unknown>;
  export type Config = Record<string, unknown>;
  export type Shape = Record<string, unknown>;

  const Plotly: {
    react: (root: HTMLElement, data: Data[], layout?: Partial<Layout>, config?: Partial<Config>) => Promise<void>;
    newPlot: (root: HTMLElement, data: Data[], layout?: Partial<Layout>, config?: Partial<Config>) => Promise<void>;
    relayout: (root: HTMLElement, update: Record<string, unknown>) => Promise<void>;
    toImage: (root: HTMLElement, opts: { format: 'png' | 'svg' | 'jpeg' | 'webp'; width?: number; height?: number; scale?: number }) => Promise<string>;
    downloadImage: (root: HTMLElement, opts: { format: 'png' | 'svg' | 'jpeg' | 'webp'; filename?: string; width?: number; height?: number; scale?: number }) => Promise<string>;
    register: (mod: unknown) => void;
    purge: (root: HTMLElement) => void;
    Plots: {
      resize: (root: HTMLElement) => void;
    };
  };

  export default Plotly;
}

declare module 'plotly.js-locales/es' {
  const esLocale: Record<string, unknown>;
  export default esLocale;
}
