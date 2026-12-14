/* ============================================================================
 * HORIZON · Modelo de Literatura: ITU-R P.526-15 (Difracción Filo de Cuchillo)
 * Espejo exacto de `p1_modelo/models/lit_itur_p526.py`.
 * ========================================================================== */
(function (global) {
  "use strict";
  const C_LIGHT = 299792458.0;

  function fresnelRadius(fGhz, dM) {
    const lam = C_LIGHT / (fGhz * 1e9);
    const d1 = dM / 2.0;
    const d2 = dM / 2.0;
    return Math.sqrt((lam * d1 * d2) / (d1 + d2));
  }

  function kedLossDb(hM, fGhz, dM) {
    const f1 = fresnelRadius(fGhz, dM);
    const v = (-Math.SQRT2 * hM) / f1;
    if (v <= -0.78) return 0.0;
    const val = Math.sqrt((v - 0.1) ** 2 + 1.0) + v - 0.1;
    return Math.max(0.0, 6.9 + 20.0 * Math.log10(val));
  }

  function simulate(p) {
    const fGhz = p.f ?? 26.0;
    const dM = p.d ?? 200.0;
    const b = p.b ?? 0.439;
    const a = p.a ?? 0.60;
    const M0 = p.M0 ?? 15.0;
    const f1 = fresnelRadius(fGhz, dM);
    const req60 = 0.6 * f1;
    const hMin = b - a;
    const lossWorst = kedLossDb(hMin, fGhz, dM);
    const mMin = M0 - lossWorst;
    const ok = hMin >= req60;
    return {
      f1,
      req60,
      hMin,
      lossWorst,
      mMin,
      ok,
      decision: ok ? "CONSERVAR MÁSTIL" : "SUBIR MÁSTIL"
    };
  }

  global.HORIZON_REGISTRY.register({
    id: "lit-ITUR-P526",
    semver: "P.526-15",
    nombre: "ITU-R P.526-15 (Difracción estática Fresnel)",
    rol: "Referencia externa clásica",
    ecuaciones:
      "F1 = sqrt(lambda * d1 * d2 / (d1 + d2))\n" +
      "v  = -sqrt(2) * h / F1\n" +
      "J(v) = 6,9 + 20 * log10(sqrt((v - 0,1)^2 + 1) + v - 0,1)  [dB]\n" +
      "Criterio clásico: exige despeje h_min >= 0,6 * F1 en el peor instante.",
    supuestos: [
      "Obstáculo idealizado como filo de cuchillo delgado único.",
      "Evaluación instantánea estática sin memoria temporal del receptor.",
      "Sin control adaptativo de potencia (APC)."
    ],
    fresnelRadius,
    kedLossDb,
    simulate
  });
})(window);
