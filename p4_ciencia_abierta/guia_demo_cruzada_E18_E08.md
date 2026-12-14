# Guion de Demo Cruzada (Bina E18 + E08) · HORIZON RF Dynamics Studio

**Objetivo:** que una persona externa (compañera de bina E08, Laudys Gutiérrez, o un miembro del jurado Shark Tank) opere `HORIZON RF Dynamics Studio` sin ayuda en menos de 4 minutos, comprobando que el motor calcula en vivo y no es una presentación estática.

## Arranque limpio (2 opciones)
1. **Modo servidor Python (recomendado):** ejecutar `python p3_dashboard/backend/server.py` y abrir `http://127.0.0.1:8765/`.
2. **Modo portable offline (sin instalación):** abrir directamente `p3_dashboard/Radar_HORIZON_portable.html` en Chrome o Edge.

## Recorrido de validación cruzada (5 pruebas en vivo)
1. **Identidad M1 (30 s):** revisar en el encabezado y en el panel izquierdo (`Workspace Explorer`) el usuario decisor, la decisión en una frase, el TRL 4 y el DOI Zenodo `10.5281/zenodo.25129605`.
2. **Schematic + Reloj físico (45 s):** en la pestaña `Schematic`, hacer clic en el bloque `Filtro de Potencia` y luego en `Controlador APC (v1)` para inspeccionar sus ecuaciones en el panel derecho (`Inspector`). Pulsar `Reproducir` en el reloj físico y verificar que `h(t_sim)` y `M_v0(t_sim)` se actualizan en tiempo real.
3. **Data Display + Marcadores M1/M2 (60 s):** abrir `Data Display`, cambiar el selector `Lente v0` a `Superponer 3 lentes`, mover el slider `b` en `Tuning` de `0.60 m` a `0.439 m` y luego a `0.20 m`. Comprobar que el margen mínimo cambia en vivo y que `M1/M2` reportan `dt` y `dM`.
4. **Comparador M5 y prueba A = B (45 s):** abrir `Comparador M5`, pulsar `Probar A = B (< 1e-12)` y verificar que la diferencia máxima es `0.00e+00 dB`. Luego comparar `v0` contra `lit-ITUR-P526` y contra `v1`.
5. **Modo Sustentación Shark Tank + Verificación (60 s):** pulsar `Modo Sustentacion (Shark Tank)` en la barra superior y recorrer los escenarios `5/10` (`K/Es = 1.9`), `6/10` (`K/Es = 2.1`, bifurcación flip) y `7/10` (`p_max = 5 dB`, saturación en borde con `M_final = +0.14 dB`). Cerrar en `Metricas (M7)` pulsando `Ejecutar suite completa (7 scripts)`.
