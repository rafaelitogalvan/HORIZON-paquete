import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = process.env.HORIZON_URL || 'http://127.0.0.1:8765';
const BASE_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388\\scratch\\redesign_v3';

const MODE = process.argv.includes('--after') ? 'after' : 'before';
const OUT_DIR = path.join(BASE_DIR, MODE === 'before' ? 'before_v25' : 'after_v30');
const COMPARE_DIR = path.join(BASE_DIR, 'compare_side_by_side');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(COMPARE_DIR, { recursive: true });

const PAGES = [
  { idx: '01', path: '/radioenlace-3d', name: 'radioenlace_3d', title: 'Radioenlace 3D' },
  { idx: '02', path: '/perfil-2d', name: 'perfil_2d', title: 'Perfil longitudinal 2D' },
  { idx: '03', path: '/arquitectura', name: 'arquitectura', title: 'Arquitectura funcional' },
  { idx: '04', path: '/respuesta-temporal', name: 'respuesta_temporal', title: 'Respuesta temporal' },
  { idx: '05', path: '/comparacion', name: 'comparacion', title: 'Comparación de modelos' },
  { idx: '06', path: '/contraste-26ghz', name: 'contraste_26ghz', title: 'Contraste 26 GHz' },
  { idx: '07', path: '/apc', name: 'apc', title: 'Controlador APC' },
  { idx: '08', path: '/estabilidad', name: 'estabilidad', title: 'Equilibrios y estabilidad' },
  { idx: '09', path: '/planos-fase', name: 'planos_fase', title: 'Planos de fase y mapas' },
  { idx: '10', path: '/bifurcaciones', name: 'bifurcaciones', title: 'Bifurcaciones' },
  { idx: '11', path: '/atlas', name: 'atlas', title: 'Atlas de regímenes' },
  { idx: '12', path: '/superficies-3d', name: 'superficies_3d', title: 'Superficies paramétricas 3D' },
  { idx: '13', path: '/optimizacion', name: 'optimizacion', title: 'Optimización y Pareto' },
  { idx: '14', path: '/laboratorio', name: 'laboratorio', title: 'Laboratorio experimental' },
  { idx: '15', path: '/sensibilidad-mc', name: 'sensibilidad_mc', title: 'Sensibilidad y Monte Carlo' },
  { idx: '16', path: '/experimentos', name: 'experimentos', title: 'Experimentos guardados' },
  { idx: '17', path: '/multipanel', name: 'multipanel', title: 'Estación multipanel' },
];

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    for (const pg of PAGES) {
      await page.goto(`${BASE_URL}${pg.path}`, { waitUntil: 'networkidle', timeout: 30000 });
      if (pg.path === '/radioenlace-3d' || pg.path === '/multipanel') {
        await page.waitForSelector('canvas', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1200);
      } else {
        await page.waitForTimeout(950);
      }
      const outPath = path.join(OUT_DIR, `${pg.idx}_${pg.name}.png`);
      await page.screenshot({ path: outPath });
      console.log(`[${MODE.toUpperCase()}] ${pg.idx}_${pg.name}.png captured`);
    }

    if (MODE === 'after') {
      // Componer comparativas lado a lado (v2.5.0 vs v3.0.0) usando página HTML local
      const compPage = await context.newPage();
      await compPage.setViewportSize({ width: 1640, height: 520 });
      for (const pg of PAGES) {
        const beforeFile = path.join(BASE_DIR, 'before_v25', `${pg.idx}_${pg.name}.png`);
        const afterFile = path.join(BASE_DIR, 'after_v30', `${pg.idx}_${pg.name}.png`);
        if (!fs.existsSync(beforeFile) || !fs.existsSync(afterFile)) continue;
        const b64Before = fs.readFileSync(beforeFile).toString('base64');
        const b64After = fs.readFileSync(afterFile).toString('base64');
        await compPage.setContent(`
          <!doctype html>
          <html><body style="margin:0;background:#0f172a;font-family:Segoe UI,Inter,sans-serif;color:#f8fafc;padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:14px;font-weight:600;">
              <span>${pg.idx} · ${pg.title} (${pg.path})</span>
              <span style="font-size:12px;color:#94a3b8;">Resolución estándar 1366×768 (ventana normal)</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div style="background:#1e293b;border:1px solid #334155;border-radius:6px;overflow:hidden;">
                <div style="padding:5px 10px;font-size:12px;font-weight:700;background:#334155;color:#cbd5e1;">ANTES · HORIZON v2.5.0</div>
                <img src="data:image/png;base64,${b64Before}" style="width:100%;display:block;" />
              </div>
              <div style="background:#1e293b;border:1px solid #0284c7;border-radius:6px;overflow:hidden;">
                <div style="padding:5px 10px;font-size:12px;font-weight:700;background:#0d2b45;color:#38bdf8;">DESPUÉS · HORIZON v3.0.0 (Rediseño Integral)</div>
                <img src="data:image/png;base64,${b64After}" style="width:100%;display:block;" />
              </div>
            </div>
          </body></html>
        `);
        await compPage.waitForTimeout(120);
        await compPage.screenshot({ path: path.join(COMPARE_DIR, `compare_${pg.idx}_${pg.name}.png`), fullPage: true });
      }
      console.log('SIDE-BY-SIDE COMPARISONS GENERATED:', COMPARE_DIR);
    }

    if (consoleErrors.length || pageErrors.length) {
      console.error('ERRORS:', { consoleErrors, pageErrors });
      if (MODE === 'after') process.exit(1);
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
