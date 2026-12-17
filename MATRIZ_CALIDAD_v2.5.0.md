# MATRIZ DE CALIDAD · HORIZON Professional Scientific Workstation (`v2.5.0`)

## 1. Respaldo y evolución sobre rama independiente

La versión `v2.0.0` permanece preservada en la rama `horizon-2.0` (`01c096a`, etiqueta `v2.0.0`) y `v1.4.0` en `horizon-1.4` (`84ceab2`). La estación científica `v2.5.0` se desarrolló sobre la rama independiente `horizon-2.5` conservando intactas las 17 rutas independientes, la navegación lateral plegable, el núcleo `HORIZON-Core v1.1.0` y los datos experimentales a `26 GHz`.

## 2. Activos CAD generados con Blender 4.2.9 LTS

Mediante [build_horizon_assets.py](tools/blender/build_horizon_assets.py) ejecutado en Blender `4.2.9 LTS` (instalado en entorno local sin privilegios administrativos) se modelaron y exportaron tres activos `.glb` PBR integrados con `@react-three/drei` (`useGLTF`) y árbol interactivo de objetos (visibilidad, aislamiento y transparencia):

- `p3_dashboard/web/public/models/vhlp1_head.glb` (`151 900` B): reflector parabólico, shroud con labio enrollado, radomo dieléctrico, alimentador central, unidad exterior ODU con 7 aletas disipadoras CNC, puerto RF, guía de onda curva y soporte con doble abrazadera al mástil.
- `p3_dashboard/web/public/models/mast_footing.glb` (`52 668` B): placa de anclaje, collarín tubular, 4 cartelas radiales y 4 pernos hexagonales.
- `p3_dashboard/web/public/models/obstacle_carriage.glb` (`40 008` B): estructura metálica con nervaduras, patín inferior y tope biselado de referencia geométrica $h(t)$.

## 3. Verificación multirresolución y zoom (Playwright + Chrome real)

| Condición / Resolución | Área visor 3D / Gráfica | Desbordamiento horizontal | Estado |
| --- | --- | --- | --- |
| `800×600` (`100 %`) | `75,4 %` (`752×481`) | `0 px` | Aprobada |
| `1024×768` (`100 %`) | `80,5 %` (`976×649`) | `0 px` | Aprobada |
| `1080×900` (`100 %`) | `82,9 %` (`1032×781`) | `0 px` | Aprobada |
| `1280×720` (`100 %`) | `80,3 %` (`1232×601`) | `0 px` | Aprobada |
| `1366×768` (`100 %`) | `81,5 %` (`1318×649`) | `0 px` | Aprobada |
| `1920×1080` (`100 %`) | `78,6 %` (`1696×961`) | `0 px` | Aprobada |
| `2560×1440` (`100 %`) | `83,7 %` (`2336×1321`) | `0 px` | Aprobada |
| Zoom `80 %` (`1708×960`) | Gráfica `1484×808` | `0 px` | Aprobada |
| Zoom `125 %` (`1093×614`) | Gráfica `1045×432` | `0 px` | Aprobada |
| Zoom `150 %` (`911×512`) | Gráfica `863×330` | `0 px` | Aprobada |

## 4. Capacidades científicas incorporadas sin modificar el núcleo

- **Exportadores binarios y vectoriales puros (`p3_dashboard/modules/exporters.py`):** exportación MATLAB Level 5 (`.mat` estándar legible con `load()`), PDF 1.4 estrictamente vectorial desde SVG de Plotly, SVG, PNG (`3600×2100`) y CSV.
- **Herramientas científicas integradas:** comparador de configuraciones A/B (`POST /api/compare-configs`), editor de condiciones iniciales $x(0)$ y $p_0$ (`POST /api/initial-conditions`), sonda bilateral interactiva de fronteras dinámicas `FR-01`..`FR-06` (`POST /api/ms/boundary-probe`), explorador de señales y conmutador lineal/logarítmico en potencia.
- **Pruebas científicas y de frontend:** `13/13` baterías Python (`PY_FAILED=0`) y `9/9` pruebas Vitest aprobadas sin errores de consola ni peticiones externas CDN.
