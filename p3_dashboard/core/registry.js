/* ============================================================================
 * HORIZON · M0 Registro Modular de Modelos (Frontend)
 * Espejo arquitectónico de `p1_modelo/registry.py`.
 * Para agregar v2.0.0 (lluvia ITU-R P.838 + PER) solo se añade `models/v2.js`
 * llamando a `window.HORIZON_REGISTRY.register({...})` sin tocar el Dashboard.
 * ========================================================================== */
(function (global) {
  "use strict";
  const _models = new Map();

  const HorizonRegistry = {
    register(spec) {
      if (!spec || !spec.id) {
        throw new Error("Todo modelo HORIZON debe declarar un `id` único.");
      }
      _models.set(spec.id, Object.freeze(spec));
      return spec;
    },
    get(id) {
      return _models.get(id) || null;
    },
    list() {
      return Array.from(_models.values());
    },
    ids() {
      return Array.from(_models.keys());
    },
    count() {
      return _models.size;
    }
  };

  global.HORIZON_REGISTRY = HorizonRegistry;
})(window);
