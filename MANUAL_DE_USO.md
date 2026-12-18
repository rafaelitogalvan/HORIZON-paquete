# Manual de Uso · HORIZON RF Dynamics Studio

**Paquete Técnico-científico M&S v1 · Caso E18 (Rafael Andrés Galván Rodríguez)**  
Maestría en Ingeniería · Universidad del Magdalena · Grupo GIDEAM  
**Aplicación web en vivo:** https://horizon-rf-studio.onrender.com/  
**Repositorio abierto:** https://github.com/rafaelitogalvan/HORIZON-paquete  
**DOI Zenodo:** https://doi.org/10.5281/zenodo.25298176

---

## 1. Propósito del simulador (Prueba de 5 segundos)
**HORIZON RF Dynamics Studio** apoya a jefes de infraestructura e ingenieros de radioenlaces fijos costeros (banda de 26 GHz) para **decidir si conservar la geometría actual de las antenas, modificar la altura del mástil o activar control adaptativo de potencia (APC)** ante obstrucciones periódicas intermitentes de la línea de vista (LoS).

A diferencia de los criterios estáticos convencionales (como `0,6 F₁` de ITU-R P.526-15), **HORIZON-Core v1.1.0** acopla la geometría física de Fresnel con la memoria temporal del filtro de potencia del receptor (`τ = 0,25 s`) y el lazo discreto APC (`v1`), cuantificando con exactitud el margen mínimo filtrado `Mₘᵢₙ`, las fronteras de contacto (`b = ±a`), la bifurcación flip (`K/Eₛ = 2`) y la saturación de potencia (`pₘₐₓ`).

---

## 2. Inicio rápido

### Opción A · Versión web pública (sin instalación)
Abre en Chrome, Edge o Firefox:  
👉 **https://horizon-rf-studio.onrender.com/**

### Opción B · Ejecución local reproducible
```bash
git clone https://github.com/rafaelitogalvan/HORIZON-paquete.git
cd HORIZON-paquete
pip install -r requirements.txt
python p3_dashboard/backend/server.py
```
Luego abre `http://127.0.0.1:8765/` en tu navegador.

---

## 3. Controles globales de la estación de trabajo

| Control | Ubicación | Función |
|---|---|---|
| **Árbol de navegación (17 vistas)** | Barra lateral izquierda | Permite navegar por Geometría, Simulación, Control, Regímenes, Experimentación y Multipanel. Se pliega/despliega con el botón superior izquierdo. |
| **Indicador de estado en vivo** | Barra superior derecha | Muestra `b`, `f` y `Mₘᵢₙ v0` actualizados en tiempo real. |
| **Parámetros (`Ctrl + B`)** | Barra superior derecha | Abre el inspector contextual con los parámetros relevantes de la vista actual (o el catálogo completo con `Todos`) más la calculadora opcional de presupuesto RF (Friis). |
| **Acciones** | Barra superior derecha | Guardar corrida actual (IndexedDB), exportar serie CSV, exportar corrida completa MATLAB (`.mat`), abrir **Ficha P3 · Roadmap TRL y Manual** y ver atajos (`?`). |
| **Switch Sol / Luna** | Barra superior derecha | Alterna instantáneamente entre **Modo Oscuro** y **Modo Claro** (Dockview, visor 3D, gráficas y tablas), persistiendo la preferencia en `localStorage`. |
| **Pantalla completa (`F`)** | Esquina superior derecha | Expande la estación de trabajo al 100 % de la pantalla. |
| **Reloj físico (`Espacio`)** | Barra inferior (en vistas temporales) | Reproduce, pausa o arrastra el tiempo físico `t ∈ [0, T]` sincronizando el visor 3D, el detalle transversal y la curva `M(t)`. |

---

## 4. Guía de las 17 vistas científicas

### Geometría y Sistema
1. **Radioenlace 3D (`/radioenlace-3d`):** Escena CAD interactiva con torres reticuladas Tx/Rx y antenas parabólicas GLB (26 GHz), envolventes translúcidas de Fresnel (100 % cian y 60 % verde esmeralda), LoS punteada, obstrucción 3D en relieve ámbar con cota vertical y callout dinámico `Obstrucción: h(t) / 0,6 F₁`, herramienta de medición punto a punto (`Medir`), selector de cámaras (`General, Long., Sup., Transv., Detalle, Tx, Rx`) y dock derecho redimensionable con vistas de estudio Tx/Rx y sección transversal sincronizada.
2. **Perfil longitudinal 2D (`/perfil-2d`):** Corte longitudinal exacto a lo largo de `d = 200 m` con `±F₁(s)` y criterio `−0,6 F₁`.
3. **Arquitectura funcional (`/arquitectura`):** Diagrama de bloques interactivo tipo Simulink (`TX → CH → LPF → MAR → OP` con realimentación `APC`). Haz clic en cualquier bloque para inspeccionar su ecuación KaTeX y editar sus parámetros en vivo.

### Simulación y Contraste
4. **Respuesta temporal (`/respuesta-temporal`):** Evolución de `M(t)`, `u(t)`, `x(t)` y `h(t)` en los 3 lentes (`por tramos`, `suave tanh`, `linealizado`) frente a `ITU-R P.526-15`. Arrastra los cursores `M1` y `M2` para leer `Δt` y `ΔM`.
5. **Comparación de modelos (`/comparacion`):** Selector A/B alimentado automáticamente desde el registro modular (`v0`, `v1`, `lit-ITUR-P526`).
6. **Contraste experimental 26 GHz (`/contraste-26ghz`):** Validación contra las 5 repeticiones medidas en laboratorio por KU Leuven (`DOI: 10.48804/UBHZKF`), con calibración sobre repeticiones 1–3 y evaluación RMSE en repeticiones 4–5.

### Control y Dinámica
7. **Controlador APC (`/apc`):** Evolución ciclo a ciclo de refuerzo `pₖ`, margen `Mₖ`, error `eₖ`, objetivo `mᵣ` y techo `pₘₐₓ`, junto con los 4 estados operativos independientes.
8. **Equilibrios y estabilidad (`/estabilidad`):** Ecuaciones formales KaTeX, multiplicador `F'(p*)`, radar normalizado de desempeño (`metricas.json`) y explorador de fronteras.
9. **Planos de fase y mapas discretos (`/planos-fase`):** Diagrama de telaraña APC, mapa de retorno estroboscópico (`ρ = exp(-T/τ)`) y error de linealización.
10. **Bifurcaciones (`/bifurcaciones`):** Diagrama de bifurcación flip en `K/Eₛ = 2` y exponente de Lyapunov discreto `λ`. Haz clic en cualquier `K/Eₛ` para cargarlo en el simulador.

### Regímenes y Síntesis
11. **Atlas de regímenes (`/atlas`):** Mapa codimensión 2 `(b, K/Eₛ)` con frontera flip, duración bajo umbral, potencia requerida, región factible, continuación ida/vuelta y Corte 1D sincronizado. Haz clic en cualquier punto del mapa para simularlo.
12. **Superficies paramétricas 3D (`/superficies-3d`):** Superficies interactivas `Mₘᵢₙ(b, a)` y `M(b, K/Eₛ)` con isolíneas proyectadas y Corte 1D.
13. **Optimización (`/optimizacion`):** Síntesis inversa, Frente de Pareto no dominado (`Δb` frente a refuerzo `p`) y optimización robusta bajo incertidumbre.

### Experimentación y Espacio Avanzado
14. **Laboratorio (`/laboratorio`):** 8 escenarios predefinidos (`ESC-01` a `ESC-08`), comparador simultáneo y panel de **12 pruebas de validación matemática independiente**.
15. **Sensibilidad y Monte Carlo (`/sensibilidad-mc`):** Ranking OAT, histograma y CDF empírica reproducible con semilla configurable.
16. **Experimentos guardados (`/experimentos`):** Repositorio local en IndexedDB para guardar, renombrar, duplicar, superponer hasta 4 curvas, ver badges de estado (`Libre`, `Crítico`, `Obstruido`) e importar/exportar JSON.
17. **Estación multipanel (`/multipanel`):** Entorno acoplable Dockview que integra simultáneamente `Radioenlace 3D` y `Respuesta temporal` (con posibilidad de añadir pestañas adicionales).

---

## 5. Verificación y pruebas reproducibles
Para reproducir todas las pruebas científicas y del frontend localmente:
```bash
# 13 suites científicas en Python (verificación x2, artefactos, ITU-R, KU Leuven, M5–M7)
python tests/test_aceptacion_cientifica.py
python tests/test_verificacion_x2.py
python tests/test_artefactos.py
python tests/test_m5.py
python tests/test_m6_literatura.py
python tests/test_m7_metricas.py

# Pruebas y compilación del frontend
cd p3_dashboard/web
npx tsc --noEmit
npm test
npm run build
```
