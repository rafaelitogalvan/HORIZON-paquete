# Guía Maestra para Subir HOY a Padlet — E18 · Rafael Andrés Galván Rodríguez

**Carpeta con todos tus archivos listos:** `C:\Users\ESTUDIANTE\Downloads\ENTREGABLES_PADLET_E18_RAFAEL\`  
**Tablero donde publicas (solo en tu columna `E18 · Rafael Galván`):** `Bitácora MC-26 · Seguimiento observable (S1)`  
**Resumen de lo que te faltaba según `Semanario MC-26` + tu `Ficha T2 v2 (18 dic)` (`64,5/70 = 4,61` → meta subir al máximo):**

---

## PASO 1 · Editar 4 publicaciones que YA tienes en Padlet (2 minutos)
Para que no te resten puntaje por formato o por seguir marcadas como «En marcha» (`🟢`):

1. **`MS26_E18_W3_PechaKucha_HORIZON_v2.0.0_2026-12-19`** *(adjunta `HORIZON_Pitch_20x20_v2.5.0.pdf`)*
   - Cambia `Estado` de `🟢 En marcha` → **`✅ Entregado`**.
   - Verifica `Bloque`: **`W3-2`** · `Tipo de evidencia`: **`Pecha-Kucha`**.
2. **`MS26_E18_W3_Dashboard_Manual_HORIZON_v3.1_2026-12-17`** *(enlaces Render / GitHub / Zenodo)*
   - Cambia `Estado` de `🟢 En marcha` → **`✅ Entregado`** (`Bloque: W3-1`, `Tipo: Dashboard o manual`).
3. **`MS26_E18_W3_Manual_Uso_HORIZON_v3.1_2026-12-17`** *(adjunta `MANUAL_DE_USO_HORIZON.pdf`)*
   - Cambia `Estado` de `🟢 En marcha` → **`✅ Entregado`** (`Bloque: W3-1`).
4. **`MS26_E18_W2_Identidad_Empatia_HORIZON_v1.0_2026-12-17`** *(adjunta `FICHA_IDENTIDAD_EMPATIA_HORIZON_E18.pdf`)*
   - Cambia `Estado` de `🟢 En marcha` → **`✅ Entregado`** y ajusta `Bloque` a **`W2-3`** *(o déjalo en `W3-1` si el muro solo permite W2-3/W3-1)*.

*(Opcional si quieres ordenar Semana 1: en `MS26_E18_W2-1_PechaKucha10x10 (1)` pon `Bloque: W2-1`; en `Grafo_interactivo` pon `Bloque: W1-2` y `Tipo: Cerebro digital / Grafo`).*

---

## PASO 2 · Subir los 7 posts nuevos pendientes (copia y pega exacto en tu columna `E18`)

### Post Nuevo 1 · (`W3-2` · Clip / Captura del Dashboard para la Feria — ¡Falta en `W3-2`!)
- **Título:** `MS26_E18_W3-2_Clip_Captura_Dashboard_HORIZON_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W3-2_Clip_Dashboard_HORIZON_2026-12-19.webm` *(si Padlet rechaza `.webm` por tamaño/formato, adjunta `MS26_E18_W3-2_Captura_Dashboard_HORIZON_2026-12-19.png`)*
- **Tipo de evidencia:** `Dashboard o manual` *(o `Feria / Pecha-Kucha` si aparece esa opción)*
- **Bloque:** `W3-2`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Subo el clip de demostración y captura en vivo de HORIZON RF Dynamics Studio (v2.5.0 / HORIZON-Core v1.1.0) correspondiente al entregable W3-2 de la Feria Shark Tank PROTOPIA, mostrando el visor CAD 3D a 26 GHz (activos GLB de Blender, 100 % y 60 % de la Primera Zona de Fresnel F₁ = 0,759 m) acoplado en tiempo real al filtro temporal, al controlador APC y a la evaluación de escenarios.

CABEZA (Qué comprobé):
El software no es un tablero estático ni HTML con resultados precargados: recalcula eventos sobre h(t) = 0 en Python (< 8,5 ms P95), separa los 4 estados operativos y diferencia las fronteras de servicio, objetivo APC, bifurcación flip (K/Es = 2,00) y saturación física p_max.

CORAZÓN (Qué me movió):
Convertir la teoría no suave en una herramienta interactiva abierta y desplegada en la nube (https://horizon-rf-studio.onrender.com/) y ejecutable Windows portátil para el jefe de infraestructura de radioenlaces costeros.
```

---

### Post Nuevo 2 · (`W3-3` · Reporte Técnico v1.0 con Frente de Pareto y Prueba de Estabilidad — ¡EL MÁS IMPORTANTE!)
- **Título:** `MS26_E18_W3_Reporte_v1.0_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W3_Reporte_v1.0_2026-12-19.pdf`
- **Tipo de evidencia:** `Reporte técnico`
- **Bloque:** `W3-3`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Consolidé y subo la versión final MS26_E18_W3_Reporte_v1.0_2026-12-19.pdf integrando la evolución v0 → v1 (APC) → intervención FPIC, el Atlas A1–A9_v1, el Frente de Pareto no dominado (31 puntos), la prueba completa de estabilidad y verificación ×2 (6/6 PASS en 0,104 ms; 11 suites Python; R = 1,000 en N = 200 perturbaciones), el contraste sin fuga frente a KU Leuven a 26 GHz (RMSE = 1,84 y 1,72 dB) y la reflexión 3H en los tres roles.

CABEZA (Qué comprendí):
Integrar Pareto con estabilidad ×2 cierra el vínculo entre ecuación y decisión de obra civil: permite visualizar cuánto mástil ahorra v0 (16,13 cm frente al contacto geométrico; 61,69 cm frente a 0,6·F₁) y cuánta potencia de refuerzo p_req exige cada nivel de despeje sin cruzar el umbral flip K/Es = 2,00 ni ocultar el límite más frágil (S3: PER en cruces breves).

CORAZÓN (Reflexión integrada):
Me movió comprobar trazabilidad científica de punta a punta desde MATLAB/Simulink hasta FastAPI/React; me incómoda y compromete hacia TRL 5–6 la ausencia aún de mediciones propias de pérdida de paquetes y lluvia en el corredor costero de Santa Marta.
```

---

### Post Nuevo 3 · (`W3-1` · Intervención Control ESC-04 con FPIC vs APC Clásico + Pareto)
- **Título:** `MS26_E18_W3-1_Control_APC_FPIC_Pareto_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W3-1_Control_APC_FPIC_Pareto_2026-12-19.pdf`
- **Tipo de evidencia:** `Avance de modelo o código`
- **Bloque:** `W3-1`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Evalué cuantitativamente el escenario de control no lineal W3-1 comparando el controlador APC clásico (v1) frente a la intervención por Inducción al Punto Fijo (FPIC: p_{k+1} = (p̂(p_k) + N·p*)/(N+1), Angulo & Taborda 2017) bajo idéntica condición inicial (p₀ = 0,50 dB), perturbación severa (b = 0,20 m, M_v0 = −4,25 dB) y función de costo J = IAE + 0,35·TV.

CABEZA (Qué entendí):
En K/Es = 3,0 (λ_clásico = −2,00), el APC clásico oscila en período 2 con amplitud de 5,15 dB y costo J = 100,48. Con FPIC (N = 2 y N = 3), el valor propio efectivo se contrae a λ = −0,667 y −0,500 conservando exactamente p* = 7,2538 dB, suprimiendo la bifurcación flip (oscilación = 0,00 dB) y reduciendo el costo J hasta 2,88 (−97,1 %).

CORAZÓN (Para qué sirve):
Amplía la zona de operación estable del radioenlace sin sacrificar velocidad de respuesta ni recurrir a sobredimensionar la torre.
```

---

### Post Nuevo 4 · (`W2-1` · Tabla de Equilibrios, Admisibilidad y Estabilidad)
- **Título:** `MS26_E18_W2-1_Equilibrios_Estabilidad_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W2-1_Equilibrios_Estabilidad_2026-12-19.pdf`
- **Tipo de evidencia:** `Avance de modelo o código`
- **Bloque:** `W2-1`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Formalicé en PDF la tabla completa de equilibrios de HORIZON (v0 Modos LoS/NLoS, régimen conmutado |b| < a, punto fijo interior v1 y colisión de borde p_max) con admisibilidad real/virtual, Jacobiano, multiplicadores y capturas del diagrama de telaraña y exponente de Lyapunov.

CABEZA (Qué entendí):
En v0 con |b| < a ambos equilibrios de modo son virtuales y la órbita periódica tiene multiplicador de Floquet ρ = e^{−T/τ} = e^{−16} ≈ 1,12×10⁻⁷ < 1 (estabilidad global sin histéresis). En v1, el multiplicador discreto F'(p*) = 1 − K/Es explica analíticamente el umbral flip en K/Es = 2,00.

CORAZÓN (Qué aportó):
Permitió responder con rigor ante Shark Épsilon que la dinámica del lazo APC es genuina y no un artefacto numérico.
```

---

### Post Nuevo 5 · (`W2-2` · Atlas de Bifurcaciones v1 codim 1 y 2)
- **Título:** `MS26_E18_W2-2_Atlas_Bifurcaciones_v1_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W2-2_Atlas_Bifurcaciones_v1_2026-12-19.pdf`
- **Tipo de evidencia:** `Avance de modelo o código`
- **Bloque:** `W2-2`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Consolidé las láminas vectoriales regenerables A6_v1 (Flip suave en K/Es = 2,00), A7_v1 (colisión con borde C⁰ en p_max), A8_v1 (mapa híbrido codimensión 2 en el plano b vs K/Es) y A9_v1 (contraste frente a ITU-R P.526-15 estático), delimitando las cuatro zonas de decisión operativa a 26 GHz.

CABEZA (Qué entendí):
El barrido de ida y vuelta sobre K/Es coincide en 2,27×10⁻⁵ dB demostrando ausencia de histéresis artificial y distinguiendo claramente cuándo conviene bajar ganancia (Zona III), ajustar potencia (Zona II) o elevar el mástil (Zona IV).

CORAZÓN (Utilidad práctica):
Convierte bifurcaciones suaves y no suaves en un mapa visual directo para el ingeniero de infraestructura.
```

---

### Post Nuevo 6 · (`W2-3` · Acta de Prueba Cruzada en Bina E18 + E08)
- **Título:** `MS26_E18_W2-3_Acta_Prueba_Cruzada_E18_E08_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W2-3_Acta_Prueba_Cruzada_E18_E08_2026-12-19.pdf`
- **Tipo de evidencia:** `Prueba cruzada / Coevaluación` *(o `Dashboard o manual` si es la categoría disponible)*
- **Bloque:** `W2-3`
- **Estado:** `✅ Entregado` *(nota: queda listo para la confirmación de Laudys E08)*
- **Texto para copiar:**
```text
MANOS (Qué hice):
Documenté el Acta de Prueba Cruzada SPECS para la bina E18 (Rafael Galván) + E08 (Laudys Gutiérrez) siguiendo las 5 comprobaciones en vivo sin ayuda del autor (identidad M1 y DOI, sincronización 3D Fresnel con reloj físico, Tuning + marcadores M1/M2, comparador M5 con identidad A = B = 0,00e+00 dB y casos límite/suite automática 6/6 PASS).

CABEZA (Qué validé):
Garantizamos que cualquier evaluador externo puede verificar reproducibilidad, ecuaciones y métricas reales en menos de 4 minutos tanto en https://horizon-rf-studio.onrender.com/ como en el ejecutable portátil de Windows.

CORAZÓN (Trabajo con bina):
Dejo el documento abierto para el visto bueno final de mi par E08 y el cierre de la entrega W3-3.
```

---

### Post Nuevo 7 · (`W3-3` · Portafolio P4, Ciencia Abierta, IA y Reflexión 3 Roles)
- **Título:** `MS26_E18_W3_Portafolio_P4_Reflexion_3Roles_2026-12-19`
- **Archivo a adjuntar:** `MS26_E18_W3_Portafolio_P4_Ciencia_Abierta_2026-12-19.pdf`
- **Tipo de evidencia:** `Reflexión / Ciencia abierta` *(o `Portafolio / Reflexión`)*
- **Bloque:** `W3-3`
- **Estado:** `✅ Entregado`
- **Texto para copiar:**
```text
MANOS (Qué hice):
Subo la Pieza P4 completa (resumen de ponencia IEEE COLCOM, plan IMRyD para IEEE AWPL, post Feynman, licencias MIT + CC BY-NC 4.0, DOIs Zenodo 10.5281/zenodo.25129604 / 10.5281/zenodo.25298176 y Declaración de IA MC-26) junto con la reflexión final en los tres roles:

CABEZA — ROL INVESTIGADOR & QUIEN DECIDE:
• Como investigador me movió transformar un script aislado en una estación científica verificada ×2 (error < 10⁻¹⁰ dB), y me incomoda que la IA inicialmente filtrara en decibelios y que aún no modelemos pérdida de paquetes (PER) en los 1,05 s de cruce.
• Como quien decide me movió expresar el modelo en centímetros reales de mástil ahorrado (16,1 cm en v0, hasta 40 cm con APC estable/FPIC), y me incomoda la responsabilidad de recomendar menos despeje que 0,6·F₁ frente a ráfagas costeras no periódicas.

CORAZÓN — ROL COMUNIDAD (Lo que me movió y me incomoda):
Me movió entregar software abierto y desplegado (GitHub, Zenodo, Render y Windows) útil para conectividad costera e investigación en el Caribe (GIDEAM); me incomoda depender todavía de registros europeos en laboratorio (KU Leuven) hasta completar mediciones reales de campo en Santa Marta para TRL 5–6.
```

---

## PASO 3 · 2 Comentarios con Evidencia en tu Tríada T1 (Sube Participación de `4,0 → 5,0`!)
En la Bitácora Padlet (o directamente durante los comentarios en la Feria), agrega estos 2 comentarios cortos en las columnas **`E05 · Geraldine Pomares`** y **`E03 · Juan Mendivil`** *(o **`E19 · Cristian Guzmán`**)*:

### Comentario para columna `E05 · Geraldine Pomares` (Conductora Tríada T1):
```text
Aporte con evidencia (E18 · Tríada T1): Gran fortaleza la definición operacional de las superficies de conmutación M = c y M + h = c aplicadas a precipitación extrema urbana en Barranquilla, diferenciando con claridad la regla de disparo para el operador. Como siguiente verificación rumbo al paquete final W3-3, vale validar en ventana temporal fuera de muestra que la ley probabilística mantiene su error bajo eventos extremos recientes no estacionarios afectados por la densificación urbana.
```

### Comentario para columna `E03 · Juan Mendivil` (Tríada T1):
```text
Aporte con evidencia (E18 · Tríada T1): Muy sólida la identificación del umbral crítico de ritmo de apilamiento asociado a licuefacción estática en pilas de lixiviación y su lectura física directa para el ingeniero de operación geotécnica. Para cerrar W3-3 hacia TRL superior, resulta muy útil cuantificar mediante análisis de sensibilidad cómo varía esa frontera ante heterogeneidad de humedad inicial y drenaje real en la pila.
```
