# Plan de Artículo Científico (Estructura IMRyD)

**Revista objetivo principal:** *IEEE Antennas and Wireless Propagation Letters (AWPL)* (Q1, formato corto de 4 páginas, alto impacto en propagación mmWave)
**Revista alternativa Open Access:** *MDPI Electronics* (Sección *Microwave and Wireless Communications*)

## Título tentativo
*Non-Smooth Dynamics and Adaptive Power Control Boundaries for Intermittent Blockage Clearance in 26 GHz Coastal Radio Links*

## Estructura IMRyD

### 1. Introducción
- Problema real: los enlaces fijos de 26 GHz en zonas portuarias y costeras sufren obstrucciones intermitentes (vehículos altos, maquinaria, vegetación).
- Brecha en la literatura: la norma ITU-R P.526-15 evalúa el despeje de la Primera Zona de Fresnel de forma puramente estática, ignorando la constante de tiempo del receptor y la dinámica del control adaptativo de potencia (APC).
- Contribución de `HORIZON`: formulación analítico-numérica modular (`v0` y `v1`), mapa de regímenes en codimensión 2 y contraste fuera de muestra con mediciones reales a 26 GHz.

### 2. Métodos (Modelado, Verificación ×2 y Datos)
- **Geometría de referencia:** `f = 26 GHz` (`λ = 11,53 mm`), `d = 200 m`, `F_1 = 0,759 m`, difracción filo de cuchillo ITU-R P.526-15.
- **Modelo `v0` (filtro por tramos):** integración exacta con detección de eventos sobre la guarda `h(t) = 0` (tolerancia `≤ 10⁻¹⁴ s`) y solución periódica cerrada.
- **Modelo `v1` (lazo APC discreto):** `p_{k+1} = sat_{[p_min, p_max]}(p_k + K tanh((m_r - M_k)/E_s))` con demostración analítica de la bifurcación *flip* en `K/E_s = 2,0` y de la colisión con el borde de saturación `p_max`.
- **Datos reales:** conjunto KU Leuven 26 GHz (Zare et al., 2023, DOI `10.48804/UBHZKF`), calibrado en repeticiones 1–3 y evaluado fuera de muestra en repeticiones 4–5.

### 3. Resultados
- Figuras del Atlas `A1–A5` (`v0`) y `A6_v1–A9_v1` (`v1`): ahorro de `16,1 cm` en `v0`, rescate de enlaces bajo bloqueo moderado con APC, advertencia de oscilación período 2 para `K/E_s > 2,0`, y límite duro en `p_max`.
- Validación cuantitativa: `RMSE = 1,839 dB` y `1,716 dB` en las dos repeticiones reservadas.

### 4. Discusión y Trabajo Futuro (Conexión con Tesis de Maestría GIDEAM)
- Limitaciones honestas (S1–S5): ausencia actual de tasa de error de paquetes (PER) y atenuación por lluvia tropical (ITU-R P.838), programadas para `v2.0.0` (TRL 5).
- Integración directa con la tesis de maestría sobre redes convolucionales con supervisión auxiliar de Ray Tracing en entornos costeros de relieve complejo.

---
*HORIZON v1.0.0 · Un paquete M&S 2026-II · PROTOPIA*
