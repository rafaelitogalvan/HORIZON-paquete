export type RouteCategoryId =
  | 'geometria'
  | 'simulacion'
  | 'dinamica'
  | 'atlas'
  | 'experimentos'
  | 'avanzado';

export type ParamGroup = 'geom' | 'filter' | 'apc' | 'rf';

export interface RouteDef {
  path: string;
  id: string;
  title: string;
  shortTitle: string;
  category: RouteCategoryId;
  categoryLabel: string;
  description: string;
  paramGroups: ParamGroup[];
  showPlayback: boolean;
}

export const ROUTE_CATEGORIES: { id: RouteCategoryId; label: string }[] = [
  { id: 'geometria', label: 'Geometría y Sistema' },
  { id: 'simulacion', label: 'Simulación y Contraste' },
  { id: 'dinamica', label: 'Control y Dinámica' },
  { id: 'atlas', label: 'Regímenes y Síntesis' },
  { id: 'experimentos', label: 'Experimentación' },
  { id: 'avanzado', label: 'Espacio Avanzado' },
];

export const ROUTES: RouteDef[] = [
  {
    path: '/radioenlace-3d',
    id: 'radioenlace-3d',
    title: 'Radioenlace 3D',
    shortTitle: 'Radioenlace 3D',
    category: 'geometria',
    categoryLabel: 'Geometría y Sistema',
    description: 'Escena tridimensional CAD con antenas de 26 GHz, primera zona de Fresnel y obstrucción dinámica.',
    paramGroups: ['geom', 'rf'],
    showPlayback: true,
  },
  {
    path: '/perfil-2d',
    id: 'perfil-2d',
    title: 'Perfil longitudinal',
    shortTitle: 'Perfil 2D',
    category: 'geometria',
    categoryLabel: 'Geometría y Sistema',
    description: 'Corte longitudinal físico entre transmisor, obstáculo móvil y envolvente de Fresnel.',
    paramGroups: ['geom', 'rf', 'filter'],
    showPlayback: true,
  },
  {
    path: '/arquitectura',
    id: 'arquitectura',
    title: 'Arquitectura funcional',
    shortTitle: 'Arquitectura',
    category: 'geometria',
    categoryLabel: 'Geometría y Sistema',
    description: 'Diagrama de bloques estilo Simulink con señales instantáneas, lazo APC e inspector por bloque.',
    paramGroups: ['geom', 'filter', 'apc', 'rf'],
    showPlayback: true,
  },
  {
    path: '/respuesta-temporal',
    id: 'respuesta-temporal',
    title: 'Respuesta temporal',
    shortTitle: 'Temporal',
    category: 'simulacion',
    categoryLabel: 'Simulación y Contraste',
    description: 'Evolución filtrada M(t), potencia normalizada u(t)/x(t), cruces de guarda y marcadores M1/M2.',
    paramGroups: ['geom', 'filter'],
    showPlayback: true,
  },
  {
    path: '/comparacion',
    id: 'comparacion',
    title: 'Comparación de modelos',
    shortTitle: 'Comparación',
    category: 'simulacion',
    categoryLabel: 'Simulación y Contraste',
    description: 'Contraste directo A vs B en unidades físicas equivalentes con residuos temporales.',
    paramGroups: ['geom', 'filter', 'rf'],
    showPlayback: true,
  },
  {
    path: '/contraste-26ghz',
    id: 'contraste-26ghz',
    title: 'Contraste experimental a 26 GHz',
    shortTitle: 'Contraste 26 GHz',
    category: 'simulacion',
    categoryLabel: 'Simulación y Contraste',
    description: 'Mediciones experimentales KU Leuven (DOI: 10.48804/UBHZKF): calibración 1–3 y prueba 4–5.',
    paramGroups: ['filter', 'rf'],
    showPlayback: false,
  },
  {
    path: '/apc',
    id: 'apc',
    title: 'Controlador APC',
    shortTitle: 'Controlador APC',
    category: 'dinamica',
    categoryLabel: 'Control y Dinámica',
    description: 'Lazo cerrado discreto ciclo a ciclo, refuerzo aplicado pₖ, error eₖ y estados operativos A–D.',
    paramGroups: ['apc', 'geom'],
    showPlayback: false,
  },
  {
    path: '/estabilidad',
    id: 'estabilidad',
    title: 'Equilibrios y estabilidad',
    shortTitle: 'Estabilidad',
    category: 'dinamica',
    categoryLabel: 'Control y Dinámica',
    description: 'Puntos fijos, multiplicador local F′(p*), seis fronteras de operación y radar de desempeño.',
    paramGroups: ['apc', 'geom', 'filter'],
    showPlayback: false,
  },
  {
    path: '/planos-fase',
    id: 'planos-fase',
    title: 'Planos de fase y mapas discretos',
    shortTitle: 'Planos de fase',
    category: 'dinamica',
    categoryLabel: 'Control y Dinámica',
    description: 'Diagrama de telaraña APC, mapa estroboscópico P(x₀) y comparación de los tres lentes.',
    paramGroups: ['apc', 'filter', 'geom'],
    showPlayback: false,
  },
  {
    path: '/bifurcaciones',
    id: 'bifurcaciones',
    title: 'Bifurcaciones',
    shortTitle: 'Bifurcaciones',
    category: 'dinamica',
    categoryLabel: 'Control y Dinámica',
    description: 'Bifurcación flip en K/Eₛ = 2 y exponente de Lyapunov discreto.',
    paramGroups: ['apc', 'geom'],
    showPlayback: false,
  },
  {
    path: '/atlas',
    id: 'atlas',
    title: 'Atlas de regímenes',
    shortTitle: 'Atlas',
    category: 'atlas',
    categoryLabel: 'Regímenes y Síntesis',
    description: 'Mapas codimensión 2, región factible, continuación ida y vuelta y galería de escenarios.',
    paramGroups: ['geom', 'apc', 'filter'],
    showPlayback: false,
  },
  {
    path: '/superficies-3d',
    id: 'superficies-3d',
    title: 'Superficies paramétricas',
    shortTitle: 'Superficies 3D',
    category: 'atlas',
    categoryLabel: 'Regímenes y Síntesis',
    description: 'Superficies 3D Mₘᵢₙ(b, a) y M(b, K/Eₛ) con isolíneas proyectadas y corte paramétrico 1D.',
    paramGroups: ['geom', 'apc'],
    showPlayback: false,
  },
  {
    path: '/optimizacion',
    id: 'optimizacion',
    title: 'Optimización',
    shortTitle: 'Optimización',
    category: 'atlas',
    categoryLabel: 'Regímenes y Síntesis',
    description: 'Síntesis inversa determinista, frente de Pareto y optimización robusta bajo incertidumbre.',
    paramGroups: ['geom', 'apc', 'rf'],
    showPlayback: false,
  },
  {
    path: '/laboratorio',
    id: 'laboratorio',
    title: 'Laboratorio',
    shortTitle: 'Laboratorio',
    category: 'experimentos',
    categoryLabel: 'Experimentación',
    description: 'Catálogo ESC-01 a ESC-08, comparador de escenarios y validación matemática de 12 pruebas.',
    paramGroups: ['geom', 'apc', 'filter'],
    showPlayback: false,
  },
  {
    path: '/sensibilidad-mc',
    id: 'sensibilidad-mc',
    title: 'Sensibilidad y Monte Carlo',
    shortTitle: 'Sensibilidad MC',
    category: 'experimentos',
    categoryLabel: 'Experimentación',
    description: 'Barridos OAT, distribuciones Uniforme / Normal truncada, histograma, CDF y trazabilidad.',
    paramGroups: ['geom', 'filter', 'apc'],
    showPlayback: false,
  },
  {
    path: '/experimentos',
    id: 'experimentos',
    title: 'Experimentos guardados',
    shortTitle: 'Experimentos',
    category: 'experimentos',
    categoryLabel: 'Experimentación',
    description: 'Repositorio local persistente (IndexedDB) para guardar, renombrar, importar y comparar corridas.',
    paramGroups: ['geom', 'apc', 'filter', 'rf'],
    showPlayback: false,
  },
  {
    path: '/multipanel',
    id: 'multipanel',
    title: 'Estación multipanel',
    shortTitle: 'Multipanel',
    category: 'avanzado',
    categoryLabel: 'Espacio Avanzado',
    description: 'Área de trabajo acoplable avanzada para combinar paneles simultáneos.',
    paramGroups: ['geom', 'filter', 'apc', 'rf'],
    showPlayback: true,
  },
];

export function findRouteDef(pathname: string): RouteDef {
  return ROUTES.find((r) => r.path === pathname) ?? ROUTES[0];
}
