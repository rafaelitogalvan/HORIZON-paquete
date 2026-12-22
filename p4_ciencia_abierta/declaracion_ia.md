# Declaración de Uso de Inteligencia Artificial, Autoría y Licencias

**Paquete:** `HORIZON v2.6.0` (Cierre W3-3 · *Due Diligence* LLM Council)
**Autor responsable:** Rafael Andrés Galván Rodríguez (`E18` · Tríada `T1` · Maestría en Ingeniería, Universidad del Magdalena · Grupo GIDEAM)
**Fecha:** 22 de diciembre de 2026

## 1. Reparto explícito de autoría y rol de herramientas de IA

| Herramienta | Rol delegado | Qué decidió y verificó el autor (Rafael Galván) |
|---|---|---|
| **Antigravity / Codex** | Refactorización modular (`p1_modelo/`, `p3_dashboard/`), generación de scripts SVG/PDF (`docs_padlet/`, `tools/due_diligence_t3.py`), maquetación React/TypeScript/Three.js y suites automatizadas. | Formulación física, preservación de `HORIZON-Core v1.1.0`, revisión línea por línea de ecuaciones, ejecución local de las **13/13 suites Python** y **9/9 pruebas Vitest**, conciliación de métricas y decisión de qué publicar. |
| **Prompt Cowboy / ChatGPT / ALUNA IA** | Estructuración de prompts P-R-O y ensayos socráticos del Council (`Ficha T3`). | Corrección de errores conceptuales de la IA (banda errónea, filtrado en dB vs potencia lineal, continuidad forzada y manejo de ceros). |
| **NotebookLM / Kortex** | Filtrado inicial de 152 notas hasta 47 referencias base. | Verificación directa de fuentes primarias (`ITU-R P.526-15`, `Angulo & Taborda 2017`, `Zare et al. 2023` DOI `10.48804/UBHZKF`). |
| **MATLAB / Python** | Simulación por eventos, barridos ida/vuelta, retardo S4, estabilización FPIC y Monte Carlo S2 (`N = 500`, `seed = 2026`). | Verificación cruzada analítico vs numérico y aceptación científica reproducida (`Verificado ×2`). |

## 2. Principio de responsabilidad y trazabilidad
Toda ecuación, supuesto declarado (`S1–S5`), valor numérico, tabla comparativa y conclusión ingenieril en `HORIZON` es responsabilidad exclusiva de **Rafael Andrés Galván Rodríguez**.

## 3. Licencias del paquete y exclusión de datos externos
- **Código fuente (Python, MATLAB, TypeScript, CSS, HTML):** licencia **MIT** (`LICENSE`).
- **Textos, láminas del Atlas y documentación técnica:** licencia **CC BY 4.0**.
- **Datos de contraste KU Leuven a 26 GHz (`DOI: 10.48804/UBHZKF`):** mantienen su licencia original **CC BY-NC 4.0** (uso exclusivamente académico, sin redistribución comercial ni atribución de propiedad). El proyecto no libera dichos datos como propios.

---
*HORIZON v2.6.0 · M&S 2026-II · PROTOPIA · Concept DOI: https://doi.org/10.5281/zenodo.25129604*
