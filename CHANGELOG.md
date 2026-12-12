# CHANGELOG · HORIZON-Core y Paquete M&S

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y Versionado Semántico (`MAJOR.MINOR.PATCH`).

## [1.0.0] - 2026-12-12
### Agregado
- Frecuencia de trabajo fijada en **26 GHz** ($\lambda = 11,53\text{ mm}$) con cálculo físico de la **Primera Zona de Fresnel** ($F_1$) y contraste directo contra **ITU-R P.526-15** (difracción por filo de cuchillo `lit-ITUR-P526`).
- Control adaptativo de potencia (APC) discreto acoplado al enlace filtrado con saturación de hardware $[p_{\min}, p_{\max}]$ en `HORIZON-Core v1.0.0` (`p1_modelo/models/v1.py`).
- Dos fenómenos dinámicos propios verificados $\times 2$ (analítico y numérico): **bifurcación *flip* (duplicación de período)** en $K/E_s = 2$ y **colisión con el borde de saturación** en $p^* = p_{\max}$.
- Láminas `A6_v1` (bifurcación *flip* con multiplicador $F'(0)$), `A7_v1` (borde de saturación), `A8_v1` (plano codimensión 2 holgura vs ganancia) y `A9_v1` (contraste `v0` vs `v1` vs `ITU-R P.526`).
- **Design System HORIZON** (`design-system/`: logo SVG, paleta WCAG AA, 4 colores oficiales del Atlas del curso, `tokens.json`, `tokens.css` y `estilo_atlas.m`).
- **Dashboard modular autónomo `Radar HORIZON`** (`p3_dashboard/index.html`) con módulos `M0–M9`, visor animado de Fresnel 26 GHz y contraste con mediciones reales KU Leuven (DOI `10.48804/UBHZKF`).
- Suite de verificación automática `tests/test_verificacion_x2.py` y portafolio de ciencia abierta `p4_ciencia_abierta/`.

### Cambiado
- Evolución del modelo semilla lineal por modos (`v0.1.0`) hacia un sistema no lineal y no suave con dinámica propia (`v1.0.0`), cerrando las discrepancias 1 y 2 de la Ficha de Trayectoria T2.

## [0.1.0] - 2026-12-09
### Agregado
- Modelo Semilla `v0`: filtro pasabajas de primer orden en potencia lineal ($\tau = 0,25\text{ s}$) con entrada conmutada por holgura periódica $h(t) = b + a\cos(2\pi t/T)$ ($T = 4\text{ s}$, $a = 0,60\text{ m}$).
- Atlas V0 en MATLAB R2026b (`MS26_E18_Atlas.m`) con láminas `A1–A5`, `A9`, verificación con `ode45`/`Events` ($2,8\times 10^{-14}\text{ s}$), barridos ida/vuelta ($0\text{ dB}$), modelo Simulink (`E18_filtro.slx`, error $4,02\times 10^{-7}$) y contraste externo KU Leuven 26 GHz (`RMSE = 1,839 y 1,716 dB`).

### Corregido
- Integración de guarda $h = 0$ migrada de paso fijo a detector exacto de eventos (`Events`).
- Filtrado corregido de escala dB a potencia lineal normalizada $x(t)$ antes de convertir a decibelios.
- Tratamiento explícito de 41 muestras nulas ocultas en los registros externos a 26 GHz.
