import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TARGET_URL = process.env.HORIZON_URL || 'http://127.0.0.1:8765/';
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
  const results = [];

  for (const vp of [
    { name: '1920x1080', width: 1920, height: 1080 },
    { name: '1366x768', width: 1366, height: 768 },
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
    await page.waitForTimeout(800);

    // 1. Verificar ausencia de desbordamiento horizontal
    const overflow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    if (overflow.sw > overflow.cw + 2) {
      throw new Error(`[${vp.name}] Desbordamiento horizontal: ${overflow.sw} > ${overflow.cw}`);
    }

    // 2. Verificar ausencia total de textos académicos/presentación
    const bodyText = await page.evaluate(() => document.body.innerText);
    for (const term of FORBIDDEN) {
      if (bodyText.includes(term)) {
        throw new Error(`[${vp.name}] Texto prohibido encontrado en pantalla inicial: "${term}"`);
      }
    }

    if (vp.name === '1920x1080') {
      // 3. Probar las 5 cámaras 3D
      for (const camLabel of ['Isométrica', 'Longitudinal', 'Detalle obstáculo', 'Inspección Tx', 'Inspección Rx']) {
        const btn = page.getByRole('button', { name: camLabel, exact: true });
        if (await btn.count()) {
          await btn.click();
          await page.waitForTimeout(200);
        }
      }

      // 4. Probar Explorador de experimentos (IndexedDB) + persistencia tras recarga
      await page.getByRole('button', { name: 'Experimentos', exact: true }).click();
      await page.waitForTimeout(250);
      await page.getByRole('button', { name: /Guardar actual/i }).click();
      await page.waitForTimeout(350);
      const expCountBefore = await page.locator('aside[aria-label="Explorador de experimentos"] strong').first().innerText();
      if (!expCountBefore.includes('(1)') && !expCountBefore.match(/\([1-9]\d*\)/)) {
        throw new Error(`No se guardó el experimento en IndexedDB: ${expCountBefore}`);
      }
      await page.getByRole('button', { name: 'Experimentos', exact: true }).click();

      // 5. Probar Presupuesto RF opcional en ParameterSidebar
      await page.locator('summary:has-text("Presupuesto RF")').click();
      await page.getByRole('button', { name: /Calcular presupuesto RF/i }).click();
      await page.waitForSelector('text=FSPL:', { timeout: 8000 });

      // 6. Probar cambios rápidos de parámetro b (carrera de red)
      const bInput = page.locator('#param-b');
      for (const val of ['0.30', '0.10', '-0.20', '0.50', '0.25', '0.439']) {
        await bInput.fill(val);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(800);
      const finalBVal = await bInput.inputValue();
      if (finalBVal !== '0.439') {
        throw new Error(`Carrera de parámetros: esperado 0.439, obtenido ${finalBVal}`);
      }

      // 7. Laboratorio: verificar ausencia de "Interpretación del resultado" y presencia de aviso de sincronización
      await page.getByRole('button', { name: 'Laboratorio', exact: true }).click();
      await page.waitForTimeout(900);
      const labText = await page.evaluate(() => document.body.innerText);
      for (const term of FORBIDDEN) {
        if (labText.includes(term)) {
          throw new Error(`[Laboratorio] Texto prohibido encontrado: "${term}"`);
        }
      }
      // Seleccionar ESC-08 y ejecutar para comprobar el aviso de "Vista previa aislada"
      await page.locator('select[aria-label="Seleccionar escenario"]').selectOption('ESC-08');
      await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
      await page.waitForSelector('text=Vista previa aislada', { timeout: 8000 });

      // 8. Simulación -> Contraste experimental 26 GHz -> Gaussiano vs HORIZON
      await page.getByRole('button', { name: 'Simulación', exact: true }).click();
      await page.waitForTimeout(600);
      await page.locator('.dv-default-tab:has-text("Contraste experimental")').click();
      await page.waitForTimeout(700);
      await page.getByRole('button', { name: 'Gaussiano vs HORIZON', exact: true }).click();
      await page.waitForSelector('text=Gaussiano Rep 4 / Rep 5', { timeout: 10000 });

      // 9. Análisis M&S -> Sensibilidad y MC + Optimización robusta
      await page.getByRole('button', { name: 'Análisis M&S', exact: true }).click();
      await page.waitForTimeout(900);
      await page.waitForSelector('text=Histograma y CDF empírica', { timeout: 10000 });
      await page.getByRole('button', { name: 'Optimización robusta', exact: true }).click();
      await page.waitForSelector('text=Solución robusta', { timeout: 12000 });
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`[${vp.name}] Errores runtime: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }
    if (externalRequests.length > 0) {
      throw new Error(`[${vp.name}] Peticiones CDN externas detectadas: ${JSON.stringify(externalRequests)}`);
    }

    results.push({ viewport: vp.name, status: 'PASS', overflow });
    await context.close();
  }

  await browser.close();
  console.log('PLAYWRIGHT v1.3.0 QA PASS:', JSON.stringify(results));
}

run().catch((err) => {
  console.error('PLAYWRIGHT v1.3.0 QA FAIL:', err);
  process.exit(1);
});
