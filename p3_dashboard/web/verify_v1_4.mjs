import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TARGET_URL = process.env.HORIZON_URL || 'http://127.0.0.1:8765/';
const QA_OUT = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388\\scratch\\qa_v14';
fs.mkdirSync(QA_OUT, { recursive: true });

const FORBIDDEN = [
  'Modo exposición',
  'Interpretación del resultado',
  'Modo presentación',
  'PROTOPIA',
  'Shark Tank',
  'Ficha técnica P3',
];

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  const summary = [];

  for (const vp of [
    { name: '1366x768', width: 1366, height: 768 },
    { name: '1920x1080', width: 1920, height: 1080 },
    { name: '2560x1440', width: 2560, height: 1440 },
  ]) {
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
      if (u.startsWith('http') && !u.startsWith(TARGET_URL.replace(/\/$/, ''))) {
        externalRequests.push(u);
      }
    });

    await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('.hz-header', { timeout: 15000 });
    await page.waitForTimeout(1400);

    const overflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    if (overflow.sw > overflow.cw + 2) {
      throw new Error(`[${vp.name}] Desbordamiento horizontal: ${overflow.sw} > ${overflow.cw}`);
    }

    const bodyText = await page.evaluate(() => document.body.innerText);
    for (const term of FORBIDDEN) {
      if (bodyText.includes(term)) {
        throw new Error(`[${vp.name}] Texto prohibido encontrado: "${term}"`);
      }
    }

    await page.screenshot({ path: path.join(QA_OUT, `01_radioenlace_${vp.name}.png`) });

    if (vp.name === '1920x1080') {
      // 1. Probar las 7 cámaras CAD 3D + Corte transversal
      for (const camLabel of ['General', 'Longitudinal', 'Superior', 'Transversal', 'Detalle', 'Tx', 'Rx']) {
        const btn = page.getByRole('button', { name: camLabel, exact: true });
        await btn.click();
        await page.waitForTimeout(260);
        if (camLabel === 'Transversal') {
          await page.screenshot({ path: path.join(QA_OUT, '02_3d_transversal.png') });
        }
      }
      await page.getByRole('button', { name: 'General', exact: true }).click();
      await page.waitForTimeout(250);

      // 2. Probar herramienta Medir en 3D
      await page.getByRole('button', { name: 'Medir', exact: true }).click();
      await page.waitForSelector('text=Medición CAD', { timeout: 5000 });
      await page.getByRole('button', { name: 'Medir', exact: true }).click();

      // 3. Simulink-style block click + parámetro inline
      await page.getByRole('button', { name: 'APC', exact: true }).click();
      await page.waitForSelector('text=Controlador adaptativo (APC):', { timeout: 5000 });

      // 4. Dinámica no lineal (Bifurcación Lyapunov legible)
      await page.getByRole('button', { name: 'Dinámica no lineal', exact: true }).click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(QA_OUT, '03_dinamica_1920.png') });

      // 5. Atlas (Superficie 3D Viridis/Cividis/Turbo + Corte 1D)
      await page.getByRole('button', { name: 'Atlas de regímenes', exact: true }).click();
      await page.waitForTimeout(1000);
      await page.getByRole('button', { name: '3D Mₘᵢₙ(b, a)', exact: true }).click();
      await page.getByRole('button', { name: 'Corte 1D', exact: true }).click();
      await page.locator('select[aria-label="Paleta científica"]').selectOption('Cividis');
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(QA_OUT, '04_atlas_3d_corte_1920.png') });

      // 6. Laboratorio (verificar D. Estabilidad sin recorte)
      await page.getByRole('button', { name: 'Laboratorio', exact: true }).click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(QA_OUT, '05_laboratorio_1920.png') });

      // 7. Subpágina especializada (Escena 3D CAD 100 % área) + atajos (?)
      await page.getByRole('button', { name: 'Distribuciones', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Escena 3D CAD / Perfil RF' }).click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(QA_OUT, '06_subpagina_3d_solo.png') });

      await page.getByRole('button', { name: 'Atajos de teclado', exact: true }).click();
      await page.waitForSelector('text=Alt + 1 .. Alt + 7', { timeout: 4000 });
      await page.keyboard.press('Escape');
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`[${vp.name}] Runtime errors: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }
    if (externalRequests.length > 0) {
      throw new Error(`[${vp.name}] External requests: ${JSON.stringify(externalRequests)}`);
    }

    summary.push({ viewport: vp.name, status: 'PASS', overflow });
    await context.close();
  }

  await browser.close();
  console.log('PLAYWRIGHT v1.4.0 QA PASS:', JSON.stringify(summary));
}

run().catch((err) => {
  console.error('PLAYWRIGHT v1.4.0 QA FAIL:', err);
  process.exit(1);
});
