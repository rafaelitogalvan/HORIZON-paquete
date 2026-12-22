# Protocolo de Campaña de Trazas Propias en Santa Marta (Hito TRL 5 · GIDEAM)

**Proyecto:** `HORIZON v2.6.0` · Enlace fijo costero a 26 GHz
**Responsable:** Rafael Andrés Galván Rodríguez (`E18`) · Grupo **GIDEAM**, Universidad del Magdalena
**Objetivo:** Pasar de **TRL 4** (contraste con laboratorio externo KU Leuven, `CC BY-NC 4.0`) a **TRL 5** (entorno costero relevante con trazas propias bajo licencia abierta **CC BY 4.0**).

## 1. Diseño experimental auditable

| Componente | Especificación del protocolo |
|---|---|
| **Sitio** | Corredor campus Universidad del Magdalena – zona costera de Santa Marta (`d = 150–250 m`, línea de vista despejada con paso intermitente de vehículos altos). |
| **Equipo propuesto** | Transmisor/receptor fijo de banda milimétrica (o equipo de banco disponible con GIDEAM en 24–28 GHz / respaldo en sub-6 GHz solo para validar cinemática de bloqueo), registrador de potencia recibida (`RSSI`, muestreo `≥ 20 Hz`), cámara sincronizada NTP para etiquetar instantes de bloqueo y pluviómetro local. |
| **Duración** | 5 jornadas de medición (`≥ 2 h/jornada`) cubriendo horas pico vehiculares y al menos un evento de viento/lluvia tropical si coincide con la temporada. |
| **Variables registradas** | Timestamp UTC, potencia recibida `P_rx(t)` [dBm], estado binario de obstrucción `LoS/NLoS`, altura/tipo de obstáculo, tasa de error de paquetes **`PER`** (resolviendo supuesto `S3`) y tasa de lluvia `R` [mm/h] (`ITU-R P.838-3`). |
| **Partición de datos** | `60 %` calibración (`τ`, `ΔL_eff`), `40 %` validación ciega fuera de muestra (sin ajuste). |
| **Criterio numérico de aceptación (TRL 5)** | `RMSE_ciego ≤ 2,5 dB` en margen de potencia, error en duración bajo umbral `≤ 15 %`, y verificación empírica de correlación `M_min` vs `PER` bajo ráfagas de bloqueo reales. |

## 2. Plan B con datos abiertos (si no se accede a instrumentación 26 GHz a tiempo)
Si la disponibilidad de equipo mmWave/sub-THz retrasa la campaña de campo en GIDEAM:
1. Utilizar trazas públicas de propagación mmWave/sub-THz con licencia abierta verificada (`CC BY 4.0` / `arXiv` / `IEEE DataPort` abiertos) para contraste independiente del filtro `τ` y del retardo APC `S4`.
2. Complementar con una **campaña controlada en banda ISM/5 GHz** (equipos SDR/Wi-Fi disponibles en laboratorio de Electrónica) exclusivamente para validar la **geometría estocástica de obstrucción (`S2`) y el retardo del lazo (`S4`)**, declarando explícitamente que el escalamiento electromagnético a `26 GHz` requiere verificación posterior en banda milimétrica.
