# MATRIZ DE CALIDAD · HORIZON RF Dynamics Studio v2.0.0

## 1. Alcance de la reconstrucción frontend

La versión `v2.0.0` (desarrollada en la rama independiente `horizon-2.0`, conservando `v1.4.0` en la etiqueta `v1.4.0` y rama `horizon-1.4`) reconstruye la interfaz operativa como aplicación de ingeniería multipágina sobre `react-router-dom`, preservando íntegro `HORIZON-Core v1.1.0`, los modelos Python/MATLAB/Simulink, los registros experimentales a `26 GHz` y el servidor FastAPI.

## 2. Inventario de rutas operativas (17 páginas)

| Ruta | Categoría | Propósito principal | Estado |
| --- | --- | --- | --- |
| `/radioenlace-3d` | Geometría y Sistema | Escena 3D protagonista (`>= 77 %` de área útil) con Fresnel y ensambles PBR | Verificada |
| `/perfil-2d` | Geometría y Sistema | Perfil longitudinal 2D exacto y estado geométrico | Verificada |
| `/arquitectura` | Geometría y Sistema | Diagrama funcional tipo Simulink con flujo e inspector de bloque | Verificada |
| `/respuesta-temporal` | Simulación y Contraste | Evolución temporal de margen, potencia filtrada y marcadores `M1`/`M2` | Verificada |
| `/comparacion` | Simulación y Contraste | Comparación simultánea de lentes v0 (`lineal`, `tanh`, `por tramos`) y `ITU-R P.526-15` | Verificada |
| `/contraste-26ghz` | Simulación y Contraste | Contraste experimental con trazas KU Leuven a `26 GHz` | Verificada |
| `/apc` | Control y Dinámica | Lazo cerrado APC, saturación y esfuerzo de potencia adicional | Verificada |
| `/estabilidad` | Control y Dinámica | Equilibrios, autovalores, exponente de Lyapunov y radar de desempeño | Verificada |
| `/planos-fase` | Control y Dinámica | Diagrama de telaraña y mapa estroboscópico discreto | Verificada |
| `/bifurcaciones` | Control y Dinámica | Bifurcación flip en función de `K/Eₛ` | Verificada |
| `/atlas` | Regímenes y Síntesis | Mapa codimensión 2 de regímenes operacionales (`b` frente a `a` / `K/Eₛ`) | Verificada |
| `/superficies-3d` | Regímenes y Síntesis | Superficies paramétricas 3D y corte 1D cuantitativo | Verificada |
| `/optimizacion` | Regímenes y Síntesis | Barridos, frontera de Pareto y optimización robusta | Verificada |
| `/laboratorio` | Experimentación | Escenarios `ESC-01` a `ESC-08`, comparador y validación matemática (`VAL-01`..`VAL-12`) | Verificada |
| `/sensibilidad-mc` | Experimentación | Sensibilidad OAT y análisis Monte Carlo con histograma y CDF | Verificada |
| `/experimentos` | Experimentación | Gestor local persistente (IndexedDB) para guardar y superponer corridas | Verificada |
| `/multipanel` | Espacio Avanzado | Estación Dockview acoplable opcional | Verificada |

## 3. Verificación multirresolución (Playwright)

| Resolución | Área útil 3D (%) | Desbordamiento horizontal | Errores de consola / CDN |
| --- | --- | --- | --- |
| `1024×768` | `78,2 %` | `0 px` | `0` / `0` |
| `1080×900` | `80,9 %` | `0 px` | `0` / `0` |
| `1280×720` | `77,9 %` | `0 px` | `0` / `0` |
| `1366×768` | `79,3 %` | `0 px` | `0` / `0` |
| `1920×1080` | `77,1 %` | `0 px` | `0` / `0` |
| `2560×1440` | `82,6 %` | `0 px` | `0` / `0` |

## 4. Nota de activos 3D y limitaciones declaradas

- Blender no estuvo disponible en este equipo (`C:\Program Files\Blender Foundation` ausente), por lo que no se generaron archivos `.glb` externos mediante Blender. En su lugar se implementaron ensambles paramétricos detallados en Three.js mediante `THREE.LatheGeometry` y `THREE.TubeGeometry` con materiales PBR para plato parabólico, shroud, radomo, unidad ODU posterior, guía de onda curva, mástil metálico y placa base.
- Las gráficas y figuras numéricas permanecen estrictamente vinculadas al motor científico Python sin agregar campos electromagnéticos ni trazado de rayos no calculados.
