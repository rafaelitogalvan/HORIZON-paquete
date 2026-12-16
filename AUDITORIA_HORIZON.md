# Auditoría Técnica del Proyecto HORIZON

Fecha de auditoría: 2026-12-15
Rama de trabajo: `horizon-2.2` (sobre línea base verificada `horizon-2.1`)
Núcleo científico: `HORIZON-Core v1.1.0` (Python puro sin dependencias externas de cálculo numérico)

## 1. Arquitectura frontend y backend

- **Backend científico:** servidor FastAPI + Uvicorn (`p3_dashboard/backend/server.py` y `p3_dashboard/backend/api_fastapi.py`) que escucha en `http://127.0.0.1:8765`, sirve la SPA compilada localmente desde `p3_dashboard/web/dist` (cero CDN) y expone API REST tipada + WebSocket (`/ws/sweep`).
- **Frontend de ingeniería:** aplicación React 19 + TypeScript estricto + Vite 6 ubicada en `p3_dashboard/web/`, con gestión de ventanas Dockview 4 (`themeLight`), diagramas de bloques React Flow, gráficas científicas Plotly.js (`plotly.js-dist-min` + `plotly.js-locales/es`), escena tridimensional Three.js / React Three Fiber / Drei (con carga diferida y respaldo automático 2D), Radix Primitives y Lucide.

## 2. Archivos del núcleo matemático (`p1_modelo/`)

- `p1_modelo/registry.py`: registro modular de versiones de modelos (`ModelVersion`, `register`, `get_model`, `list_models`).
- `p1_modelo/models/v0.py`: modelo semilla dinámico por tramos (`simulate_v0`, `analytic_periodic_v0`, `analytic_b_crit_v0`, `analytic_outage_duration_v0`, `stroboscopic_return_map_v0`, `holgura`, `_advance_exp`). Integra exactamente `τ dx/dt = u(h(t)) - x(t)` con detección exacta de eventos en la guarda `h(t) = 0`, además de los lentes suave (`tanh`) y linealizado.
- `p1_modelo/models/v1.py`: controlador adaptativo discreto APC (`simulate_v1`, `step_apc_v1`, `cobweb_apc_v1`, `local_multiplier_apc`, `analytic_flip_threshold`, `analytic_saturation_power`) con ganancia `K` y escala de error `Es` separadas, saturación dura en `[p_min, p_max]`, bifurcación flip interior en `K/Es = 2` y clasificación operativa.
- `p1_modelo/models/lit_itur_p526.py`: referencia normativa estática de difracción filo de cuchillo **ITU-R P.526-15 (2019)** (`fresnel_radius`, `ked_loss_db`, `simulate_itur`).

### Verificación de parámetros iniciales de referencia
Los parámetros reales de `SimulationParams` en `api_fastapi.py` y `DEFAULT_PARAMS` en `useHorizonStore.ts` coinciden exactamente con el escenario de referencia:
- `f_ghz = 26,0 GHz`, `d_m = 200,0 m` (`λ = 11,5305 mm`, `F₁ máx = 0,759290 m`)
- `b = 0,439 m`, `a = 0,60 m`, `T = 4,0 s`, `τ = 0,25 s`
- `ΔL = 20,0 dB`, `M₀ = 15,0 dB`, `Aₐ = 0,0 dB`, `ε = 0,08 m`
- `mᵣ = 3,0 dB`, `K = 3,0 dB`, `Eₛ = 2,0 dB`, `pₘᵢₙ = 0,0 dB`, `pₘₐₓ = 12,0 dB`, `p₀ = 0,5 dB`

## 3. Componentes de visualización (`p3_dashboard/web/src/`)

- **Espacios de trabajo actuales (conservados intactos):** `Radioenlace`, `Simulación`, `Dinámica no lineal`, `Atlas de regímenes` y `Optimización`.
- **Paneles Dockview:** `RadioLink3DPanel` (3D isométrica, longitudinal y detalle + respaldo 2D `RadioLinkPanel`), `FunctionalDiagramPanel`, `TemporalResponsePanel` (marcadores arrastrables M1/M2 y buscador de extremos), `ApcLoopPanel`, `ModelComparePanel`, `ExperimentalContrastPanel` (contraste 26 GHz KU Leuven), `NonlinearPhasePanel` (telaraña APC y estroboscópico), `BifurcationPanel`, `AtlasCodim2Panel` (8 modos incluyendo superficies 3D) y `OptimizationPanel` (Pareto no dominado y sensibilidad).
- **Componentes transversales:** `TopBar`, `ParameterSidebar`, `TimelineBar` (reloj físico sincronizado), `PlotFrame` (maximizar, copiar PNG y exportar SVG/PNG/CSV) y `ScientificPlot` (`ResizeObserver` + formato `es-CO`).

## 4. Funciones de simulación y módulos de análisis (`p3_dashboard/modules/`)

- `advanced_analysis.py`: `three_lenses_v0`, `continuation_sweep_b`, `bifurcation_flip_sweep`, `codim2_maps`, `sensitivity_analysis`, `design_advisor` (con modos geométricos y frente de Pareto).
- `m5_versiones.py`: listado de modelos registrados y comparación pareada `A = B` / `A vs B`.
- `performance.py`: cómputo de métricas de desempeño (`t50`, `t95`, robustez `R`, utilidad `Δd`, RMSE experimental).
- `p3_dashboard/experimental/`: reproducción exacta del contraste experimental a 26 GHz (`DOI: 10.48804/UBHZKF`, licencia CC BY-NC 4.0).

## 5. Endpoints existentes (`api_fastapi.py`)

- `GET /api/health`, `GET /api/models`
- `POST /api/simulate`, `POST /api/compare`, `POST /api/dynamics`, `POST /api/atlas`, `POST /api/advisor`
- `GET /api/performance`, `POST /api/performance/recompute`
- `POST /api/experimental`, `POST /api/experimental/calibrate`
- `WS /ws/sweep` (progreso real y cancelación para el Atlas)
- `GET /academico-p3` (artefacto académico separado)

## 6. Gestión del estado

- `useHorizonStore.ts` (Zustand): parámetros activos, espacio de trabajo, distribución Dockview, resultados de simulación/comparación/dinámica/atlas/optimización, marcadores temporales M1/M2 y control de carreras (`run_id` + `AbortController`).
- `useClockStore.ts` + `simClock.ts`: reloj físico simulado único compartido entre la escena 3D y las gráficas temporales.

## 7. Exportaciones

- Gráficas individuales: copia al portapapeles, descarga PNG, SVG y CSV desde `PlotFrame`.
- Exportación global CSV de la serie temporal desde la barra superior.

## 8. Pruebas existentes

- **Python (10 archivos, 10/10 aprobadas):** `test_registro`, `test_aceptacion_cientifica`, `test_m5`, `test_m6_literatura`, `test_artefactos`, `test_m7_metricas`, `test_verificacion_x2`, `test_kuleuven_reproduccion`, `test_fresnel_3d_backend`, `test_optimizacion_2_1`.
- **Frontend (7 pruebas Vitest aprobadas):** `p3_dashboard/web/src/__tests__/horizon.test.ts`.
- **QA de interfaz Playwright:** `p3_dashboard/web/verify_playwright.mjs` (1920×1080, 1366×768 y 390×844).

## 9. Dependencias

- **Python:** Python 3.15, FastAPI 0.168.1, Uvicorn 0.57.0, WebSockets, Pydantic (cálculo 100 % en biblioteca estándar `math` y `random`).
- **Node/Web:** React 19, TypeScript 5.7, Vite 6, Dockview 4, Plotly.js 2.35, Three.js 0.187, React Three Fiber 9, Drei 10, React Flow 12, Zustand 5, Vitest 3, Playwright Core.

## 10. Procedimiento de ejecución y decisiones técnicas para la evolución 2.2

### Ejecución local
1. Compilar frontend (solo tras cambios en `web/`): `cd p3_dashboard/web` y `npm run build`.
2. Iniciar servidor unificado: `python p3_dashboard/backend/server.py`.
3. Abrir `http://127.0.0.1:8765/`.

### Decisiones técnicas para HORIZON 2.2
1. **Cero reescritura destructiva:** se conservan intactos los 5 espacios existentes, los 11 paneles Dockview y el núcleo `p1_modelo/` sin alterar sus ecuaciones.
2. **Separación de responsabilidades en backend:** se añaden tres módulos científicos puros en `p3_dashboard/modules/`:
   - `experimental_lab.py`: catálogo `ESC-01` a `ESC-08`, ejecución/comparación de hasta 4 escenarios, estados operativos separados en 4 ejes (A–D), interpretación automática en 2 niveles (exposición e investigación) y exportación de reporte reproducible (JSON, CSV e informe HTML imprimible a PDF).
   - `scientific_validation.py`: batería independiente de 12 pruebas matemáticas con estado `APROBADA` / `FALLIDA` / `NO_APLICA` y documentación verificada de ITU-R P.526-15 frente a `ΔL` y `tanh` (sin doble conteo).
   - `advanced_ms_analysis.py`: sensibilidad global (barridos reproducibles + Monte Carlo con semilla explícita `seed = 2026` e intervalos P5–P95), 6 fronteras de operación con ecuación y verificación numérica, comparación formal de los 3 modelos (lineal, suave `tanh`, por tramos) con detección de pérdida de precisión de la linealización, análisis del controlador APC sobre el mismo mapa `step_apc_v1` y trazabilidad completa (analítico frente a numérico).
3. **Integración limpia en frontend:** se incorporan los espacios `Laboratorio` y `Análisis M&S` en la barra superior, el botón de **Modo presentación** (9 pasos guiados con restauración de parámetros al salir), el botón de **Reporte** reproducible y la banda de **4 Estados Operativos** separados en la barra de resultados.
