import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.HORIZON_URL || 'http://127.0.0.1:8765';
const MODE = process.argv.includes('--final') ? 'final' : 'baseline';
const ROOT_ART = path.resolve('../../artifacts/visual-redesign');
const OUT_DIR = path.join(ROOT_ART, MODE);
const COMP_DIR = path.join(ROOT_ART, 'comparisons');
const REP_DIR = path.join(ROOT_ART, 'reports');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(COMP_DIR, { recursive: true });
fs.mkdirSync(REP_DIR, { recursive: true });

const VIEWS = [
  { id: '01-radioenlace-3d', path: '/radioenlace-3d', wait3d: true },
  { id: '02-perfil-2d', path: '/perfil-2d', waitPlot: true },
  { id: '03-arquitectura', path: '/arquitectura', waitFlow: true },
  { id: '04-respuesta-temporal', path: '/respuesta-temporal', waitPlot: true },
  { id: '05-comparacion', path: '/comparacion', waitPlot: true },
  { id: '06-contraste-26ghz', path: '/contraste-26ghz', waitPlot: true },
  { id: '07-apc', path: '/apc', waitPlot: true },
  { id: '08-estabilidad', path: '/estabilidad', waitPlot: true },
  { id: '09-planos-fase', path: '/planos-fase', waitPlot: true },
  { id: '10-bifurcaciones', path: '/bifurcaciones', waitPlot: true, slow: true },
  { id: '11-atlas', path: '/atlas', waitPlot: true, slow: true },
  { id: '12-superficies-3d', path: '/superficies-3d', waitPlot: true, slow: true },
  { id: '13-optimizacion', path: '/optimizacion', waitPlot: true },
  { id: '14-laboratorio', path: '/laboratorio', waitPlot: true },
  { id: '15-sensibilidad-mc', path: '/sensibilidad-mc', waitPlot: true, slow: true },
  { id: '16-experimentos', path: '/experimentos', waitPlot: false },
  { id: '17-multipanel', path: '/multipanel', wait3d: true, waitPlot: true },
];

async function waitUntilReady(page, view) {
  const maxMs = view.slow ? 24000 : 12000;
  if (view.wait3d) {
    await page.waitForSelector('canvas', { timeout: 15000 }).catch(() => {});
  }
  if (view.waitFlow) {
    await page.waitForSelector('.react-flow__node', { timeout: 10000 }).catch(() => {});
  }
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const ready = await page.evaluate((needPlot) => {
      const txt = document.body.innerText || '';
      const busy = /Calculando|Cargando mapa|Simulando Monte Carlo|Esperando corte/i.test(txt);
      if (busy) return false;
      if (needPlot) {
        const plots = Array.from(document.querySelectorAll('.js-plotly-plot'));
        if (plots.length === 0) return false;
        const hasData = plots.every((p) => Array.isArray(p.data) && p.data.length > 0);
        if (!hasData) return false;
      }
      return true;
    }, Boolean(view.waitPlot));
    if (ready) break;
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(view.wait3d ? 1600 : 700);
}

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
const page = await context.newPage();

const report = [];
for (const v of VIEWS) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedReqs = [];
  const onConsole = (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); };
  const onPageErr = (err) => pageErrors.push(String(err));
  const onReqFail = (req) => failedReqs.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || 'failed'})`);

  page.on('console', onConsole);
  page.on('pageerror', onPageErr);
  page.on('requestfailed', onReqFail);

  await page.goto(`${BASE_URL}${v.path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitUntilReady(page, v);

  const metrics = await page.evaluate(() => {
    const scrollX = document.documentElement.scrollWidth - window.innerWidth;
    const plots = Array.from(document.querySelectorAll('.js-plotly-plot')).map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), traces: Array.isArray(el.data) ? el.data.length : 0 };
    });
    const canvases = Array.from(document.querySelectorAll('canvas')).map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    const hasCalc = /Calculando/i.test(document.body.innerText || '');
    return { scrollX, plots, canvases, hasCalc };
  });

  const outPath = path.join(OUT_DIR, `${v.id}.png`);
  await page.screenshot({ path: outPath, fullPage: false });

  page.off('console', onConsole);
  page.off('pageerror', onPageErr);
  page.off('requestfailed', onReqFail);

  const row = {
    id: v.id,
    path: v.path,
    scrollX: metrics.scrollX,
    plots: metrics.plots.length,
    minPlotH: metrics.plots.length ? Math.min(...metrics.plots.map((p) => p.h)) : null,
    totalTraces: metrics.plots.reduce((a, p) => a + p.traces, 0),
    canvases: metrics.canvases.length,
    hasCalc: metrics.hasCalc,
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    failedReqs: failedReqs.length,
  };
  report.push(row);
  console.log(`${v.id}: scrollX=${row.scrollX} plots=${row.plots}(traces=${row.totalTraces},minH=${row.minPlotH}) canvases=${row.canvases} calc=${row.hasCalc} errs=${row.consoleErrors}/${row.pageErrors}/${row.failedReqs}`);
}

const extras = [];
const responsive = [];
const interactions = [];

if (MODE === 'final') {
  // Extra 1: Radioenlace 3D — Tx focus, Rx focus, Transversal, Blocked state (t=2.0s)
  await page.goto(`${BASE_URL}/radioenlace-3d`, { waitUntil: 'domcontentloaded' });
  await waitUntilReady(page, { wait3d: true });

  await page.getByRole('button', { name: 'Tx', exact: true }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'extra-01-tx-focus.png') });
  interactions.push({ action: 'Radioenlace 3D -> Cámara Tx', ok: true });

  await page.getByRole('button', { name: 'Rx', exact: true }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'extra-02-rx-focus.png') });
  interactions.push({ action: 'Radioenlace 3D -> Cámara Rx', ok: true });

  await page.getByRole('button', { name: 'Transv.', exact: true }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT_DIR, 'extra-03-transversal.png') });
  interactions.push({ action: 'Radioenlace 3D -> Cámara Transversal', ok: true });

  await page.getByRole('button', { name: 'General', exact: true }).click();
  await page.waitForTimeout(500);
  // Set timeline slider to t=2.0s (blocked state)
  const slider = page.locator('.hz-timeline-slider');
  if (await slider.count()) {
    await slider.fill('2');
    await slider.dispatchEvent('input');
    await slider.dispatchEvent('change');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-04-blocked-state.png') });
    interactions.push({ action: 'Radioenlace 3D -> Estado bloqueado t=2.0s', ok: true });
  }

  // Extra 2: Experimentos — Save current run & capture populated state
  await page.goto(`${BASE_URL}/experimentos`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const saveBtn = page.getByRole('button', { name: /Guardar corrida actual/i }).first();
  if (await saveBtn.isEnabled()) {
    await saveBtn.click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT_DIR, 'extra-05-experimentos-saved.png') });
    interactions.push({ action: 'Experimentos -> Guardar corrida en IndexedDB y graficar', ok: true });
  }

  // Extra 3: Arquitectura — click APC block inspector
  await page.goto(`${BASE_URL}/arquitectura`, { waitUntil: 'domcontentloaded' });
  await waitUntilReady(page, { waitFlow: true });
  await page.getByRole('button', { name: 'APC', exact: true }).click();
  await page.waitForTimeout(500);
  const hasApcEq = await page.evaluate(() => /Controlador adaptativo/i.test(document.body.innerText));
  interactions.push({ action: 'Arquitectura -> Inspector bloque APC', ok: hasApcEq });

  // Responsive verification across 5 viewports
  const viewports = [
    { w: 1100, h: 700 },
    { w: 1366, h: 768 },
    { w: 1440, h: 900 },
    { w: 1920, h: 1080 },
    { w: 2560, h: 1440 },
  ];
  const respRoutes = ['/radioenlace-3d', '/arquitectura', '/atlas', '/experimentos', '/multipanel'];
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    for (const r of respRoutes) {
      await page.goto(`${BASE_URL}${r}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(r === '/radioenlace-3d' || r === '/multipanel' ? 1200 : 700);
      const sx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      responsive.push({ viewport: `${vp.w}x${vp.h}`, route: r, scrollX: sx, ok: sx <= 1 });
    }
  }

  // Generate 17 side-by-side comparison PNGs
  const compPage = await browser.newPage({ viewport: { width: 2760, height: 830 } });
  for (const v of VIEWS) {
    const baseFile = path.join(ROOT_ART, 'baseline', `${v.id}.png`);
    const finalFile = path.join(ROOT_ART, 'final', `${v.id}.png`);
    if (!fs.existsSync(baseFile) || !fs.existsSync(finalFile)) continue;
    const b64Base = fs.readFileSync(baseFile).toString('base64');
    const b64Final = fs.readFileSync(finalFile).toString('base64');
    await compPage.setContent(`
      <!doctype html>
      <html>
      <body style="margin:0;padding:12px;background:#0b1119;font-family:Segoe UI,sans-serif;color:#e7eff7;display:flex;gap:12px;">
        <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:15px;font-weight:700;color:#a5b6c8;padding:4px 8px;background:#111c28;border:1px solid #2c4155;border-radius:4px;">
            ANTES · Baseline v3.1 (a25c9eb) · ${v.id} (1366×768)
          </div>
          <img src="data:image/png;base64,${b64Base}" style="width:1366px;height:768px;border:1px solid #2c4155;display:block;" />
        </div>
        <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:15px;font-weight:700;color:#18b9ef;padding:4px 8px;background:#111c28;border:1px solid #18b9ef;border-radius:4px;">
            DESPUÉS · Final v3.1 Rediseño Integral · ${v.id} (1366×768)
          </div>
          <img src="data:image/png;base64,${b64Final}" style="width:1366px;height:768px;border:1px solid #18b9ef;display:block;" />
        </div>
      </body>
      </html>
    `);
    await compPage.screenshot({ path: path.join(COMP_DIR, `${v.id}-compare.png`), fullPage: false });
  }
  await compPage.close();
  extras.push('extra-01-tx-focus.png', 'extra-02-rx-focus.png', 'extra-03-transversal.png', 'extra-04-blocked-state.png', 'extra-05-experimentos-saved.png');
}

fs.writeFileSync(path.join(OUT_DIR, '_metrics.json'), JSON.stringify({ views: report, interactions, responsive, extras }, null, 2));
await browser.close();
console.log(`DONE (${MODE}): ${OUT_DIR}`);
if (responsive.length) {
  const bad = responsive.filter((r) => !r.ok);
  console.log(`RESPONSIVE: ${responsive.length - bad.length}/${responsive.length} OK`);
}
if (interactions.length) {
  console.log(`INTERACTIONS:`, JSON.stringify(interactions));
}
