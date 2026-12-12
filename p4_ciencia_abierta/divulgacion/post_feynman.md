# ¿Por qué un camión que pasa frente a una antena no siempre tumba el internet? (Modo Feynman)

Imagina que tienes dos antenas fijas mirándose de frente en una avenida costera, enviándose internet de alta velocidad a 26 gigahercios. Entre ellas viaja una señal invisible que, en realidad, no es un hilo delgado sino un balón de fútbol americano alargado llamado **Primera Zona de Fresnel**.

Ahora imagina que pasa un camión alto y roza por un instante ese balón invisible. Si le preguntas a la regla tradicional de ingeniería (la norma estática ITU-R P.526-15), te responderá sin dudar: **«¡Peligro! Sube las torres porque el camión tocó la zona»**. Subir una torre de acero cuesta millones de pesos y semanas de permisos.

Pero aquí entra la pregunta que originó **HORIZON**: ¿realmente se cae la señal cuando el bloqueo dura apenas una fracción de segundo?

La respuesta es **no siempre**, por dos razones muy fáciles de imaginar:

1. **El receptor tiene memoria (como un amortiguador suave):** aunque la potencia baje de golpe cuando pasa el camión, el filtro del receptor suaviza la caída durante un cuarto de segundo (`0,25 s`). Gracias a eso, demostramos que el obstáculo puede acercarse `16,1 centímetros` más de lo que dice el contacto geométrico sin que la señal caiga por debajo del mínimo de servicio.
2. **Como los murciélagos, la antena puede subir la voz:** los murciélagos ajustan la fuerza de su eco cuando algo se atraviesa. En **HORIZON v1** añadimos un control automático que sube la potencia cuando detecta una caída. Pero descubrimos una regla de oro: si subes la agresividad del control por encima de un valor exacto (`K/E_s = 2,0`), la antena empieza a gritar y susurrar en cada turno sin estabilizarse (una bifurcación *flip*). Y si el obstáculo es demasiado grande, el amplificador choca contra su techo máximo y ahí sí toca subir la torre.

**En resumen:** `HORIZON` convierte una decisión cara que antes se tomaba «al ojo» o con reglas estáticas en un tablero abierto, verificado y reproducible que te dice en 3 segundos cuándo puedes ahorrar obra civil y cuándo es obligatorio elevar el mástil.

---
*HORIZON v1.0.0 · Un paquete M&S 2026-II · PROTOPIA*
