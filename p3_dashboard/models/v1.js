/* ============================================================================
 * HORIZON-Core v1.0.0 (26 GHz Fresnel + Control Adaptativo de Potencia APC)
 * Espejo exacto de `p1_modelo/models/v1.py`.
 * ========================================================================== */
(function (global) {
  "use strict";

  function simulate(p, nIter = 45, p0 = 0.5) {
    const v0Mod = global.HORIZON_REGISTRY.get("v0");
    const iturMod = global.HORIZON_REGISTRY.get("lit-ITUR-P526");
    const { mMin: mBase, blkPct } = v0Mod.analyticPeriodic(p);
    const f1 = iturMod.fresnelRadius(p.f ?? 26.0, p.d ?? 200.0);

    const kRatio = p.k ?? 1.2;
    const Es = 1.0;
    const K = kRatio * Es;
    const pMin = 0.0;
    const pMax = p.pMax ?? 8.0;
    const mr = p.mr ?? 3.0;
    const pReq = mr - mBase;

    const ps = [Math.min(Math.max(p0, pMin), pMax)];
    const ms = [mBase + ps[0]];
    for (let k = 0; k < nIter; k++) {
      const pk = ps[ps.length - 1];
      const ek = mr - (mBase + pk);
      let pn = pk + K * Math.tanh(ek / Es);
      pn = Math.min(Math.max(pn, pMin), pMax);
      ps.push(pn);
      ms.push(mBase + pn);
    }

    const tailP = ps.slice(-14);
    const tailM = ms.slice(-14);
    const ampOsc = Math.max(...tailP) - Math.min(...tailP);
    const mSteadyMin = Math.min(...tailM);
    const saturated = pReq > pMax + 1e-9;
    const flipActive = kRatio > 2.0 && !saturated && pReq > 0.0 && ampOsc > 1e-3;
    const deficitDb = Math.max(0.0, pReq - pMax);

    let regimeCode = "APC_OK";
    let regime = "RESCATADO POR APC";
    if (saturated && mSteadyMin < 0) {
      regimeCode = "SAT_DROP";
      regime = "SATURADO (Caída)";
    } else if (saturated) {
      regimeCode = "SAT_EDGE";
      regime = "SATURADO EN BORDE";
    } else if (flipActive) {
      regimeCode = "FLIP_P2";
      regime = "INESTABLE FLIP (P2)";
    } else if (mBase >= 0) {
      regimeCode = "FREE_OK";
      regime = "ESTABLE SIN REFUERZO";
    }

    return {
      ps,
      ms,
      mBase,
      mSteadyMin,
      pReq,
      deficitDb,
      ampOsc,
      f1,
      blkPct,
      saturated,
      flipActive,
      regimeCode,
      regime,
      multiplier: 1.0 - kRatio
    };
  }

  function sweepFlipDiagram(p, nPts = 90) {
    const pts = [];
    let seed = 0.5;
    for (let i = 0; i <= nPts; i++) {
      const kVal = 0.4 + (i * (3.0 - 0.4)) / nPts;
      const res = simulate({ ...p, k: kVal }, 180, seed);
      const tail = res.ps.slice(-6);
      seed = tail[tail.length - 1];
      const uniq = [];
      for (const v of tail) {
        if (!uniq.some((u) => Math.abs(u - v) < 0.02)) uniq.push(v);
      }
      pts.push({ k: kVal, vals: uniq });
    }
    return pts;
  }

  global.HORIZON_REGISTRY.register({
    id: "v1",
    semver: "1.0.0",
    nombre: "HORIZON-Core v1.0.0 (26 GHz Fresnel + APC)",
    rol: "Control adaptativo con Flip (K/Es = 2,0) y Borde p_max",
    ecuaciones:
      "p_{k+1} = sat_{[p_min, p_max]}( p_k + K * tanh((m_r - (M_v0 + p_k)) / E_s) )\n" +
      "Bifurcación Flip exacta: F'(0) = 1 - K/E_s = -1  =>  (K/E_s)_crit = 2,00\n" +
      "Colisión con borde no suave: p* = m_r - M_v0 > p_max",
    supuestos: [
      "Frecuencia portadora editable (base 26 GHz, lambda = 11,53 mm).",
      "Lazo discreto de control de potencia cada ciclo T = 4 s con saturación física.",
      "PER y lluvia tropical (ITU-R P.838) diseñados para enchufarse como `models/v2.js`."
    ],
    simulate,
    sweepFlipDiagram
  });
})(window);
