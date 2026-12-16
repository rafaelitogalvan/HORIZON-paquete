# Tabla de Verificación Científica — HORIZON 2.2 (Analítico frente a Numérico)

Núcleo: `HORIZON-Core v1.1.0` (Studio v1.2.0)
Escenario de referencia: `f = 26 GHz`, `d = 200 m`, `b = 0,439 m`, `a = 0,60 m`, `T = 4,0 s`, `τ = 0,25 s`, `ΔL = 20 dB`, `M₀ = 15 dB`, `Aₐ = 0 dB`, `mᵣ = 3 dB`, `K = 3 dB`, `Eₛ = 2 dB`, `pₘᵢₙ = 0 dB`, `pₘₐₓ = 12 dB`.

| Magnitud verificable | Valor verificado | Procedencia | Ecuación o método numérico |
| :--- | :--- | :--- | :--- |
| Longitud de onda `λ` | `11,530479 mm` | Analítica exacta | `λ = c / f`, `c = 299 792 458 m/s` |
| Primera zona de Fresnel `F₁(d/2)` | `0,759290 m` (`0,6·F₁ = 0,4556 m`) | Analítica exacta | `F₁ = sqrt(λ · d / 4)` |
| Pérdida ITU-R P.526-15 en rasante (`h = 0`) | `6,0308 dB` | Analítica (aproximación normativa) | `J(0) = 6,9 + 20·log₁₀(sqrt(1,01) − 0,1)` |
| Multiplicador estroboscópico `ρ` | `1,125 × 10⁻⁷` | Analítica exacta | `ρ = exp(−T / τ)` |
| Despeje crítico `v0` (`Mₘᵢₙ = 0 dB`) | `0,438673 m` | Analítica + bisección exacta | Inversión de solución exponencial periódica |
| Reducción teórica frente a contacto `b = a` | `16,1327 cm` | Analítica exacta | `(a − b_crítico) · 100` |
| Escenario `ESC-01` (`b = 0,70 m`) | `Mₘᵢₙ = 15,0000 dB`, disp. `100 %` | Analítica exacta / simulación por tramos | Sin cruce de guarda (`b > a`) |
| Escenario `ESC-02` (`b = 0,60 m`) | `Mₘᵢₙ = 15,0000 dB`, bloqueo `0,000 s` | Analítica exacta | Tangencia puntual `b = a` |
| Escenario `ESC-03` (`b = 0,50 m`) | `Mₘᵢₙ = 2,7917 dB`, disp. `100 %` | Analítica exacta / simulación por tramos | Integración exponencial entre cruces `h = 0` |
| Escenario `ESC-04` (`b = 0,439 m`) | `Mₘᵢₙ = 0,0121 dB`, disp. `100 %` | Analítica exacta / simulación por tramos | Bloqueo geom. `0,956 s`, caída bajo `0 dB` = `0,000 s` |
| Escenario `ESC-07` (`b = 0,20 m`, APC `v1`) | `p* = 7,2538 dB`, `M_final = 3,000 dB` | Simulación numérica (mapa discreto) | 200 iteraciones de `step_apc_v1` (período 1) |
| Escenario `ESC-08` (`b = 0,00 m`, `pₘₐₓ = 5 dB`) | `p_final = 5,000 dB`, `M_final = 0,1418 dB` | Simulación numérica (mapa discreto) | Saturado en techo `pₘₐₓ`, servicio activo (`M ≥ 0 dB`) |
| Frontera de bifurcación flip APC | `K / Eₛ = 2,0000` | Analítica exacta | `F'(p*) = 1 − K/Eₛ = −1` en equilibrio interior |
| Sensibilidad Monte Carlo (`seed = 2026`) | Reproducible bit a bit | Simulación estocástica reproducible | `random.Random(2026)` sobre distribuciones uniformes declaradas |
