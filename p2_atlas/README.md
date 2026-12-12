# P2 · Atlas HORIZON (`A01–A09`)

Este directorio contiene las láminas reproducibles del **Atlas de Regímenes** de `HORIZON` (`v0` y `v1`), junto con el script sin dependencias externas que regenera las 4 láminas de `v1` directamente desde el núcleo verificado [`p1_modelo`](../p1_modelo/).

## Inventario de láminas

| ID | Archivo | Versión | Tipo de análisis / Color oficial | Qué demuestra |
|---|---|---|---|---|
| **A1** | `laminas/A1_suave.jpg` | `v0` | Codim 1 suave (`#2A7DB8`) | Continuación suave del margen con la holgura `b` |
| **A2** | `laminas/A2_no_suave.jpg` | `v0` | Codim 1 no suave (`#B5801E`) | Contacto geométrico `b = 0,60 m` vs umbral de servicio `b = 0,439 m` (16,1 cm ahorrados) |
| **A4** | `laminas/A4_plano_2D.jpg` | `v0` | Codim 2 (`#C2566B`) | Plano 2D `(holgura b, amplitud a)` con las 3 zonas operativas de `v0` |
| **A5** | `laminas/A5_galeria.jpg` | `v0` | Galería | Series temporales en los 3 regímenes de `v0` |
| **A6_v1** | `laminas/A6_v1_flip.svg` | `v1` | Codim 1 suave (`#2A7DB8`) | Bifurcación *Flip* (duplicación de período) del APC en `K/E_s = 2,00` (ida y vuelta) + multiplicador `F'(0) = 1 - K/E_s` |
| **A7_v1** | `laminas/A7_v1_saturacion.svg` | `v1` | Codim 1 no suave (`#B5801E`) | Colisión con borde de saturación del amplificador en `p_max = 8,0 dB` |
| **A8_v1** | `laminas/A8_v1_mapa_codim2.svg` | `v1` | Codim 2 híbrido (`#C2566B` / `#7C6BB0`) | Plano 2D `(b, K/E_s)` con los 4 regímenes: Estable · Rescatado por APC · Inestable Flip (P2) · Saturado |
| **A9_v1** | `laminas/A9_v1_contraste_itur.svg` | `v0` vs `v1` vs `ITU-R` | Contraste ejecutivo | Margen mínimo en 26 GHz comparando `ITU-R P.526-15` estático vs `HORIZON v0` vs `HORIZON v1 (APC)` |

## Reproducción en 1 comando

```bash
python p2_atlas/run_atlas_v1.py
```

---
*HORIZON v1.0.0 · Un paquete M&S 2026-II · PROTOPIA*
