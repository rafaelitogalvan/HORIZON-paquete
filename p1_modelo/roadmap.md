# Roadmap de Evolución y Escala TRL · HORIZON

## 1. Evolución versionada del modelo (`v0 → v1 → v2 → v3`)

| Versión | Semver | Qué entra en las ecuaciones | Por qué entra (evidencia que lo justifica) | Nivel TRL |
| :--- | :---: | :--- | :--- | :---: |
| **`v0`** | `0.1.0` | Filtro pasabajas 1 estado ($\tau = 0,25\text{ s}$) en potencia lineal + guarda geométrica $h(t) = 0$ (3 lentes). | Separa contacto geométrico ($b = 0,60\text{ m}$) de umbral filtrado ($b \approx 0,439\text{ m}$, ahorro $16,1\text{ cm}$). Verificado en MATLAB/Simulink. | **TRL 3** |
| **`v1`** *(actual)* | **`1.0.0`** | Frecuencia fija **26 GHz** + **Primera Zona de Fresnel** $F_1$ + contraste **ITU-R P.526-15** + **Control Adaptativo de Potencia (APC)** con saturación $[p_{\min}, p_{\max}]$. | Cierra las discrepancias 1 y 2 de Ficha T2: introduce **bifurcación *flip* exacta ($K/E_s = 2$)** y **colisión con borde ($p_{\max}$)** verificadas $\times 2$, más contraste con KU Leuven 26 GHz (`RMSE = 1,72 dB`). | **TRL 4** *(actual)* |
| **`v2`** | `2.0.0` | Submodelo de **pérdida de paquetes (PER)** / cola de búfer + atenuación por lluvia tropical (**ITU-R P.838**) + bloqueo estocástico. | Responde al supuesto más frágil (S3): verificar si rozar la guarda degrada paquetes reales y calibrar con mediciones locales de campo. | **TRL 5** *(Hito 1 · W3-3 / 2027-I)* |
| **`v3`** | `3.0.0` | Acoplamiento con la **CNN con supervisión auxiliar de Ray Tracing** (tesis de maestría GIDEAM en entornos costeros de relieve complejo de Santa Marta). | Convierte `Radar HORIZON` en una **sombra digital** georreferenciada que alimenta el modelo dinámico con perfiles reales de Ray Tracing. | **TRL 6** *(Hito 2 · Tesis 2027-II)* |

## 2. Evidencia del TRL 4 actual y los dos hitos siguientes (para Shark Capital)
- **Por qué estamos hoy en TRL 4 (con evidencia, no intención):** `HORIZON v1.0.0` cuenta con verificación $\times 2$ (analítica y numérica) con error $< 10^{-10}$, contraste directo con el estándar **ITU-R P.526-15**, métricas de desempeño (error, tiempo de cómputo, robustez y utilidad) y contraste honesto sin fuga de datos frente a mediciones reales públicas de **KU Leuven a 26 GHz** (`RMSE = 1,839 y 1,716 dB`).
- **Hito 1 (TRL 4 → TRL 5 · Entrega W3-3 / Q1 2027):** Incorporar modelo de pérdida de paquetes (PER) y atenuación por lluvia ITU-R P.838 calibrado con registros pluviométricos del IDEAM Santa Marta. Criterio de cumplimiento: error de predicción de corte $< 2\text{ dB}$ sobre datos locales.
- **Hito 2 (TRL 5 → TRL 6 · Tesis GIDEAM 2027):** Integrar `Radar HORIZON` con el dataset de Ray Tracing y la CNN multitarea de la tesis de maestría como sombra digital operativa para el operador costero.
