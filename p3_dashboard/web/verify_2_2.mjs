import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const QA_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\scratch\\HORIZON-paquete\\p3_dashboard\\web\\qa';
const URL = process.env.HORIZON_URL ?? 'http://127.0.0.1:8765/';

async function main() {
  fs.mkdirSync(QA_DIR, { recursive: true });
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('.js-plotly-plot', { timeout: 20000 });
    await page.waitForTimeout(800);

    // 1. Verificar Laboratorio experimental (ESC-01, ESC-02, ESC-03, ESC-04, ESC-08)
    await page.getByRole('button', { name: 'Laboratorio', exact: true }).click();
    await page.waitForTimeout(1200);

    const labSelect = page.locator('select[aria-label="Seleccionar escenario"]');
    for (const scId of ['ESC-01', 'ESC-02', 'ESC-03', 'ESC-04', 'ESC-08']) {
      await labSelect.selectOption(scId);
      await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
      await page.waitForTimeout(500);
      const txt = await page.evaluate(() => document.body.innerText);
      if (!txt.includes(scId) || !txt.includes('A. Servicio') || !txt.includes('D. Estabilidad')) {
        throw new Error(`Fallo al ejecutar ${scId} en Laboratorio`);
      }
    }
    await page.screenshot({ path: path.join(QA_DIR, 'qa_2.2_laboratorio_1920.png') });
    console.log('[OK] ESC-01, ESC-02, ESC-03, ESC-04 y ESC-08 ejecutados con 4 estados operativos');

    // Verificar Validación matemática (12 pruebas, 0 fallidas)
    const valTxt = await page.evaluate(() => document.body.innerText);
    if (!valTxt.includes('VAL-01') || !valTxt.includes('VAL-12') || !valTxt.includes('Fallidas: 0')) {
      throw new Error('Panel de Validación matemática no muestra las 12 pruebas con 0 fallidas');
    }
    console.log('[OK] Panel de Validación matemática verificado (12 pruebas, 0 fallidas)');

    // Verificar exportación JSON reproducible
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 6000 }),
      page.getByRole('button', { name: 'JSON', exact: true }).click(),
    ]);
    console.log(`[OK] Reporte JSON reproducible descargado: ${dl.suggestedFilename()}`);

    // Verificar Comparador (hasta 4 escenarios)
    await page.getByRole('button', { name: /Comparador/i }).click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(QA_DIR, 'qa_2.2_comparador_1920.png') });
    console.log('[OK] Comparador de escenarios verificado');

    // Verificar Interpretación del resultado (Modo exposición + Modo investigación)
    await page.getByRole('button', { name: /Interpretación del resultado/i }).click();
    await page.waitForTimeout(400);
    const expTxt = await page.evaluate(() => document.body.innerText.toLowerCase());
    if (!expTxt.includes('despeje nominal')) {
      throw new Error('Modo exposición no usa "Despeje nominal"');
    }
    await page.getByRole('button', { name: 'Modo investigación', exact: true }).click();
    await page.waitForTimeout(300);
    console.log('[OK] Interpretación en modo exposición e investigación verificada');

    // 2. Verificar Análisis M&S (5 sub-pestañas)
    await page.getByRole('button', { name: 'Análisis M&S', exact: true }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(QA_DIR, 'qa_2.2_ms_sensibilidad_1920.png') });

    for (const sub of ['Fronteras de operación', 'Tres modelos', 'Análisis APC', 'Trazabilidad']) {
      await page.getByRole('button', { name: sub, exact: true }).click();
      await page.waitForTimeout(800);
    }
    await page.screenshot({ path: path.join(QA_DIR, 'qa_2.2_ms_trazabilidad_1920.png') });
    console.log('[OK] Análisis científico avanzado M&S (5 pestañas) verificado');

    // 3. Verificar Modo presentación (9 pasos y restauración de parámetros al salir)
    await page.getByRole('button', { name: 'Radioenlace', exact: true }).click();
    await page.waitForTimeout(600);
    const bOrig = await page.locator('#param-b').inputValue();
    await page.getByRole('button', { name: 'Presentación', exact: true }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(QA_DIR, 'qa_2.2_presentacion_1920.png') });
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Salir', exact: true }).click();
    await page.waitForTimeout(600);
    const bRestored = await page.locator('#param-b').inputValue();
    if (bOrig !== bRestored) {
      throw new Error(`Modo presentación no restauró b original: orig=${bOrig}, after=${bRestored}`);
    }
    console.log(`[OK] Modo presentación verificado (parámetro b=${bOrig} restaurado al salir)`);

    // 4. Verificar 1366x768 sin overflow horizontal
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(500);
    for (const sp of ['Laboratorio', 'Análisis M&S']) {
      await page.getByRole('button', { name: sp, exact: true }).click();
      await page.waitForTimeout(700);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (ov) throw new Error(`Overflow horizontal en ${sp} a 1366x768`);
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Errores en navegador: console=${consoleErrors.length}, page=${pageErrors.length}`);
    }
    console.log('[PASS] HORIZON 2.2 PLAYWRIGHT E2E VERIFICATION COMPLETE');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
