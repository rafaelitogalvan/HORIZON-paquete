import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ART_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388';
const URL = 'http://127.0.0.1:8765/';

async function checkPlotsClean(page, label) {
  const issues = await page.evaluate(() => {
    const probs = [];
    const plots = document.querySelectorAll('.js-plotly-plot');
    plots.forEach((plot, idx) => {
      const rect = plot.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const svg = plot.querySelector('svg.main-svg');
      if (svg) {
        const sRect = svg.getBoundingClientRect();
        if (sRect.width > rect.width + 4 || sRect.height > rect.height + 4) {
          probs.push(`plot[${idx}] svg overflow: svg=${sRect.width}x${sRect.height} host=${rect.width}x${rect.height}`);
        }
      }
      const host = plot.closest('.hz-plot-host');
      if (host && host.scrollHeight > host.clientHeight + 2) {
        probs.push(`plot[${idx}] host scrollHeight(${host.scrollHeight}) > clientHeight(${host.clientHeight})`);
      }
      const legend = plot.querySelector('g.legend');
      if (legend) {
        const lBox = legend.getBoundingClientRect();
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
            probs.push(`plot[${idx}] legend overlaps axis title (${ax.className.baseVal || ax.className})`);
          }
        });
      }
    });
    return probs;
  });
  if (issues.length > 0) {
    throw new Error(`[${label}] Plot layout issues:\n  - ${issues.join('\n  - ')}`);
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--disable-gpu', '--no-sandbox'],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('.js-plotly-plot', { timeout: 15000 });
    await page.waitForTimeout(900);

    // 1. Verificar cero contenido prohibido o sin tilde
    const bodyText = await page.evaluate(() => document.body.innerText);
    const forbidden = [
      '_APC', 'SATURADO_', 'FLIP_', 'p_k', 'e_k', 'b_crit',
      'no inventado', 'no declarado', 'Desempeno', 'Simulacion',
      'Optimizacion', 'Geometria', 'mastil', 'Validation Lab',
      'Shark', 'PROTOPIA', 'E18', 'TRL',
    ];
    const foundForbidden = forbidden.filter((tok) => bodyText.includes(tok));
    if (foundForbidden.length > 0) {
      throw new Error(`Texto prohibido encontrado en UI: ${foundForbidden.join(', ')}`);
    }
    console.log('[OK] UI libre de textos académicos/internos prohibidos y sin errores ortográficos');

    // 2. Verificar pestañas inactivas de Dockview no oscuras
    const tabBg = await page.evaluate(() => {
      const hiddenTab = document.querySelector('.dv-tab:not(.dv-active-tab)');
      return hiddenTab ? getComputedStyle(hiddenTab).backgroundColor : 'none';
    });
    console.log(`[OK] Dockview inactive tab background: ${tabBg}`);
    if (tabBg === 'rgb(0, 0, 0)' || tabBg === 'rgb(30, 30, 30)') {
      throw new Error(`Pestaña inactiva con fondo oscuro: ${tabBg}`);
    }

    // 3. Verificar plots limpios y actualización al cambiar b
    await checkPlotsClean(page, 'Radioenlace 1920x1080');
    await page.screenshot({ path: path.join(ART_DIR, 'v21_f1_radioenlace_1920.png') });

    const mBefore = await page.locator('.hz-metrics-bar').first().innerText();
    await page.fill('#param-b', '0.2');
    await page.waitForTimeout(700);
    const mAfter = await page.locator('.hz-metrics-bar').first().innerText();
    if (mBefore === mAfter) {
      throw new Error('Los resultados del enlace no se actualizaron al cambiar b');
    }
    console.log('[OK] Actualización en vivo verificada al cambiar b');
    await page.fill('#param-b', '0.439');
    await page.waitForTimeout(500);

    // 4. Probar resto de espacios a 1920x1080
    for (const spaceName of ['Simulación', 'Dinámica no lineal', 'Atlas de regímenes', 'Optimización']) {
      await page.getByRole('button', { name: spaceName }).click();
      await page.waitForTimeout(1600);
      await checkPlotsClean(page, `${spaceName} 1920x1080`);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (ov) throw new Error(`Overflow horizontal en ${spaceName} 1920x1080`);
    }

    // 4b. Verificar Contraste experimental — 26 GHz (Rep 4 gaussiano -> RMSE 1,84)
    await page.getByRole('button', { name: 'Simulación' }).click();
    await page.waitForTimeout(600);
    await page.locator('.dv-tab', { hasText: 'Contraste experimental — 26 GHz' }).click();
    await page.waitForTimeout(1200);
    await checkPlotsClean(page, 'Contraste experimental 1920x1080');
    const expText = await page.evaluate(() => document.body.innerText);
    if (!expText.includes('1,84')) {
      throw new Error('Contraste experimental no muestra RMSE 1,84 dB para Repetición 4');
    }
    console.log('[OK] Contraste experimental 26 GHz verificado (Rep 4 RMSE = 1,84 dB)');
    await page.screenshot({ path: path.join(ART_DIR, 'v21_f2_contraste_1920.png') });

    await page.getByRole('button', { name: 'Dinámica no lineal' }).click();
    await page.waitForTimeout(800);
    await page.locator('.dv-tab', { hasText: 'Radar de desempeño normalizado' }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(ART_DIR, 'v21_f1_radar_1920.png') });

    // 5. 1366x768 y móvil
    await page.getByRole('button', { name: 'Radioenlace' }).click();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(800);
    await checkPlotsClean(page, 'Radioenlace 1366x768');
    await page.screenshot({ path: path.join(ART_DIR, 'v21_f1_radioenlace_1366.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(700);
    const ovMob = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (ovMob) throw new Error('Overflow horizontal en móvil 390x844');

    console.log(`[OK] Console errors: ${consoleErrors.length} | Page errors: ${pageErrors.length}`);
    if (consoleErrors.length > 0) console.error('CONSOLE_ERRORS:', consoleErrors);
    if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join('; ')}`);
    console.log('[PASS] FASE 1 PLAYWRIGHT COMPLETE');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
