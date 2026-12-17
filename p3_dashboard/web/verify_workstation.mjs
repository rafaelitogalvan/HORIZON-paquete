import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const BASE_URL = 'http://127.0.0.1:8765';
const OUT_DIR = 'C:/Users/ESTUDIANTE/.gemini/antigravity/brain/a4ba2add-6193-4b60-b87a-8c05b8228388/scratch/qa_v25';
fs.mkdirSync(OUT_DIR, { recursive: true });

// 7 resoluciones obligatorias
const VIEWPORTS = [
  { w: 800, h: 600 },
  { w: 1024, h: 768 },
  { w: 1080, h: 900 },
  { w: 1280, h: 720 },
  { w: 1366, h: 768 },
  { w: 1920, h: 1080 },
  { w: 2560, h: 1440 },
];

// Pruebas de zoom solicitadas en resoluciones estándar (1366x768 simulando 80%, 100%, 125%, 150%)
const ZOOM_TESTS = [
  { zoomPct: 80, w: Math.round(1366 / 0.8), h: Math.round(768 / 0.8) },
  { zoomPct: 125, w: Math.round(1366 / 1.25), h: Math.round(768 / 1.25) },
  { zoomPct: 150, w: Math.round(1366 / 1.5), h: Math.round(768 / 1.5) },
];

const ALL_ROUTES = [
  { path: '/radioenlace-3d', expectPlayback: true, name: 'radioenlace_3d' },
  { path: '/perfil-2d', expectPlayback: true, name: 'perfil_2d' },
  { path: '/arquitectura', expectPlayback: true, name: 'arquitectura' },
  { path: '/respuesta-temporal', expectPlayback: true, name: 'respuesta_temporal' },
  { path: '/comparacion', expectPlayback: true, name: 'comparacion' },
  { path: '/contraste-26ghz', expectPlayback: false, name: 'contraste_26ghz' },
  { path: '/apc', expectPlayback: false, name: 'apc' },
  { path: '/estabilidad', expectPlayback: false, name: 'estabilidad' },
  { path: '/planos-fase', expectPlayback: false, name: 'planos_fase' },
  { path: '/bifurcaciones', expectPlayback: false, name: 'bifurcaciones' },
  { path: '/atlas', expectPlayback: false, name: 'atlas' },
  { path: '/superficies-3d', expectPlayback: false, name: 'superficies_3d' },
  { path: '/optimizacion', expectPlayback: false, name: 'optimizacion' },
  { path: '/laboratorio', expectPlayback: false, name: 'laboratorio' },
  { path: '/sensibilidad-mc', expectPlayback: false, name: 'sensibilidad_mc' },
  { path: '/experimentos', expectPlayback: false, name: 'experimentos' },
  { path: '/multipanel', expectPlayback: true, name: 'multipanel' },
];

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  const consoleErrors = [];
  const pageErrors = [];
  const externalHosts = new Set();
  const glbRequests = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('/models/') && url.endsWith('.glb')) {
        glbRequests.push(url);
      }
      if (url.startsWith('http://') || url.startsWith('https://')) {
        try {
          const u = new URL(url);
          if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') {
            externalHosts.add(u.hostname);
          }
        } catch {
          // noop
        }
      }
    });

    // 1. Verificar 7 resoluciones en /radioenlace-3d (área >= 75 %, cero overflow horizontal)
    const viewportResults = [];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await page.goto(`${BASE_URL}/radioenlace-3d`, { waitUntil: 'networkidle' });
      await page.waitForSelector('canvas', { timeout: 15000 });
      await page.waitForTimeout(900);

      const metrics = await page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        const cRect = canvas ? canvas.getBoundingClientRect() : null;
        const areaCanvas = cRect ? cRect.width * cRect.height : 0;
        const areaWin = window.innerWidth * window.innerHeight;
        return {
          winW: window.innerWidth,
          winH: window.innerHeight,
          docW: document.documentElement.scrollWidth,
          canvasW: cRect ? Math.round(cRect.width) : 0,
          canvasH: cRect ? Math.round(cRect.height) : 0,
          canvasPct: Number(((areaCanvas / areaWin) * 100).toFixed(1)),
          playbackVisible: Boolean(document.querySelector('.hz-timeline-bar')),
        };
      });

      if (metrics.docW > vp.w + 1) {
        throw new Error(`Overflow horizontal en ${vp.w}x${vp.h}: scrollWidth=${metrics.docW}`);
      }
      if (metrics.canvasPct < 74.5) {
        throw new Error(`Visor 3D menor al 75 % en ${vp.w}x${vp.h}: ${metrics.canvasPct}%`);
      }

      await page.screenshot({ path: path.join(OUT_DIR, `3d_${vp.w}x${vp.h}.png`) });
      viewportResults.push({ viewport: `${vp.w}x${vp.h}`, ...metrics });
    }

    // 2. Verificar árbol CAD 3D e inspector overlay en 800x600 y 1024x768
    await page.setViewportSize({ width: 800, height: 600 });
    await page.goto(`${BASE_URL}/radioenlace-3d`, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Árbol' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Parámetros', exact: true }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '3d_800x600_tree_overlay.png') });
    await page.getByRole('button', { name: 'Parámetros', exact: true }).click();

    // 3. Verificar zoom 80 %, 125 % y 150 % sobre gráfica temporal
    const zoomResults = [];
    for (const z of ZOOM_TESTS) {
      await page.setViewportSize({ width: z.w, height: z.h });
      await page.goto(`${BASE_URL}/respuesta-temporal`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const zm = await page.evaluate(() => {
        const frame = document.querySelector('.hz-plot-host');
        const r = frame ? frame.getBoundingClientRect() : null;
        return {
          docW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
          plotH: r ? Math.round(r.height) : 0,
          plotW: r ? Math.round(r.width) : 0,
        };
      });
      if (zm.docW > z.w + 2) {
        throw new Error(`Overflow horizontal con zoom ${z.zoomPct}% (${z.w}x${z.h}): docW=${zm.docW}`);
      }
      if (zm.plotH < 240) {
        throw new Error(`Gráfica aplastada en zoom ${z.zoomPct}%: height=${zm.plotH}px`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, `temporal_zoom_${z.zoomPct}pct.png`) });
      zoomResults.push({ zoom: `${z.zoomPct}% (${z.w}x${z.h})`, ...zm });
    }

    // 4. Recorrer las 17 páginas en 1366x768 (pantalla estándar portátil) y 1920x1080 en páginas clave
    const routeResults = [];
    await page.setViewportSize({ width: 1366, height: 768 });
    for (const rt of ALL_ROUTES) {
      await page.goto(`${BASE_URL}${rt.path}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(950);

      // En rutas interactivas clave probar pestañas nuevas (A/B, condiciones iniciales, fronteras)
      if (rt.path === '/comparacion') {
        const abBtn = page.getByRole('button', { name: 'Configuraciones A / B' });
        if (await abBtn.count()) {
          await abBtn.click();
          await page.waitForTimeout(700);
        }
      } else if (rt.path === '/planos-fase') {
        const icBtn = page.getByRole('button', { name: /Condiciones iniciales/ });
        if (await icBtn.count()) {
          await icBtn.click();
          await page.waitForTimeout(700);
        }
      }

      const check = await page.evaluate(() => {
        const text = document.body.innerText || '';
        const plots = Array.from(document.querySelectorAll('.hz-plot-host')).map((el) =>
          Math.round(el.getBoundingClientRect().height)
        );
        return {
          docW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
          playbackPresent: Boolean(document.querySelector('.hz-timeline-bar')),
          minPlotH: plots.length ? Math.min(...plots) : null,
          hasAcademic: /Shark Tank|PROTOPIA|TRL|bitácora del curso/i.test(text),
        };
      });

      if (check.docW > 1368) {
        throw new Error(`Overflow horizontal en ${rt.path} (1366x768): scrollWidth=${check.docW}`);
      }
      if (check.playbackPresent !== rt.expectPlayback) {
        throw new Error(`PlaybackFooter visibilidad incorrecta en ${rt.path}: ${check.playbackPresent} vs ${rt.expectPlayback}`);
      }
      if (check.minPlotH !== null && check.minPlotH < 240) {
        throw new Error(`Gráfica aplastada en ${rt.path} (1366x768): minPlotH=${check.minPlotH}px`);
      }
      if (check.hasAcademic) {
        throw new Error(`Texto académico prohibido detectado en ${rt.path}`);
      }

      await page.screenshot({ path: path.join(OUT_DIR, `page_${rt.name}_1366.png`) });
      routeResults.push({ path: rt.path, ...check });
    }

    // 5. Capturas extra en 1920x1080 para Estabilidad (sonda fronteras) y Arquitectura (KaTeX)
    await page.setViewportSize({ width: 1920, height: 1080 });
    for (const pth of ['/estabilidad', '/arquitectura']) {
      await page.goto(`${BASE_URL}${pth}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(OUT_DIR, `page_${pth.slice(1)}_1920.png`) });
    }

    if (externalHosts.size > 0) {
      throw new Error(`Peticiones externas detectadas: ${Array.from(externalHosts).join(', ')}`);
    }
    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Errores consola=${consoleErrors.join(' | ')} page=${pageErrors.join(' | ')}`);
    }
    if (glbRequests.length === 0) {
      throw new Error('No se cargaron los activos GLB de Blender en /models/');
    }

    console.log('PLAYWRIGHT WORKSTATION AUDIT PASS:');
    console.log('VIEWPORTS:', JSON.stringify(viewportResults));
    console.log('ZOOMS:', JSON.stringify(zoomResults));
    console.log('GLB_COUNT:', glbRequests.length, 'ROUTES_AUDITED:', routeResults.length);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('AUDIT FAILED:', err);
  process.exit(1);
});
