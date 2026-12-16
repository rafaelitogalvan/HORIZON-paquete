# Guion Pitch 20×20 — SHARK TANK PROTOPIA (E18 · Rafael Galván)

**Duración total:** 6 minutos 40 segundos (20 láminas × 20 segundos exactos)
**Turno asignado:** Turno 13 · Tanque B · 10:16–10:26 (sábado 19 de diciembre de 2026)
**Paquete:** `HORIZON v1.2.0` (`HORIZON-Core v1.1.0` + `HORIZON RF Dynamics Studio`)
**Pedido oficial:** **60 HMP por el 15 % de mi Roadmap** (valoración implícita: 4 HMP por cada 1 %, respaldada en TRL 4 verificado)

> **Regla de oro para due diligence (22 de diciembre):** todas las cifras de este guion se reproducen exactamente con los 11 scripts de prueba de la etiqueta `v1.2.0`.

---

### Lámina 1 (0:00–0:20) · Gancho: el costo oculto del diseño estático
- **Shark objetivo:** Shark Faro (Jefe de infraestructura de ISP costero)
- **Visual:** `p5_pitch/capturas/01_radioenlace_3d_bloqueo.png` (escena 3D de enlace a 26 GHz con zona de Fresnel y obstáculo bloqueando la línea de vista)
- **Fuente de cifras:** `test_fresnel_3d_backend.py` (`F₁ máx = 0,759 m` a 26 GHz, 200 m)
- **Texto hablado (~50 palabras):**
  «Imaginen un radioenlace fijo a 26 gigahercios en zona portuaria de Santa Marta. Cada vez que pasa un camión alto o gira una grúa, el criterio estático clásico exige subir la torre para no rozar nunca la zona de Fresnel. Eso encarece la obra civil sin preguntar cuánto dura realmente el bloqueo.»

### Lámina 2 (0:20–0:40) · Pregunta Faro y quien decide
- **Shark objetivo:** Shark Faro
- **Visual:** `p5_pitch/capturas/02_estados_4d_lab.png` (banda de 4 estados operativos separados y escenario ESC-04)
- **Fuente de cifras:** `p3_dashboard/data/identidad.json`
- **Texto hablado (~50 palabras):**
  «Mi Pregunta Faro es directa: ¿cuánto despeje nominal necesita un enlace fijo a 26 gigahercios para sostener el servicio durante un bloqueo intermitente sin sobredimensionar la torre? Quien decide es el jefe de infraestructura de un proveedor costero: conservar la geometría actual, subir el mástil o activar control adaptativo de potencia.»

### Lámina 3 (0:40–1:00) · El pedido al Council
- **Shark objetivo:** Shark Capital (Inversionista en conectividad rural y costera)
- **Visual:** Resumen ejecutivo del pedido: **60 HMP por el 15 % del Roadmap · TRL 4 verificado** + ruta TRL 5 y TRL 6
- **Fuente de cifras:** `PEDIDO_Y_TRATO.md` y `p1_modelo/roadmap.md`
- **Texto hablado (~50 palabras):**
  «Hoy vengo a pedir 60 Horas-Mentor PROTOPIA por el 15 % de mi Roadmap, una valoración de 4 horas por cada punto porcentual. Lo respalda un paquete en TRL 4 real: código verificado por dos vías, 11 suites de prueba en verde, contraste con ITU-R P.526-15 y datos reales a 26 gigahercios.»

### Lámina 4 (1:00–1:20) · El modelo `v0`: física por tramos sin atajos
- **Shark objetivo:** Shark Axioma (Ingeniero de radioenlaces y zonas de Fresnel)
- **Visual:** `p5_pitch/capturas/03_diagrama_funcional.png` (diagrama funcional de bloques Tx → Canal → Filtro → Margen → APC)
- **Fuente de cifras:** `p1_modelo/models/v0.py` (`a = 0,60 m`, `T = 4 s`, `τ = 0,25 s`, `ΔL = 20 dB`, `M₀ = 15 dB`)
- **Texto hablado (~50 palabras):**
  «En `HORIZON-Core v1.1.0` el obstáculo oscila con despeje `h(t) = b + a·cos(2πt/T)`. Cuando `h` cae bajo cero se activa una pérdida `ΔL` de 20 decibelios sobre la potencia lineal normalizada `x(t)`, filtrada con constante `τ = 0,25` segundos. Nunca filtramos en decibelios: resolvemos la exponencial exacta por tramos.»

### Lámina 5 (1:20–1:40) · El modelo `v1`: lazo cerrado APC y saturación
- **Shark objetivo:** Shark Axioma
- **Visual:** `p5_pitch/capturas/04_apc_telarana.png` (lazo discreto APC y diagrama de telaraña)
- **Fuente de cifras:** `p1_modelo/models/v1.py` (`K = 3 dB`, `Eₛ = 2 dB`, `mᵣ = 3 dB`, `pₘₐₓ = 12 dB`)
- **Texto hablado (~50 palabras):**
  «En `v1` cerramos el lazo con un controlador adaptativo de potencia ciclo a ciclo: `p_{k+1} = sat(p_k + K·tanh((m_r - M_k)/E_s))`. Separar la ganancia `K` de la escala de error `E_s` y aplicar saturación dura `[p_min, p_max]` permite distinguir cuándo el controlador rescata el objetivo y cuándo choca contra su límite físico.»

### Lámina 6 (1:40–2:00) · Supuestos críticos y trazabilidad ecuación → código
- **Shark objetivo:** Shark Axioma
- **Visual:** Tabla compacta de supuestos S1–S5 (`p1_modelo/supuestos.md`) + mapa ecuación → función (`README.md`)
- **Fuente de cifras:** `p1_modelo/supuestos.md`
- **Texto hablado (~50 palabras):**
  «Cada ecuación apunta a una función exacta en `p1_modelo`. ¿Qué supuesto, si resulta falso, derrumba el ahorro de altura? El supuesto S3: asumir que mantener el margen filtrado sobre 0 decibelios evita pérdida de paquetes instantánea. Por eso no lo ocultamos: S3 entra como prioridad uno de la versión `v2`.»

### Lámina 7 (2:00–2:20) · Roadmap de evolución (`v0 → v1 → v2 → v3`)
- **Shark objetivo:** Shark Axioma y Shark Capital
- **Visual:** Línea de evolución `v0 (TRL 3) → v1 (TRL 4 actual) → v2 (TRL 5: PER + lluvia ITU-R P.838) → v3 (TRL 6: sombra digital CNN + Ray Tracing GIDEAM)`
- **Fuente de cifras:** `p1_modelo/roadmap.md`
- **Texto hablado (~50 palabras):**
  «Nuestro Roadmap es trazable versión a versión. `v0` separó el contacto geométrico del umbral de servicio. `v1` incorporó Fresnel a 26 gigahercios y control APC. Con su mentoría, `v2` añadirá pérdida de paquetes y lluvia tropical ITU-R P.838, y `v3` acoplará el simulador con mi tesis GIDEAM de Ray Tracing.»

### Lámina 8 (2:20–2:40) · Atlas de fenómenos: contacto geométrico vs servicio filtrado
- **Shark objetivo:** Shark Épsilon (Especialista en guardas, zonas muertas y barridos ida y vuelta)
- **Visual:** `p5_pitch/capturas/05_respuesta_temporal_v0.png` (respuesta temporal en `b = 0,439 m` con marcadores de guarda y `Mₘᵢₙ = 0,0121 dB`)
- **Fuente de cifras:** `test_aceptacion_cientifica.py` (`b_crítico = 0,438673 m`, ahorro `16,13 cm`, `Mₘᵢₙ = 0,0121 dB`)
- **Texto hablado (~50 palabras):**
  «Aquí está el hallazgo central del Atlas. El contacto geométrico ocurre en `b = 0,60` metros, pero el umbral de servicio filtrado en 0 decibelios baja hasta `b_crítico = 0,4387` metros. Eso representa una reducción teórica de `16,13` centímetros frente al contacto puro, porque el filtro amortigua bloqueos breves.»

### Lámina 9 (2:40–3:00) · Verificación ×2 y pruebas contra artefactos
- **Shark objetivo:** Shark Épsilon
- **Visual:** `p5_pitch/capturas/06_validacion_12_pruebas.png` (panel de 12 pruebas matemáticas aprobadas + barrido ida y vuelta)
- **Fuente de cifras:** `test_artefactos.py` (`ref_pw = 1,24e-14 dB`, `ida_vuelta = 3,55e-15 dB`, `spread_3CI = 0 dB`), `test_aceptacion_cientifica.py` (`ρ = 1,125e-7`)
- **Texto hablado (~50 palabras):**
  «Para demostrar que el contacto en `b = ±a` no es un artefacto numérico, ejecutamos verificación analítica y numérica en doble vía. El error del solucionador por tramos es `1,42×10⁻¹⁴` decibelios, el barrido de ida y vuelta coincide con `3,55×10⁻¹⁵` decibelios sin histéresis falsa y `ρ = 1,125×10⁻⁷` confirma contracción global.»

### Lámina 10 (3:00–3:20) · Atlas `v1`: bifurcación flip y saturación
- **Shark objetivo:** Shark Épsilon
- **Visual:** `p5_pitch/capturas/07_atlas_codim2.png` (mapa codimensión 2 `b` frente a `K/Eₛ` con 5 zonas discretas)
- **Fuente de cifras:** `test_aceptacion_cientifica.py` (`K/Eₛ = 2,0`, P2 `[6,4753, 8,0323] dB` a `K/Eₛ = 2,1`, saturación `b = 0, pₘₐₓ = 5 dB → M = 0,1418 dB`)
- **Texto hablado (~50 palabras):**
  «En el plano codimensión dos de holgura frente a `K/E_s`, `v1` exhibe exactamente dos fronteras no triviales: bifurcación flip analítica en `K/E_s = 2` donde nace una órbita de período dos sin ser caos, y saturación dura en `p_max`, donde a `b = 0` y `p_max = 5` decibelios incumple el objetivo pero mantiene `0,14` decibelios activos.»

### Lámina 11 (3:20–3:40) · Tres lentes y sensibilidad global M&S
- **Shark objetivo:** Shark Épsilon
- **Visual:** `p5_pitch/capturas/08_ms_sensibilidad_tres_modelos.png` (ranking de sensibilidad global 8 parámetros OAT + Monte Carlo `seed = 2026`)
- **Fuente de cifras:** `test_horizon_2_2_lab_ms.py` (8 parámetros, Monte Carlo reproducible `seed = 2026`, comparación 3 lentes)
- **Texto hablado (~50 palabras):**
  «Comparamos formalmente el modelo linealizado, el suave con tangente hiperbólica y el no suave por tramos, ubicando exactamente dónde la linealización pierde precisión al cruzar la guarda. Además, el análisis global con Monte Carlo reproducible sobre 8 parámetros confirma que `b` y `a` dominan el margen mínimo en lazo abierto.»

### Lámina 12 (3:40–4:00) · El software vivo: `HORIZON RF Dynamics Studio v1.2.0`
- **Shark objetivo:** Shark Capital
- **Visual:** Clip grabado `p5_pitch/clip_dashboard.webm` (o captura `01_radioenlace_3d_bloqueo.png` + `09_optimizacion_pareto.png`)
- **Fuente de cifras:** `p3_dashboard/web/` (7 espacios Dockview, 3D físico de Fresnel, WebSocket, cero CDN)
- **Texto hablado (~50 palabras):**
  «No trajimos una maqueta estática. Construimos `HORIZON RF Dynamics Studio v1.2.0`: una aplicación web de ingeniería en React, Dockview, Plotly y Three.js sobre FastAPI, desplegada en la nube y empaquetada también como ejecutable Windows sin conexión. La malla 3D de Fresnel se calcula en vivo desde el motor físico.»

### Lámina 13 (4:00–4:20) · Selector de versiones y contraste con ITU-R P.526-15
- **Shark objetivo:** Shark Capital y Shark Axioma
- **Visual:** `p5_pitch/capturas/10_comparacion_modelos_itur.png` (comparación `v0` vs `ITU-R P.526-15` con residuos apilados)
- **Fuente de cifras:** `test_m6_literatura.py` (`F₁ = 0,759 m`, `J(0) = 6,03 dB`), `test_m5.py` (`A = B < 1e-12 dB`)
- **Texto hablado (~50 palabras):**
  «El Studio permite conmutar entre `v0`, `v1` y la norma internacional ITU-R P.526-15 de 2019 en la misma pantalla, con gráfica de residuos independiente y verificación automática `A = B` menor a `10⁻¹²` decibelios. Nunca sumamos la pérdida de difracción encima de `ΔL`: cada modelo corre aislado sin doble conteo.»

### Lámina 14 (4:20–4:40) · Contraste experimental a 26 GHz (KU Leuven)
- **Shark objetivo:** Shark Capital y Shark Épsilon
- **Visual:** `p5_pitch/capturas/11_contraste_26ghz.png` (contraste experimental 26 GHz con Repetición 4 `RMSE = 1,84 dB` y pie CC BY-NC 4.0)
- **Fuente de cifras:** `test_kuleuven_reproduccion.py` (`RMSE cal = 0,96 dB`, `RMSE prueba = 1,78 dB`, rep 4 `1,84 dB`, rep 5 `1,72 dB`)
- **Texto hablado (~50 palabras):**
  «Contrastamos el modelo contra 5 repeticiones reales a 26 gigahercios del conjunto público de KU Leuven. Calibramos estrictamente sobre las tres primeras repeticiones (`RMSE = 0,96` decibelios) y evaluamos fuera de muestra las dos reservadas: `1,84` y `1,72` decibelios (`1,78` agregado), sin fuga de datos y aclarando que son mediciones de laboratorio.»

### Lámina 15 (4:40–5:00) · Métricas de desempeño y evidencia TRL 4
- **Shark objetivo:** Shark Capital
- **Visual:** `p5_pitch/capturas/12_radar_desempeno.png` (Radar de desempeño normalizado + tabla de 4 métricas)
- **Fuente de cifras:** `test_m7_metricas.py` (`v0 t50 = 9,19 ms`, `t95 = 16,45 ms`, `v1 t50 = 0,17 ms`, `R = 1,000`, `Δd = 16,13 cm`, `RMSE = 1,78 dB`)
- **Texto hablado (~50 palabras):**
  «Declaramos TRL 4 con cuatro métricas auditadas en vivo: error fuera de muestra `1,78` decibelios, tiempo de cálculo mediano de `9,2` milisegundos en `v0` y `0,17` en `v1`, robustez numérica `R = 1,00` en 200 muestras estratificadas y `16,13` centímetros de despeje útil. No inflamos el TRL: el salto a TRL 5 exige campo costero.»

### Lámina 16 (5:00–5:20) · Ciencia abierta, publicación y trazabilidad
- **Shark objetivo:** Shark Ágora (Editor de revista de radiociencia y congreso nacional)
- **Visual:** Figura publicable del mapa codimensión 2 + ficha del repositorio GitHub, DOI Zenodo y plan `IEEE COLCOM` / `IEEE AWPL`
- **Fuente de cifras:** `p4_ciencia_abierta/ponencia.md`, `plan_articulo.md`, `CITATION.cff`, `.zenodo.json`
- **Texto hablado (~50 palabras):**
  «Todo el paquete está abierto y listo para citación: repositorio público en GitHub con etiqueta `v1.2.0`, licencia MIT para el código, archivo `CITATION.cff`, DOI permanente en Zenodo y aplicación web en vivo. La figura publicable del umbral filtrado alimenta nuestra ponencia para IEEE COLCOM y el manuscrito para IEEE AWPL.»

### Lámina 17 (5:20–5:40) · Soberanía cognitiva: qué decidí yo y qué delegué a la IA
- **Shark objetivo:** Shark Ágora y el Host (prueba de autoría MC-26)
- **Visual:** Tabla de dos columnas de `p4_ciencia_abierta/declaracion_ia.md` (Autor vs Agentes IA + 4 errores corregidos)
- **Fuente de cifras:** `p4_ciencia_abierta/declaracion_ia.md`
- **Texto hablado (~50 palabras):**
  «Practico soberanía cognitiva explícita. Yo definí la pregunta faro, las ecuaciones físicas, los 8 escenarios, los criterios de aceptación y corregí cuatro errores de la IA, incluido filtrar en decibelios en lugar de potencia lineal. Delegué a los agentes la maquetación React, las pruebas automatizadas y el empaquetado, auditando cada número.»

### Lámina 18 (5:40–6:00) · Riesgos reales y cómo los detectaríamos (anticipar a los demonios)
- **Shark objetivo:** Shark Épsilon y tríadas Demonio
- **Visual:** Matriz de 3 riesgos declarados (S3 pérdida de paquetes, datos interiores KU Leuven no costeros, licencia CC BY-NC 4.0) + prueba que los refutaría
- **Fuente de cifras:** `p1_modelo/supuestos.md` y `DATOS_LICENCIA.md`
- **Texto hablado (~50 palabras):**
  «Tres riesgos honestos antes de que pregunten los demonios. Primero, la obstrucción periódica determinista no captura ráfagas irregulares ni pérdida de paquetes instantánea. Segundo, KU Leuven es laboratorio interior, no costa tropical con lluvia. Tercero, esas trazas son CC BY-NC 4.0: para uso comercial deben sustituirse por mediciones propias.»

### Lámina 19 (6:00–6:20) · Qué gana cada Shark si invierte hoy
- **Shark objetivo:** Todos los 5 Sharks
- **Visual:** Cinco tarjetas breves de valor: Axioma, Épsilon, Capital, Ágora y Faro
- **Fuente de cifras:** Tarjeta E18 de la guía `W3-2`
- **Texto hablado (~50 palabras):**
  «Axioma gana un núcleo extensible listo para acoplar PER y lluvia. Épsilon gana 11 suites de prueba y 12 validaciones matemáticas reproducibles. Capital gana un software vivo en nube y Windows con Pareto sin redundancias. Ágora gana ciencia abierta con DOI y artículo en ruta. Faro gana decisiones transparentes sin ecuaciones.»

### Lámina 20 (6:20–6:40) · Cierre y decisión que solicito
- **Shark objetivo:** Shark Faro y todo el Council
- **Visual:** `HORIZON v1.2.0` · QR / enlace web en vivo + DOI Zenodo + **«60 HMP por el 15 % del Roadmap · TRL 4 → TRL 5»**
- **Fuente de cifras:** `PEDIDO_Y_TRATO.md`
- **Texto hablado (~50 palabras):**
  «Hoy un operador costero ya puede comparar en segundos si conservar la torre, ajustar potencia APC o elevar el despeje, con cuatro estados operativos claros y reporte reproducible. Repito mi pedido: 60 Horas-Mentor PROTOPIA por el 15 % de mi Roadmap para llevar HORIZON a TRL 5 en entorno costero. ¿Quién entra?»
