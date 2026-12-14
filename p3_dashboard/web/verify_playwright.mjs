import { chromium } from 'playwright-core';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ART_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388';
const URL = 'http://127.0.0.1:8765/';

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
    await page.waitForTimeout(800);

    // 1. Verificar cero contenido académico prohibido en interfaz operativa
    const bodyText = await page.evaluate(() => document.body.innerText);
    const forbidden = ['Shark Tank', 'PROTOPIA', 'Validation Lab', '7/7 PASS', 'Identidad M1', 'Roadmap TRL'];
    const foundForbidden = forbidden.filter((tok) => bodyText.includes(tok));
    if (foundForbidden.length > 0) {
      throw new Error(`Contenido académico detectado en interfaz operativa: ${foundForbidden.join(', ')}`);
    }
    console.log('[OK] Cero contenido académico en interfaz operativa');

    // 2. Verificar desbordamiento horizontal y capturar 1920x1080
    const overflow1920 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(`[OK] 1920x1080 overflow horizontal: ${overflow1920}`);
    await page.screenshot({ path: path.join(ART_DIR, 'v2_desktop_1920x1080.png') });

    // 3. Verificar actualización real al cambiar parámetro b (0.439 -> 0.200)
    const beforeStatus = await page.locator('.hz-statusbar').innerText();
    await page.fill('#param-b', '0.2');
    await page.waitForTimeout(700);
    const afterStatus = await page.locator('.hz-statusbar').innerText();
    console.log(`[OK] Cambio de b: "${beforeStatus}" -> "${afterStatus}"`);
    if (beforeStatus === afterStatus) {
      throw new Error('La barra de estado no se actualizó tras modificar b');
    }
    await page.fill('#param-b', '0.439');
    await page.waitForTimeout(500);

    // 4. Navegar por Atlas de regímenes y Optimización
    await page.getByRole('button', { name: 'Atlas de regímenes' }).click();
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(ART_DIR, 'v2_atlas_1920x1080.png') });

    await page.getByRole('button', { name: 'Optimización' }).click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(ART_DIR, 'v2_optimizacion_1920x1080.png') });

    // Volver a Radioenlace para capturas 1366x768 y móvil
    await page.getByRole('button', { name: 'Radioenlace' }).click();
    await page.waitForTimeout(800);

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(700);
    const overflow1366 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(`[OK] 1366x768 overflow horizontal: ${overflow1366}`);
    await page.screenshot({ path: path.join(ART_DIR, 'v2_laptop_1366x768.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(700);
    const overflowMob = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(`[OK] 390x844 (móvil) overflow horizontal: ${overflowMob}`);
    await page.screenshot({ path: path.join(ART_DIR, 'v2_mobile_390x844.png') });

    console.log(`[OK] Console errors: ${consoleErrors.length} | Page errors: ${pageErrors.length}`);
    if (consoleErrors.length > 0) console.error('CONSOLE_ERRORS:', consoleErrors);
    if (pageErrors.length > 0) console.error('PAGE_ERRORS:', pageErrors);
    if (overflow1920 || overflow1366 || overflowMob) {
      throw new Error(`Overflow detectado: 1920=${overflow1920}, 1366=${overflow1366}, mobile=${overflowMob}`);
    }
    if (pageErrors.length > 0) throw new Error('Errores de página detectados');
    console.log('[PASS] PLAYWRIGHT VERIFICATION COMPLETE');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
