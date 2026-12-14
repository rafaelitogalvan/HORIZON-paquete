# Ponencia Científica · IEEE COLCOM (Resumen de 250 palabras)

**Título:** HORIZON: Modelado dinámico no suave y control adaptativo de potencia para la holgura operativa de radioenlaces en 26 GHz

**Autor:** Rafael Andrés Galván Rodríguez · Grupo de Investigación GIDEAM · Maestría en Ingeniería, Universidad del Magdalena, Santa Marta, Colombia.

## Resumen

El diseño convencional de radioenlaces de ondas milimétricas en la banda de 26 GHz se apoya en criterios estáticos de difracción como la Recomendación ITU-R P.526-15, los cuales exigen mantener despejado al menos el 60 % de la Primera Zona de Fresnel en todo instante. Ante obstrucciones intermitentes causadas por tránsito pesado, grúas o vegetación en entornos costeros, ese criterio estático suele sobredimensionar la altura de los mástiles e incrementar los costos de obra civil. En este trabajo se presenta **HORIZON**, un paquete técnico-científico abierto y verificado que acopla la geometría de difracción en 26 GHz con la dinámica temporal del receptor y un lazo discreto de Control Adaptativo de Potencia (APC). El núcleo del modelo (`HORIZON-Core v1.0.0`) separa con exactitud el contacto geométrico sobre la guarda no suave `h(t) = 0` del umbral operativo de servicio (`M ≥ 0 dB`). Los resultados analíticos y numéricos, verificados mediante contraste analítico-numérico y convergencia de paso (`6/6` pruebas superadas), demuestran que la inercia del filtro receptor (`τ = 0,25 s`) permite ahorrar `16,1 cm` de holgura respecto al contacto geométrico (`0,439 m` frente a `0,60 m`). Al cerrar el lazo con APC, se identifican exactamente dos fronteras críticas: una bifurcación *flip* (duplicación de período) en `K/E_s = 2,00` y una colisión no suave con el techo de saturación `p_max`. El contraste fuera de muestra con mediciones reales a 26 GHz (KU Leuven, DOI `10.48804/UBHZKF`) alcanza errores de `1,84` y `1,72 dB`, validando su pertinencia para la toma de decisiones en infraestructura inalámbrica costera.

**Palabras clave:** 26 GHz, Zona de Fresnel, sistemas dinámicos no suaves, bifurcación *flip*, control adaptativo de potencia, ITU-R P.526-15.

---
*HORIZON v1.0.0 · Un paquete M&S 2026-II · PROTOPIA*
