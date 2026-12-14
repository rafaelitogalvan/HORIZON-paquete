# AGENTS.md · Arnés de ingeniería de HORIZON RF Dynamics Studio (E18)

## Identidad del repositorio
- **Marca madre:** HORIZON
- **Modelo (P1):** HORIZON-Core (`p1_modelo/`)
- **Atlas (P2):** Atlas HORIZON (`p2_atlas/`)
- **Dashboard (P3):** Radar HORIZON · Interfaz `HORIZON RF Dynamics Studio` (`p3_dashboard/`)
- **Código del curso:** E18 · Rafael Andrés Galván Rodríguez · Bina E18+E08 · Tríada T1 · Maestría en Ingeniería · Universidad del Magdalena · Grupo GIDEAM
- **DOI del paquete:** `10.5281/zenodo.25129605`

## Reglas inviolables del núcleo científico
1. `p1_modelo/` es la fuente única de verdad científica. Ninguna cifra numérica puede escribirse a mano en la interfaz.
2. Nunca modificar la física de `v0` o `v1` de manera silenciosa. Toda extensión física nueva se registra como una versión separada en `p1_modelo/registry.py` y se documenta en `CHANGELOG.md`.
3. En `v0` se conservan los tres lentes del modelo semilla: lineal, no lineal suave (`tanh`, `eps = 0.08 m`) y no suave por tramos con guarda `h(t) = 0`, detección exacta de todos los cruces y solución exponencial analítica por tramos.
4. En `v1` los parámetros `K` y `Es` se mantienen explícitamente separados (`Es = 2.0 dB` por defecto). Se diferencia potencia requerida `p_req`, potencia aplicada `p_applied`, déficit respecto al margen objetivo `mr` y caída efectiva bajo `0 dB`.
5. Frecuencia `f_ghz` y distancia `d_m` afectan a la referencia de Fresnel y difracción `ITU-R P.526-15`. No se atribuye un efecto directo de `f_ghz` o `d_m` sobre el mapa discreto APC de `v1` mientras su ecuación no lo incluya.
6. Mantener la rama `main` en GitHub intacta hasta aprobación explícita del autor.

## Capa P3 (Taller W2-3 · Dashboard, Roadmap y TRL)
- **M0 (Registro):** `p1_modelo/registry.py` con metadatos completos (`id`, `semver`, `nombre`, `rhs`, `simulate`, `params`, `ecuaciones`, `supuestos`, `cambios`, `fuente`).
- **M1 (Identidad):** `p3_dashboard/data/identidad.json` leído dinámicamente por el encabezado de la aplicación.
- **M5 (Comparador de versiones):** poblado desde el registro sin listas fijas. Debe superar la prueba `A = B` (`|diff| < 1e-12`) y la prueba de versión fantasma `v-test`.
- **M6 (Contraste con literatura):** `p3_dashboard/literatura/referencia.bib` con citas APA 7 y DOI verificables, distinguiendo recomendación técnica (`ITU-R P.526-15`) de artículo revisado por pares (`Wang et al., 2017, DOI: 10.1155/2017/2961090`) y dataset experimental (`KU Leuven 26 GHz, DOI: 10.48804/UBHZKF`).
- **M7 (Métricas de desempeño):** `p3_dashboard/data/metricas.json` generado automáticamente por `tests/test_m7_metricas.py` con error, tiempo (`t50` y `t95` de 20 corridas con máquina y entorno), robustez `R` (refinamiento, tolerancias, condiciones iniciales, ida/vuelta y perturbaciones `±20 %`) y utilidad (`Delta_d` y regret).
- **M8 (Roadmap TRL):** `p3_dashboard/data/trl.json` con escala de 6 niveles, evidencias enlazadas por nivel, auditoría estricta de TRL 4 y dos hitos siguientes (TRL 5 y TRL 6) con entregable, criterio medible, fecha, riesgo y recursos HMP.

## Contrato de diseño EDA (Keysight ADS)
- Tema claro por defecto y tema oscuro sobrio opcional.
- Todas las gráficas científicas se generan con Plotly.js desde arreglos calculados por el motor.
- Prohibido: tarjetas gigantes, degradados, fondos decorativos, emojis, luces neón, ilustraciones infantiles, textos promocionales, canvas dibujado a mano para gráficas científicas y gráficos RF sin ecuación en el modelo (Smith, parámetros S, espectros o constelaciones).

## Pruebas que nunca deben fallar
Ejecutar antes de cada release:
```powershell
python tests/test_registro.py
python tests/test_aceptacion_cientifica.py
python tests/test_m5.py
python tests/test_m6_literatura.py
python tests/test_m7_metricas.py
python tests/test_artefactos.py
python tests/test_verificacion_x2.py
```
