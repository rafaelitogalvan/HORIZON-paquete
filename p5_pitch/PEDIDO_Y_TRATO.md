# Pedido de Inversión y Estrategia de Trato — SHARK TANK PROTOPIA (E18)

## 1. Pedido oficial
> **«Pido 60 HMP (Horas-Mentor PROTOPIA) a cambio del 15 % de mi Roadmap.»**

- **Valoración implícita:** `60 / 15 = 4,0 HMP` por cada `1 %` de voz sobre el Roadmap.
- **Nivel TRL declarado con evidencia:** **TRL 4** (validación en laboratorio con contraste frente a ITU-R P.526-15, contraste fuera de muestra con KU Leuven a 26 GHz `RMSE = 1,78 dB` y 13 suites Python + 9 pruebas Vitest en verde).

## 2. Justificación de la valoración (4 HMP / 1 %)
1. **Software operativo real y verificado:** no es un prototipo de diapositiva sino `HORIZON RF Dynamics Studio v2.5.0`, desplegado en la nube (Render) y empaquetado como ejecutable Windows sin conexión, con 17 vistas especializadas y activos CAD 3D de Blender.
2. **Rigor matemático reproducible:** 13 suites Python + 9 pruebas Vitest + 12 validaciones matemáticas independientes + auditoría visual Playwright en estado `PASS`.
3. **Alineación directa con tesis de maestría GIDEAM:** el salto a TRL 5 y TRL 6 no depende de un caso hipotético, sino de la infraestructura y dataset de Ray Tracing en entornos costeros ya en marcha dentro de la maestría.

## 3. Destino concreto de las 60 HMP (hitos TRL 4 → TRL 5 → TRL 6)
- **Bloque 1 · 25 HMP (Hito TRL 5 — Modelo `v2.0.0`):** acoplar submodelo de tasa de error de paquetes (PER) para poner a prueba el supuesto más frágil (S3) y sumar atenuación por lluvia tropical ITU-R P.838 calibrada con registros del IDEAM Santa Marta.
- **Bloque 2 · 20 HMP (Hito TRL 5 — Validación costera propia):** sustituir las trazas académicas CC BY-NC 4.0 de KU Leuven por mediciones propias o simulaciones de Ray Tracing del relieve costero de Santa Marta, habilitando licenciamiento sin restricciones comerciales.
- **Bloque 3 · 15 HMP (Hito TRL 6 — Sombra digital `v3.0.0`):** conectar el backend FastAPI del Studio con la CNN multitarea con supervisión auxiliar de Ray Tracing de la tesis GIDEAM para operar sobre enlaces reales del operador costero.

## 4. Banda de negociación y condiciones aceptables de due diligence (22 de diciembre)
- **Piso aceptable en contraoferta:** hasta `20 %` del Roadmap si entran 2 o más Sharks (guerra de ofertas o sindicato Axioma + Capital), o `50 HMP` por `15 %` si entra un solo Shark con mentoría específica en propagación/validación.
- **Condiciones de due diligence que SÍ puedo aceptar antes del 22 de diciembre sin riesgo:**
  1. Verificar que todas las cifras del pitch se reproduzcan ejecutando las 13 suites Python, 9 pruebas Vitest y `performance.py` de la etiqueta `v2.5.0`.
  2. Entregar el script reproducible de sensibilidad con retardo de 1 ciclo en el lazo APC o el módulo preliminar de pérdida por lluvia ITU-R P.838 documentado como rama experimental `v2-draft`.
  3. Demostrar el repositorio abierto con DOI Zenodo activo, `CITATION.cff`, licencia MIT + `DATOS_LICENCIA.md` y declaración de uso de IA completa.
- **Condiciones que NO debo prometer antes del 22 de diciembre:** campañas de medición de campo en torres costeras reales (imposible en 3 días) ni garantías comerciales de disponibilidad anual ITU-R.
