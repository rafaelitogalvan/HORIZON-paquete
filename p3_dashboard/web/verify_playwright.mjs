import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const QA_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\scratch\\HORIZON-paquete\\p3_dashboard\\web\\qa';
const URL = process.env.HORIZON_URL ?? 'http://127.0.0.1:8765/';

const FORBIDDEN = [
  '_APC', 'SATURADO_', 'FLIP_', 'p_k', 'e_k', 'b_crit', 'H_vis', 'λ_int', 's_obs',
  'no inventado', 'no declarado', 'Desempeno', 'Simulacion',
  'Optimizacion', 'Geometria', 'mastil', 'Validation Lab',
  'Shark', 'PROTOPIA', 'E18', 'TRL',
];

const SPACES = [
  { name: 'Radioenlace', slug: 'radioenlace' },
  { name: 'Simulación', slug: 'simulacion' },
  { name: 'Dinámica no lineal', slug: 'dinamica' },
  { name: 'Atlas de regímenes', slug: 'atlas' },
  { name: 'Optimización', slug: 'optimizacion' },
];

async function checkPageClean(page, label) {
  return page.evaluate((forbiddenList) => {
    const probs = [];
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
    if (overflowX) {
      probs.push(`overflow horizontal: scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${window.innerWidth}`);
    }

    const bodyText = document.body.innerText || '';
    const foundForbidden = forbiddenList.filter((tok) => bodyText.includes(tok));
    if (foundForbidden.length > 0) {
      probs.push(`texto prohibido encontrado: ${foundForbidden.join(', ')}`);
    }

    const plots = document.querySelectorAll('.js-plotly-plot');
    let visiblePlots = 0;
    plots.forEach((plot, idx) => {
      const rect = plot.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      visiblePlots++;
      const svg = plot.querySelector('svg.main-svg');
      if (svg) {
        const sRect = svg.getBoundingClientRect();
        if (sRect.width > rect.width + 4 || sRect.height > rect.height + 4) {
          probs.push(`plot[${idx}] svg overflow: svg=${Math.round(sRect.width)}x${Math.round(sRect.height)} host=${Math.round(rect.width)}x${Math.round(rect.height)}`);
        }
      }
      const host = plot.closest('.hz-plot-host');
      if (host && host.scrollHeight > host.clientHeight + 2) {
        probs.push(`plot[${idx}] host scrollHeight(${host.scrollHeight}) > clientHeight(${host.clientHeight})`);
      }
      const legend = plot.querySelector('g.legend');
      if (legend) {
        const lBox = legend.getBoundingClientRect();
        if (lBox.width > 0 && lBox.height > 0) {
          const axisTargets = plot.querySelectorAll('.g-xtitle, .g-ytitle, .g-y2title');
          axisTargets.forEach((ax) => {
            const aBox = ax.getBoundingClientRect();
            if (aBox.width === 0 || aBox.height === 0) return;
            const overlap = !(
              lBox.right <= aBox.left + 2 ||
              lBox.left >= aBox.right - 2 ||
              lBox.bottom <= aBox.top + 2 ||
              lBox.top >= aBox.bottom - 2
            );
            if (overlap) {
              probs.push(`plot[${idx}] leyenda superpuesta con eje (${ax.className.baseVal || ax.className})`);
            }
          });
        }
      }
    });

    const hiddenTab = document.querySelector('.dv-tab:not(.dv-active-tab)');
    const inactiveTabBg = hiddenTab ? getComputedStyle(hiddenTab).backgroundColor : 'none';
    if (inactiveTabBg === 'rgb(0, 0, 0)' || inactiveTabBg === 'rgb(30, 30, 30)') {
      probs.push(`pestaña inactiva oscura: ${inactiveTabBg}`);
    }

    return {
      overflowX,
      foundForbidden,
      visiblePlots,
      inactiveTabBg,
      probs,
    };
  }, FORBIDDEN);
}

async function main() {
  fs.mkdirSync(QA_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  const report = {
    timestamp: new Date().toISOString(),
    url: URL,
    consoleErrors: [],
    pageErrors: [],
    viewports: {},
    latency_b_change_ms: null,
    viewer3d: {},
    experimental26ghz: {},
    csvExport: {},
    status: 'PENDING',
  };

  try {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') report.consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => report.pageErrors.push(String(err)));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('.js-plotly-plot', { timeout: 20000 });
    await page.waitForTimeout(1400);

    // 1. Verificar 1920x1080 en los 5 espacios
    report.viewports['1920x1080'] = {};
    for (const sp of SPACES) {
      await page.getByRole('button', { name: sp.name, exact: true }).click();
      await page.waitForTimeout(sp.slug === 'atlas' ? 2200 : 1200);
      const res = await checkPageClean(page, `${sp.name} 1920x1080`);
      const shot = path.join(QA_DIR, `qa_1920_${sp.slug}.png`);
      await page.screenshot({ path: shot });
      report.viewports['1920x1080'][sp.slug] = { ...res, screenshot: shot };
      console.log(`[1920x1080] ${sp.name}: plots=${res.visiblePlots}, probs=${res.probs.length}`);
    }

    // 2. Contraste experimental — 26 GHz (dentro de Simulación)
    await page.getByRole('button', { name: 'Simulación', exact: true }).click();
    await page.waitForTimeout(600);
    await page.locator('.dv-tab', { hasText: 'Contraste experimental — 26 GHz' }).click();
    await page.waitForTimeout(1200);
    const expCheck = await checkPageClean(page, 'Contraste experimental 1920x1080');
    const expText = await page.evaluate(() => document.body.innerText);
    const has184 = expText.includes('1,84');
    const expShot = path.join(QA_DIR, 'qa_1920_contraste_26ghz.png');
    await page.screenshot({ path: expShot });
    report.experimental26ghz = { ...expCheck, hasRep4Rmse184: has184, screenshot: expShot };
    console.log(`[Contraste 26 GHz] has184=${has184}, probs=${expCheck.probs.length}`);

    // 3. Radar de desempeño normalizado (dentro de Dinámica no lineal)
    await page.getByRole('button', { name: 'Dinámica no lineal', exact: true }).click();
    await page.waitForTimeout(600);
    await page.locator('.dv-tab', { hasText: 'Radar de desempeño normalizado' }).click();
    await page.waitForTimeout(800);
    const radarCheck = await checkPageClean(page, 'Radar 1920x1080');
    const radarShot = path.join(QA_DIR, 'qa_1920_radar.png');
    await page.screenshot({ path: radarShot });
    report.viewports['1920x1080'].radar = { ...radarCheck, screenshot: radarShot };
    console.log(`[Radar 1920x1080] plots=${radarCheck.visiblePlots}, probs=${radarCheck.probs.length}`);

    // 4. Volver a Radioenlace: latencia de cambio de b, CSV export, y 3D checks
    await page.getByRole('button', { name: 'Radioenlace', exact: true }).click();
    await page.waitForTimeout(1000);

    // 4a. Exportación CSV desde PlotFrame
    try {
      const csvBtn = page.locator('button[title="Exportar CSV"], button:has-text("CSV")').first();
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 5000 }),
        csvBtn.click(),
      ]);
      report.csvExport = { ok: true, suggestedFilename: download.suggestedFilename() };
      console.log(`[CSV] Descarga verificada: ${download.suggestedFilename()}`);
    } catch (e) {
      report.csvExport = { ok: false, error: String(e) };
      console.log(`[CSV] Fallo descarga: ${e}`);
    }

    // 4b. Latencia al cambiar #param-b de 0.439 a 0.2
    const timelineBefore = await page.locator('.hz-timeline-bar').first().innerText();
    const t0 = Date.now();
    await page.fill('#param-b', '0.2');
    await page.waitForFunction(
      (prev) => {
        const el = document.querySelector('.hz-timeline-bar');
        return el && el.innerText !== prev;
      },
      timelineBefore,
      { timeout: 6000 }
    );
    report.latency_b_change_ms = Date.now() - t0;
    console.log(`[Latencia b] ${report.latency_b_change_ms} ms`);
    await page.fill('#param-b', '0.439');
    await page.waitForTimeout(600);

    // 4c. Verificación 3D (canvas, 3 cámaras, Play 3s, coherencia física y t=2s)
    const hasCanvas = (await page.locator('canvas').count()) > 0;
    report.viewer3d.hasCanvas = hasCanvas;
    if (hasCanvas) {
      const camResults = {};
      for (const cam of ['Isométrica', 'Longitudinal', 'Detalle obstáculo']) {
        const btn = page.getByRole('button', { name: cam, exact: true });
        if ((await btn.count()) > 0) {
          await btn.first().click();
          await page.waitForTimeout(350);
          camResults[cam] = true;
        } else {
          camResults[cam] = false;
        }
      }
      report.viewer3d.cameras = camResults;

      // Volver a Isométrica y reproducir 3 s
      await page.getByRole('button', { name: 'Isométrica', exact: true }).first().click();
      await page.waitForTimeout(200);
      const playBtn = page.locator('.hz-timeline-bar button', { hasText: /Reproducir|Play/i }).first();
      if ((await playBtn.count()) > 0) {
        await playBtn.click();
        await page.waitForTimeout(3000);
        const pauseBtn = page.locator('.hz-timeline-bar button', { hasText: /Pausar|Pause/i }).first();
        if ((await pauseBtn.count()) > 0) await pauseBtn.click();
      }
      await page.waitForTimeout(300);

      const debugAfterPlay = await page.evaluate(() => window.__HORIZON_DEBUG__ || null);
      const fpsText = await page.evaluate(() => {
        const el = Array.from(document.querySelectorAll('span')).find((s) => /\d+\s*FPS/i.test(s.textContent || ''));
        return el ? el.textContent.trim() : null;
      });
      report.viewer3d.fpsObserved = fpsText;
      report.viewer3d.debugAfterPlay = debugAfterPlay;

      if (debugAfterPlay) {
        const geomErr = Math.abs(debugAfterPlay.obstacleTopPhys - (8 - debugAfterPlay.hMotor));
        report.viewer3d.geometrySyncErrorM = geomErr;
        report.viewer3d.geometrySyncOk = geomErr < 1e-3;
      }

      // Fijar t = 2.0 s con b = 0.439 usando el scrubber de la línea de tiempo
      const scrubber = page.locator('.hz-timeline-bar input[type="range"]').first();
      if ((await scrubber.count()) > 0) {
        await scrubber.evaluate((el) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, '2');
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await page.waitForTimeout(500);
      }
      const statusAtT2 = await page.evaluate(() => ({
        debug: window.__HORIZON_DEBUG__ || null,
        hasBloqueoText: (document.body.innerText || '').includes('Bloqueo geométrico'),
      }));
      report.viewer3d.atT2s = statusAtT2;
      await page.screenshot({ path: path.join(QA_DIR, 'qa_1920_3d_t2s_bloqueo.png') });
      console.log(`[3D] canvas=${hasCanvas}, fps=${fpsText}, syncOk=${report.viewer3d.geometrySyncOk}, bloqueoT2=${statusAtT2.hasBloqueoText}`);
    }

    // 5. Verificar 1366x768 en los 5 espacios
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(700);
    report.viewports['1366x768'] = {};
    for (const sp of SPACES) {
      await page.getByRole('button', { name: sp.name, exact: true }).click();
      await page.waitForTimeout(sp.slug === 'atlas' ? 1800 : 1000);
      const res = await checkPageClean(page, `${sp.name} 1366x768`);
      const shot = path.join(QA_DIR, `qa_1366_${sp.slug}.png`);
      await page.screenshot({ path: shot });
      report.viewports['1366x768'][sp.slug] = { ...res, screenshot: shot };
      console.log(`[1366x768] ${sp.name}: plots=${res.visiblePlots}, probs=${res.probs.length}`);
    }

    // 6. Verificar móvil 390x844 en Radioenlace
    await page.getByRole('button', { name: 'Radioenlace', exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(800);
    const mobOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const mobShot = path.join(QA_DIR, 'qa_390_mobile_radioenlace.png');
    await page.screenshot({ path: mobShot });
    report.viewports['390x844'] = { overflowX: mobOverflow, screenshot: mobShot };
    console.log(`[390x844] overflowX=${mobOverflow}`);

    // Evaluar fallos críticos
    const allProbs = [];
    for (const [vp, spacesMap] of Object.entries(report.viewports)) {
      if (vp === '390x844') {
        if (spacesMap.overflowX) allProbs.push('390x844 overflow horizontal');
        continue;
      }
      for (const [slug, data] of Object.entries(spacesMap)) {
        if (data.probs && data.probs.length > 0) {
          allProbs.push(`${vp}/${slug}: ${data.probs.join(' | ')}`);
        }
      }
    }
    if (!report.experimental26ghz.hasRep4Rmse184) allProbs.push('Contraste 26 GHz no muestra 1,84');
    if (report.experimental26ghz.probs?.length) allProbs.push(`Contraste 26 GHz: ${report.experimental26ghz.probs.join(' | ')}`);
    if (!report.csvExport.ok) allProbs.push(`CSV export falló: ${report.csvExport.error}`);
    if (report.viewer3d.hasCanvas && report.viewer3d.geometrySyncOk === false) {
      allProbs.push(`3D geometrySyncErrorM=${report.viewer3d.geometrySyncErrorM}`);
    }
    if (report.pageErrors.length > 0) allProbs.push(`pageErrors=${report.pageErrors.length}`);
    if (report.consoleErrors.length > 0) allProbs.push(`consoleErrors=${report.consoleErrors.length}`);

    report.failures = allProbs;
    report.status = allProbs.length === 0 ? 'PASS' : 'FAIL';
    fs.writeFileSync(path.join(QA_DIR, 'report_2.1.json'), JSON.stringify(report, null, 2), 'utf-8');

    console.log(`\n=== QA REPORT STATUS: ${report.status} ===`);
    if (allProbs.length > 0) {
      console.error('FAILURES:\n  - ' + allProbs.join('\n  - '));
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
