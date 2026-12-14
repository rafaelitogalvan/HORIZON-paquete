/* engine_client.js · Cliente de API Python HORIZON-Core con respaldo JS 1:1 para distribucion offline */
(function (global) {
  "use strict";

  const C_LIGHT = 299792458.0;

  function holgura(t, p) {
    return p.b + p.a * Math.cos((2.0 * Math.PI * t) / p.T);
  }

  function inputPiecewise(t, p) {
    const r = Math.pow(10.0, -p.DeltaL / 10.0);
    return holgura(t, p) < 0.0 ? r : 1.0;
  }

  function inputSmooth(t, p) {
    const r = Math.pow(10.0, -p.DeltaL / 10.0);
    const eps = Math.max(p.eps || 0.08, 1e-6);
    const h = holgura(t, p);
    return r + (1.0 - r) * 0.5 * (1.0 + Math.tanh(h / eps));
  }

  function inputLinear(t, p) {
    const r = Math.pow(10.0, -p.DeltaL / 10.0);
    const eps = Math.max(p.eps || 0.08, 1e-6);
    const h = holgura(t, p);
    const u = 0.5 * (1.0 + r) + (1.0 - r) * (h / (2.0 * eps));
    return Math.min(Math.max(u, r), 1.0);
  }

  function guardCrossings(p) {
    if (p.a <= 1e-15 || p.b >= p.a || p.b <= -p.a) return [];
    const theta = Math.acos(-p.b / p.a);
    const tEnter = (p.T * theta) / (2.0 * Math.PI);
    return [
      [tEnter, "entrada_bloqueo"],
      [p.T - tEnter, "salida_bloqueo"],
    ];
  }

  function analyticPeriodicV0(p) {
    const r = Math.pow(10.0, -p.DeltaL / 10.0);
    let xMin, blk;
    if (p.a <= 1e-15) {
      xMin = p.b >= 0 ? 1.0 : r;
      blk = p.b >= 0 ? 0.0 : 100.0;
    } else if (p.b >= p.a) {
      xMin = 1.0;
      blk = 0.0;
    } else if (p.b <= -p.a) {
      xMin = r;
      blk = 100.0;
    } else {
      const theta = Math.acos(-p.b / p.a);
      const tVis = (p.T * theta) / Math.PI;
      const tBlk = p.T - tVis;
      const ev = Math.exp(-tVis / p.tau);
      const eb = Math.exp(-tBlk / p.tau);
      const xMax = (1.0 - ev + r * ev * (1.0 - eb)) / (1.0 - ev * eb);
      xMin = r + (xMax - r) * eb;
      blk = (100.0 * tBlk) / p.T;
    }
    const Mmin = p.M0 + 10.0 * Math.log10(Math.max(xMin, 1e-15)) - (p.Aa || 0.0);
    return { xMin, Mmin, blk };
  }

  function analyticBCritV0(p, mThresh = 0.0) {
    if (p.a <= 1e-15) return 0.0;
    const mLo = analyticPeriodicV0({ ...p, b: -p.a }).Mmin;
    const mHi = analyticPeriodicV0({ ...p, b: p.a }).Mmin;
    if (mHi < mThresh) return NaN;
    if (mLo >= mThresh) return -p.a;
    let lo = -p.a, hi = p.a;
    for (let i = 0; i < 65; i++) {
      const mid = 0.5 * (lo + hi);
      if (analyticPeriodicV0({ ...p, b: mid }).Mmin < mThresh) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function advanceExp(ta, tb, xa, isBlk, r, tau) {
    const u = isBlk ? r : 1.0;
    return u + (xa - u) * Math.exp(-(tb - ta) / tau);
  }

  function stepExactPiecewise(t0, t1, x0, p) {
    const r = Math.pow(10.0, -p.DeltaL / 10.0);
    if (p.a <= 1e-15 || p.b >= p.a) return advanceExp(t0, t1, x0, p.b < 0.0, r, p.tau);
    if (p.b <= -p.a) return advanceExp(t0, t1, x0, true, r, p.tau);
    const theta = Math.acos(-p.b / p.a);
    const tEnterBase = (p.T * theta) / (2.0 * Math.PI);
    const tExitBase = p.T - tEnterBase;
    const kStart = Math.floor(t0 / p.T) - 1;
    const kEnd = Math.ceil(t1 / p.T) + 1;
    const evs = [];
    for (let k = kStart; k <= kEnd; k++) {
      const e1 = k * p.T + tEnterBase;
      const e2 = k * p.T + tExitBase;
      if (e1 > t0 && e1 < t1) evs.push(e1);
      if (e2 > t0 && e2 < t1) evs.push(e2);
    }
    evs.sort((a, b) => a - b);
    const pts = [t0, ...evs, t1];
    let x = x0;
    for (let i = 0; i < pts.length - 1; i++) {
      const tm = 0.5 * (pts[i] + pts[i + 1]);
      x = advanceExp(pts[i], pts[i + 1], x, holgura(tm, p) < 0.0, r, p.tau);
    }
    return x;
  }

  function rk4Step(uFn, t, x, dt, p) {
    const f = (tt, xx) => (uFn(tt, p) - xx) / p.tau;
    const k1 = f(t, x);
    const k2 = f(t + 0.5 * dt, x + 0.5 * dt * k1);
    const k3 = f(t + 0.5 * dt, x + 0.5 * dt * k2);
    const k4 = f(t + dt, x + dt * k3);
    return x + (dt / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4);
  }

  function simulateV0Local(p, nSteps = 320, nCycles = 3, lens = "piecewise", x0 = 1.0) {
    const dt = p.T / nSteps;
    const uFn = lens === "smooth" ? inputSmooth : lens === "linear" ? inputLinear : inputPiecewise;
    const stepFn = (ta, tb, xa) =>
      lens === "piecewise" ? stepExactPiecewise(ta, tb, xa, p) : rk4Step(uFn, ta, xa, tb - ta, p);

    let x = x0, t = 0.0;
    for (let i = 0; i < (nCycles - 1) * nSteps; i++) {
      x = stepFn(t, t + dt, x);
      t += dt;
    }

    const crossings = guardCrossings(p);
    let grid = [];
    for (let i = 0; i <= nSteps; i++) grid.push((p.T * i) / nSteps);
    if (lens === "piecewise") {
      crossings.forEach(([te]) => {
        if (te > 0 && te < p.T) grid.push(te);
      });
      grid = Array.from(new Set(grid)).sort((a, b) => a - b);
    }

    const ts = [], hs = [], us = [], xs = [], ms = [];
    for (let i = 0; i < grid.length; i++) {
      const tc = grid[i];
      ts.push(tc);
      hs.push(holgura(tc, p));
      us.push(uFn(tc, p));
      xs.push(x);
      ms.push(p.M0 + 10.0 * Math.log10(Math.max(x, 1e-15)) - (p.Aa || 0.0));
      if (i < grid.length - 1) x = stepFn(tc, grid[i + 1], x);
    }

    const an = analyticPeriodicV0(p);
    const bCrit = analyticBCritV0(p, 0.0);
    const rho = Math.exp(-p.T / p.tau);
    let idxMin = 0;
    for (let i = 1; i < ms.length; i++) if (ms[i] < ms[idxMin]) idxMin = i;
    const negIntervals = [];
    let inNeg = false, tStart = 0;
    for (let i = 0; i < ts.length; i++) {
      if (ms[i] < 0 && !inNeg) { inNeg = true; tStart = ts[i]; }
      else if (ms[i] >= 0 && inNeg) { inNeg = false; negIntervals.push([tStart, ts[i]]); }
    }
    if (inNeg) negIntervals.push([tStart, ts[ts.length - 1]]);
    const negDur = negIntervals.reduce((acc, [a, b]) => acc + (b - a), 0);
    let rec = 0;
    if (crossings.length && negIntervals.length) {
      const tExit = crossings[1][0];
      const lastEnd = negIntervals[negIntervals.length - 1][1];
      if (lastEnd > tExit) rec = lastEnd - tExit;
    }
    return {
      lens, t: ts, h: hs, u: us, x: xs, M: ms,
      M_min: ms[idxMin], t_M_min: ts[idxMin], M_max: Math.max(...ms),
      M_min_analytic: an.Mmin, x_min_analytic: an.xMin,
      b_crit: bCrit, height_saving_vs_a_cm: isNaN(bCrit) ? 0 : (p.a - bCrit) * 100,
      rho, blockage_pct: an.blk, blockage_duration_s: (p.T * an.blk) / 100,
      outage_pct: (100 * negDur) / p.T, outage_duration_s: negDur,
      neg_intervals: negIntervals, recovery_s: rec, guard_crossings: crossings,
      geom_regime: p.b >= p.a ? "VISIBLE" : p.b <= -p.a ? "SOMBRA" : "ALTERNA",
      decision: ms[idxMin] >= 0 ? "CONSERVAR MÁSTIL (filtro sostiene M >= 0 dB)" : "SUBIR MÁSTIL O ACTIVAR APC (v1)",
    };
  }

  function fresnelRadius(fGhz, dM) {
    const lam = C_LIGHT / (fGhz * 1e9);
    return Math.sqrt((lam * (dM / 2) * (dM / 2)) / dM);
  }

  function kedLossDb(hM, fGhz, dM) {
    const f1 = fresnelRadius(fGhz, dM);
    const v = (-Math.SQRT2 * hM) / f1;
    if (v <= -0.78) return 0.0;
    const val = Math.sqrt((v - 0.1) * (v - 0.1) + 1.0) + v - 0.1;
    return Math.max(0.0, 6.9 + 20.0 * Math.log10(val));
  }

  function simulateIturLocal(p, nSteps = 320) {
    const f1 = fresnelRadius(p.f_ghz, p.d_m);
    const c60 = 0.6 * f1;
    const ts = [], hs = [], losses = [], ms = [];
    for (let i = 0; i <= nSteps; i++) {
      const t = (p.T * i) / nSteps;
      const h = holgura(t, p);
      const L = kedLossDb(h, p.f_ghz, p.d_m);
      ts.push(t); hs.push(h); losses.push(L); ms.push(p.M0 - L - (p.Aa || 0));
    }
    const hMin = Math.min(...hs), mMin = Math.min(...ms);
    return {
      t: ts, h: hs, M: ms, loss_db: losses, F1_m: f1, clearance_60_m: c60,
      M_min: mMin, h_min: hMin,
      outage_pct: (100 * ms.filter((m) => m < 0).length) / ms.length,
      decision: hMin >= c60 ? "CONSERVAR MÁSTIL" : "SUBIR MÁSTIL (viola 0.6 F1)",
    };
  }

  function simulateV1Local(p, nIter = 200, p0 = 0.5) {
    const an = analyticPeriodicV0(p);
    const Mbase = an.Mmin;
    const f1 = fresnelRadius(p.f_ghz, p.d_m);
    const ratio = p.K / p.Es;
    const pReq = p.mr - Mbase;
    const pAppliedEq = Math.min(Math.max(pReq, p.p_min), p.p_max);
    const deficit = Math.max(0.0, pReq - p.p_max);
    const ks = [], ps = [Math.min(Math.max(p0, p.p_min), p.p_max)], ms = [Mbase + ps[0]], es = [p.mr - ms[0]];
    ks.push(0);
    for (let k = 1; k <= nIter; k++) {
      const pk = ps[ps.length - 1];
      const ek = p.mr - (Mbase + pk);
      const pn = Math.min(Math.max(pk + p.K * Math.tanh(ek / p.Es), p.p_min), p.p_max);
      ks.push(k); ps.push(pn); ms.push(Mbase + pn); es.push(p.mr - (Mbase + pn));
    }
    const tailP = ps.slice(-40), tailM = ms.slice(-40);
    const pTailMin = Math.min(...tailP), pTailMax = Math.max(...tailP);
    const ampOsc = pTailMax - pTailMin;
    const mSteadyMin = Math.min(...tailM);
    let period = 1;
    if (ampOsc > 1e-4) {
      let d2 = 0;
      for (let i = 2; i < tailP.length; i++) d2 = Math.max(d2, Math.abs(tailP[i] - tailP[i - 2]));
      period = d2 < 1e-3 ? 2 : 0;
    }
    let lyapSum = 0;
    tailP.forEach((pk) => {
      const ek = p.mr - (Mbase + pk);
      const raw = pk + p.K * Math.tanh(ek / p.Es);
      let d = 0;
      if (raw > p.p_min && raw < p.p_max) {
        const ch = Math.cosh(ek / p.Es);
        d = Math.abs(1 - (p.K / p.Es) / (ch * ch));
      }
      lyapSum += Math.log(Math.max(d, 1e-12));
    });
    const satUp = pReq > p.p_max + 1e-9;
    const satLo = pReq < p.p_min - 1e-9;
    const flip = !satUp && !satLo && ratio > 2.0 && ampOsc > 1e-4;
    const outage = mSteadyMin < 0;
    let regime, regimeCode;
    if (satUp && outage) { regime = "SATURADO CON CAÍDA (M < 0 dB)"; regimeCode = "SATURADO_CAIDA"; }
    else if (satUp) { regime = "INCUMPLIMIENTO DE MARGEN OBJETIVO (saturado en p_max, enlace activo M >= 0 dB)"; regimeCode = "SATURADO_BORDE"; }
    else if (flip && period === 2) { regime = "ÓRBITA PERÍODO 2 ESTABLE (flip activo K/Es > 2)"; regimeCode = "FLIP_P2"; }
    else if (flip) { regime = "INESTABLE FLIP (oscilación K/Es > 2)"; regimeCode = "FLIP_OSC"; }
    else if (Mbase >= p.mr) { regime = "ESTABLE SIN REFUERZO (conservar mástil)"; regimeCode = "ESTABLE_LIBRE"; }
    else { regime = "RESCATADO POR APC (punto fijo estable)"; regimeCode = "RESCATADO_APC"; }
    return {
      k: ks, p_tx: ps, M_cycle: ms, error_cycle: es, M_base_v0: Mbase,
      M_steady_min: mSteadyMin, M_final: ms[ms.length - 1], p_final: ps[ps.length - 1],
      p_tail_min: pTailMin, p_tail_max: pTailMax, p_req: pReq, p_applied_eq: pAppliedEq,
      deficit_target_db: deficit, outage, target_met: mSteadyMin >= p.mr - 1e-3,
      gain_ratio: ratio, multiplier_interior: 1 - ratio, period,
      lyapunov: lyapSum / tailP.length, amp_osc_db: ampOsc, F1_m: f1,
      blockage_pct: an.blk, saturated: satUp, flip_active: flip, regime, regime_code: regimeCode,
    };
  }

  function cobwebLocal(p, nSteps = 35, p0 = 0.5) {
    const Mbase = analyticPeriodicV0(p).Mmin;
    const grid = [], fGrid = [];
    for (let i = 0; i <= 100; i++) {
      const pk = p.p_min + ((p.p_max - p.p_min) * i) / 100;
      const ek = p.mr - (Mbase + pk);
      grid.push(pk);
      fGrid.push(Math.min(Math.max(pk + p.K * Math.tanh(ek / p.Es), p.p_min), p.p_max));
    }
    const cx = [p0], cy = [p0];
    let pk = Math.min(Math.max(p0, p.p_min), p.p_max);
    for (let i = 0; i < nSteps; i++) {
      const ek = p.mr - (Mbase + pk);
      const pn = Math.min(Math.max(pk + p.K * Math.tanh(ek / p.Es), p.p_min), p.p_max);
      cx.push(pk, pn); cy.push(pn, pn);
      pk = pn;
    }
    return { p_grid: grid, F_grid: fGrid, cobweb_x: cx, cobweb_y: cy, M_base_v0: Mbase };
  }

  function stroboscopicLocal(p) {
    const r = Math.pow(10, -p.DeltaL / 10);
    const x0s = [], fx0 = [];
    for (let i = 0; i <= 40; i++) {
      const x0 = r + ((1 - r) * i) / 40;
      x0s.push(x0);
      fx0.push(stepExactPiecewise(0, p.T, x0, p));
    }
    const rho = Math.exp(-p.T / p.tau);
    const f0 = stepExactPiecewise(0, p.T, 0, p);
    return { x0: x0s, Fx0: fx0, rho, F0: f0, x_star: f0 / (1 - rho) };
  }

  // Capa de comunicacion con fallback transparente
  const IS_HTTP = window.location.protocol.startsWith("http");

  async function apiGet(path, params) {
    if (!IS_HTTP) throw new Error("Modo offline file://");
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    const resp = await fetch(path + qs, { cache: "no-store" });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return await resp.json();
  }

  async function simulate(p) {
    try {
      return await apiGet("/api/simulate", p);
    } catch (_) {
      const t0 = performance.now();
      const pw = simulateV0Local(p, 320, 3, "piecewise");
      const sm = simulateV0Local(p, 320, 3, "smooth");
      const ln = simulateV0Local(p, 320, 3, "linear");
      const it = simulateIturLocal(p, 320);
      const v1 = simulateV1Local(p, 200, 0.5);
      return {
        params: p,
        v0_lenses: { piecewise: pw, smooth: sm, linear: ln, itur: it },
        v1,
        stroboscopic: stroboscopicLocal(p),
        cobweb: cobwebLocal(p, 35, 0.5),
        compute_ms: Number((performance.now() - t0).toFixed(3)),
        solver: "JS HORIZON-Core Portable (Paridad 1:1 offline)",
      };
    }
  }

  async function compare(modelA, modelB, p) {
    try {
      return await apiGet("/api/compare", { ...p, model_a: modelA, model_b: modelB });
    } catch (_) {
      const runOne = (id) => {
        if (id === "lit-ITUR-P526") return simulateIturLocal(p, 320);
        if (id === "v1") {
          const v1 = simulateV1Local(p, 200, 0.5);
          const v0 = simulateV0Local(p, 320, 3, "piecewise");
          const M = v0.M.map((m) => m + v1.p_final);
          return { t: v0.t, h: v0.h, M, M_min: Math.min(...M), outage_pct: (100 * M.filter((m) => m < 0).length) / M.length, decision: v1.regime };
        }
        return simulateV0Local(p, 320, 3, "piecewise");
      };
      const a = runOne(modelA), b = runOne(modelB);
      const diff = a.M.map((v, i) => (b.M[i] ?? b.M[b.M.length - 1]) - v);
      const maxAbs = Math.max(...diff.map(Math.abs));
      return {
        model_a: { id: modelA, ...a },
        model_b: { id: modelB, ...b },
        t_common: a.t, M_a_common: a.M, M_b_common: b.M, diff_M_dB: diff,
        max_abs_diff_dB: maxAbs,
        rms_diff_dB: Math.sqrt(diff.reduce((s, d) => s + d * d, 0) / diff.length),
        delta_M_min_dB: b.M_min - a.M_min,
        delta_outage_pct: b.outage_pct - a.outage_pct,
        identity_check_pass: modelA === modelB ? maxAbs < 1e-12 : null,
      };
    }
  }

  async function advanced(kind, p) {
    try {
      return await apiGet("/api/advanced", { ...p, kind });
    } catch (_) {
      const out = { params: p };
      if (kind === "all" || kind === "continuation") {
        const bs = [], pwF = [], pwR = [], pwO = [], bSm = [], smF = [], smR = [];
        for (let i = 0; i <= 60; i++) bs.push(-1.15 + (2.3 * i) / 60);
        let xf = 0.01;
        bs.forEach((bv) => { const r = simulateV0Local({ ...p, b: bv }, 100, 3, "piecewise", xf); pwF.push(r.M_min); pwO.push(r.outage_pct); xf = r.x[r.x.length - 1]; });
        let xr = 1.0;
        [...bs].reverse().forEach((bv) => { const r = simulateV0Local({ ...p, b: bv }, 100, 3, "piecewise", xr); pwR.push(r.M_min); xr = r.x[r.x.length - 1]; });
        pwR.reverse();
        bs.filter((_, i) => i % 2 === 0).forEach((bv) => { bSm.push(bv); const r = simulateV0Local({ ...p, b: bv }, 80, 3, "smooth"); smF.push(r.M_min); smR.push(r.M_min); });
        out.continuation = { b: bs, pw_fwd: pwF, pw_rev: pwR, pw_outage_pct: pwO, b_smooth: bSm, sm_fwd: smF, sm_rev: smR, max_hysteresis_pw_dB: Math.max(...pwF.map((v, i) => Math.abs(v - pwR[i]))), a: p.a, b_crit: analyticBCritV0(p, 0) };
      }
      if (kind === "all" || kind === "bifurcation") {
        const ratio = [], pU = [], pL = [], lyap = [];
        for (let i = 0; i <= 56; i++) {
          const r = 0.4 + (2.8 * i) / 56;
          const res = simulateV1Local({ ...p, K: r * p.Es }, 150, 0.5);
          ratio.push(r); pU.push(res.p_tail_max); pL.push(res.p_tail_min); lyap.push(res.lyapunov);
        }
        out.bifurcation = { ratio, p_upper: pU, p_lower: pL, lyapunov: lyap, flip_crit: 2.0, p_max: p.p_max };
      }
      if (kind === "all" || kind === "codim2") {
        const bs = [], avs = [], rats = [], zM = [], zR0 = [], zP = [], zV1 = [];
        for (let i = 0; i < 25; i++) bs.push(-1.0 + (2.0 * i) / 24);
        for (let j = 0; j < 19; j++) { avs.push(0.05 + (0.85 * j) / 18); rats.push(0.5 + (2.5 * j) / 18); }
        avs.forEach((av) => {
          const rm = [], rr = [], rp = [];
          bs.forEach((bv) => {
            const m = analyticPeriodicV0({ ...p, b: bv, a: av }).Mmin;
            rm.push(Number(m.toFixed(3))); rr.push(bv >= av ? 2 : bv <= -av ? 0 : 1); rp.push(Number(Math.max(0, p.mr - m).toFixed(3)));
          });
          zM.push(rm); zR0.push(rr); zP.push(rp);
        });
        const cmap = { SATURADO_CAIDA: 0, SATURADO_BORDE: 1, FLIP_P2: 2, FLIP_OSC: 2, RESCATADO_APC: 3, ESTABLE_LIBRE: 4 };
        rats.forEach((rv) => {
          const row = [];
          bs.forEach((bv) => row.push(cmap[simulateV1Local({ ...p, b: bv, K: rv * p.Es }, 70, 0.5).regime_code] ?? 3));
          zV1.push(row);
        });
        out.codim2 = { b: bs, a: avs, ratio: rats, z_Mmin_ba: zM, z_regime_ba: zR0, z_preq_ba: zP, z_regime_v1: zV1, p_max: p.p_max };
      }
      return out;
    }
  }

  async function advisor(constraints, p) {
    try {
      return await apiGet("/api/advisor", { ...p, ...constraints });
    } catch (_) {
      const mReq = Number(constraints.M_min_req ?? 0);
      const mrT = Number(constraints.mr_target ?? 3);
      const pAvail = Number(constraints.p_max_avail ?? 8);
      const v0 = simulateV0Local(p, 240, 3, "piecewise");
      const bCritMr = analyticBCritV0(p, mrT);
      const apc = simulateV1Local({ ...p, mr: mrT, K: 2.8, Es: 2.0, p_max: pAvail }, 160, 0.5);
      const pareto = [];
      for (let i = 0; i <= 30; i++) {
        const bv = -0.2 + ((p.a + 0.2) * i) / 30;
        const m0 = analyticPeriodicV0({ ...p, b: bv }).Mmin;
        const preq = Math.max(0, mrT - m0);
        pareto.push({ b_m: Number(bv.toFixed(4)), p_req_dB: Number(preq.toFixed(3)), feasible: preq <= pAvail });
      }
      return {
        any_feasible: v0.M_min >= mReq || !isNaN(bCritMr) || apc.M_steady_min >= mReq,
        aviso_metodologico: "Decisiones condicionadas al modelo HORIZON y sus supuestos.",
        alternatives: [
          { id: "conservar_v0", estrategia: "Conservar geometria (solo filtro v0)", factible: v0.M_min >= mReq, b_m: p.b, delta_h_vs_actual_cm: 0, p_boost_dB: 0, K_Es: 0, M_min_dB: Number(v0.M_min.toFixed(3)), osc_dB: 0, costo_estimado: "No declarado", nota: v0.decision },
          { id: "modificar_altura", estrategia: "Modificar altura (solo filtro v0)", factible: !isNaN(bCritMr), b_m: Number(Math.max(p.b, bCritMr).toFixed(4)), delta_h_vs_actual_cm: Number(((Math.max(p.b, bCritMr) - p.b) * 100).toFixed(1)), p_boost_dB: 0, K_Es: 0, M_min_dB: mrT, osc_dB: 0, costo_estimado: "No declarado", nota: "Ajuste de altura sobre b actual" },
          { id: "ajustar_apc", estrategia: "Conservar geometria + APC (K/Es = 1.40)", factible: apc.M_steady_min >= mReq && !apc.flip_active, b_m: p.b, delta_h_vs_actual_cm: 0, p_boost_dB: Number(apc.p_final.toFixed(2)), K_Es: 1.4, M_min_dB: Number(apc.M_steady_min.toFixed(3)), osc_dB: Number(apc.amp_osc_db.toFixed(4)), costo_estimado: "No declarado", nota: apc.regime },
        ],
        pareto,
      };
    }
  }

  global.HorizonEngine = {
    IS_HTTP,
    apiGet,
    simulate,
    compare,
    advanced,
    advisor,
    holgura,
    fresnelRadius,
    kedLossDb,
  };
})(window);
