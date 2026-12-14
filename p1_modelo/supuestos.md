# Tabla de Supuestos y Análisis de Sensibilidad · HORIZON-Core v1.0.0

> Respuesta directa a **Shark Axioma**: *«¿Qué supuesto de tu modelo, si resulta falso, lo derrumba? ¿Qué versión de tu Roadmap lo corrige?»*

| # | Supuesto en `v0` / `v1` | Estatus | Efecto si el supuesto falla | Versión del Roadmap que lo corrige |
| :---: | :--- | :--- | :--- | :--- |
| **S1** | Transmisor y receptor fijos a $f = 26\text{ GHz}$ ($d = 200\text{ m}$, $F_1 = 0,759\text{ m}$) | Fijado en `v1.0.0` | Si la distancia o frecuencia cambian, varía $F_1$ y la holgura de $0,6\,F_1$. No derrumba el modelo porque `f_ghz` y `d_m` son parámetros abiertos en `Radar HORIZON`. | Cerrado en **`v1.0.0`** |
| **S2** | Obstrucción periódica determinista $h(t) = b + a\cos(2\pi t/T)$ | Simplificación de banco | Si los bloqueos en campo son aleatorios (ráfagas irregulares o múltiples vehículos), el ahorro exacto de $16,1\text{ cm}$ pasa a ser una distribución probabilística. | **`v2.0.0`** (bloqueo estocástico + lluvia ITU-R P.838) |
| **S3** | Margen filtrado $M(t) \ge 0\text{ dB}$ equivale a servicio aceptable | **Supuesto más frágil** | **Si un corte instantáneo de microsegundos dispara pérdida de paquetes (PER) antes de que el filtro baje de 0 dB**, ahorrar $16,1\text{ cm}$ degradaría el tráfico real aunque $M \ge 0\text{ dB}$. | **`v2.0.0`** (cola de paquetes / modelo PER) |
| **S4** | Control adaptativo discreto por ciclo $T = 4\text{ s}$ sin retardo de retroalimentación | Fijado en `v1.0.0` | Si el canal de retorno introduce retardo $> 1$ ciclo, la bifurcación *flip* aparece antes de $K/E_s = 2$ (margen de estabilidad menor). | **`v2.0.0`** (retardo explícito en lazo APC) |
| **S5** | Contraste externo KU Leuven 26 GHz (DOI `10.48804/UBHZKF`) representa bloqueo humano en laboratorio | Verificado sin fuga | No sustituye una campaña de campo costera en Santa Marta con relieve complejo ni multitrayecto marino. | **`v3.0.0`** (sombra digital CNN + Ray Tracing · tesis GIDEAM) |
