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

---
*HORIZON v1.0.0 · Un paquete M&S 2026-II · PROTOPIA*
