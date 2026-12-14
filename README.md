# HORIZON — Paquete Técnico-científico M&S v1.0.0

> **Un paquete M&S 2026-II · PROTOPIA** · Maestría en Ingeniería · Universidad del Magdalena · Grupo GIDEAM  
> **Autor:** Rafael Andrés Galván Rodríguez (Código E18)  
> **Marca madre:** **HORIZON**  
> **Significado (ES):** *Holgura Operativa de Radioenlaces Inalámbricos con Zonas de Fresnel y Obstrucción No suave*  
> **Meaning (EN):** *Height & Obstruction Radio-link Optimization with Zones of Fresnel and Non-smooth dynamics*

---

## Identidad y Propósito (S5 · 35 palabras)

> «Para el jefe de infraestructura de radioenlaces costeros que necesita decidir si conservar o subir una torre, **HORIZON** estima la holgura dinámica segura a 26 GHz. A diferencia de ITU-R P.526 estático, ahorra mástil sin inestabilidad. Lo probamos con error < 1,8 dB y verificación ×2.»

- **Modelo (P1):** `HORIZON-Core v1.0.0`
- **Atlas (P2):** `Atlas HORIZON · A01–A09 (v0 y v1)`
- **Dashboard (P3):** `Radar HORIZON` (`p3_dashboard/index.html`, autónomo HTML+JS, módulos `M0–M9`)
- **Portafolio (P4):** `HORIZON Open` (`p4_ciencia_abierta/`)
- **Nivel TRL declarado:** **TRL 4** (Validación en laboratorio con contraste frente a estándar ITU-R P.526-15 y datos reales públicos KU Leuven a 26 GHz, DOI `10.48804/UBHZKF`).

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
├── p3_dashboard/              # Radar HORIZON (HTML+JS autónomo, M0-M9)
├── p4_ciencia_abierta/        # Ponencia IEEE COLCOM, plan artículo, divulgación, uso IA
└── tests/                     # Verificación x2 y pruebas contra artefactos
```
