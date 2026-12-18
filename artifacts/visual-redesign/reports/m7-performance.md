# Verificación de rendimiento M7

Entorno: Windows 10 (10.0.19045), Python 3.15.2. Medición de `compute_metrics()` sin modificar el umbral existente de t95 ≤ 50 ms. Cada ejecución toma 20 muestras por modelo.

| Ejecución | v0 t50 (ms) | v0 t95 (ms) | v1 t50 (ms) | v1 t95 (ms) | Cumple |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 | 17.7859 | 23.8295 | 0.3375 | 0.7156 | Sí |
| 2 | 12.4722 | 16.4243 | 0.2524 | 0.6610 | Sí |
| 3 | 13.5412 | 21.9746 | 0.4109 | 0.5141 | Sí |

En la ejecución anterior de `tests/test_m7_metricas.py`, la aserción de tiempo falló. El archivo generado entonces registró v0 t50 = 27.7461 ms. Las tres repeticiones posteriores cumplen. El resultado indica sensibilidad a la carga de la máquina; no justifica cambiar el umbral ni afirmar que la prueba siempre pasará. Los archivos de métricas generados se restauraron para evitar incluir datos de entorno transitorios como producto.
