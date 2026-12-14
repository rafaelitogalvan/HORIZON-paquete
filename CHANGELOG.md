# CHANGELOG · Paquete Técnico-Científico HORIZON (E18)

Todos los cambios relevantes del paquete se documentan con razón científica explícita y evidencia verificable.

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
