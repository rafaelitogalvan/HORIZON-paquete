# BITACORA.md · Seguimiento observable P3 · HORIZON (E18)

**Estudiante:** Rafael Andrés Galván Rodríguez (E18)
**Bina:** E18 + E08 (Laudys Gutiérrez) · **Tríada:** T1
**Curso:** Modelado y Simulación (M&S 2026-II) · Maestría en Ingeniería · Universidad del Magdalena
**Repositorio:** https://github.com/rafaelitogalvan/HORIZON-paquete
**DOI Zenodo:** https://doi.org/10.5281/zenodo.25129605
**Release alcanzada (local, rama main intacta hasta aprobación):** `v1.0.0-rc`

---

## Autodiagnóstico P3 de entrada vs cierre (2026-12-13)
| Mínimo P3 | Entrada | Cierre | Evidencia verificable |
|---|---|---|---|
| P3.1 Identidad y propósito (M1) | Ámbar | **Verde** | `p3_dashboard/data/identidad.json` leído dinámicamente por el encabezado y el Workspace Explorer de `HORIZON RF Dynamics Studio`. |
| P3.2 Comparador de versiones (M5) | Ámbar | **Verde** | `p3_dashboard/modules/m5_versiones.py` poblado desde `p1_modelo/registry.py`. `tests/test_m5.py` supera `A = B` (`0.00e+00 dB < 1e-12`) y prueba de versión fantasma `v-test`. |
| P3.3 Contraste con literatura (M6) | Ámbar | **Verde** | `p3_dashboard/literatura/referencia.bib` + `data/literatura.json` + `tests/test_m6_literatura.py`. Distingue `ITU-R P.526-15` (recomendación técnica) de artículos revisados por pares (`Wang et al., 2017, DOI: 10.1155/2017/2961090` y `Zhao et al., 2017, DOI: 10.1109/LAWP.2016.2629023`) y dataset `KU Leuven 26 GHz (DOI: 10.48804/UBHZKF)`. |
| P3.4 Métricas de desempeño (M7) | Rojo | **Verde** | `p3_dashboard/data/metricas.json` generado automáticamente por `tests/test_m7_metricas.py` (20 corridas `t50`/`t95`, error analítico y KU Leuven, robustez `R = 1.000` en `N = 200` perturbaciones estratificadas, utilidad `Delta_d = 16.13 cm` y radar normalizado de 4 ejes). |
| P3.5 Roadmap TRL (M8) | Ámbar | **Verde** | `p3_dashboard/data/trl.json` con escala de 6 niveles, evidencias enlazadas, auditoría honesta de TRL 4 (sin inflar por interfaz) y dos hitos medibles (TRL 5 y TRL 6) con riesgo y recursos HMP. |

---

## Registro de incrementos ejecutados (I0 → I6)
- **I0 (`v0.1.0`):** `AGENTS.md`, `BITACORA.md`, núcleo `p1_modelo/` protegido (3 lentes de `v0`, cruces exactos de guarda en malla final, `K` y `Es` separados en `v1`, clasificación de saturación sin caída), `tests/test_registro.py` y `tests/test_aceptacion_cientifica.py` (todos los benchmarks numéricos aprobados).
- **I1 (`v0.2.0`):** `p3_dashboard/data/identidad.json` integrado dinámicamente en el encabezado M1.
- **I2 (`v0.3.0`):** `p3_dashboard/modules/m5_versiones.py`, `tests/test_m5.py` (`A = B < 1e-12` y versión fantasma `v-test`) y `CHANGELOG.md` con razones científicas.
- **I3 (`v0.4.0`):** `p3_dashboard/literatura/referencia.bib`, `p3_dashboard/data/literatura.json` y `tests/test_m6_literatura.py`.
- **I4 (`v0.5.0`):** `tests/test_artefactos.py` y `tests/test_m7_metricas.py` generando `p3_dashboard/data/metricas.json` con entorno real y radar normalizado.
- **I5 (`v0.9.0`):** `p3_dashboard/data/trl.json` con auditoría estricta de TRL 4 y dos hitos (TRL 5 y TRL 6).
- **I6 (`v1.0.0-rc`):** Transformación visual completa a `HORIZON RF Dynamics Studio` (interfaz EDA inspirada en Keysight PathWave ADS, tema claro predeterminado + tema oscuro sobrio opcional, Schematic interactivo, Data Display Plotly.js con marcadores M1/M2, análisis no lineales avanzados, HORIZON Design Advisor con frente de Pareto, Modo Sustentación Shark Tank de 10 pasos en vivo, distribución portable offline y guion de demo cruzada `E18 + E08`).

---

## Tres cambios priorizados para Paquete v1 final
1. **Acoplamiento experimental difracción–filtro–APC (`v2-exp`):** integrar la pérdida continua de difracción `ITU-R P.526-15` directamente dentro del filtro temporal y del lazo APC como versión separada registrada en M0, con sus propias pruebas de aceptación.
2. **Módulo de pérdida de paquetes (PER) en cruces de guarda:** cuantificar si durante el cruce geométrico sostenido en `b = 0.439 m` se degradan tramas reales a 26 GHz (resolviendo la pregunta abierta de Semana 1).
3. **Empaquetado de trazas reales de contraste en Validation Lab:** incorporar un subconjunto liviano y reproducible de curvas calibradas de 26 GHz para inspección punto a punto de residuos en el navegador.

## Fechas confirmadas y pendientes
- **Entrega parcial P3 (confirmada):** jueves 17 de diciembre de 2026, 23:59 (columna `E18 · Rafael Galván` en Bitácora MC-26).
- **Entrega Paquete v1 final, Feria SHARK TANK PROTOPIA (propuesta sábado 19 dic 2026, Turno 13 Tanque B 10:16–10:26), formato del pitch y Due Diligence:** por confirmar por el profesor.

## Declaración de uso de IA
Durante el diseño, verificación numérica y construcción de `HORIZON RF Dynamics Studio` se utilizó asistencia de agentes de IA (Antigravity / Gemini, Codex y ChatGPT) bajo supervisión directa del autor (E18) para estructuración modular, pruebas automatizadas, generación de interfaz EDA en HTML/CSS/JS/Plotly y documentación. Todas las ecuaciones físicas, casos de aceptación analítica, citas bibliográficas, DOIs, métricas de ejecución y la auditoría de TRL 4 fueron verificados mediante ejecución real de scripts Python (`7/7 PASS`), contraste con archivos MATLAB/Simulink originales del autor y revisión crítica antes de incorporarlos al paquete.
