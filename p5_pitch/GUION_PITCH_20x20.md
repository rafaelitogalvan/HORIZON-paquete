# Guion Pitch 20×20 — SHARK TANK PROTOPIA (E18 · Rafael Galván)

- **Duración total:** 6 minutos 40 segundos exactos (`20 láminas × 20 s`)
- **Bloques posteriores:** `90 s` Consejo LLM (2 preguntas × `40 s`), `60 s` Ángeles y Demonios (`30 s` c/u), `30 s` Cierre de trato
- **Turno asignado:** **Turno 13 · Tanque B · 10:16–10:26** (sábado 19 de diciembre de 2026) · Tríada T1 (Ángel ★ · Vocero Ángel: E14, Vocero Demonio: E01)
- **Paquete:** `HORIZON v2.5.0` (`HORIZON-Core v1.1.0` + `HORIZON RF Dynamics Studio` · DOI concepto `10.5281/zenodo.25129604` · DOI `10.5281/zenodo.25298176`)
- **Pedido oficial:** **60 HMP por el 15 % de mi Roadmap** (`4,0 HMP` por cada `1 %`, respaldado en **TRL 4 verificado**)

> **Regla de oro para Due Diligence (22 de diciembre, W3-3):** cada cifra de este guion se reproduce exactamente ejecutando las **13 baterías Python**, las **9 pruebas Vitest** y `p3_dashboard/modules/performance.py` en la etiqueta `v2.5.0`.

---

## Parte I · Las 20 láminas (Pecha-Kucha 20×20 · 6:40)

### Lámina 1 (0:00–0:20) · Gancho: el costo oculto del diseño estático
- **Shark que la mira:** Shark Faro *(Jefe de infraestructura de ISP costero)*
- **Visual (`L01 · HORIZON v2.5.0`):** `artifacts/visual-redesign/final/01-radioenlace-3d.png` (escena 3D CAD en Blender con antenas parabólicas de 0,30 m a 26 GHz, 1.ª Zona de Fresnel 100 % / 60 % y obstáculo móvil)
- **Fuente verificada:** `p1_modelo/models/lit_itur_p526.py` (`f = 26 GHz`, `d = 200 m`, `λ = 11,53 mm`, `F₁ = 0,759 m`)
- **Guion hablado (49 palabras · ~19 s):**
  «Imaginen un radioenlace fijo a veintiséis gigahercios en un corredor costero de doscientos metros. Cada vez que cruza una grúa o un camión alto, el criterio estático clásico exige subir la torre para no rozar nunca la zona de Fresnel. Eso dispara la obra civil sin medir cuánto dura el bloqueo.»

### Lámina 2 (0:20–0:40) · Pregunta Faro y quien decide
- **Shark que la mira:** Shark Faro
- **Visual (`L02 · HORIZON v2.5.0`):** Pregunta Faro + Perfil de quien decide + 3 palancas operativas (`Conservar torre`, `Elevar despeje`, `Activar APC`) + 4 ejes de decisión (`Servicio`, `Objetivo`, `Control`, `Estabilidad`)
- **Fuente verificada:** `p3_dashboard/data/identidad.json`
- **Guion hablado (51 palabras · ~19 s):**
  «Mi Pregunta Faro es directa: ¿qué holgura nominal necesita un enlace fijo a veintiséis gigahercios para sostener el servicio durante un bloqueo intermitente sin sobredimensionar la torre? Quien decide es el jefe de infraestructura de un proveedor costero: conservar el mástil, elevar el despeje o activar control adaptativo de potencia.»

### Lámina 3 (0:40–1:00) · El pedido al Council
- **Shark que la mira:** Shark Capital *(Inversionista en conectividad rural y costera)*
- **Visual (`L03 · HORIZON v2.5.0`):** **60 HMP por el 15 % del Roadmap** (`4 HMP / 1 %`) · Evidencia TRL 4 (`13/13` suites Python, `9/9` Vitest, `12/12` validaciones, `ITU-R P.526-15`, `KU Leuven 26 GHz`) + Destino TRL 5 (`45 HMP`) y TRL 6 (`15 HMP`)
- **Fuente verificada:** `p5_pitch/PEDIDO_Y_TRATO.md` y `p3_dashboard/data/trl.json`
- **Guion hablado (50 palabras · ~19 s):**
  «Pido sesenta Horas-Mentor PROTOPIA por el quince por ciento de mi Roadmap, es decir, cuatro horas por punto. Lo respalda un paquete en TRL cuatro verificado: trece baterías Python y nueve pruebas de interfaz en verde, contraste con ITU-R P.526-15 y datos reales a veintiséis gigahercios. Destinaremos cuarenta y cinco horas a validación costera.»

### Lámina 4 (1:00–1:20) · Modelo `v0`: física por tramos sin atajos
- **Shark que la mira:** Shark Axioma *(Ingeniero de radioenlaces y zonas de Fresnel)*
- **Visual (`L04 · HORIZON-Core v1.1.0`):** `artifacts/visual-redesign/final/03-arquitectura.png` (diagrama funcional React Flow `TX → CH → LPF → MAR → OP` + `APC`) + ecuación `h(t) = b + a·cos(2πt/T)` y `τ·dx/dt = u(h) - x`
- **Fuente verificada:** `p1_modelo/models/v0.py` (`a = 0,60 m`, `T = 4 s`, `τ = 0,25 s`, `ΔL = 20 dB`, `M₀ = 15 dB`)
- **Guion hablado (52 palabras · ~19 s):**
  «En `HORIZON-Core` el obstáculo oscila con holgura `h(t) = b + a·cos(2πt/T)`. Cuando `h` cruza cero aplicamos una caída `ΔL` de veinte decibelios sobre la potencia lineal normalizada `x(t)`, suavizada con constante `τ = 0,25` segundos. Nunca filtramos en decibelios: integramos la exponencial exacta por tramos sobre la guarda.»

### Lámina 5 (1:20–1:40) · Modelo `v1`: lazo cerrado APC y saturación dura
- **Shark que la mira:** Shark Axioma
- **Visual (`L05 · HORIZON-Core v1.1.0`):** `artifacts/visual-redesign/final/07-apc.png` + ley discreta `p_{k+1} = sat_{[p_min, p_max]}(p_k + K·tanh((m_r - M_k)/E_s))` (`K = 3`, `E_s = 2`, `m_r = 3`, `p_max = 12 dB`)
- **Fuente verificada:** `p1_modelo/models/v1.py` y `p3_dashboard/modules/experimental_lab.py`
- **Guion hablado (51 palabras · ~19 s):**
  «En versión uno cerramos el lazo con control adaptativo ciclo a ciclo: `p_{k+1}` igual a la saturación entre cero y doce decibelios de `p_k + K·tanh` del error sobre `E_s`. Separar `K` y `E_s` y distinguir refuerzo requerido, potencia aplicada, déficit frente al objetivo y caída bajo cero evita confundir saturación con corte.»

### Lámina 6 (1:40–2:00) · Supuestos críticos S1–S5 y trazabilidad ecuación → código
- **Shark que la mira:** Shark Axioma
- **Visual (`L06 · HORIZON-Core v1.1.0`):** Tabla S1–S5 destacando **S3** en ámbar + mapa directo ecuación → función → archivo en `p1_modelo/`
- **Fuente verificada:** `p1_modelo/supuestos.md` y `README.md`
- **Guion hablado (51 palabras · ~19 s):**
  «Cada ecuación apunta a una función exacta en `p1_modelo`. ¿Qué supuesto, si resulta falso en campo, derrumba el ahorro de despeje? El supuesto S3: asumir que mantener el margen filtrado sobre cero decibelios evita pérdida instantánea de paquetes. No lo ocultamos: S3 entra como eje central de nuestra versión dos.»

### Lámina 7 (2:00–2:20) · Roadmap de evolución (`v0 → v1 → v2 → v3`)
- **Shark que la mira:** Shark Axioma y Shark Capital
- **Visual (`L07 · HORIZON v2.5.0`):** Ruta `v0 (TRL 3) → v1 · v2.5.0 actual (TRL 4) → v2 (TRL 5: PER + lluvia P.838) → v3 (TRL 6: sombra digital CNN + Ray Tracing GIDEAM)`
- **Fuente verificada:** `p1_modelo/roadmap.md` y `p3_dashboard/data/trl.json`
- **Guion hablado (49 palabras · ~19 s):**
  «Nuestro Roadmap traza qué cambia en cada versión. `v0` separó contacto geométrico y umbral filtrado. `v1` añadió Fresnel a veintiséis gigahercios, APC y el Studio CAD. Con su inversión, `v2` acoplará pérdida de paquetes y lluvia ITU-R P.838 en campo, y `v3` conectará nuestra tesis GIDEAM de Ray Tracing.»

### Lámina 8 (2:20–2:40) · Atlas `v0` (`A01–A05`): contacto geométrico vs servicio filtrado
- **Shark que la mira:** Shark Épsilon *(Especialista en guardas, zonas muertas y barridos ida/vuelta)*
- **Visual (`L08 · Atlas HORIZON A03/A04`):** `artifacts/visual-redesign/final/04-respuesta-temporal.png` (`b = 0,439 m`, `M_mín = +0,012 dB`) + cifras `0,60 m`, `0,4387 m`, ahorro `16,13 cm`
- **Fuente verificada:** `tests/test_aceptacion_cientifica.py` y `p3_dashboard/data/metricas.json`
- **Guion hablado (51 palabras · ~19 s):**
  «Aquí está el hallazgo central del Atlas. El contacto geométrico ocurre en `b = 0,60` metros, pero el umbral de servicio filtrado en cero decibelios baja hasta `0,4387` metros. Eso representa dieciséis coma trece centímetros de holgura respecto al contacto puro, y sesenta y uno coma siete frente al sesenta por ciento de Fresnel.»

### Lámina 9 (2:40–3:00) · Verificación ×2 y pruebas contra artefactos
- **Shark que la mira:** Shark Épsilon
- **Visual (`L09 · Atlas HORIZON Verificado ×2`):** `artifacts/visual-redesign/final/14-laboratorio.png` (y métricas `1,42×10⁻¹⁴ dB`, `1,24×10⁻¹⁴ dB`, `3,55×10⁻¹⁵ dB`, `ρ = 1,125×10⁻⁷`, Simulink `4,02×10⁻⁷`)
- **Fuente verificada:** `tests/test_artefactos.py`, `tests/test_verificacion_x2.py`, `p3_dashboard/data/metricas.json`
- **Guion hablado (52 palabras · ~19 s):**
  «Para probar que el cruce en `b = ±a` no es un artefacto numérico, ejecutamos verificación analítica y numérica en doble vía. El error por tramos es `1,42×10⁻¹⁴` decibelios, al dividir el paso varía `1,24×10⁻¹⁴`, el barrido ida y vuelta difiere en `3,55×10⁻¹⁵` y el multiplicador `ρ = 1,125×10⁻⁷` descarta histéresis.»

### Lámina 10 (3:00–3:20) · Atlas `v1`: bifurcación flip y colisión con saturación
- **Shark que la mira:** Shark Épsilon
- **Visual (`L10 · Atlas HORIZON A06–A09`):** `artifacts/visual-redesign/final/10-bifurcaciones.png` + `11-atlas.png` (`K/E_s = 2,00`, P2 `[6,4753; 8,0323] dB` a `2,1`, `ESC-08` `b = 0, p_max = 5 → +0,1418 dB`)
- **Fuente verificada:** `tests/test_aceptacion_cientifica.py` (`ESC-08` verificado en `experimental_lab.py`)
- **Guion hablado (52 palabras · ~19 s):**
  «En el Atlas codimensión dos de `b` frente a `K/E_s`, `v1` exhibe exactamente dos fronteras no triviales: una bifurcación flip analítica en `K/E_s = 2,00` donde nace una órbita estable de período dos sin ser caos, y colisión de borde en `p_max`, donde `ESC-08` satura incumpliendo la meta pero conservando `+0,14` decibelios.»

### Lámina 11 (3:20–3:40) · Tres lentes y sensibilidad global M&S
- **Shark que la mira:** Shark Épsilon
- **Visual (`L11 · Atlas HORIZON Sensibilidad`):** `artifacts/visual-redesign/final/15-sensibilidad-mc.png` (`seed = 2026`, 8 parámetros OAT + histograma/CDF Monte Carlo) + contraste Lineal / `tanh` / Por tramos
- **Fuente verificada:** `tests/test_horizon_2_2_lab_ms.py` y `p3_dashboard/modules/advanced_ms_analysis.py`
- **Guion hablado (50 palabras · ~19 s):**
  «Comparamos formalmente el lente linealizado, el suave con tangente hiperbólica y el exacto por tramos, ubicando dónde pierde precisión la linealización cerca de la guarda. Además, nuestro análisis global Monte Carlo reproducible sobre ocho parámetros demuestra que la holgura `b` y la amplitud `a` dominan la varianza en lazo abierto.»

### Lámina 12 (3:40–4:00) · Software vivo: `HORIZON RF Dynamics Studio v2.5.0`
- **Shark que la mira:** Shark Capital
- **Visual (`L12 · Radar HORIZON v2.5.0`):** `artifacts/visual-redesign/final/13-optimizacion.png` (Pareto + Conservar/Aumentar despeje) + detalle de activos `.glb` Blender 4.2.9 (`17 vistas` + Dockview + export `.mat`/PDF vectorial + nube Render + `.exe`)
- **Fuente verificada:** `CHANGELOG.md`, `tools/blender/build_horizon_assets.py`, `p3_dashboard/web/`
- **Guion hablado (51 palabras · ~19 s):**
  «No trajimos diapositivas vacías. Entregamos `HORIZON RF Dynamics Studio v2.5.0`: diecisiete vistas especializadas en React, Plotly y Three.js con antenas CAD modeladas en Blender y mallas reales de Fresnel. Exporta archivos `.mat` de MATLAB y PDF vectorial, corre en vivo en la nube y también como ejecutable Windows sin conexión.»

### Lámina 13 (4:00–4:20) · Selector de versiones y contraste `ITU-R P.526-15`
- **Shark que la mira:** Shark Capital y Shark Axioma
- **Visual (`L13 · Radar HORIZON Comparación`):** `artifacts/visual-redesign/final/05-comparacion.png` (`v0` vs `ITU-R P.526-15` + residuos apilados) + `A = B < 10⁻¹² dB` y `J(0) = 6,026 dB`
- **Fuente verificada:** `tests/test_m6_literatura.py` y `tests/test_m5.py`
- **Guion hablado (49 palabras · ~19 s):**
  «El Studio conmuta en vivo entre `v0`, `v1` y la norma internacional ITU-R P.526-15 de dos mil diecinueve, con gráfica independiente de residuos y prueba automática `A = B` menor a `10⁻¹²` decibelios. Cada modelo corre estrictamente aislado: nunca sumamos la pérdida por difracción encima de `ΔL`.»

### Lámina 14 (4:20–4:40) · Contraste experimental a 26 GHz (KU Leuven)
- **Shark que la mira:** Shark Capital y Shark Épsilon
- **Visual (`L14 · Contraste 26 GHz`):** `artifacts/visual-redesign/final/06-contraste-26ghz.png` (Repetición 4 fuera de muestra, `RMSE cal = 0,96 dB`, `RMSE prueba = 1,78 dB`: rep 4 `1,84 dB`, rep 5 `1,72 dB`, pie CC BY-NC 4.0)
- **Fuente verificada:** `tests/test_kuleuven_reproduccion.py` y `p3_dashboard/data/metricas.json`
- **Guion hablado (52 palabras · ~19 s):**
  «Contrastamos el pulso contra cinco repeticiones reales a veintiséis gigahercios del conjunto público de KU Leuven. Calibramos únicamente con las tres primeras (`RMSE = 0,96` decibelios) y evaluamos fuera de muestra las dos reservadas: `1,84` y `1,72` decibelios, uno coma setenta y ocho agregado, aclarando que es laboratorio interior sin lluvia.»

### Lámina 15 (4:40–5:00) · Métricas de desempeño y evidencia de TRL 4
- **Shark que la mira:** Shark Capital
- **Visual (`L15 · Radar de Desempeño TRL 4`):** `artifacts/visual-redesign/final/08-estabilidad.png` (KaTeX + Radar normalizado) + 4 tarjetas auditadas en `metricas.json` (`RMSE = 1,78 dB`, `v0 t50 = 21,83 ms` / `P95 = 25,69 ms`, `v1 t50 = 0,49 ms`, `R = 1,00`, `Δd = 16,13 cm`)
- **Fuente verificada:** `p3_dashboard/modules/performance.py`, `p3_dashboard/data/metricas.json`, `p3_dashboard/data/trl.json`
- **Guion hablado (52 palabras · ~19 s):**
  «Declaramos TRL cuatro con métricas reproducibles en `performance.py`: error fuera de muestra `1,78` decibelios, latencia mediana de veintiún coma ocho milisegundos en `v0` y medio milisegundo en `v1`, robustez numérica `R = 1,00` en doscientas perturbaciones y dieciséis coma trece centímetros útiles. No inflamos el TRL: el salto exige campo.»

### Lámina 16 (5:00–5:20) · Ciencia abierta, DOI y ruta de publicación
- **Shark que la mira:** Shark Ágora *(Editor de revista de radiociencia y congreso nacional)*
- **Visual (`L16 · HORIZON Open P4`):** GitHub `HORIZON-paquete` (MIT + `DATOS_LICENCIA.md`), `CITATION.cff`, DOI Zenodo (`10.5281/zenodo.25129604` concepto / `25298176` versión), `IEEE COLCOM` (ponencia 250 pal.) e `IEEE AWPL` (artículo IMRyD) + web Render
- **Fuente verificada:** `CITATION.cff`, `.zenodo.json`, `p4_ciencia_abierta/ponencia.md`, `p4_ciencia_abierta/plan_articulo.md`
- **Guion hablado (51 palabras · ~19 s):**
  «Todo el paquete es abierto, reproducible y citable: repositorio público en GitHub bajo licencia MIT, `CITATION.cff`, DOI permanente en Zenodo y software en vivo en la nube. La figura del umbral filtrado frente al contacto alimenta nuestra ponencia para `IEEE COLCOM` y el manuscrito corto IMRyD para `IEEE AWPL`.»

### Lámina 17 (5:20–5:40) · Soberanía cognitiva: qué decidí yo y qué delegué a la IA
- **Shark que la mira:** Shark Ágora y Host *(Prueba de autoría MC-26)*
- **Visual (`L17 · Declaración de IA`):** Tabla verificada Autor vs Agentes IA + 4 errores graves corregidos a la IA (banda `26 GHz`, filtrado en potencia lineal en vez de dB, guarda discontinua `h = 0`, separación `K/E_s`)
- **Fuente verificada:** `p4_ciencia_abierta/declaracion_ia.md`
- **Guion hablado (50 palabras · ~19 s):**
  «Ejerzo soberanía cognitiva total sobre el proyecto. Yo definí la Pregunta Faro, las ecuaciones físicas, los ocho escenarios y corregí cuatro fallos críticos de la IA, incluido promediar en decibelios en vez de potencia lineal. Delegué la maquetación React, escenas Blender y pruebas automatizadas, auditando línea a línea cada salida.»

### Lámina 18 (5:40–6:00) · Riesgos reales y cómo los detectaríamos (anticipar demonios)
- **Shark que la mira:** Shark Épsilon y Tríadas Demonio
- **Visual (`L18 · Matriz de Riesgos`):** 3 riesgos honestos + prueba refutadora (`S3 PER instantáneo → cola en v2`, `KU Leuven interior → campaña Santa Marta v2/v3`, `CC BY-NC 4.0 → reemplazo con trazas propias en uso comercial`)
- **Fuente verificada:** `p1_modelo/supuestos.md` y `p3_dashboard/experimental/cache/DATOS_LICENCIA.md`
- **Guion hablado (52 palabras · ~19 s):**
  «Tres riesgos honestos antes de que pregunten los demonios. Primero, la obstrucción determinista no modela ráfagas irregulares ni pérdida de paquetes instantánea (`S3`). Segundo, KU Leuven es laboratorio interior, no costa tropical con lluvia. Tercero, sus trazas son no comerciales (`CC BY-NC 4.0`) y deben reemplazarse en explotación comercial.»

### Lámina 19 (6:00–6:20) · Qué gana cada Shark si invierte hoy
- **Shark que la mira:** Todos los 5 Sharks
- **Visual (`L19 · Propuesta de Valor al Council`):** 5 tarjetas breves: `Axioma`, `Épsilon`, `Capital`, `Ágora`, `Faro`
- **Fuente verificada:** Tarjeta E18 · pág. 38 de `W3-2_Guia_Shark_Tank_PROTOPIA_MS_2026-II.pdf`
- **Guion hablado (49 palabras · ~19 s):**
  «Axioma gana un núcleo modular listo para acoplar PER y lluvia P.838. Épsilon gana trece suites y doce validaciones matemáticas reproducibles. Capital gana un software vivo en nube y Windows con Pareto. Ágora gana ciencia abierta con DOI y artículo en ruta. Faro gana decisiones transparentes en lenguaje claro.»

### Lámina 20 (6:20–6:40) · Cierre y decisión que solicito
- **Shark que la mira:** Shark Faro y todo el Council
- **Visual (`L20 · HORIZON v2.5.0 · Cierre`):** **60 HMP por el 15 % del Roadmap · TRL 4 → TRL 5** + enlaces reales (`horizon-rf-studio.onrender.com`, GitHub `HORIZON-paquete`, DOI `10.5281/zenodo.25129604`)
- **Fuente verificada:** `p5_pitch/PEDIDO_Y_TRATO.md`
- **Guion hablado (48 palabras · ~19 s):**
  «Hoy un proveedor costero ya puede comparar en segundos si conservar la torre, activar potencia adaptativa o elevar el despeje, con cuatro semáforos operativos y reporte reproducible. Repito mi pedido: sesenta Horas-Mentor PROTOPIA por el quince por ciento de mi Roadmap para llevar HORIZON a TRL cinco. ¿Quién entra?»

---

## Parte II · Preguntas afiladas de los 5 Sharks (≤ 40 s c/u · salen 2 en ruleta)

1. **Shark Axioma** *(«¿Qué supuesto de tu modelo, si resulta falso, lo derrumba? ¿Qué versión `v1→v2→v3` lo corrige?»)*
   «El supuesto más frágil es `S3` en `supuestos.md`: asumir que sostener el margen filtrado `M(t) ≥ 0 dB` equivale a cero pérdida de datos. Si un microcorte dispara pérdida de paquetes (`PER`) en ráfaga antes de que el filtro de `0,25 s` baje de cero, el ahorro de `16,13 cm` se derrumba. Lo corrige la versión `v2` (TRL 5) agregando una ecuación de estado de cola de paquetes y lluvia tropical ITU-R P.838; y `v3` acopla Ray Tracing costero GIDEAM.»
2. **Shark Épsilon** *(«Muéstrame que “Contacto con la guarda `b = ±a`” no es un artefacto numérico: vía analítica vs numérica, error y paso.»)*
   «Lo probamos en `test_aceptacion_cientifica.py` y `test_artefactos.py`. En `v0` calculamos los cruces de guarda `h(t) = 0` de forma analítica exacta con `arccos(-b/a)` y resolvemos la exponencial exacta por tramos. El error frente a la fórmula cerrada es `1,42×10⁻¹⁴ dB`, al dividir el paso `h/2` varía `1,24×10⁻¹⁴ dB`, las 3 condiciones iniciales dan dispersión `0,0 dB` y el barrido ida/vuelta coincide con `3,55×10⁻¹⁵ dB` sin histéresis artificial.»
3. **Shark Capital** *(«Tu dashboard promete “Mantener o cambiar la geometría”. ¿En qué TRL está hoy, qué métrica lo prueba y qué hito lo sube antes del 22 dic?»)*
   «Estamos en TRL 4 verificado, no en intención, auditable en `metricas.json`: RMSE fuera de muestra `1,78 dB` frente a KU Leuven 26 GHz, latencia mediana `21,83 ms` en `v0` y `0,49 ms` en `v1`, robustez numérica `R = 1,00` en 200 muestras y `16,13 cm` de despeje útil con Pareto no dominado. Para avanzar la ruta a TRL 5 antes del 22 entregamos la rama preliminar `v2-draft` con retardo de un ciclo y módulo de lluvia P.838; el TRL 5 pleno exige mediciones propias en campo costero.»
4. **Shark Ágora** *(«¿Cuál es tu figura publicable, en qué revista/evento la defiendes y dónde están código y datos abiertos (licencia, DOI)?»)*
   «Nuestra figura publicable principal cruza el umbral de servicio filtrado `M_mín = 0 dB` frente al contacto geométrico `b = a` junto al mapa codimensión dos `(b, K/E_s)` que delimita flip y saturación. La defendemos en ponencia `IEEE COLCOM` y manuscrito IMRyD para `IEEE AWPL`, documentados en `p4_ciencia_abierta/`. Código en GitHub bajo licencia MIT (`v2.5.0`), `CITATION.cff`, DOI permanente Zenodo `10.5281/zenodo.25129604` y separación explícita `CC BY-NC 4.0` para las trazas KU Leuven.»
5. **Shark Faro** *(«Me pongo en los zapatos del jefe de infraestructura de ISP costero: ¿qué decisión recomiendas, qué riesgo asumo y cómo lo explicas sin ecuaciones?»)*
   «Piensa en tu receptor como el amortiguador de una bicicleta pasando un bache muy corto: aunque el obstáculo tape la línea un instante, el enlace no alcanza a caer si el cruce es breve. Con lo que tenemos hoy te recomiendo probar primero conservar la torre o encender control automático de potencia en el Dashboard antes de pagar obra civil. El riesgo si falla es perder paquetes en ráfagas muy bruscas o aguaceros fuertes; por eso HORIZON separa cuatro semáforos y advierte que requiere prueba en campo.»

---

## Parte III · Tus 2 Vocerías obligatorias (30 s exactos c/u) + Cierre de Trato

- **Vocero Demonio — Turno 5 (Tanque A · 08:48 · E06 Sofía Donado):**
  «Como demonio, duro con la idea y suave con la persona: en `Finca La María`, combinar pesos subjetivos `AHP-SIG` con balance hídrico introduce sensibilidad compuesta. Si la ponderación `AHP` de pendiente y textura cambia `±15 %`, ¿qué prueba muestra que el mapa de sectores óptimos de Syrah y la necesidad de riego no se reordenan por completo, y cómo separan incertidumbre humana del parámetro agrícola de campo?»
- **Vocero Ángel — Turno 10 (Tanque A · 09:38 · E11 Diego Oñate):**
  «Como ángel, destaco con evidencia concreta la formalización del diente de sierra y la transcrítica de adopción vía multiplicador de Floquet para decidir la frecuencia de reindexación del asistente `RAG`. Su mayor oportunidad para escalar de TRL 4 hacia TRL 5 es calibrar directamente ese modelo impulsivo sobre bitácoras reales de *commits* y *pull requests* de un equipo activo de ingeniería de software.»
- **Cierre de trato (30 s finales):**
  - *Pedido:* `60 HMP` por `15 %` del Roadmap (`4 HMP / 1 %`).
  - *Banda negociable:* aceptar hasta `20 %` si entran 2+ Sharks (sindicato Axioma + Capital/Épsilon) o `50 HMP` por `15 %` con mentoría directa en propagación/campo.
  - *Due diligence prometible antes del 22 dic:* reproducir 100 % de las cifras con los 13 scripts Python + 9 Vitest + `performance.py`, entregar prototipo preliminar `v2-draft` (lluvia P.838 / retardo) documentado, y verificar MIT + DOI + declaración de IA. *(Nunca prometer mediciones en torre física en 3 días).*
