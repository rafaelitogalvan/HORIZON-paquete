# CHANGELOG · Paquete Técnico-Científico HORIZON (E18)

Todos los cambios relevantes del paquete se documentan con razón científica explícita y evidencia verificable.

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
