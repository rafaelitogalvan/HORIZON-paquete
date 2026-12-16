# Declaración de Uso de Inteligencia Artificial y Soberanía Cognitiva

**Paquete:** `HORIZON v1.0.0`
**Autor responsable:** Rafael Andrés Galván Rodríguez (Código E18 · Tríada T1 · Maestría en Ingeniería, Universidad del Magdalena)

## Herramientas utilizadas y rol específico

| Herramienta | Uso autorizado | Verificación humana aplicada |
|---|---|---|
| **Antigravity / Codex** | Refactorización modular (`p1_modelo`), generación del generador SVG (`p2_atlas`), maquetación del Dashboard (`p3_dashboard`) y pruebas automatizadas (`tests/test_verificacion_x2.py`). | Revisión línea por línea de las ecuaciones físicas, ejecución local de las 6 pruebas de verificación y auditoría visual de las gráficas. |
| **Prompt Cowboy / ChatGPT** | Estructuración inicial de prompts P-R-O en Semana 1 y ensayos socráticos con ALUNA y el LLM Council. | Corrección de 4 errores conceptuales de la IA (banda de 3,5 GHz errónea, filtrado sobre dB en lugar de potencia lineal, continuidad forzada y manejo de ceros). |
| **NotebookLM / Kortex** | Filtrado y síntesis bibliográfica de 152 notas hasta consolidar 47 referencias base. | Verificación directa de las fuentes originales (ITU-R P.526-15, Zare et al. 2023 DOI `10.48804/UBHZKF`, Jakobsen 2013 y Cohen 2022). |
| **MATLAB / Python** | Simulación numérica exacta por eventos sobre `h(t) = 0`, barridos de ida y vuelta y verificación de bifurcaciones. | Contraste analítico vs numérico (`0,0077 dB` en `v0` y error `0,00` en el umbral *flip* `K/E_s = 2,00` de `v1`). |

## Principio de responsabilidad
Toda decisión de modelado, supuesto declarado (`S1–S5`), valor numérico y conclusión ingenieril contenida en `HORIZON` es responsabilidad exclusiva del autor. Ningún resultado se reportó sin superar previamente la verificación independiente (`Verificado ×2`).

## Desarrollo de `HORIZON RF Dynamics Studio` (v1.2.0)

| Responsabilidad | Qué decidió el autor (Rafael Galván, E18) | Qué se delegó a los agentes IA |
|---|---|---|
| **Dirección científica y alcance** | Pregunta faro, adopción de `HORIZON-Core v1.1.0` como única fuente matemática de verdad, los 8 escenarios (`ESC-01` a `ESC-08`), criterios de aceptación y exigencia de no alterar ecuaciones ni mezclar calibración/prueba en KU Leuven. | Implementación modular en Python (`experimental_lab.py`, `scientific_validation.py`, `advanced_ms_analysis.py`), endpoints FastAPI y scripts de empaquetado. |
| **Diseño EDA y experiencia** | Aprobación de la estética Keysight ADS/MATLAB sobre React + Dockview + Plotly + Three.js, separación explícita de los 4 estados operativos, modos exposición/investigación y eliminación de contenido promocional en el área técnica. | Maquetación de componentes React/TypeScript, configuración de Vite/Docker, automatización de pruebas Vitest/Playwright y verificación visual. |
| **Validación y auditoría** | Revisión de métricas, detección de imprecisiones previas en la presentación, aprobación final del producto y control de qué publicar en GitHub/Zenodo/Render. | Ejecución repetible de las 11 suites Python, 7 pruebas Vitest, 12 validaciones matemáticas y auditoría de solo lectura para detectar recortes o etiquetas internas. |

---
*HORIZON v1.2.0 · Un paquete M&S 2026-II · PROTOPIA*
