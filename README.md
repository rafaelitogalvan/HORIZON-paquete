# HORIZON — Paquete Técnico-científico M&S v1.2.0

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25129604.svg)](https://doi.org/10.5281/zenodo.25129604) [![Release v1.2.0](https://img.shields.io/badge/release-v1.2.0-0D2B45)](https://github.com/rafaelitogalvan/HORIZON-paquete/releases/tag/v1.2.0)

- **DOI concepto (todas las versiones):** `10.5281/zenodo.25129604` (https://doi.org/10.5281/zenodo.25129604)
- **DOI versión exacta `v1.2.0`:** `10.5281/zenodo.25298176` (https://doi.org/10.5281/zenodo.25298176)

> **Un paquete M&S 2026-II · PROTOPIA** · Maestría en Ingeniería · Universidad del Magdalena · Grupo GIDEAM  
> **Autor:** Rafael Andrés Galván Rodríguez (Código E18)  
> **Marca madre:** **HORIZON**  
> **Significado (ES):** *Holgura Operativa de Radioenlaces Inalámbricos con Zonas de Fresnel y Obstrucción No suave*  
> **Meaning (EN):** *Height & Obstruction Radio-link Optimization with Zones of Fresnel and Non-smooth dynamics*

---

## Identidad y Propósito (S5 · 35 palabras)

> «Para el jefe de infraestructura de radioenlaces costeros que necesita decidir si conservar o subir una torre, **HORIZON** estima la holgura dinámica segura a 26 GHz. A diferencia de ITU-R P.526 estático, ahorra mástil sin inestabilidad. Lo probamos con error < 1,8 dB y verificación ×2.»

- **Modelo (P1):** `HORIZON-Core v1.1.0` (ecuaciones v0/v1 sin cambios desde v1.1.0)
- **Atlas (P2):** `Atlas HORIZON · A01–A09 (v0 y v1)`
- **Dashboard (P3):** `HORIZON RF Dynamics Studio v1.2.0` (FastAPI + React/Vite/Dockview/Plotly/Three.js, más ficha académica `/academico-p3`)
- **Portafolio (P4):** `HORIZON Open` (`p4_ciencia_abierta/`)
- **Nivel TRL declarado:** **TRL 4** (Validación en laboratorio con contraste frente a estándar ITU-R P.526-15 y datos reales públicos KU Leuven a 26 GHz, DOI `10.48804/UBHZKF`).

## Usar HORIZON

- **Web en vivo (Render):** https://horizon-rf-studio.onrender.com/ *(despliegue Docker desde `main`; el plan gratuito entra en reposo tras ~15 min de inactividad, abrir 2 min antes de la sustentación)*
- **Programa para Windows (respaldo offline):** descarga `HORIZON_Studio_v1.2.0_Windows.zip` desde el Release `v1.2.0` en GitHub, descomprime y ejecuta `HORIZON_Studio.exe`.
- **Ejecución local desde código fuente:** instala Python 3.12+ (`pip install -r requirements.txt`) y corre `python p3_dashboard/backend/server.py`, luego abre `http://127.0.0.1:8765/`.

> **Licencia de código y datos:** El código fuente del paquete se distribuye bajo licencia **MIT** y las figuras/textos bajo **CC BY 4.0**. Los datos derivados de KU Leuven a 26 GHz (`p3_dashboard/experimental/cache/kuleuven_activity01.json`, `DOI: 10.48804/UBHZKF`) están excluidos de la licencia MIT y sujetos estrictamente a **CC BY-NC 4.0** (uso académico y de investigación no comercial). Véase [`DATOS_LICENCIA.md`](p3_dashboard/experimental/cache/DATOS_LICENCIA.md).

---

## Mapa de trazabilidad: Ecuación → Función → Archivo

| Componente | Ecuación / Regla | Función en código | Archivo |
| :--- | :--- | :--- | :--- |
| **Geometría del obstáculo (`v0`, `v1`)** | $h(t) = b + a\cos(2\pi t / T)$ | `holgura(t, p)` | `p1_modelo/models/v0.py` |
| **Zona de Fresnel a 26 GHz (`v1`, `lit`)** | $F_1 = \sqrt{\lambda d_1 d_2/(d_1+d_2)}$, $v = -\sqrt{2}\,h/F_1$ | `fresnel_radius(p)`, `ked_loss_db(h, p)` | `p1_modelo/models/lit_itur_p526.py` |
| **Filtro pasabajas en potencia lineal (`v0`)** | $\dot{x} = (u(h) - x)/\tau$, $M = M_0 + 10\log_{10}(x) - A_a$ | `rhs_v0(t, x, p)`, `simulate_v0(p)` | `p1_modelo/models/v0.py` |
| **Control adaptativo de potencia (`v1`)** | $p_{k+1} = \mathrm{sat}_{[p_{\min},p_{\max}]}[p_k + K\tanh((m_r - m_k)/E_s)]$ | `step_apc_v1(pk, ml, p)`, `simulate_v1(p)` | `p1_modelo/models/v1.py` |
| **Bifurcación *flip* analítica (`v1`)** | $F'(0) = 1 - K/E_s = -1 \Rightarrow (K/E_s)_c = 2$ | `analytic_flip_threshold()` | `p1_modelo/models/v1.py` |
| **Borde de saturación (`v1`)** | $p^* = m_r + L_{\text{obs}} - M_0 = p_{\max}$ | `analytic_saturation_threshold(p)` | `p1_modelo/models/v1.py` |
| **Registro modular (`M0`)** | `ModelVersion` + `REGISTRY` | `register(mv)`, `get_model(id)` | `p1_modelo/registry.py` |
| **Tests automáticos ×2 (`S3*`)** | Analítico vs numérico, paso $h$ vs $h/2$, 3 CI, ida/vuelta | `run_all_tests()` | `tests/test_verificacion_x2.py` |

---

## Ejecución reproducible desde carpeta limpia

```bash
# 1. Correr la suite de verificación x2 y contra artefactos (S3*)
python tests/test_verificacion_x2.py

# 2. Regenerar todas las láminas v1 del Atlas (300 dpi)
python p2_atlas/run_atlas_v1.py

# 3. Abrir el Dashboard modular autónomo Radar HORIZON (M0-M9)
# Abrir p3_dashboard/index.html en Chrome o Edge (sin dependencias ni servidor)
```

---

## Estructura del Paquete

```text
HORIZON-paquete/
├── README.md                  # Identidad, mapa ecuación -> función y comandos
├── CHANGELOG.md               # Historial semver (v0.1.0 -> v1.0.0)
├── CITATION.cff               # Metadatos de citación científica
├── LICENSE                    # MIT (código) + CC BY 4.0 (figuras y textos)
├── Tarjeta_IP_HORIZON.html    # Tarjeta de Identidad, Propósito, Biomimesis y Naming
├── design-system/             # Logo SVG, tokens.json, tokens.css, estilo_atlas.m
├── p1_modelo/                 # Registro M0, v0, v1, lit-ITUR-P526, supuestos y roadmap
├── p2_atlas/                  # Scripts reproducibles y láminas A01-A09 (300 dpi)
├── p3_dashboard/              # Plataforma HORIZON RF Dynamics Studio (FastAPI + React/Vite/Dockview/Plotly/Three.js)
├── p4_ciencia_abierta/        # Ponencia IEEE COLCOM, plan artículo, divulgación, uso IA
├── AUDITORIA_HORIZON.md       # Auditoría técnica completa de la arquitectura y núcleo
├── REGISTRO_MEJORAS_2.1.md    # Registro de mejoras y notas de licencia/calibración 2.1
├── TABLA_VERIFICACION_MS.md   # Tabla verificable de resultados analíticos vs numéricos
└── tests/                     # 11 suites de verificación científica y regresión
```

---

## Plataforma Interactiva `HORIZON RF Dynamics Studio v1.2.0` (`HORIZON-Core v1.1.0`)

La plataforma web científica local (`http://127.0.0.1:8765/`) integra:

- **Espacios de trabajo Dockview:** `Radioenlace` (visor 3D RF con Fresnel físico + diagrama funcional), `Simulación` (respuesta temporal, comparación de modelos y contraste experimental 26 GHz KU Leuven), `Dinámica no lineal` (telaraña APC, mapa estroboscópico, bifurcación flip y radar de desempeño), `Atlas de regímenes` (mapas codimensión 2 y superficies 3D por WebSocket), `Optimización` (frente de Pareto no dominado y conversión estructural), `Laboratorio` (ESC-01 a ESC-08, comparador de hasta 4 escenarios, 4 estados operativos separados, interpretación en modo exposición e investigación, validación matemática de 12 pruebas y reporte reproducible JSON/CSV/PDF) y `Análisis M&S` (sensibilidad global OAT + Monte Carlo con semilla reproducible, 6 fronteras de operación, comparación de 3 modelos, análisis formal del controlador APC y tabla de trazabilidad).
- **Modo presentación guiada:** secuencia de 9 pasos desde la geometría hasta la decisión final con restauración automática de los parámetros originales del usuario al salir.

### Ejecución local de la plataforma

```powershell
# 1. (Solo si editas el frontend) Compilar bundle local sin CDN
cd p3_dashboard\web
npm test
npm run build

# 2. Iniciar servidor científico FastAPI + SPA
cd ..\..
python p3_dashboard\backend\server.py

# 3. Abrir en el navegador
# http://127.0.0.1:8765/
```

### Verificación científica

```powershell
python tests\test_registro.py
python tests\test_aceptacion_cientifica.py
python tests\test_m5.py
python tests\test_m6_literatura.py
python tests\test_artefactos.py
python tests\test_m7_metricas.py
python tests\test_verificacion_x2.py
python tests\test_kuleuven_reproduccion.py
python tests\test_fresnel_3d_backend.py
python tests\test_optimizacion_2_1.py
python tests\test_horizon_2_2_lab_ms.py
```
