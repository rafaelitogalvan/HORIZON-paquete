/* ============================================================================
 * HORIZON-Core v0.1.0 (Modelo Semilla · Filtro Receptor + Guarda h(t) = 0)
 * Espejo exacto de `p1_modelo/models/v0.py`.
 * ========================================================================== */
(function (global) {
  "use strict";

  function analyticPeriodic(p) {
    const b = p.b ?? 0.439;
    const a = p.a ?? 0.60;
    const T = p.T ?? 4.0;
    const tau = p.tau ?? 0.25;
    const DeltaL = p.DeltaL ?? 20.0;
    const M0 = p.M0 ?? 15.0;
    const r = Math.pow(10, -DeltaL / 10);
    let xMin = 1.0;
    let blkPct = 0.0;
    if (b >= a) {
      xMin = 1.0;
      blkPct = 0.0;
    } else if (b <= -a) {
      xMin = r;
      blkPct = 100.0;
    } else {
      const theta = Math.acos(-b / a);
      const tVis = (T * theta) / Math.PI;
      const tBlk = T - tVis;
      const ev = Math.exp(-tVis / tau);
      const eb = Math.exp(-tBlk / tau);
      const xMax = (1 - ev + r * ev * (1 - eb)) / (1 - ev * eb);
      xMin = r + (xMax - r) * eb;
      blkPct = (100.0 * tBlk) / T;
    }
    const mMin = M0 + 10.0 * Math.log10(Math.max(xMin, 1e-15));
    return { xMin, mMin, blkPct };
  }

  function simulateSeries(p, nSteps = 240) {
    const b = p.b ?? 0.439;
    const a = p.a ?? 0.60;
    const T = p.T ?? 4.0;
    const tau = p.tau ?? 0.25;
    const DeltaL = p.DeltaL ?? 20.0;
    const M0 = p.M0 ?? 15.0;
    const r = Math.pow(10, -DeltaL / 10);
    const dt = T / nSteps;
    const hFn = (t) => b + a * Math.cos((2 * Math.PI * t) / T);
    const adv = (ta, tb, xa, isBlk) => {
      const u = isBlk ? r : 1.0;
      return u + (xa - u) * Math.exp(-(tb - ta) / tau);
    };
    const stepExact = (t0, t1, x0) => {
      const h0 = hFn(t0);
      const h1 = hFn(t1);
      if ((h0 >= 0 && h1 >= 0) || (h0 < 0 && h1 < 0)) {
        return { x: adv(t0, t1, x0, h0 < 0), ev: null };
      }
      let lo = t0, hi = t1, hlo = h0;
      for (let i = 0; i < 32; i++) {
        const mid = 0.5 * (lo + hi);
        const hm = hFn(mid);
        if ((hlo < 0) === (hm < 0)) { lo = mid; hlo = hm; } else { hi = mid; }
      }
      const tev = 0.5 * (lo + hi);
      const xEv = adv(t0, tev, x0, h0 < 0);
      return { x: adv(tev, t1, xEv, h1 < 0), ev: tev };
    };

    let x = 1.0;
    let t = 0.0;
    for (let i = 0; i < 2 * nSteps; i++) {
      x = stepExact(t, t + dt, x).x;
      t += dt;
    }

    const ts = [], hs = [], ms = [], events = [];
    t = 0.0;
    for (let i = 0; i <= nSteps; i++) {
      ts.push(t);
      hs.push(hFn(t));
      ms.push(M0 + 10.0 * Math.log10(Math.max(x, 1e-15)));
      if (i < nSteps) {
        const res = stepExact(t, t + dt, x);
        if (res.ev !== null) events.push(res.ev);
        x = res.x;
        t += dt;
      }
    }
    const an = analyticPeriodic(p);
    return { ts, hs, ms, events, mMin: an.mMin, blkPct: an.blkPct };
  }

  global.HORIZON_REGISTRY.register({
    id: "v0",
    semver: "0.1.0",
    nombre: "HORIZON-Core v0.1.0 (Modelo Semilla)",
    rol: "Filtro receptor no suave (guarda h(t) = 0)",
    ecuaciones:
      "tau * dx/dt = u(h(t)) - x,   h(t) = b + a*cos(2*pi*t/T)\n" +
      "u = 1 si h >= 0 (LoS),   u = 10^(-DeltaL/10) si h < 0 (bloqueo)\n" +
      "M(t) = M0 + 10*log10(x(t))   [dB]\n" +
      "Resultado clave: b_contacto = 0,60 m vs b_servicio = 0,439 m (16,1 cm ahorrados).",
    supuestos: [
      "Filtro pasabajas de primer orden en potencia lineal (tau = 0,25 s).",
      "Integración exacta por eventos sobre la guarda h(t) = 0.",
      "Lineal por modos: separa fronteras pero no bifurca en lazo abierto."
    ],
    analyticPeriodic,
    simulate: simulateSeries
  });
})(window);
