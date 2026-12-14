/* app.js · Controlador principal de HORIZON RF Dynamics Studio (Estilo EDA Keysight ADS) */
(function () {
  "use strict";

  const PALETTE = {
    primary: "#0D2B45",
    secondary: "#008073",
    accent: "#D98A16",
    c1s: "#2A7DB8",
    c1n: "#B5801E",
    c2s: "#7C6BB0",
    c2n: "#C2566B",
    err: "#B91C1C",
    ok: "#15803D",
  };

  const DEFAULT_PARAMS = {
    b: 0.439, a: 0.60, T: 4.0, tau: 0.25,
    DeltaL: 20.0, M0: 15.0, Aa: 0.0, eps: 0.08,
    f_ghz: 26.0, d_m: 200.0,
    mr: 3.0, K: 3.0, Es: 2.0, p_min: 0.0, p_max: 12.0,
  };

  const PARAM_SPECS = {
    geom: [
      { key: "b", label: "Holgura nominal b", unit: "m", min: -1.15, max: 1.15, step: 0.005 },
      { key: "a", label: "Amplitud obstaculo a", unit: "m", min: 0.0, max: 0.90, step: 0.01 },
      { key: "T", label: "Periodo T", unit: "s", min: 1.0, max: 10.0, step: 0.1 },
    ],
    filter: [
      { key: "tau", label: "Constante filtro tau", unit: "s", min: 0.05, max: 1.0, step: 0.01 },
      { key: "DeltaL", label: "Perdida bloqueo DeltaL", unit: "dB", min: 5.0, max: 35.0, step: 0.5 },
      { key: "M0", label: "Margen nominal M0", unit: "dB", min: 5.0, max: 25.0, step: 0.5 },
      { key: "Aa", label: "Atenuacion adicional Aa", unit: "dB", min: 0.0, max: 10.0, step: 0.2 },
      { key: "eps", label: "Suavizado tanh eps", unit: "m", min: 0.01, max: 0.30, step: 0.01 },
    ],
    apc: [
      { key: "K", label: "Ganancia APC K", unit: "dB", min: 0.2, max: 7.0, step: 0.1 },
      { key: "Es", label: "Escala error Es", unit: "dB", min: 0.5, max: 4.0, step: 0.1 },
      { key: "mr", label: "Margen objetivo mr", unit: "dB", min: 0.0, max: 10.0, step: 0.2 },
      { key: "p_max", label: "Techo saturacion p_max", unit: "dB", min: 2.0, max: 18.0, step: 0.5 },
      { key: "p_min", label: "Piso refuerzo p_min", unit: "dB", min: 0.0, max: 5.0, step: 0.2 },
    ],
    itur: [
      { key: "f_ghz", label: "Frecuencia f (ITU-R)", unit: "GHz", min: 3.5, max: 60.0, step: 0.5 },
      { key: "d_m", label: "Distancia enlace d", unit: "m", min: 50.0, max: 2000.0, step: 10.0 },
    ],
  };

  const BLOCK_DOCS = {
    tx: {
      title: "Tx Enlace Fijo (26 GHz)",
      version: "v0 / v1",
      eq: "P_tx,k = P_tx,0 + p_k [dB], con p_k in [p_min, p_max]",
      inputs: "Refuerzo p_k desde lazo APC (0 dB en v0)",
      outputs: "Potencia transmitida hacia el canal radioelectrico",
      assumptions: "Antenas fijas; frecuencia f_ghz y distancia d_m definen el radio de Fresnel F1 en la referencia ITU-R P.526-15.",
    },
    canal: {
      title: "Canal Radioelectrico y Obstruccion",
      version: "v0 (3 lentes) / ITU-R P.526-15",
      eq: "h(t) = b + a*cos(2*pi*t/T); guarda h(t) = 0; u_pw = r si h < 0, 1 si h >= 0; u_sm = r + (1-r)*0.5*(1+tanh(h/eps))",
      inputs: "b [m], a [m], T [s], DeltaL [dB], eps [m]",
      outputs: "Holgura h(t) [m] y potencia incidente normalizada u(t) in [r, 1]",
      assumptions: "Obstruccion periodica determinista; r = 10^(-DeltaL/10). Contacto geometrico en b = +-a.",
    },
    filtro: {
      title: "Filtro Pasabajas de Potencia Lineal",
      version: "v0 / v1",
      eq: "tau * dx/dt = u(h(t)) - x(t); solucion analitica exacta por tramos; rho = exp(-T/tau)",
      inputs: "Entrada normalizada u(t), constante de tiempo tau [s]",
      outputs: "Potencia filtrada normalizada x(t) in [r, 1]",
      assumptions: "El filtro actua sobre potencia lineal x(t) ANTES de convertir a dB (correccion historica clave de Semana 1).",
    },
    margen: {
      title: "Calculo de Margen Neto M(t)",
      version: "v0 / v1",
      eq: "M_v0(t) = M0 + 10*log10(x(t)) - Aa; M_v1,k = M_min,v0 + p_k",
      inputs: "x(t), M0 [dB], Aa [dB], p_k [dB]",
      outputs: "Margen efectivo M(t) [dB], M_min [dB], duracion bajo 0 dB",
      assumptions: "Umbral de servicio filtrado en M = 0 dB. Distingue frontera geometrica b = a de frontera de servicio b_crit.",
    },
    decision: {
      title: "Modulo de Decision de Infraestructura",
      version: "v0 / v1 / Design Advisor",
      eq: "Conservar si M_min >= 0 dB y sin flip; modificar altura o activar APC en caso contrario",
      inputs: "M_min [dB], regimen APC, restricciones de Design Advisor",
      outputs: "Veredicto operativo condicionado al modelo",
      assumptions: "Decision condicionada a supuestos del modelo; no sustituye validacion de campo TRL 5.",
    },
    apc: {
      title: "Controlador Adaptativo de Potencia (APC)",
      version: "v1.1.0",
      eq: "p_{k+1} = sat_{[p_min, p_max]}(p_k + K * tanh((mr - (M_v0 + p_k)) / Es)); Flip interior en K/Es = 2",
      inputs: "Error e_k = mr - M_k, ganancia K [dB], escala Es [dB], limites [p_min, p_max]",
      outputs: "Refuerzo aplicado p_{k+1} [dB], diagnostico de periodo 1/2 y saturacion",
      assumptions: "K y Es separados (Es = 2 dB). El criterio flip K/Es = 2 aplica al equilibrio interior no saturado.",
    },
  };

  // 10 escenarios verificados del Modo Sustentacion (Shark Tank · Seccion 16)
  const SHARK_SCENARIOS = [
    { title: "Enlace inicialmente estable", tab: "schematic", params: { b: 0.70, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "b = 0.70 m > a = 0.60 m: linea de vista siempre libre, M_min = 15.0 dB." },
    { title: "Cruce de frontera geometrica", tab: "datadisplay", params: { b: 0.50, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "b = 0.50 m < a: el obstaculo cruza la linea de vista pero el filtro sostiene M_min = 2.79 dB." },
    { title: "Limite de servicio de v0", tab: "datadisplay", params: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "b = 0.439 m (b_crit = 0.43867 m): M_min = +0.012 dB, reduccion teorica de 16.13 cm frente a b = a." },
    { title: "Configuracion bajo el umbral", tab: "datadisplay", params: { b: 0.20, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "b = 0.20 m: en v0 el margen cae a -4.25 dB y el enlace incumple el umbral de 0 dB." },
    { title: "Activacion del lazo APC (v1)", tab: "datadisplay", params: { b: 0.20, a: 0.60, K: 3.8, Es: 2.0, p_max: 12.0, mr: 3.0, Aa: 0.0 }, desc: "v1 con K/Es = 1.9: converge establemente a p* = 7.25 dB y recupera el margen objetivo mr = 3.0 dB." },
    { title: "Cruce del umbral Flip (K/Es > 2)", tab: "dynamics", params: { b: 0.20, a: 0.60, K: 4.2, Es: 2.0, p_max: 12.0, mr: 3.0, Aa: 0.0 }, desc: "K/Es = 2.1: bifurcacion flip con orbita de periodo 2 estable entre 6.48 y 8.03 dB." },
    { title: "Saturacion en borde de hardware", tab: "datadisplay", params: { b: 0.0, a: 0.60, K: 2.5, Es: 2.0, p_max: 5.0, mr: 3.0, Aa: 0.0 }, desc: "b = 0 m, p_max = 5 dB: incumple mr = 3 dB, pero M_final = +0.14 dB permanece positivo (sin caida)." },
    { title: "Design Advisor y frente de Pareto", tab: "advisor", params: { b: 0.20, a: 0.60, K: 3.0, Es: 2.0, p_max: 8.0, mr: 3.0, Aa: 0.0 }, desc: "Comparacion cuantitativa entre conservar geometria, elevar mastil, ajustar APC o ampliar p_max." },
    { title: "Contraste con literatura y pruebas", tab: "validation", params: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "ITU-R P.526-15, articulos 26 GHz (Wang/Zhao 2017) y contraste KU Leuven (RMSE prueba 1.72-1.84 dB)." },
    { title: "TRL actual, limitaciones e hitos", tab: "trl", params: { b: 0.439, a: 0.60, K: 3.0, Es: 2.0, p_max: 12.0, Aa: 0.0 }, desc: "TRL 4 auditado honestamente y ruta verificable hacia TRL 5 (campo costero + PER) y TRL 6." },
  ];

  const state = {
    params: { ...DEFAULT_PARAMS },
    activeTab: "schematic",
    selectedBlock: "tx",
    lens: "piecewise",
    theme: "light",
    sharkMode: false,
    sharkIdx: 0,
    simData: null,
    advData: null,
    p3Data: null,
    models: [],
    clock: { running: false, t: 0.0, k: 0, speed: 1.0, rafId: null, lastTs: null },
  };

  function $(id) { return document.getElementById(id); }

  function plotLayoutBase(title, xTitle, yTitle) {
    const dark = state.theme === "dark";
    return {
      margin: { l: 52, r: 18, t: 26, b: 40 },
      paper_bgcolor: dark ? "#181e27" : "#ffffff",
      plot_bgcolor: dark ? "#181e27" : "#ffffff",
      font: { family: "Inter, Segoe UI, sans-serif", size: 11, color: dark ? "#e2e8f0" : "#0f172a" },
      title: title ? { text: title, font: { size: 11.5 } } : undefined,
      xaxis: { title: xTitle, gridcolor: dark ? "#2b3646" : "#e2e8f0", zerolinecolor: "#94a3b8", showline: true, linecolor: "#94a3b8" },
      yaxis: { title: yTitle, gridcolor: dark ? "#2b3646" : "#e2e8f0", zerolinecolor: "#94a3b8", showline: true, linecolor: "#94a3b8" },
      legend: { orientation: "h", y: 1.13, x: 0, font: { size: 10 } },
    };
  }

  function plotConfig() {
    return { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d"] };
  }

  // --- CONSTRUCCION DE CONTROLES TUNING ---
  function buildTuningPanel() {
    Object.entries(PARAM_SPECS).forEach(([group, specs]) => {
      const container = $("tuning-" + group);
      container.innerHTML = "";
      specs.forEach((sp) => {
        const row = document.createElement("div");
        row.className = "param-row";
        row.innerHTML = `
          <div class="param-row-top">
            <span class="param-label">${sp.label}</span>
            <span class="param-input-wrap">
              <input type="number" class="param-num" data-pkey="${sp.key}" value="${state.params[sp.key]}" min="${sp.min}" max="${sp.max}" step="${sp.step}" />
              <span class="param-unit">${sp.unit}</span>
            </span>
          </div>
          <input type="range" class="param-slider" data-pkey="${sp.key}" value="${state.params[sp.key]}" min="${sp.min}" max="${sp.max}" step="${sp.step}" />
        `;
        container.appendChild(row);
      });
    });

    let debounceTimer = null;
    document.querySelectorAll(".param-slider, .param-num").forEach((el) => {
      el.addEventListener("input", (e) => {
        const key = e.target.dataset.pkey;
        const val = parseFloat(e.target.value);
        if (isNaN(val)) return;
        state.params[key] = val;
        syncTuningInputs();
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => runSimulation(), 45);
      });
    });
  }

  function syncTuningInputs() {
    document.querySelectorAll("[data-pkey]").forEach((el) => {
      const k = el.dataset.pkey;
      if (state.params[k] !== undefined) el.value = state.params[k];
    });
  }

  // --- CARGA DE DATOS P3 (M1, M5, M6, M7, M8) ---
  async function loadP3Metadata() {
    try {
      const [p3, mResp] = await Promise.all([
        window.__HORIZON_P3_DATA__ ? Promise.resolve(window.__HORIZON_P3_DATA__) : HorizonEngine.apiGet("/api/p3_data"),
        window.__HORIZON_MODELS__ ? Promise.resolve({ models: window.__HORIZON_MODELS__ }) : HorizonEngine.apiGet("/api/models"),
      ]);
      state.p3Data = p3;
      state.models = mResp.models || [];
    } catch (_) {
      state.models = [
        { id: "v0", semver: "0.2.0", nombre: "HORIZON-Core v0 (Modelo Semilla)" },
        { id: "v1", semver: "1.1.0", nombre: "HORIZON-Core v1.1.0 (APC)" },
        { id: "lit-ITUR-P526", semver: "P.526-15", nombre: "ITU-R P.526-15 (Difraccion estatica)" },
      ];
    }
    renderP3Views();
    populateCompareSelects();
  }

  function renderP3Views() {
    if (!state.p3Data) return;
    const { identidad, literatura, metricas, trl, bibtex } = state.p3Data;

    // M1 Header + Explorer
    if (identidad) {
      $("hdr-title").textContent = identidad.nombre_interfaz;
      $("hdr-package").textContent = `${identidad.marca_madre} ${identidad.version_paquete} · ${identidad.codigo_estudiante}`;
      $("hdr-doi").textContent = `DOI: ${identidad.doi_zenodo}`;
      $("m1-user").textContent = identidad.usuario_decide;
      $("m1-decision").textContent = identidad.decision_una_frase;
      $("m1-purpose").textContent = identidad.proposito_35_palabras;
      $("m1-backing").textContent = identidad.respaldo;
    }

    // M8 TRL
    if (trl) {
      $("hdr-trl").textContent = `TRL ${trl.trl_actual} (meta ${trl.trl_meta_feria})`;
      $("trl-audit-note").innerHTML = `<strong>Auditoria TRL ${trl.trl_actual}:</strong> ${trl.auditoria_honesta}`;
      const tbLvl = $("tbl-trl-levels").querySelector("tbody");
      tbLvl.innerHTML = trl.niveles.map((n) => `
        <tr>
          <td class="mono"><strong>TRL ${n.nivel}</strong></td>
          <td>${n.nombre}</td>
          <td class="mono">${n.estado.toUpperCase()}</td>
          <td>${n.evidencia}</td>
          <td class="mono">${(n.enlaces || []).join("<br/>")}</td>
        </tr>
      `).join("");

      const tbMil = $("tbl-trl-milestones").querySelector("tbody");
      tbMil.innerHTML = trl.siguientes_hitos.map((h) => `
        <tr>
          <td><strong>${h.hito}</strong></td>
          <td>${h.entregable}</td>
          <td>${h.criterio_medible}</td>
          <td class="mono">${h.fecha_objetivo}</td>
          <td>${h.riesgo_principal}</td>
          <td><strong>H:</strong> ${h.recursos_hmp.humanos}<br/><strong>M:</strong> ${h.recursos_hmp.materiales}<br/><strong>P:</strong> ${h.recursos_hmp.presupuesto}</td>
        </tr>
      `).join("");
    }

    // M6 Literatura + KU Leuven 26 GHz
    if (literatura) {
      const ref = literatura.modelo_referencia_implementado;
      let html = `<p><strong>Modelo implementado (${ref.id_registro}):</strong> ${ref.cita_apa7}</p>
        <p class="mono" style="font-size:10.5px;color:var(--text-muted)">Tipo: ${ref.tipo_fuente}</p>
        <p class="mono" style="font-size:10.5px">${ref.ecuacion_reproducida}</p>
        <p>${ref.verificacion_reproduccion}</p><hr/>
        <p><strong>Articulos revisados por pares verificados (26 GHz):</strong></p>`;
      literatura.articulos_revisados_por_pares.forEach((a) => {
        html += `<p style="margin-bottom:6px">${a.cita_apa7}<br/><span style="color:var(--text-muted)">${a.alcance} [${a.estado_implementacion}]</span></p>`;
      });
      $("lit-citations-box").innerHTML = html;

      $("tbl-equiv").querySelector("tbody").innerHTML = literatura.tabla_equivalencia_variables.map((r) => `
        <tr><td class="mono">${r.variable_horizon}</td><td class="mono">${r.equivalente_itur}</td><td>${r.nota}</td></tr>
      `).join("");

      const kl = literatura.contraste_experimental_kuleuven;
      $("kl-meta").innerHTML = `<strong>${kl.dataset}</strong> (DOI: ${kl.doi}) · ${kl.split} · RX = ${kl.rx_seleccionado_base0} · Pulso: A = ${kl.amplitud_A_dB.toFixed(2)} dB, sigma = ${kl.ancho_sigma_s.toFixed(3)} s · Simulink err max = ${kl.simulink_verificacion.error_maximo.toExponential(2)}.<br/>${kl.tipo_evidencia}`;
      $("tbl-kuleuven").querySelector("tbody").innerHTML = kl.registros.map((r) => `
        <tr><td class="mono">${r.rep}</td><td>${r.grupo}</td><td class="mono">${r.datafile_id}</td><td class="num">${r.centro_s.toFixed(3)}</td><td class="num">${r.rmse_dB.toFixed(4)}</td><td class="num">${r.mae_dB.toFixed(4)}</td></tr>
      `).join("");
      renderKuLeuvenPlot(kl);
    }
    if (bibtex) $("bibtex-box").textContent = bibtex;

    // M7 Metricas
    if (metricas) {
      const env = metricas.entorno;
      $("m7-env").textContent = `${env.sistema_operativo} (${env.arquitectura}) · Python ${env.python_version} · ${metricas.fecha_generacion}`;
      const tb = $("tbl-m7").querySelector("tbody");
      tb.innerHTML = Object.entries(metricas.metricas).map(([k, m]) => `
        <tr>
          <td><strong>${k.toUpperCase()}</strong></td>
          <td>${m.definicion}<br/><span class="mono" style="font-size:10.5px">${m.formula}</span></td>
          <td class="mono">${m.umbral_aceptacion}</td>
          <td class="mono">${Object.entries(m.valores).map(([vk, vv]) => `${vk}: ${typeof vv === "number" ? Number(vv).toPrecision(5) : vv}`).join("<br/>")}</td>
          <td class="mono">${m.cumple ? "CUMPLE" : "PENDIENTE"}</td>
          <td class="mono">${m.script}<br/>${m.fecha}</td>
        </tr>
      `).join("");
      renderRadarM7(metricas.radar_normalizado);
    }
  }

  function renderKuLeuvenPlot(kl) {
    if (typeof Plotly === "undefined") return;
    const regs = kl.registros;
    Plotly.newPlot("plot-kuleuven", [
      { x: regs.map((r) => `Rep ${r.rep} (${r.grupo[0]})`), y: regs.map((r) => r.rmse_dB), name: "RMSE [dB]", type: "bar", marker: { color: regs.map((r) => r.grupo === "Prueba" ? PALETTE.c2n : PALETTE.c1s) } },
      { x: regs.map((r) => `Rep ${r.rep} (${r.grupo[0]})`), y: regs.map((r) => r.mae_dB), name: "MAE [dB]", type: "bar", marker: { color: PALETTE.secondary } },
    ], { ...plotLayoutBase("Error por repeticion (Calibracion 1-3 vs Prueba 4-5)", "Registro KU Leuven 26 GHz", "Error [dB]"), barmode: "group" }, plotConfig());
  }

  function renderRadarM7(radar) {
    if (typeof Plotly === "undefined" || !radar) return;
    const rVals = [...radar.valores_0_1, radar.valores_0_1[0]];
    const tVals = [...radar.ejes, radar.ejes[0]];
    const dark = state.theme === "dark";
    Plotly.newPlot("plot-radar-m7", [{
      type: "scatterpolar", r: rVals, theta: tVals, fill: "toself",
      line: { color: PALETTE.primary, width: 2 },
      fillcolor: "rgba(13, 43, 69, 0.16)",
      name: "HORIZON v1.0.0-rc",
    }], {
      margin: { l: 45, r: 45, t: 25, b: 25 },
      paper_bgcolor: dark ? "#181e27" : "#ffffff",
      font: { size: 11, color: dark ? "#e2e8f0" : "#0f172a" },
      polar: { radialaxis: { visible: true, range: [0, 1], gridcolor: dark ? "#2b3646" : "#cbd5e1" } },
      showlegend: false,
    }, plotConfig());
  }

  function populateCompareSelects() {
    const selA = $("cmp-a"), selB = $("cmp-b");
    if (!selA || !selB) return;
    const opts = state.models.map((m) => `<option value="${m.id}">${m.id} · ${m.semver}</option>`).join("");
    selA.innerHTML = opts;
    selB.innerHTML = opts;
    if (state.models.some((m) => m.id === "v0")) selA.value = "v0";
    if (state.models.some((m) => m.id === "lit-ITUR-P526")) selB.value = "lit-ITUR-P526";
  }

  // --- SIMULACION PRINCIPAL ---
  async function runSimulation() {
    const data = await HorizonEngine.simulate(state.params);
    state.simData = data;
    updateGlobalReadouts();
    renderSchematicLive();
    renderDataDisplay();
    if (state.activeTab === "compare") runCompare();
  }

  function updateGlobalReadouts() {
    const d = state.simData;
    if (!d) return;
    const pw = d.v0_lenses.piecewise;
    const v1 = d.v1;
    const it = d.v0_lenses.itur;

    $("kpi-v0-mmin").textContent = `${pw.M_min.toFixed(3)} dB`;
    $("kpi-v0-sub").textContent = `b_crit: ${isNaN(pw.b_crit) ? "--" : pw.b_crit.toFixed(4)} m | rho: ${pw.rho.toExponential(2)}`;
    $("kpi-v1-msteady").textContent = `${v1.M_steady_min.toFixed(3)} dB (${v1.regime_code})`;
    $("kpi-v1-sub").textContent = `p*: ${v1.p_final.toFixed(2)} dB (req ${v1.p_req.toFixed(2)}) | K/Es: ${v1.gain_ratio.toFixed(2)}`;
    $("kpi-itur-f1").textContent = `F1 = ${it.F1_m.toFixed(3)} m`;
    $("kpi-itur-sub").textContent = `0.6*F1: ${it.clearance_60_m.toFixed(3)} m | M_min: ${it.M_min.toFixed(2)} dB`;
    $("kpi-verdict").textContent = v1.regime;
    $("kpi-verdict-sub").textContent = `Bloqueo: ${pw.blockage_pct.toFixed(1)} % | Caida v0: ${pw.outage_duration_s.toFixed(2)} s`;

    $("st-solver").textContent = `Solver: ${d.solver}`;
    $("st-time").textContent = `Computo: ${d.compute_ms} ms`;
    $("st-regime").textContent = `Regimen: ${v1.regime_code} | Per=${v1.period} | Lyap=${v1.lyapunov.toFixed(3)}`;

    // Actualizar textos del Schematic
    $("sch-tx-f").textContent = `f=${state.params.f_ghz} GHz, d=${state.params.d_m} m`;
    $("sch-tx-p").textContent = `p_tx = +${v1.p_final.toFixed(2)} dB`;
    $("sch-filtro-tau").textContent = `tau=${state.params.tau} s | rho=${pw.rho.toExponential(1)}`;
    $("sch-margen-val").textContent = `M_min v0=${pw.M_min.toFixed(2)} dB`;
    $("sch-dec-val").textContent = v1.outage ? "SUBIR MASTIL" : "SOSTENIDO";
    $("sch-apc-val").textContent = `K/Es=${v1.gain_ratio.toFixed(2)} | p_max=${state.params.p_max} dB`;

    // Tabla de eventos
    const crosses = pw.guard_crossings.length
      ? pw.guard_crossings.map(([t, lbl]) => `${lbl}: ${t.toFixed(4)} s`).join(" | ")
      : "Sin cruces de guarda en el ciclo";
    const evRows = [
      ["Regimen geometrico", pw.geom_regime, `b = ${state.params.b.toFixed(3)} m vs a = ${state.params.a.toFixed(2)} m`],
      ["Cruces de guarda h(t)=0", crosses, "Deteccion analitica exacta"],
      ["Duracion de bloqueo h < 0", `${pw.blockage_duration_s.toFixed(4)} s`, `${pw.blockage_pct.toFixed(2)} % del ciclo T`],
      ["Duracion bajo umbral M < 0 (v0)", `${pw.outage_duration_s.toFixed(4)} s`, `${pw.outage_pct.toFixed(2)} % del ciclo`],
      ["Tiempo de recuperacion", `${pw.recovery_s.toFixed(4)} s`, "Desde salida de guarda hasta M >= 0 dB"],
      ["b_critico (v0, M_min=0 dB)", isNaN(pw.b_crit) ? "N/A" : `${pw.b_crit.toFixed(6)} m`, `Reduccion vs b=a: ${pw.height_saving_vs_a_cm.toFixed(2)} cm`],
      ["Multiplicador interior APC", `${v1.multiplier_interior.toFixed(4)}`, `Flip en 1 - K/Es = -1 (K/Es = 2.0)`],
      ["Potencia requerida vs aplicada", `${v1.p_req.toFixed(3)} / ${v1.p_final.toFixed(3)} dB`, `Deficit objetivo: ${v1.deficit_target_db.toFixed(3)} dB`],
    ];
    $("tbl-events").querySelector("tbody").innerHTML = evRows
      .map(([k, v, n]) => `<tr><td>${k}</td><td class="mono">${v}</td><td>${n}</td></tr>`).join("");

    // Inspector vars
    $("tbl-inspector-vars").querySelector("tbody").innerHTML = [
      ["M_min v0 (analitico)", `${pw.M_min_analytic.toFixed(5)} dB`],
      ["M_min v0 (numerico)", `${pw.M_min.toFixed(5)} dB`],
      ["x_min (potencia lineal)", pw.x_min_analytic.toExponential(4)],
      ["p* final v1", `${v1.p_final.toFixed(5)} dB`],
      ["M_final v1", `${v1.M_final.toFixed(5)} dB`],
      ["Oscilacion cola v1", `${v1.amp_osc_db.toFixed(5)} dB`],
      ["Periodo detectado v1", `${v1.period}`],
      ["Lyapunov discreto v1", `${v1.lyapunov.toFixed(4)}`],
    ].map(([k, v]) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`).join("");
  }

  function renderInspectorBlock(blockKey) {
    state.selectedBlock = blockKey;
    document.querySelectorAll(".sch-block").forEach((el) => el.classList.toggle("selected", el.dataset.block === blockKey));
    const doc = BLOCK_DOCS[blockKey] || BLOCK_DOCS.tx;
    $("insp-title").textContent = `Bloque: ${doc.title}`;
    $("insp-content").innerHTML = `
      <p><strong>Version:</strong> <span class="mono">${doc.version}</span></p>
      <p><strong>Ecuacion:</strong><br/><span class="mono" style="font-size:10.5px">${doc.eq}</span></p>
      <p><strong>Entradas:</strong> ${doc.inputs}</p>
      <p><strong>Salidas:</strong> ${doc.outputs}</p>
      <p><strong>Supuestos:</strong> ${doc.assumptions}</p>
    `;
  }

  function interpVal(xs, ys, xq) {
    if (!xs || !xs.length) return 0;
    if (xq <= xs[0]) return ys[0];
    if (xq >= xs[xs.length - 1]) return ys[ys.length - 1];
    let lo = 0, hi = xs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= xq) lo = mid; else hi = mid;
    }
    const alpha = (xq - xs[lo]) / Math.max(xs[hi] - xs[lo], 1e-12);
    return ys[lo] + alpha * (ys[hi] - ys[lo]);
  }

  function renderSchematicLive() {
    const d = state.simData;
    if (!d || typeof Plotly === "undefined") return;
    const pw = d.v0_lenses.piecewise;
    const it = d.v0_lenses.itur;
    const tSim = state.clock.t % state.params.T;
    const hNow = HorizonEngine.holgura(tSim, state.params);
    const mNow = interpVal(pw.t, pw.M, tSim);
    $("clk-t").textContent = `${tSim.toFixed(3)} s`;
    $("clk-h").textContent = `${hNow.toFixed(3)} m`;
    $("clk-m").textContent = `${mNow.toFixed(2)} dB`;
    $("clk-k").textContent = String(state.clock.k);
    $("sch-canal-h").textContent = `h(${tSim.toFixed(2)}s)=${hNow.toFixed(2)} m`;

    Plotly.react("plot-sch-profile", [
      { x: pw.t, y: pw.h, name: "h(t) [m]", line: { color: PALETTE.c1s, width: 1.8 } },
      { x: [0, state.params.T], y: [0, 0], name: "Guarda h = 0", line: { color: PALETTE.err, width: 1.2, dash: "dash" } },
      { x: [0, state.params.T], y: [it.clearance_60_m, it.clearance_60_m], name: "0.6*F1 (ITU-R)", line: { color: PALETTE.c1n, width: 1.2, dash: "dot" } },
      { x: [tSim], y: [hNow], name: "t_sim", mode: "markers", marker: { size: 9, color: PALETTE.primary } },
    ], plotLayoutBase(null, "Tiempo t [s]", "Holgura h(t) [m]"), plotConfig());
  }

  // --- DATA DISPLAY (PLOTLY ESTILO MATLAB / ADS + MARCADORES M1/M2) ---
  function renderDataDisplay() {
    const d = state.simData;
    if (!d || typeof Plotly === "undefined") return;
    const pw = d.v0_lenses.piecewise;
    const sm = d.v0_lenses.smooth;
    const ln = d.v0_lenses.linear;
    const it = d.v0_lenses.itur;
    const v1 = d.v1;

    const m1t = parseFloat($("m1-t").value) || 1.3;
    const m2t = parseFloat($("m2-t").value) || 2.0;
    const activeSeries = state.lens === "smooth" ? sm : state.lens === "linear" ? ln : pw;
    const m1y = interpVal(activeSeries.t, activeSeries.M, m1t);
    const m2y = interpVal(activeSeries.t, activeSeries.M, m2t);
    $("marker-readout").textContent = `M1(${m1t.toFixed(2)}s)=${m1y.toFixed(3)} dB | M2(${m2t.toFixed(2)}s)=${m2y.toFixed(3)} dB | dt=${(m2t - m1t).toFixed(3)} s | dM=${(m2y - m1y).toFixed(3)} dB`;

    // 1. Grafica de Margen M(t)
    const tracesM = [];
    if (state.lens === "all" || state.lens === "piecewise") tracesM.push({ x: pw.t, y: pw.M, name: "v0 Por tramos", line: { color: PALETTE.primary, width: 2 } });
    if (state.lens === "all" || state.lens === "smooth") tracesM.push({ x: sm.t, y: sm.M, name: "v0 Suave (tanh)", line: { color: PALETTE.c1s, width: 1.6, dash: "dash" } });
    if (state.lens === "all" || state.lens === "linear") tracesM.push({ x: ln.t, y: ln.M, name: "v0 Lineal", line: { color: PALETTE.c2s, width: 1.4, dash: "dot" } });
    tracesM.push({ x: it.t, y: it.M, name: "ITU-R P.526-15", line: { color: PALETTE.c1n, width: 1.3, dash: "dashdot" } });
    tracesM.push({ x: [0, state.params.T], y: [0, 0], name: "Umbral 0 dB", line: { color: PALETTE.err, width: 1, dash: "dot" } });
    tracesM.push({
      x: [activeSeries.t_M_min, m1t, m2t], y: [activeSeries.M_min, m1y, m2y],
      text: ["M_min", "M1", "M2"], textposition: "top center",
      mode: "markers+text", name: "Marcadores",
      marker: { size: [8, 9, 9], symbol: ["diamond", "triangle-up", "triangle-down"], color: [PALETTE.err, PALETTE.secondary, PALETTE.accent] },
    });

    const shapesM = pw.guard_crossings.map(([tc]) => ({
      type: "line", x0: tc, x1: tc, y0: 0, y1: 1, yref: "paper",
      line: { color: "#94a3b8", width: 1, dash: "dash" },
    }));
    Plotly.react("plot-margin", tracesM, { ...plotLayoutBase(null, "Tiempo t [s]", "Margen M(t) [dB]"), shapes: shapesM }, plotConfig());

    // 2. Grafica de potencia u(t), x(t) y h(t)
    Plotly.react("plot-power", [
      { x: activeSeries.t, y: activeSeries.u, name: "u(t) entrada", line: { color: "#94a3b8", width: 1.3, dash: "dot" } },
      { x: activeSeries.t, y: activeSeries.x, name: "x(t) potencia filtrada", line: { color: PALETTE.secondary, width: 2 } },
      { x: activeSeries.t, y: activeSeries.h, name: "h(t) holgura [m]", yaxis: "y2", line: { color: PALETTE.c1s, width: 1.4 } },
    ], {
      ...plotLayoutBase(null, "Tiempo t [s]", "Potencia normalizada [u, x]"),
      yaxis2: { title: "h(t) [m]", overlaying: "y", side: "right", showgrid: false },
    }, plotConfig());

    // 3. Grafica APC v1 (p_k, M_k, e_k)
    const kShow = Math.min(80, v1.k.length);
    Plotly.react("plot-apc", [
      { x: v1.k.slice(0, kShow), y: v1.p_tx.slice(0, kShow), name: "p_k refuerzo [dB]", mode: "lines+markers", marker: { size: 4 }, line: { color: PALETTE.primary, width: 1.7 } },
      { x: v1.k.slice(0, kShow), y: v1.M_cycle.slice(0, kShow), name: "M_k margen [dB]", mode: "lines", line: { color: PALETTE.secondary, width: 1.7 } },
      { x: v1.k.slice(0, kShow), y: v1.error_cycle.slice(0, kShow), name: "e_k = mr - M_k", mode: "lines", line: { color: PALETTE.c2n, width: 1.3, dash: "dot" } },
      { x: [0, kShow - 1], y: [state.params.p_max, state.params.p_max], name: "p_max", line: { color: PALETTE.err, width: 1, dash: "dash" } },
    ], plotLayoutBase(null, "Ciclo discreto k", "Nivel [dB]"), plotConfig());

    // 4. Cobweb diagram
    const cw = d.cobweb;
    Plotly.react("plot-cobweb", [
      { x: cw.p_grid, y: cw.p_grid, name: "Identidad p_{k+1}=p_k", line: { color: "#94a3b8", width: 1.2, dash: "dash" } },
      { x: cw.p_grid, y: cw.F_grid, name: "Mapa F(p_k)", line: { color: PALETTE.primary, width: 2 } },
      { x: cw.cobweb_x, y: cw.cobweb_y, name: "Trayectoria telarana", line: { color: PALETTE.c2n, width: 1.4 } },
    ], plotLayoutBase(null, "p_k [dB]", "p_{k+1} [dB]"), plotConfig());
  }

  // --- COMPARADOR M5 ---
  async function runCompare(forceSame = false) {
    const selA = $("cmp-a"), selB = $("cmp-b");
    if (forceSame) selB.value = selA.value;
    const ma = selA.value || "v0", mb = selB.value || "lit-ITUR-P526";
    const res = await HorizonEngine.compare(ma, mb, state.params);

    const badge = $("cmp-badge");
    if (ma === mb) {
      badge.textContent = `Prueba A=B: max|diff| = ${res.max_abs_diff_dB.toExponential(2)} dB (${res.identity_check_pass ? "PASS < 1e-12" : "FAIL"})`;
      badge.className = "badge-pill " + (res.identity_check_pass ? "badge-ok" : "badge-err");
    } else {
      badge.textContent = `Delta M_min = ${res.delta_M_min_dB.toFixed(3)} dB | RMS diff = ${res.rms_diff_dB.toFixed(3)} dB`;
      badge.className = "badge-pill";
    }

    if (typeof Plotly !== "undefined") {
      Plotly.react("plot-cmp-overlay", [
        { x: res.t_common, y: res.M_a_common, name: `A: ${ma}`, line: { color: PALETTE.primary, width: 2 } },
        { x: res.t_common, y: res.M_b_common, name: `B: ${mb}`, line: { color: PALETTE.c1n, width: 1.8, dash: "dash" } },
        { x: [0, state.params.T], y: [0, 0], name: "0 dB", line: { color: PALETTE.err, width: 1, dash: "dot" } },
      ], plotLayoutBase(null, "Tiempo t [s]", "Margen M(t) [dB]"), plotConfig());

      Plotly.react("plot-cmp-diff", [
        { x: res.t_common, y: res.diff_M_dB, name: `M_${mb} - M_${ma}`, fill: "tozeroy", line: { color: PALETTE.secondary, width: 1.6 }, fillcolor: "rgba(0,128,115,0.12)" },
      ], plotLayoutBase(null, "Tiempo t [s]", "Diferencia Delta M(t) [dB]"), plotConfig());
    }

    $("tbl-cmp-summary").querySelector("tbody").innerHTML = [
      ["Identificador y version", `${res.model_a.id} (${res.model_a.semver || "--"})`, `${res.model_b.id} (${res.model_b.semver || "--"})`, ma === mb ? "Identicos" : "Contraste"],
      ["Margen minimo M_min [dB]", res.model_a.M_min.toFixed(4), res.model_b.M_min.toFixed(4), res.delta_M_min_dB.toFixed(4)],
      ["Fraccion bajo 0 dB [%]", res.model_a.outage_pct.toFixed(2), res.model_b.outage_pct.toFixed(2), res.delta_outage_pct.toFixed(2)],
      ["Decision operativa", res.model_a.decision, res.model_b.decision, "--"],
      ["Error maximo |M_B - M_A|", "--", "--", `${res.max_abs_diff_dB.toExponential(3)} dB`],
    ].map(([k, a, b, d]) => `<tr><td>${k}</td><td class="mono">${a}</td><td class="mono">${b}</td><td class="mono">${d}</td></tr>`).join("");
  }

  // --- DINAMICA NO LINEAL Y ATLAS ---
  async function runDynamics() {
    $("dyn-status").textContent = "Calculando barridos...";
    const adv = await HorizonEngine.advanced("all", state.params);
    state.advData = adv;
    $("dyn-status").textContent = `Actualizado (${adv.compute_ms || "--"} ms)`;
    if (typeof Plotly === "undefined") return;

    // 1. Continuacion ida/vuelta (A1/A2)
    if (adv.continuation) {
      const c = adv.continuation;
      Plotly.react("plot-continuation", [
        { x: c.b, y: c.pw_fwd, name: "No suave Ida", line: { color: PALETTE.primary, width: 2 } },
        { x: c.b.filter((_, i) => i % 3 === 0), y: c.pw_rev.filter((_, i) => i % 3 === 0), name: "No suave Vuelta", mode: "markers", marker: { size: 5, color: PALETTE.c1n } },
        { x: c.b_smooth, y: c.sm_fwd, name: "Suave (tanh)", line: { color: PALETTE.c1s, width: 1.5, dash: "dash" } },
        { x: [-1.15, 1.15], y: [0, 0], name: "0 dB", line: { color: PALETTE.err, width: 1, dash: "dot" } },
      ], plotLayoutBase(`Max histeresis v0 = ${c.max_hysteresis_pw_dB.toExponential(2)} dB`, "Holgura media b [m]", "Margen minimo [dB]"), plotConfig());
    }

    // 2. Mapa estroboscopico
    if (state.simData && state.simData.stroboscopic) {
      const st = state.simData.stroboscopic;
      Plotly.react("plot-strobo", [
        { x: st.x0, y: st.x0, name: "Identidad y=x", line: { color: "#94a3b8", dash: "dash" } },
        { x: st.x0, y: st.Fx0, name: "P(x_0) = x(T)", line: { color: PALETTE.primary, width: 2 } },
        { x: [st.x_star], y: [st.x_star], name: "Punto fijo x*", mode: "markers", marker: { size: 8, color: PALETTE.secondary } },
      ], plotLayoutBase(`Multiplicador rho = ${st.rho.toExponential(2)}`, "x_0", "P(x_0)"), plotConfig());
    }

    // 3. Bifurcacion Flip (A6) + Lyapunov
    if (adv.bifurcation) {
      const bf = adv.bifurcation;
      Plotly.react("plot-bifurcation", [
        { x: bf.ratio, y: bf.p_upper, name: "p_max cola [dB]", line: { color: PALETTE.c2s, width: 2 } },
        { x: bf.ratio, y: bf.p_lower, name: "p_min cola [dB]", line: { color: PALETTE.c2n, width: 2 } },
        { x: bf.ratio, y: bf.lyapunov, name: "Lyapunov", yaxis: "y2", line: { color: PALETTE.secondary, width: 1.3, dash: "dot" } },
        { x: [2.0, 2.0], y: [0, bf.p_max], name: "Flip K/Es = 2", line: { color: PALETTE.err, width: 1.3, dash: "dash" } },
      ], {
        ...plotLayoutBase(null, "Razon de ganancia K / Es", "Refuerzo p_k [dB]"),
        yaxis2: { title: "Lyapunov", overlaying: "y", side: "right", showgrid: false },
      }, plotConfig());
    }

    // 4. Codim-2 v1 (A8) + 3D surface M_min(b,a) + Codim-2 v0 (A4)
    if (adv.codim2) {
      const cm = adv.codim2;
      Plotly.react("plot-codim2-v1", [{
        type: "heatmap", x: cm.b, y: cm.ratio, z: cm.z_regime_v1,
        colorscale: [[0, "#b91c1c"], [0.25, "#d98a16"], [0.5, "#7c6bb0"], [0.75, "#008073"], [1, "#2a7db8"]],
        colorbar: { tickvals: [0, 1, 2, 3, 4], ticktext: ["Sat Caida", "Sat Borde", "Flip P2", "APC OK", "Libre"], len: 0.85 },
      }, {
        x: [state.params.b], y: [state.params.K / state.params.Es], mode: "markers", name: "Punto actual",
        marker: { size: 10, color: "#ffffff", line: { color: "#000000", width: 2 } },
      }], plotLayoutBase(null, "Holgura b [m]", "K / Es"), plotConfig());

      Plotly.react("plot-surface-3d", [{
        type: "surface", x: cm.b, y: cm.a, z: cm.z_Mmin_ba,
        colorscale: "Viridis", colorbar: { title: "M_min [dB]", len: 0.75 },
      }], {
        margin: { l: 10, r: 10, t: 25, b: 10 },
        paper_bgcolor: state.theme === "dark" ? "#181e27" : "#ffffff",
        scene: { xaxis: { title: "b [m]" }, yaxis: { title: "a [m]" }, zaxis: { title: "M_min [dB]" } },
      }, plotConfig());

      Plotly.react("plot-codim2-v0", [{
        type: "contour", x: cm.b, y: cm.a, z: cm.z_preq_ba,
        colorscale: "YlGnBu", contours: { coloring: "heatmap", showlabels: true },
        colorbar: { title: "p_req [dB]", len: 0.85 },
      }, {
        x: cm.a, y: cm.a, name: "b = a", line: { color: "#ffffff", dash: "dash", width: 1.5 },
      }, {
        x: cm.a.map((v) => -v), y: cm.a, name: "b = -a", line: { color: "#ffffff", dash: "dash", width: 1.5 },
      }], plotLayoutBase("Potencia requerida p_req(b,a) y fronteras b = +-a", "Holgura b [m]", "Amplitud a [m]"), plotConfig());
    }

    // Galeria de laminas originales A1-A9 (solo si estamos en HTTP)
    const gal = $("atlas-gallery");
    if (gal && !gal.dataset.loaded) {
      gal.dataset.loaded = "1";
      const items = [
        ["A1_suave.jpg", "A1 · Barrido suave (MATLAB)"],
        ["A2_no_suave.jpg", "A2 · Barrido no suave ida/vuelta"],
        ["A4_plano_2D.jpg", "A4 · Mapa de regimenes (b, a)"],
        ["A5_galeria.jpg", "A5 · Galeria Visible/Alterna/Sombra"],
        ["A6_v1_flip.svg", "A6 · Bifurcacion Flip v1"],
        ["A7_v1_saturacion.svg", "A7 · Colision con saturacion"],
        ["A8_v1_mapa_codim2.svg", "A8 · Mapa codimension 2 v1"],
        ["A9_v1_contraste_itur.svg", "A9 · Contraste v0/v1/ITU-R"],
      ];
      gal.innerHTML = items.map(([f, cap]) => `
        <div class="atlas-item">
          <img src="/atlas/${f}" alt="${cap}" onerror="this.style.display='none'" />
          <div class="cap">${cap}</div>
        </div>
      `).join("");
    }
  }

  // --- DESIGN ADVISOR ---
  async function runAdvisor() {
    const constraints = {
      M_min_req: $("adv-mmin").value,
      mr_target: $("adv-mr").value,
      p_max_avail: $("adv-pmax").value,
      max_osc_db: $("adv-osc").value,
      cost_per_m: $("adv-cost").value,
    };
    const res = await HorizonEngine.advisor(constraints, state.params);
    $("adv-notice").textContent = res.aviso_metodologico + (res.any_feasible ? "" : " ATENCION: No existe configuracion factible bajo estas restricciones.");
    $("tbl-advisor").querySelector("tbody").innerHTML = res.alternatives.map((a) => `
      <tr>
        <td><strong>${a.estrategia}</strong></td>
        <td class="mono">${a.factible ? "SI" : "NO"}</td>
        <td class="num">${a.b_m ?? "--"}</td>
        <td class="num">${a.delta_h_vs_actual_cm ?? "--"}</td>
        <td class="num">${a.p_boost_dB ?? "--"}</td>
        <td class="num">${a.M_min_dB ?? "--"}</td>
        <td class="mono">${a.costo_estimado}</td>
        <td>${a.nota}</td>
      </tr>
    `).join("");

    if (typeof Plotly !== "undefined" && res.pareto) {
      const fPts = res.pareto.filter((p) => p.feasible);
      const infPts = res.pareto.filter((p) => !p.feasible);
      Plotly.react("plot-pareto", [
        { x: fPts.map((p) => p.b_m), y: fPts.map((p) => p.p_req_dB), name: "Factible (<= p_max)", mode: "lines+markers", line: { color: PALETTE.secondary, width: 2 }, marker: { size: 5 } },
        { x: infPts.map((p) => p.b_m), y: infPts.map((p) => p.p_req_dB), name: "Infactible (> p_max)", mode: "lines+markers", line: { color: PALETTE.err, width: 1.5, dash: "dash" }, marker: { size: 4 } },
        { x: [-0.2, state.params.a], y: [Number(constraints.p_max_avail), Number(constraints.p_max_avail)], name: "Limite p_max", line: { color: PALETTE.c1n, dash: "dot" } },
      ], plotLayoutBase("Compromiso altura de mastil (b) vs refuerzo requerido (p_req)", "Holgura nominal b [m]", "Potencia requerida p_req [dB]"), plotConfig());
    }

    // Tornado sensitivity
    try {
      const sData = await HorizonEngine.advanced("sensitivity", state.params);
      if (sData.sensitivity && typeof Plotly !== "undefined") {
        const torn = sData.sensitivity.tornado;
        Plotly.react("plot-tornado", [{
          type: "bar", orientation: "h",
          y: torn.map((r) => r.param), x: torn.map((r) => r.span_dB),
          marker: { color: PALETTE.primary }, name: "Rango +-15 % [dB]",
        }], plotLayoutBase("Impacto de perturbacion +-15 % en M_steady_min", "Variacion |M_hi - M_lo| [dB]", "Parametro"), plotConfig());
      }
    } catch (_) {}
  }

  // --- VERIFICACION EN VIVO ---
  async function runVerifySuite() {
    $("verify-output").textContent = "Ejecutando 7 scripts de verificacion en Python...";
    try {
      const res = await HorizonEngine.apiGet("/api/verify");
      $("hdr-verify").textContent = `${res.passed}/${res.total} PASS`;
      $("hdr-verify").className = "badge-pill " + (res.all_pass ? "badge-ok" : "badge-err");
      $("verify-output").textContent = res.results.map((r) => `[${r.pass ? "PASS" : "FAIL"}] ${r.script}\n${r.output}`).join("\n\n");
      // Recargar metricas.json recien regenerado
      await loadP3Metadata();
    } catch (e) {
      $("verify-output").textContent = "Suite disponible con backend Python local (python p3_dashboard/backend/server.py). Error: " + e.message;
    }
  }

  // --- RELOJ FISICO SIMULADO ---
  function clockTick(ts) {
    if (!state.clock.running) return;
    if (state.clock.lastTs !== null) {
      const dtReal = Math.min((ts - state.clock.lastTs) / 1000.0, 0.1);
      state.clock.t = (state.clock.t + dtReal * state.clock.speed) % state.params.T;
      renderSchematicLive();
    }
    state.clock.lastTs = ts;
    state.clock.rafId = requestAnimationFrame(clockTick);
  }

  function toggleClock() {
    state.clock.running = !state.clock.running;
    $("clk-play").textContent = state.clock.running ? "Pausar" : "Reproducir";
    if (state.clock.running) {
      state.clock.lastTs = null;
      state.clock.rafId = requestAnimationFrame(clockTick);
    } else if (state.clock.rafId) {
      cancelAnimationFrame(state.clock.rafId);
    }
  }

  // --- NAVEGACION DE PESTANAS Y MODO SHARK TANK ---
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll(".doc-tab, .tree-node").forEach((el) => el.classList.toggle("active", el.dataset.tab === tabId));
    document.querySelectorAll(".tab-view").forEach((el) => el.classList.toggle("active", el.id === "view-" + tabId));
    if (tabId === "datadisplay") renderDataDisplay();
    if (tabId === "compare") runCompare();
    if (tabId === "dynamics") runDynamics();
    if (tabId === "advisor") runAdvisor();
    if (tabId === "metrics" && state.p3Data && state.p3Data.metricas) renderRadarM7(state.p3Data.metricas.radar_normalizado);
    if (tabId === "validation" && state.p3Data && state.p3Data.literatura) renderKuLeuvenPlot(state.p3Data.literatura.contraste_experimental_kuleuven);
    setTimeout(() => window.dispatchEvent(new Event("resize")), 40);
  }

  function applySharkScenario(idx) {
    state.sharkIdx = Math.max(0, Math.min(SHARK_SCENARIOS.length - 1, idx));
    const sc = SHARK_SCENARIOS[state.sharkIdx];
    Object.assign(state.params, sc.params);
    syncTuningInputs();
    $("shark-step-num").textContent = `ESCENARIO ${state.sharkIdx + 1}/${SHARK_SCENARIOS.length}`;
    $("shark-step-title").textContent = sc.title;
    $("shark-step-desc").textContent = sc.desc;
    switchTab(sc.tab);
    runSimulation().then(() => {
      if (sc.tab === "dynamics") runDynamics();
      if (sc.tab === "advisor") runAdvisor();
    });
  }

  function setSharkMode(enabled) {
    state.sharkMode = enabled;
    $("shark-bar").classList.toggle("visible", enabled);
    $("btn-mode-shark").classList.toggle("active", enabled);
    $("btn-mode-research").classList.toggle("active", !enabled);
    $("st-mode").textContent = enabled ? "Modo: Sustentacion (Shark Tank)" : "Modo: Investigador";
    if (enabled) applySharkScenario(0);
  }

  // --- EXPORTACION ---
  function downloadBlob(content, filename, mime) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    a.click();
  }

  function exportCSV() {
    if (!state.simData) return;
    const pw = state.simData.v0_lenses.piecewise;
    const rows = ["t_s,h_m,u_lin,x_lin,M_v0_dB"];
    for (let i = 0; i < pw.t.length; i++) {
      rows.push([pw.t[i], pw.h[i], pw.u[i], pw.x[i], pw.M[i]].map((v) => Number(v).toFixed(6)).join(","));
    }
    downloadBlob(rows.join("\n"), "HORIZON_M_t_export.csv", "text/csv;charset=utf-8");
  }

  function exportJSON() {
    downloadBlob(JSON.stringify({ params: state.params, simulation: state.simData }, null, 2), "HORIZON_experimento.json", "application/json");
  }

  // --- EVENTOS DE UI ---
  function wireEvents() {
    // Menus desplegables
    document.querySelectorAll(".menu-item").forEach((mi) => {
      mi.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = mi.classList.contains("open");
        document.querySelectorAll(".menu-item").forEach((x) => x.classList.remove("open"));
        if (!wasOpen) mi.classList.add("open");
      });
    });
    document.addEventListener("click", () => document.querySelectorAll(".menu-item").forEach((x) => x.classList.remove("open")));

    const actions = {
      "export-json": exportJSON,
      "export-csv": exportCSV,
      "download-bib": () => state.p3Data && downloadBlob(state.p3Data.bibtex || "", "referencia.bib", "text/plain"),
      "print-view": () => window.print(),
      "preset-v0-base": () => { Object.assign(state.params, DEFAULT_PARAMS); syncTuningInputs(); runSimulation(); },
      "preset-v1-stable": () => { Object.assign(state.params, { b: 0.20, K: 3.8, Es: 2.0, p_max: 12.0, mr: 3.0 }); syncTuningInputs(); runSimulation(); },
      "preset-v1-flip": () => { Object.assign(state.params, { b: 0.20, K: 4.2, Es: 2.0, p_max: 12.0, mr: 3.0 }); syncTuningInputs(); runSimulation(); },
      "preset-v1-sat": () => { Object.assign(state.params, { b: 0.0, K: 2.5, Es: 2.0, p_max: 5.0, mr: 3.0 }); syncTuningInputs(); runSimulation(); },
      "reset-params": () => { state.params = { ...DEFAULT_PARAMS }; syncTuningInputs(); runSimulation(); },
      "toggle-theme": () => {
        state.theme = state.theme === "light" ? "dark" : "light";
        document.body.classList.toggle("theme-dark", state.theme === "dark");
        $("btn-theme").textContent = state.theme === "dark" ? "Tema Claro" : "Tema Oscuro";
        renderSchematicLive(); renderDataDisplay();
      },
      "toggle-explorer": () => $("eda-workspace").classList.toggle("explorer-hidden"),
      "toggle-inspector": () => $("eda-workspace").classList.toggle("inspector-hidden"),
      "mode-research": () => setSharkMode(false),
      "mode-shark": () => setSharkMode(true),
      "run-sim": runSimulation,
      "clock-toggle": toggleClock,
      "clock-cycle": () => { state.clock.k += 1; renderSchematicLive(); },
      "run-verify": () => { switchTab("metrics"); runVerifySuite(); },
      "goto-datadisplay": () => switchTab("datadisplay"),
      "goto-compare": () => switchTab("compare"),
      "goto-dynamics": () => switchTab("dynamics"),
      "goto-validation": () => switchTab("validation"),
      "goto-advisor": () => switchTab("advisor"),
      "run-advisor": () => { switchTab("advisor"); runAdvisor(); },
      "goto-metrics": () => switchTab("metrics"),
      "goto-trl": () => switchTab("trl"),
    };

    document.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        document.querySelectorAll(".menu-item").forEach((x) => x.classList.remove("open"));
        const fn = actions[btn.dataset.action];
        if (fn) fn();
      });
    });

    // Tabs y tree
    document.querySelectorAll(".doc-tab, .tree-node").forEach((el) => el.addEventListener("click", () => switchTab(el.dataset.tab)));
    document.querySelectorAll(".right-tab").forEach((rt) => {
      rt.addEventListener("click", () => {
        document.querySelectorAll(".right-tab").forEach((x) => x.classList.remove("active"));
        document.querySelectorAll(".right-section").forEach((x) => x.classList.remove("active"));
        rt.classList.add("active");
        $("rtab-" + rt.dataset.rtab).classList.add("active");
      });
    });

    // Bloques Schematic
    document.querySelectorAll(".sch-block").forEach((bl) => {
      bl.addEventListener("click", () => {
        renderInspectorBlock(bl.dataset.block);
        document.querySelector('.right-tab[data-rtab="inspector"]').click();
      });
    });

    // Toolbar buttons
    $("btn-run-sim").addEventListener("click", runSimulation);
    $("btn-run-adv").addEventListener("click", () => { switchTab("dynamics"); runDynamics(); });
    $("btn-run-verify").addEventListener("click", actions["run-verify"]);
    $("btn-mode-research").addEventListener("click", () => setSharkMode(false));
    $("btn-mode-shark").addEventListener("click", () => setSharkMode(true));
    $("btn-theme").addEventListener("click", actions["toggle-theme"]);
    $("btn-export-csv").addEventListener("click", exportCSV);
    $("btn-export-json").addEventListener("click", exportJSON);
    $("sel-lens").addEventListener("change", (e) => { state.lens = e.target.value; renderDataDisplay(); });

    // Clock
    $("clk-play").addEventListener("click", toggleClock);
    $("clk-step").addEventListener("click", () => { state.clock.t = (state.clock.t + 0.05) % state.params.T; renderSchematicLive(); });
    $("clk-cycle").addEventListener("click", () => { state.clock.k += 1; renderSchematicLive(); });
    $("clk-reset").addEventListener("click", () => { state.clock.t = 0; state.clock.k = 0; renderSchematicLive(); });
    $("clk-speed").addEventListener("change", (e) => { state.clock.speed = parseFloat(e.target.value) || 1.0; });

    // Markers M1/M2
    $("m1-t").addEventListener("input", renderDataDisplay);
    $("m2-t").addEventListener("input", renderDataDisplay);

    // Compare M5
    $("btn-run-compare").addEventListener("click", () => runCompare(false));
    $("btn-test-ab").addEventListener("click", () => runCompare(true));

    // Dynamics, Advisor, Verify, BibTeX
    $("btn-recompute-dyn").addEventListener("click", runDynamics);
    $("btn-exec-advisor").addEventListener("click", runAdvisor);
    $("btn-m7-verify").addEventListener("click", runVerifySuite);
    $("btn-dl-bib").addEventListener("click", actions["download-bib"]);

    // Shark bar
    $("shark-prev").addEventListener("click", () => applySharkScenario(state.sharkIdx - 1));
    $("shark-next").addEventListener("click", () => applySharkScenario(state.sharkIdx + 1));
    $("shark-reset").addEventListener("click", () => applySharkScenario(0));
    $("shark-exit").addEventListener("click", () => setSharkMode(false));

    // Export plot / maximize
    document.querySelectorAll("[data-export-plot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof Plotly !== "undefined") {
          Plotly.downloadImage(btn.dataset.exportPlot, { format: btn.dataset.fmt, filename: btn.dataset.exportPlot });
        }
      });
    });
    document.querySelectorAll("[data-maximize]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const win = $(btn.dataset.maximize);
        win.classList.toggle("maximized");
        btn.textContent = win.classList.contains("maximized") ? "Rest" : "Max";
        setTimeout(() => window.dispatchEvent(new Event("resize")), 40);
      });
    });
  }

  // --- INICIALIZACION ---
  async function init() {
    buildTuningPanel();
    wireEvents();
    renderInspectorBlock("tx");
    $("btn-mode-research").classList.add("active");
    await loadP3Metadata();
    await runSimulation();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
