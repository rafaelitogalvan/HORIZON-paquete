import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = process.env.HORIZON_URL || 'http://127.0.0.1:8765';
const OUT_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388\\scratch\\qa_v20';
fs.mkdirSync(OUT_DIR, { recursive: true });

const FORBIDDEN = [
  'Modo exposición',
  'Interpretación del resultado',
  'Modo presentación',
  'PROTOPIA',
  'Shark Tank',
  'Ficha técnica P3',
];

const VIEWPORTS = [
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1080x900', width: 1080, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
];

const ALL_ROUTES = [
  '/radioenlace-3d',
  '/perfil-2d',
  '/arquitectura',
  '/respuesta-temporal',
  '/comparacion',
  '/contraste-26ghz',
  '/apc',
  '/estabilidad',
  '/planos-fase',
  '/bifurcaciones',
  '/atlas',
  '/superficies-3d',
  '/optimizacion',
  '/laboratorio',
  '/sensibilidad-mc',
  '/experimentos',
  '/multipanel',
];

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  const viewportResults = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const externalRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const u = req.url();
      if (u.startsWith('http') && !u.startsWith(BASE_URL)) {
        externalRequests.push(u);
      }
    });

    await page.goto(`${BASE_URL}/radioenlace-3d`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('.hz-topbar', { timeout: 15000 });
    await page.waitForTimeout(1200);

    // 1. Verificar cero desbordamiento horizontal
    const overflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    if (overflow.sw > overflow.cw + 2) {
      throw new Error(`[${vp.name}] Desbordamiento horizontal: ${overflow.sw} > ${overflow.cw}`);
    }

    // 2. Verificar Regla 1: Visor 3D >= 75 % del área útil cuando inspector está cerrado
    const areaCheck = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return { ratio: 0, w: 0, h: 0 };
      const r = canvas.getBoundingClientRect();
      const vpArea = window.innerWidth * window.innerHeight;
      return { ratio: (r.width * r.height) / vpArea, w: Math.round(r.width), h: Math.round(r.height) };
    });
    if (areaCheck.ratio < 0.72 || areaCheck.h < 420) {
      throw new Error(`[${vp.name}] Visor 3D demasiado pequeño: ${(areaCheck.ratio * 100).toFixed(1)}% (${areaCheck.w}x${areaCheck.h})`);
    }

    await page.screenshot({ path: path.join(OUT_DIR, `3d_${vp.name}.png`) });

    // 3. En 1024x768 y 1080x900 verificar que abrir Parámetros es superpuesto (no empuja hacia abajo)
    if (vp.width < 1280) {
      await page.getByRole('button', { name: 'Parámetros', exact: true }).click();
      await page.waitForTimeout(250);
      const sidebarPos = await page.evaluate(() => {
        const aside = document.querySelector('.hz-sidebar');
        const main = document.querySelector('.hz-main');
        return {
          position: aside ? getComputedStyle(aside).position : null,
          mainHeight: main ? main.getBoundingClientRect().height : 0,
        };
      });
      if (sidebarPos.position !== 'fixed' || sidebarPos.mainHeight < 500) {
        throw new Error(`[${vp.name}] Parámetros no superpuesto: ${JSON.stringify(sidebarPos)}`);
      }
      if (vp.name === '1080x900') {
        await page.screenshot({ path: path.join(OUT_DIR, `overlay_params_${vp.name}.png`) });
      }
      await page.getByRole('button', { name: 'Parámetros', exact: true }).click();
      await page.waitForTimeout(200);
    }

    // 4. En 1920x1080 recorrer TODAS las 17 rutas independientes y capturar cada una
    if (vp.name === '1920x1080') {
      for (const routePath of ALL_ROUTES) {
        await page.goto(`${BASE_URL}${routePath}`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(950);

        const routeOv = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
        }));
        if (routeOv.sw > routeOv.cw + 2) {
          throw new Error(`[1920x1080 ${routePath}] Desbordamiento horizontal: ${routeOv.sw} > ${routeOv.cw}`);
        }

        const txt = await page.evaluate(() => document.body.innerText);
        for (const term of FORBIDDEN) {
          if (txt.includes(term)) {
            throw new Error(`[${routePath}] Texto prohibido encontrado: "${term}"`);
          }
        }

        const slug = routePath.replace(/\//g, '') || 'root';
        await page.screenshot({ path: path.join(OUT_DIR, `page_${slug}.png`) });
      }
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`[${vp.name}] Errores runtime: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }
    if (externalRequests.length > 0) {
      throw new Error(`[${vp.name}] Peticiones CDN externas: ${JSON.stringify(externalRequests)}`);
    }

    viewportResults.push({ viewport: vp.name, status: 'PASS', canvasPct: Number((areaCheck.ratio * 100).toFixed(1)), canvasSize: `${areaCheck.w}x${areaCheck.h}` });
    await context.close();
  }

  await browser.close();
  console.log('PLAYWRIGHT v2.0 QA PASS:', JSON.stringify(viewportResults));
}

run().catch((err) => {
  console.error('PLAYWRIGHT v2.0 QA FAIL:', err);
  process.exit(1);
});
