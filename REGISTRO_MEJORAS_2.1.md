# Registro de Mejoras — HORIZON 2.1

Fecha de consolidación: 2026-12-14
Rama de trabajo local: `horizon-2.1` (respaldo previo de la base aprobada en `HORIZON-paquete_backup_v2.0`)
Servidor local: `http://127.0.0.1:8765/` (100 % local, sin dependencias CDN)

## 1. Resumen por fases

### Fase 0 · Respaldo, control de versiones y línea base
- Se respaldó la carpeta completa de HORIZON 2.0 en `HORIZON-paquete_backup_v2.0`.
- Se inicializó el repositorio Git local con línea base en `master` y rama independiente `horizon-2.1`.
- Se verificaron en verde las 7 pruebas científicas originales de `HORIZON-Core` sin alterar las ecuaciones físicas.

### Fase 1 · Refinamiento visual EDA y científico
- Se unificó el contenedor `PlotFrame` con maximización, copia de imagen y exportación en SVG, PNG y CSV.
- Se incorporó `ResizeObserver` sincronizado con `requestAnimationFrame` en `ScientificPlot` y registro local del idioma español (`plotly.js-locales/es`) con coma decimal (`es-CO`).
- Se corrigió el orden de carga de estilos de Dockview (`themeLight`) para mantener pestañas inactivas claras y legibles.
- Se eliminaron ejes Y dobles en favor de subgráficas apiladas y paneles de residuos independientes.
- Se agregó la clasificación operativa separada (`servicio_sin_apc` y `estado_operativo`) en `p1_modelo/models/v1.py`.
- Se reorganizó el panel de parámetros en grupos colapsables según el espacio activo y se corrigió el margen del Radar de desempeño normalizado con etiqueta de procedencia (`Histórico` / `Recalculado`) y recálculo en vivo mediante `POST /api/performance/recompute`.

### Fase 2 · Contraste experimental — 26 GHz (KU Leuven)
- Se descargaron localmente las 5 repeticiones oficiales de la actividad 01 (`DOI: 10.48804/UBHZKF`) y se reprodujo con precisión de 6 decimales el procesamiento CSI de `E18_analisis_corregido.m` (`RX = 3`, `A = 9,333380 dB`, `σ = 0,226088 s`).
- Se implementó el módulo `p3_dashboard/experimental/` con dos modelos (`gaussiano` y `filtro_horizon`), calibración acotada estrictamente sobre las repeticiones 1 a 3 (con protección contra fuga de datos en pruebas unitarias), detección del segundo mínimo local y sensibilidad `±20 %`.
- Se integró la vista **Contraste experimental — 26 GHz** dentro del espacio **Simulación** (sin crear pestañas académicas).

### Fase 3 · Reloj físico compartido, cursores, marcadores y visor 3D RF
- Se creó el reloj físico centralizado (`useClockStore` y `simClock`) y la barra temporal `TimelineBar` con reproducción, pausa, reinicio, velocidad, deslizador y saltos directos a entrada de bloqueo, salida de bloqueo y `Mₘᵢₙ`.
- Se habilitaron marcadores arrastrables `M1` y `M2` sensibles a la serie activa (`M` en dB, `x` adimensional con razón `x₂/x₁` sin unidades de dB, `u` adimensional y `h` en metros), además de localizador de extremos y cruces de umbral.
- Se construyó el visor tridimensional RF con carga diferida (`Three.js`, `React Three Fiber` y `Drei`), antenas punto a punto de 0,30 m inspiradas geométricamente en CommScope VHLP1-26 (documentadas en `ASSETS.md`), mallas tubulares físicas de `F₁` y `0,6 F₁` generadas desde el perfil exacto del motor (`F₁ máx = 0,759290 m` a 26 GHz y 200 m), tres cámaras (`Isométrica`, `Longitudinal` ortográfica y `Detalle obstáculo`), sincronización con `h(t)` en `useFrame` sin re-renderizar el árbol de React y respaldo automático a vista 2D cuando WebGL no está disponible.

### Fase 4 · Atlas interactivo y optimización estructural/Pareto
- Se añadió `analytic_outage_duration_v0` en `p1_modelo/models/v0.py` y superficies 3D calculadas de `Mₘᵢₙ(b, a)`, `M(b, K/Eₛ)`, duración bajo `0 dB` y región factible en `AtlasCodim2Panel`.
- Se conectó el Atlas por WebSocket (`/ws/sweep`) con progreso real, cancelación inmediata y respaldo HTTP.
- Se actualizó `OptimizationPanel` y `design_advisor` con modos geométricos (`Solo despeje Δb`, `Ambas antenas`, `Solo antena Tx`, `Solo antena Rx`), conversión estructural explícita según posición del obstáculo, eliminación de alternativas redundantes y verificación matemática de frente de Pareto estrictamente no dominado.

### Fase 5 · Pruebas, auditoría independiente A6 y ajustes finales
- Se ampliaron las pruebas unitarias de Vitest a 7 especificaciones (incluyendo geometría 3D de Fresnel, unidades de marcadores, etiquetas sin guiones bajos y formato `es-CO`).
- Se ejecutó QA automatizado en Playwright sobre los 5 espacios a `1920×1080` y `1366×768`, además de móvil `390×844`, Contraste 26 GHz, Radar de desempeño, visor 3D y exportación CSV.
- La auditoría independiente del Agente A6 detectó 7 puntos de pulido (etiquetas `H_vis`, `λ_int`, `s_obs`, `sigma:`, recorte de etiqueta del eje Y en `1366×768`, campo `Costo/m` visible en modo solo despeje, posición de etiqueta `Mₘᵢₙ` y barra de color continua en el mapa discreto). Todos fueron corregidos, recompilados y revalidados.

## 2. Métricas verificadas

- Pruebas científicas Python: 10 de 10 aprobadas (`test_registro`, `test_aceptacion_cientifica`, `test_m5`, `test_m6_literatura`, `test_artefactos`, `test_m7_metricas`, `test_verificacion_x2`, `test_kuleuven_reproduccion`, `test_fresnel_3d_backend`, `test_optimizacion_2_1`).
- Pruebas frontend Vitest: 7 de 7 aprobadas.
- Tiempos del motor `HORIZON-Core`: `v0` mediana `11,55 ms` (`p95 = 16,69 ms`), `v1` mediana `0,22 ms`.
- Precisión física verificada: `F₁ máx (26 GHz, 200 m) = 0,759290 m`, error de sincronización entre el obstáculo 3D y `h(t)` igual a `0,0000 m`.
- Rendimiento 3D: en ejecución headless por software (SwiftShader sin GPU) se registró `1–2 FPS` con renderizado estable y sin errores de consola. En navegador de escritorio con aceleración de hardware WebGL el bucle corre en `useFrame` sin mutar estado de React y pasa a `frameloop="demand"` en pausa.

## 3. Notas científicas y legales obligatorias

### Aclaración sobre las métricas de Canva (1,84 dB y 1,72 dB)
En la presentación previa de Canva se mostraron `1,84 dB` y `1,72 dB` como si correspondieran a calibración y prueba. Al reproducir exactamente el script `E18_analisis_corregido.m` sobre las 5 repeticiones originales de KU Leuven se confirmó que ambos valores eran los errores individuales de las dos repeticiones reservadas de prueba:
- Repetición 4 (prueba): `RMSE = 1,84 dB`
- Repetición 5 (prueba): `RMSE = 1,72 dB`
- Agregado de prueba (repeticiones 4 y 5): `RMSE = 1,78 dB` (`1,7788 dB`)
- Agregado de calibración (repeticiones 1 a 3): `RMSE = 0,96 dB` (`0,9578 dB`)

HORIZON 2.1 reporta cada métrica separada por conjunto y repetición para evitar mezclar resultados.

### Restricción de licencia del conjunto de datos KU Leuven (CC BY-NC 4.0)
Las trazas experimentales a 26 GHz del conjunto *26 GHz Communication Channel Dataset for Domain Shift Invariant Blockage Prediction* (`DOI: 10.48804/UBHZKF`) se distribuyen bajo licencia **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)**. Por esa razón, estas mediciones solo pueden emplearse con fines académicos y de investigación no comercial. Cualquier uso comercial de HORIZON deberá excluir o reemplazar dichas trazas por mediciones propias o bajo licencia permisiva.
