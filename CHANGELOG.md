# CHANGELOG · Paquete Técnico-Científico HORIZON (E18)

Todos los cambios relevantes del paquete se documentan con razón científica explícita y evidencia verificable.

## [2.5.0] - 2026-12-17 (`HORIZON — Professional Scientific Workstation`)
### Añadido
- **Activos CAD reales exportados desde Blender 4.2.9 LTS (`.glb` PBR):** modelado mediante [build_horizon_assets.py](file:///C:/Users/ESTUDIANTE/.gemini/antigravity/scratch/HORIZON-paquete/tools/blender/build_horizon_assets.py) de `vhlp1_head.glb` (plato parabólico, shroud, radomo, alimentador, ODU con aletas CNC, guía de onda curva y doble abrazadera), `mast_footing.glb` y `obstacle_carriage.glb`, cargados con `useGLTF` y árbol interactivo de objetos (visibilidad, aislamiento por componente y opacidad regulable).
- **Motor de exportación científica pura en Python y Plot Engine:** exportación directa desde `PlotFrame` y barra superior a **MATLAB binario Level 5 (`.mat`)** vía `POST /api/export/mat`, **PDF estrictamente vectorial** vía `POST /api/export/figure-pdf`, SVG, PNG (`3600×2100`) y CSV, además de conmutador lineal/logarítmico en escala de potencia.
- **Tipografía matemática con KaTeX:** ecuaciones formalizadas en bloques e inspectores de `Estabilidad`, `Planos de fase`, `Arquitectura funcional` y `Radioenlace 3D`.
- **Herramientas científicas consolidadas:** **Comparador de configuraciones A / B** (`POST /api/compare-configs`), **Editor de condiciones iniciales** $x(0), p_0$ (`POST /api/initial-conditions`), **Explorador interactivo bilateral de fronteras** `FR-01`..`FR-06` (`POST /api/ms/boundary-probe`) y **Explorador cuantitativo de señales** en `Respuesta temporal`.

### Corregido
- **Adaptabilidad multirresolución y zoom:** categorías plegables en `NavRail`, ocultamiento de `PlaybackFooter` en las 10 páginas donde el reloj continuo no interviene, ajuste de altura del marco de figura (`>= 300 px`) con desplazamiento vertical natural a baja altura y márgenes de segundo eje derecho en `Sensibilidad MC`. Verificado en 7 resoluciones (`800×600` a `2560×1440`, `>= 75,4 %` de visor 3D) y zoom de `80 %`, `125 %` y `150 %`.

## [2.0.0] - 2026-12-17 (`HORIZON RF Dynamics Studio v2.0.0` · Frontend Engineering Redesign)
### Cambiado
- **Reconstrucción integral de arquitectura frontend:** reemplazo del diseño multipanel apretado de v1.4 por páginas independientes enrutadas mediante `react-router-dom` (`/radioenlace-3d`, `/perfil-2d`, `/arquitectura`, `/respuesta-temporal`, `/comparacion`, `/contraste-26ghz`, `/apc`, `/estabilidad`, `/planos-fase`, `/bifurcaciones`, `/atlas`, `/superficies-3d`, `/optimizacion`, `/laboratorio`, `/sensibilidad-mc`, `/experimentos`, `/multipanel`).
- **Barra lateral jerárquica y plegable (`NavRail`):** 6 categorías técnicas (`Geometría y Sistema`, `Simulación y Contraste`, `Control y Dinámica`, `Regímenes y Síntesis`, `Experimentación`, `Espacio Avanzado`) con colapso automático a `52 px` en pantallas medianas (`<= 1440 px`).
- **Visor 3D protagonista (`Radioenlace 3D`):** ocupa más del `77 %` del área útil de la ventana cuando el inspector derecho está cerrado, con cinta única de herramientas CAD (`Capas` y `Escala` en menús desplegables), 7 cámaras preconfiguradas, medición punto a punto y ensambles paramétricos `LatheGeometry` + `TubeGeometry` con materiales PBR (antena parabólica, shroud, radomo, ODU, guía de onda, mástil y placa base).
- **Inspector de parámetros contextual y superpuesto (`ParameterDrawer`):** cerrado por defecto al abrir, redimensionable en escritorio y convertido automáticamente en cajón flotante (`position: fixed`) en anchos `<= 1279 px` para no comprimir gráficas ni la escena 3D.
- **Reasignación por página de vistas científicas:** páginas dedicadas para `Estabilidad`, `Planos de fase y telaraña`, `Superficies 3D`, `Optimización y Pareto`, `Laboratorio y Validación`, `Sensibilidad y Monte Carlo`, `Experimentos` y `Estación multipanel` opcional en Dockview.
- **Refinamiento gráfico y de nodos:** espaciado ampliado entre bloques funcionales en `FunctionalDiagramPanel` y márgenes ajustados en `PerformanceRadarPanel` para eliminar superposiciones.

### Conservado
- Núcleo científico `HORIZON-Core v1.1.0` (`p1_modelo/`), API FastAPI (`p3_dashboard/backend/api_fastapi.py`), mediciones de KU Leuven a 26 GHz y las 12 baterías de pruebas Python sin modificaciones matemáticas.

## [1.4.0] - 2026-12-17 (`HORIZON RF Dynamics Studio v1.4.0` · Professional Engineering Release)
### Añadido
- **Subpáginas especializadas (100 % del área de trabajo) y atajos de teclado:** menú unificado en `Distribuciones` con 14 vistas individuales (`Escena 3D CAD`, `Arquitectura funcional`, `Respuesta temporal`, `Comparación de modelos`, `Contraste 26 GHz`, `Lazo APC`, `Telaraña y estroboscópico`, `Bifurcación flip`, `Atlas de regímenes y superficies`, `Optimización y Pareto`, `Laboratorio`, `Validación matemática`, `Análisis M&S`, `Radar de desempeño`), sincronizadas con la navegación superior y atajos (`Alt+1..7`, `Espacio`, `F`, `Ctrl+E`, `Ctrl+B`, `?`).
- **Visor 3D RF con acabado CAD:** `GizmoHelper` / `GizmoViewport` de orientación interactiva, **7 cámaras CAD** (`General`, `Longitudinal`, `Superior`, `Transversal`, `Detalle`, `Tx`, `Rx`), plano de `Corte transversal` con circunferencias exactas `F₁` y `0,6 F₁` en el plano del obstáculo, herramienta interactiva `Medir` punto a punto, selección directa de objetos 3D (`tx`, `rx`, `obstacle`, `fresnel`), ensambles mecánicos refinados (`React.memo`) y niebla continua sobre terreno extendido sin bordes abruptos.
- **Arquitectura funcional estilo Simulink:** nodos personalizados en `FunctionalDiagramPanel.tsx` con estado en vivo sincronizado al reloj `tSim`, flujo animado de señales (`pₖ`, `u(t)`, `x(t)`, `M(t)`, realimentación `eₖ = mᵣ − Mₖ`) e inspector integrado con edición paramétrica directa por bloque.
- **Visualización científica perceptual:** selector de paletas perceptualmente uniformes (`Viridis`, `Cividis`, `Turbo`), contornos proyectados en superficies 3D y corte paramétrico `Corte 1D` simultáneo en `AtlasCodim2Panel.tsx`, además de rango legible `[-6,2, +0,8]` para el exponente de Lyapunov con anotación de superestabilidad en `K/Eₛ = 1`.

### Corregido
- Ajuste responsivo de la barra superior y compactación de controles para `1366×768`, `1920×1080` y `2560×1440` sin recortes ni desbordamiento horizontal.
- Ajuste de ancho fijo y salto de línea en la tabla de `Validación matemática` (`VAL-01`..`VAL-12`) y en `FourStatesBar.tsx` para eliminar cualquier texto truncado.

## [1.3.0] - 2026-12-16 (`HORIZON RF Dynamics Studio v1.3.0` · Engineering Quality Release)
### Añadido
- **Gestor de experimentos persistente (IndexedDB):** nuevo `ExperimentExplorer` ocultable con almacenamiento local (`horizon_experiments_db`), renombrado, duplicación, eliminación, importación/exportación JSON y superposición interactiva de hasta 4 curvas guardadas.
- **Calculadora opcional de presupuesto de radioenlace RF (`POST /api/rf/link-budget`):** ecuación de Friis y pérdida en espacio libre (`FSPL`) en `ParameterSidebar`, separando explícitamente pérdidas nominales (`FSPL + Lₘ`), estáticas adicionales (`Aₐ`) y dinámicas de bloqueo (`ΔL`) con advertencias contra doble conteo, preservando la entrada directa de `M₀`.
- **Sensibilidad avanzada (Histograma y CDF) y Optimización robusta (`POST /api/ms/robust-optimize`):** selección de rangos (`± %`), distribución (`Uniforme` o `Normal truncada`), muestra `N`, semilla reproducible, probabilidad condicional de incumplimiento, diferenciación metodológica entre OAT, correlaciones Monte Carlo y Sobol, y comparativa entre diseño determinista y robusto bajo perturbaciones declaradas.
- **Contraste experimental lado a lado (`POST /api/experimental/compare`):** modo `Gaussiano vs HORIZON` sobre idéntica partición calibración (reps 1–3) / prueba (reps 4–5) de los 5 registros originales de KU Leuven a 26 GHz (`CC BY-NC 4.0`).
- **Visor 3D CAD RF mejorado:** ensambles detallados de antena con radomo Ø 0,30 m, shroud, ODU posterior con aletas disipadoras, doble abrazadera, mástil y zapata estructural, fondo claro `#f1f5f9`, encuadre automático garantizando visibilidad simultánea de Tx y Rx, 5 cámaras preconfiguradas (`Isométrica`, `Longitudinal`, `Detalle obstáculo`, `Inspección Tx`, `Inspección Rx`) y cotas físicas CAD.
- **Matriz de calidad independiente:** documento `MATRIZ_CALIDAD_v1.3.0.md` con evidencia de hallazgos, correcciones y pruebas de regresión.

### Corregido
- **Auditoría de órbita período 2 en APC (`experimental_lab.py` y `advanced_ms_analysis.py`):** evaluación de peor caso sobre la rama inferior `p_tail_min` más promedio de órbita (`M_upper` visible en gráfica), evitando reportar exclusivamente `p_final` en regímenes oscilatorios.
- **Sincronización y protección contra condiciones de carrera (`useHorizonStore.ts`):** firmas de parámetros, `AbortController` y contadores monotónicos en simulación, comparación, optimización y barridos Atlas, indicadores `Desactualizado · Recalcular`, banner explícito de `Vista previa aislada` frente a configuración global en el Laboratorio y validación física en frontend y backend (`p_min < p_max`).
- **Limpieza operativa de la interfaz:** eliminación de `Interpretación del resultado` (`Modo exposición` / `Modo investigación`), eliminación de `Modo presentación` (reemplazado por botón discreto de `Pantalla completa`), eliminación de `Ficha técnica P3` del menú operativo, agrupación de exportaciones por gráfica en menú `Exportar` y exportación CSV global coherente con el experimento y lente activos.
- **Resiliencia de despliegue:** respaldo automático WebSocket a HTTP POST, mensajes claros con botón `Reintentar` y guardia `Sin datos calculados` en la línea de tiempo antes de recibir la primera respuesta del servidor.

## [1.2.0] - 2026-12-16 (`HORIZON RF Dynamics Studio v1.2.0` · Núcleo `HORIZON-Core v1.1.0`)
### Añadido
- **HORIZON RF Dynamics Studio (iteraciones internas 2.0–2.2 → paquete v1.2.0):** arquitectura completa React 19 + TypeScript estricto + Vite + Dockview 4 + Plotly.js + React Flow sobre servidor FastAPI (`p3_dashboard/backend/`).
- **Visor 3D físico de radioenlace:** escena Three.js / React Three Fiber / Drei con antenas punto a punto de 0,30 m, malla física `F₁` y `0,6 F₁` desde el perfil exacto del motor (`F₁ máx = 0,759290 m` a 26 GHz y 200 m), reloj físico sincronizado con `h(t)` y respaldo automático 2D.
- **Contraste experimental — 26 GHz (KU Leuven):** reproducción exacta de las 5 repeticiones de la actividad 01 (`DOI: 10.48804/UBHZKF`), calibración acotada a repeticiones 1–3 (`RMSE = 0,9578 dB`), evaluación separada de prueba 4–5 (`RMSE agregado = 1,7788 dB`, rep 4 `1,84 dB`, rep 5 `1,72 dB`), residuos y sensibilidad `±20 %`.
- **Atlas interactivo y optimización estructural/Pareto:** mapas codimensión 2 y superficies 3D por WebSocket (`/ws/sweep`) con cancelación, conversión estructural según posición del obstáculo y frente de Pareto estrictamente no dominado.
- **Laboratorio experimental y Validación matemática:** catálogo `ESC-01` a `ESC-08`, comparador de hasta 4 escenarios, 4 estados operativos separados (Servicio, Objetivo, Control y Estabilidad), interpretación en modo exposición e investigación, batería de 12 pruebas matemáticas independientes (`VAL-01` a `VAL-12`), modo presentación guiada de 9 pasos y exportación de reporte reproducible (JSON, CSV y PDF imprimible).
- **Análisis científico avanzado M&S:** sensibilidad global (OAT + Monte Carlo reproducible `seed = 2026`), 6 fronteras de operación con ecuación, comparación formal de los 3 modelos (lineal, `tanh` y por tramos), análisis del mapa discreto APC y tabla de trazabilidad analítica frente a numérica.
- **Despliegue web y paquete Windows:** `Dockerfile`, `render.yaml`, `requirements.txt`, `.zenodo.json` y respaldo ejecutable Windows.

## [1.0.0-rc] - 2026-12-13 (Taller P3 · Incrementos I0–I6 · HORIZON RF Dynamics Studio)
### Añadido
- **Arnés y trazabilidad (`I0`):** `AGENTS.md` con reglas del núcleo protegido y `BITACORA.md` con autodiagnóstico P3 de entrada y cierre.
- **Tres lentes en `HORIZON-Core v0.2.0`:** lente lineal, lente no lineal suave (`tanh`, `eps = 0.08 m`) y lente no suave por tramos con guarda `h(t) = 0`, detección exacta de múltiples cruces por paso e inclusión de instantes de guarda en la malla final (error numérico vs analítico `1.42e-14 dB`).
- **Paridad y separación paramétrica en `HORIZON-Core v1.1.0`:** separación explícita de `K` y `Es` (`Es = 2.0 dB`), distinción entre potencia requerida `p_req`, potencia aplicada `p_applied`, déficit respecto a `mr` y caída efectiva bajo `0 dB` (`b = 0, p_max = 5 → M_final = +0.1418 dB` clasificado como incumplimiento de margen objetivo sin caída). Se incorporan mapa de telaraña, detector numérico de período 1/2 y exponente de Lyapunov discreto.
- **Capa P3 automatizada (`I1–I5`):** `p3_dashboard/data/identidad.json`, `p3_dashboard/modules/m5_versiones.py` (con prueba `A = B < 1e-12` y versión fantasma `v-test`), `p3_dashboard/literatura/referencia.bib` + `data/literatura.json` (distinguiendo recomendación técnica `ITU-R P.526-15` de artículos revisados por pares `Wang et al., 2017` y `Zhao et al., 2017`, más historial KU Leuven 26 GHz), `data/metricas.json` autogenerado por `tests/test_m7_metricas.py` y `data/trl.json` con auditoría estricta de TRL 4.
- **Plataforma EDA `HORIZON RF Dynamics Studio`:** interfaz web de escritorio inspirada en Keysight PathWave ADS (tema claro predeterminado + tema oscuro sobrio opcional), Workspace Schematic interactivo, Data Display con Plotly.js (marcadores M1/M2, cursores, exportación SVG/PNG/CSV/JSON), análisis no lineales avanzados, HORIZON Design Advisor (diseño inverso y frente de Pareto) y Modo Sustentación Shark Tank de 10 pasos en vivo.

### Corregido
- Discrepancia histórica entre Python (`Es = 2.0 dB`) y JavaScript (`Es = 1.0 dB` fijo) y omisión de atenuación adicional `Aa`.
- Error de muestreo del mínimo en `simulate_v0` al no incluir los instantes exactos de cruce de guarda `h(t) = 0`.
- Eliminación de cifras fijas escritas a mano en el HTML (ahora 100 % alimentadas por `p1_modelo` y `p3_dashboard/data/*.json`).

## [1.1.0] - 2026-12-12 (Release Zenodo DOI: 10.5281/zenodo.25129605)
### Añadido
- Registro modular `p1_modelo/registry.py` (`v0`, `v1`, `lit-ITUR-P526`), `tests/test_verificacion_x2.py` (6/6 PASS), Atlas `A1–A9`, Design System HORIZON y primer prototipo de servidor Python.

## [0.1.0] - 2026-12-11 (Semana 1 · Modelo Semilla)
### Añadido
- Modelo semilla `v0` en MATLAB (`MS26_E18_Atlas.m`), verificación en Simulink (`E18_filtro.slx`, error `4.02e-7`) y contraste fenomenológico con 5 registros públicos a 26 GHz de KU Leuven (`DOI: 10.48804/UBHZKF`).
