# Preparación para el LLM Council y Demonios (E18 · Rafael Galván)

Cada respuesta está calibrada para **40 segundos (~90 palabras)**: evidencia exacta del paquete `v2.5.0`, límite honesto y cómo obtener lo que falta.

---

## 1. Los 5 Sharks de la tarjeta E18 (pág. 37 de la guía W3-2)

### Shark Axioma · Ingeniero de radioenlaces y zonas de Fresnel
- **Pregunta literal:** *«¿Qué supuesto de tu modelo, si resulta falso, lo derrumba? ¿Qué versión de tu Roadmap (v1→v2→v3) lo corrige y qué cambia en las ecuaciones?»*
- **Respuesta (40 s):**
  «El supuesto más frágil es S3 en `p1_modelo/supuestos.md`: asumir que mantener el margen filtrado `M(t) ≥ 0 dB` equivale a servicio sin pérdida de datos. Si un corte instantáneo dispara pérdida de paquetes antes de que el filtro baje de cero, el ahorro de `16,13 cm` se derrumba. Lo corrige la versión `v2` (TRL 5) añadiendo una segunda ecuación de estado para cola de paquetes o tasa PER, más atenuación por lluvia ITU-R P.838 y bloqueo estocástico.»

### Shark Épsilon · Especialista en guardas, zonas muertas y barridos de ida y vuelta
- **Pregunta literal:** *«Muéstrame que “Contacto con la guarda (b = ±a): cambia el número de conmutaciones” no es un artefacto numérico: ¿coinciden la vía analítica y la numérica, con qué error y con qué paso o tolerancia?»*
- **Respuesta (40 s):**
  «Lo probamos por doble vía en `test_aceptacion_cientifica.py` y `test_artefactos.py`. En `v0` calculamos los cruces de guarda `h(t) = 0` de forma cerrada con `arccos(-b/a)` y los insertamos exactos en la malla temporal. El error frente a la solución exponencial analítica es `1,42×10⁻¹⁴ dB`, el refinamiento de paso da `1,24×10⁻¹⁴ dB` y el barrido de ida y vuelta en `b` coincide con `3,55×10⁻¹⁵ dB` sin histéresis artificial. El límite actual es que la guarda asume un único obstáculo determinista.»

### Shark Capital · Inversionista en conectividad rural y costera
- **Pregunta literal:** *«Tu dashboard promete “Mantener o cambiar la geometría (altura y ubicación) de las antenas”. ¿En qué TRL está hoy, qué métrica de desempeño lo prueba y qué hito lo sube un nivel antes del 22 de diciembre?»*
- **Respuesta (40 s):**
  «Hoy estamos en TRL 4 verificado, no en intención. Lo prueban cuatro métricas en `metricas.json`: error fuera de muestra `1,78 dB` frente a KU Leuven 26 GHz, latencia mediana `21,83 ms` en `v0` y `0,49 ms` en `v1`, robustez numérica `R = 1,00` en 200 muestras y `16,13 cm` de holgura útil, con Pareto no dominado y conversión estructural según posición del obstáculo. Para avanzar hacia TRL 5 antes del 22 integramos el módulo experimental de lluvia ITU-R P.838; el TRL 5 pleno requiere mediciones en torre costera.»

### Shark Ágora · Editor de revista de radiociencia y congreso nacional de comunicaciones
- **Pregunta literal:** *«¿Cuál es tu figura publicable, en qué revista, evento o blog la defiendes, y dónde están el código y los datos abiertos (licencia, DOI)? Piensa en “Umbral de servicio filtrado (margen cruza 0 dB)”.»*
- **Respuesta (40 s):**
  «Nuestra figura publicable principal combina la frontera del umbral de servicio filtrado `Mₘᵢₙ = 0 dB` frente al contacto `b = a` con el mapa codimensión dos `(b, K/Eₛ)` que delimita flip y saturación. La defendemos en ponencia para `IEEE COLCOM`, artículo corto IMRyD en `IEEE AWPL` y post divulgativo en `p4_ciencia_abierta/`. Todo está abierto en GitHub (`v2.5.0`) bajo licencia MIT, con `CITATION.cff`, DOI permanente en Zenodo (`10.5281/zenodo.25129604`) y aviso explícito CC BY-NC 4.0 para las trazas de KU Leuven.»

### Shark Faro · Jefe de infraestructura de un proveedor de internet costero (simulado)
- **Pregunta literal:** *«Me pongo en los zapatos de: Quien decide si conservar la ubicación de las antenas o cambiar la geometría. Con lo que tienes hoy, ¿qué decisión me recomiendas, qué riesgo asumo si te equivocas y cómo me lo explicas sin ecuaciones?»*
- **Respuesta (40 s):**
  «Piensa en el receptor como el amortiguador de una bicicleta pasando un hueco corto: aunque el obstáculo cruce un instante la línea de vista, el enlace no se cae si el cruce es breve. Con lo que tenemos hoy te recomiendo evaluar primero conservar la torre o activar refuerzo automático de potencia antes de pagar obra civil. El riesgo si me equivoco es perder paquetes en ráfagas muy bruscas o con lluvia fuerte. Por eso el simulador te muestra cuatro semáforos separados y te advierte que es simulación, no garantía de campo.»

---

## 2. Cinco preguntas probables de Demonios (P-ST-03) y respuesta rápida (30 s)

1. **¿No estás mezclando la pérdida de ITU-R P.526 con `ΔL` y contando el bloqueo dos veces?**
   «No. En `VAL-01` a `VAL-12` y `scientific_validation.py` documentamos que ITU-R P.526-15 (`M = M₀ − J(ν) − Aₐ`) y `v0` (`ΔL` filtrada) corren como modelos separados en el registro. Jamás se suman.»
2. **En la presentación de Semana 1 dijiste `1,84 dB` calibración y `1,72 dB` prueba, pero el Dashboard muestra `1,78 dB`. ¿Cuál es verdad?**
   «Al reproducir exactamente el script MATLAB sobre las 5 repeticiones de KU Leuven descubrimos que `1,84` y `1,72 dB` eran las dos repeticiones de prueba por separado. El RMSE agregado real es `0,96 dB` en calibración (reps 1–3) y `1,78 dB` en prueba (reps 4–5). Lo corregimos con total transparencia.»
3. **Tu robustez `R = 1,00` parece sospechosamente perfecta. ¿No estás maquillando la disponibilidad real?**
   «`R = 1,00` mide estabilidad numérica y ausencia de oscilación flip dentro de un vecindario paramétrico acotado (`±20 %` en `τ` y `ΔL`, `±10 %` en `K`), y el Radar aclara explícitamente que no representa disponibilidad real de radioenlace.»
4. **Si vendes este software a un operador comercial, ¿no violas la licencia CC BY-NC 4.0 de KU Leuven?**
   «Excelente punto de auditoría. Por eso aislamos las trazas derivadas en `DATOS_LICENCIA.md` fuera de la licencia MIT. Para uso académico están permitidas; en una licencia comercial del software se retiran esas trazas y se cargan mediciones del propio operador.»
5. **Con tanta IA usada para construir React, 3D y pruebas, ¿cómo sabemos que tú dominas las ecuaciones y no la IA?**
   «Porque el núcleo físico `p1_modelo/` nació en MATLAB en Semana 1 y yo detecté y corregí cuatro fallos graves de la IA, incluido filtrar en decibelios y fijar `Eₛ = 1 dB` en vez de `2 dB`. La IA aceleró la interfaz y las pruebas; la física y las decisiones son mías.»
