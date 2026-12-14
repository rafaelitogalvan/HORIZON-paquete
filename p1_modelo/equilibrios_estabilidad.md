# Tabla de Equilibrios, Admisibilidad y Estabilidad (W2-1 · HORIZON `v0` y `v1`)

**Código:** E18 · Rafael Andrés Galván Rodríguez · **Entregable W2-1** (`MS26_E18_W2_Equilibrios_v0.1`)

## 1. Análisis formal de equilibrios reales, virtuales y multiplicadores

| Modelo / Modo | Equilibrio o punto fijo `x*` | Existe si… | Admisibilidad (Real / Virtual) | Jacobiano / Multiplicador | Clasificación | Verificación numérica |
|---|---|---|---|---|---|---|
| **`v0` · Modo 1 (LoS: `h ≥ 0`)** | `x₁* = 1,000` (`M = +15,0 dB`) | Siempre | **Real** si `b ≥ a`, **Virtual** si `b < a` | `J = -1/τ = -4,00 s⁻¹` | Nodo estable (1D) | Corrida nominal `b = 0,80 m` converge a `+15,00 dB` |
| **`v0` · Modo 2 (Bloqueo: `h < 0`)** | `x₂* = r = 0,010` (`M = -5,0 dB`) | Siempre | **Real** si `b ≤ -a`, **Virtual** si `b > -a` | `J = -1/τ = -4,00 s⁻¹` | Nodo estable (1D) | Corrida `b = -0,80 m` converge a `-5,00 dB` |
| **`v0` · Régimen conmutado (`|b| < a`)** | Órbita periódica única `x_p(t)` | `|b| < a` | **Real** (ambos equilibrios de modo son virtuales) | Multiplicador de Floquet `ρ = e^{-T/τ} = e^{-16} ≈ 1,12×10⁻⁷ < 1` | Ciclo límite globalmente estable (sin histéresis) | `err_analítico_numérico = 0,00765 dB`, dispersión 3 CI `= 1,08×10⁻⁷ dB` |
| **`v1` · Punto fijo APC interior** | `p* = m_r - M_min,v0` | `0 ≤ p* ≤ p_max` | **Real** si `0 ≤ p* ≤ p_max`, **Virtual** fuera del rango | `F'(p*) = 1 - K/Eₛ` | **Estable** si `0 < K/Eₛ < 2`, **Inestable Flip** si `K/Eₛ > 2` | Bifurcación *flip* en `K/Eₛ = 2,00` (`err = 0,00`) |
| **`v1` · Equilibrio de borde `p_max`** | `p* = p_max` | `p_req > p_max` | **Real** (colisión no suave con techo del amplificador) | Derivada derecha nula (no suave `C⁰`) | Saturación dura del amplificador | `p_req = 7,86 dB > 5,00 dB` (déficit `2,86 dB`) |

## 2. Conclusión para la decisión
- En `v0`, cuando `|b| < a`, ningún equilibrio de modo es alcanzable: el sistema oscila de manera única y estable (`ρ ≈ 1,12×10⁻⁷`) entre visibilidad y bloqueo. Por eso **no existe histéresis** en `v0`.
- En `v1`, el lazo cerrado APC introduce una **bifurcación real de duplicación de período (*flip*) en `K/Eₛ = 2,00`** (`λ = -1`) y una **colisión con borde en `p_max`**, respondiendo directamente a la observación de la Ficha T2.

---
*HORIZON-RF v2.0.0 · DOI: 10.5281/zenodo.25129605 · Un paquete M&S 2026-II · PROTOPIA*
