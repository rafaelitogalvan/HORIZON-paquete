# Protocolo de Barrido y Descarte de los 4 Impostores (W2-2 · Bifurcaciones)

**Código:** E18 · Rafael Andrés Galván Rodríguez · **Entregable W2-2** (`MS26_E18_W2_Bifurcacion_v0.1`)

## 1. Protocolo de barrido paramétrico (5 pasos de la Guía W2-2)
1. **Parámetros físicos e intervalos defendibles:**
   - En `v0`: holgura nominal `b ∈ [-0,80, 0,80] m` (con amplitud `a = 0,60 m` y `F₁ = 0,759 m` a 26 GHz).
   - En `v1`: ganancia normalizada del controlador APC `K/Eₛ ∈ [0,40, 3,00]` (malla de `141` puntos > mínimo de 50).
2. **Transitorio descartado y condición inicial:** `450` iteraciones discretas en `v1` (y `1500` cerca del punto crítico `K/Eₛ = 2,00`) descartando todo el transitorio y registrando los últimos `16` ciclos.
3. **Métrica registrada:** potencia estacionaria `p_k` [dB], margen mínimo `M_min` [dB] y multiplicador analítico `F'(0) = 1 - K/Eₛ`.
4. **Barrido ida y vuelta (continuación natural):** recorrido creciente y decreciente usando el estado final previo como condición inicial (`diff_ida_vuelta = 2,22×10⁻⁵ dB` en `tests/test_verificacion_x2.py`).
5. **Verificación de tolerancias (`h` vs `h/2`):** integrador exacto por eventos sobre `h(t) = 0` con bisección hasta precisión de máquina (`err_paso = 0,00000 dB`).

## 2. Descarte explícito de los 4 impostores de una bifurcación

| Impostor (Guía W2-2, p. 8) | Prueba ejecutada en `HORIZON` | Resultado verificado |
|---|---|---|
| **1. Transitorio largo** | Incremento de `250` a `1500` iteraciones cerca de `K/Eₛ = 2,00` | El ciclo de período 2 persiste con amplitud finita para todo `K/Eₛ > 2,00` |
| **2. Cruce de umbral sin cambio de régimen** | Separación explícita entre `b = 0,439 m` (umbral operativo `M = 0 dB`) y `b = ±0,60 m` (contacto geométrico con guarda `h = 0`) | En `v0` se declara honestamente que `0,439 m` es umbral operativo y NO bifurcación |
| **3. Artefacto numérico** | Contraste analítico `F'(0) = -1` + paso `h` vs `h/2` | `err_flip = 0,00`, `err_paso = 0,00000 dB` |
| **4. Condición inicial en otra cuenca** | Prueba con 3 condiciones iniciales distintas (`p₀ = 0, 3 y 7,5 dB`) | Dispersión final `= 1,08×10⁻⁷ dB` (atractor único) |

## 3. Interpretación en cinco líneas
En el modelo semilla `v0`, variar la holgura `b` produce dos fronteras no suaves de contacto con la guarda en `b = ±0,60 m`, pero ninguna bifurcación propia ni histéresis (`ρ ≈ 1,12×10⁻⁷`). Al extender a `v1` con Control Adaptativo de Potencia (APC) en 26 GHz, el sistema adquiere dos fronteras genuinas: una **bifurcación suave de duplicación de período (*flip*) en `K/Eₛ = 2,00`** donde la potencia comienza a alternar en período 2, y una **colisión no suave con el borde de saturación `p_max`**. Para el operador costero, esto fija exactamente la zona segura de ganancia (`K/Eₛ < 2,0`) y el límite físico a partir del cual elevar el mástil es inevitable.

---
*HORIZON-RF v2.0.0 · DOI: 10.5281/zenodo.25129605 · Un paquete M&S 2026-II · PROTOPIA*
