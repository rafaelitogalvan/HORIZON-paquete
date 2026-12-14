# Contraste experimental a 26 GHz (KU Leuven)

## Fuente y licencia
- **Conjunto de datos:** *26 GHz Communication Channel Dataset for Domain Shift Invariant Blockage Prediction* (KU Leuven RDR).
- **DOI:** `10.48804/UBHZKF` (`https://rdr.kuleuven.be/dataset.xhtml?persistentId=doi:10.48804/UBHZKF`).
- **Licencia oficial:** **CC BY-NC 4.0** (uso no comercial; requiere atribución y no autoriza explotación comercial directa de estas trazas).
- **Archivos binarios (`scen1_activity01`):** `rep1.bin` (`27794`), `rep2.bin` (`27843`), `rep3.bin` (`27183`), `rep4.bin` (`27696`) y `rep5.bin` (`27515`), cada uno de `12 800 000` bytes (`int16` big-endian, 16 antenas/haces × 100 símbolos × 2000 instantes a `Δt = 0,005 s`).

## Reproducción del procedimiento MATLAB (`E18_analisis_corregido.m`)
1. Se calcula la potencia promedio por símbolo para los 8 canales del haz TX 0 (`c ∈ {0, 1, 2, 3, 8, 9, 10, 11}`).
2. Se selecciona el canal receptor **exclusivamente** sobre las repeticiones de calibración 1–3 (`rx = 3` en base 0).
3. Se interpolan linealmente las muestras en cero y se normaliza cada traza respecto a la mediana de su primer segundo (`p[0:200]`), expresando el cambio relativo en decibelios `Y(t)`.
4. El centro temporal de cada evento `t_c` se estima como el mínimo de la media móvil centrada de 41 muestras (`movmean(41)`), tanto en calibración como para alinear el evento en las repeticiones de prueba 4–5.
5. Los ajustes paramétricos (pulso gaussiano o filtro HORIZON ante un evento) se realizan **exclusivamente con las repeticiones 1–3**; las repeticiones 4–5 quedan estrictamente reservadas para evaluación.

## Aclaración sobre los rótulos históricos de Canva
En diapositivas preliminares se reportó erróneamente «RMSE de calibración: 1,84 dB» y «RMSE de prueba: 1,72 dB». Al reproducir los binarios originales frente a `atlas_v03/resultados/metricas.csv` se confirma que:
- `1,8391 dB` y `1,7164 dB` corresponden en realidad a las **repeticiones de prueba 4 y 5**.
- El RMSE agregado del conjunto de prueba (`reps 4–5`) es **1,7788 dB** (`1,78 dB`).
- El RMSE agregado del conjunto de calibración (`reps 1–3`) es **0,9578 dB** (`1,0258`, `0,6360` y `1,1381 dB` por repetición).

## Alcance
Estas mediciones corresponden a un ensayo de bloqueo en laboratorio en interiores a 26 GHz. Sirven para contrastar el comportamiento del filtro ante caídas rápidas y documentar la presencia de mínimos secundarios locales, pero **no constituyen validación de radioenlaces costeros reales**.
