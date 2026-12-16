## HORIZON v1.2.0 · HORIZON RF Dynamics Studio (`HORIZON-Core v1.1.0`)

Plataforma interactiva de simulación, dinámica no lineal, validación matemática y optimización de radioenlaces fijos a 26 GHz ante bloqueo intermitente de la línea de vista.

- **Aplicación web en vivo (Render):** https://horizon-rf-studio.onrender.com/

### Novedades principales
- **HORIZON RF Dynamics Studio:** arquitectura React 19 + TypeScript + Dockview + Plotly + Three.js sobre FastAPI (7 espacios de trabajo, cero dependencias CDN).
- **Visor 3D físico de Fresnel:** antenas punto a punto de 0,30 m, malla tubular física `F₁` y `0,6 F₁` (`F₁ máx = 0,759290 m` a 26 GHz y 200 m), reloj físico sincronizado con `h(t)` y respaldo automático 2D.
- **Contraste experimental — 26 GHz (KU Leuven):** reproducción exacta de las 5 repeticiones de la actividad 01 (`DOI: 10.48804/UBHZKF`), calibración en reps 1–3 (`RMSE = 0,96 dB`) y evaluación fuera de muestra en reps 4–5 (`RMSE = 1,78 dB`: rep 4 `1,84 dB`, rep 5 `1,72 dB`).
- **Laboratorio experimental y Validación matemática:** escenarios `ESC-01` a `ESC-08`, comparador de hasta 4 escenarios, 4 estados operativos separados, interpretación en modo exposición e investigación, 12 pruebas matemáticas independientes (`VAL-01` a `VAL-12`), modo presentación guiada (9 pasos) y reporte reproducible (JSON, CSV y PDF imprimible).
- **Análisis científico avanzado M&S:** sensibilidad global (OAT + Monte Carlo reproducible `seed = 2026`), 6 fronteras de operación, comparación formal de los 3 modelos, análisis del mapa discreto APC y tabla de trazabilidad.
- **Ejecutable Windows sin conexión:** adjunto `HORIZON_Studio_v1.2.0_Windows.zip` (descomprimir y ejecutar `HORIZON_Studio.exe`).

### Licencia de código y datos
- **Código fuente:** licencia MIT.
- **Datos derivados KU Leuven 26 GHz (`kuleuven_activity01.json`):** excluidos de la licencia MIT, sujetos estrictamente a **CC BY-NC 4.0** (uso académico y de investigación no comercial). Véase `p3_dashboard/experimental/cache/DATOS_LICENCIA.md`.
