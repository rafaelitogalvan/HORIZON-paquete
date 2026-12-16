import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = process.env.HORIZON_URL ?? 'http://127.0.0.1:8765/';
const PITCH_DIR = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\scratch\\HORIZON-paquete\\p5_pitch';
const CAP_DIR = path.join(PITCH_DIR, 'capturas');
const TMP_VID_DIR = path.join(PITCH_DIR, '_vid_tmp');

async function main() {
  fs.mkdirSync(CAP_DIR, { recursive: true });
  fs.mkdirSync(TMP_VID_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  try {
    // 1. Capturas 1920x1080 limpias para el deck de 20 láminas
    const capCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await capCtx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('.js-plotly-plot', { timeout: 20000 });
    await page.waitForTimeout(1200);

    // Fijar t = 2.0 s para mostrar bloqueo geométrico en 3D y respuesta temporal
    const scrubber = page.locator('.hz-timeline-bar input[type="range"]').first();
    if ((await scrubber.count()) > 0) {
      await scrubber.evaluate((el) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, '2');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await page.waitForTimeout(600);
    }
    await page.screenshot({ path: path.join(CAP_DIR, '01_radioenlace_3d_bloqueo.png') });
    await page.screenshot({ path: path.join(CAP_DIR, '03_diagrama_funcional.png') });
    await page.screenshot({ path: path.join(CAP_DIR, '05_respuesta_temporal_v0.png') });

    // Simulación: Comparación ITU-R y Contraste experimental 26 GHz
    await page.getByRole('button', { name: 'Simulación', exact: true }).click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(CAP_DIR, '10_comparacion_modelos_itur.png') });

    await page.locator('.dv-tab', { hasText: 'Contraste experimental — 26 GHz' }).click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(CAP_DIR, '11_contraste_26ghz.png') });

    // Dinámica no lineal: Telaraña APC y Radar de desempeño
    await page.getByRole('button', { name: 'Dinámica no lineal', exact: true }).click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(CAP_DIR, '04_apc_telarana.png') });

    await page.locator('.dv-tab', { hasText: 'Radar de desempeño normalizado' }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(CAP_DIR, '12_radar_desempeno.png') });

    // Atlas codim 2
    await page.getByRole('button', { name: 'Atlas de regímenes', exact: true }).click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(CAP_DIR, '07_atlas_codim2.png') });

    // Optimización y Pareto
    await page.getByRole('button', { name: 'Optimización', exact: true }).click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(CAP_DIR, '09_optimizacion_pareto.png') });

    // Laboratorio (ESC-08 saturación + 4 estados + 12 pruebas de validación)
    await page.getByRole('button', { name: 'Laboratorio', exact: true }).click();
    await page.waitForTimeout(1200);
    await page.locator('select[aria-label="Seleccionar escenario"]').selectOption('ESC-08');
    await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(CAP_DIR, '02_estados_4d_lab.png') });
    await page.screenshot({ path: path.join(CAP_DIR, '06_validacion_12_pruebas.png') });

    // Análisis M&S (Sensibilidad global)
    await page.getByRole('button', { name: 'Análisis M&S', exact: true }).click();
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(CAP_DIR, '08_ms_sensibilidad_tres_modelos.png') });

    await capCtx.close();
    console.log('[OK] Capturas 1920x1080 guardadas en p5_pitch/capturas/');

    // 2. Grabar clip de video (~36 s) 1920x1080 del Studio en vivo
    const vidCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: TMP_VID_DIR, size: { width: 1920, height: 1080 } },
    });
    const vp = await vidCtx.newPage();
    await vp.goto(URL, { waitUntil: 'networkidle' });
    await vp.waitForSelector('.js-plotly-plot', { timeout: 20000 });
    await vp.waitForTimeout(1500);

    // Escena 1: Radioenlace 3D en reproducción (~9 s)
    const playBtn = vp.locator('.hz-timeline-bar button', { hasText: /Reproducir|Play/i }).first();
    if ((await playBtn.count()) > 0) await playBtn.click();
    await vp.waitForTimeout(8000);
    const pauseBtn = vp.locator('.hz-timeline-bar button', { hasText: /Pausar|Pause/i }).first();
    if ((await pauseBtn.count()) > 0) await pauseBtn.click();
    await vp.waitForTimeout(1000);

    // Escena 2: Laboratorio ESC-04 -> ESC-08 (~9 s)
    await vp.getByRole('button', { name: 'Laboratorio', exact: true }).click();
    await vp.waitForTimeout(3000);
    await vp.locator('select[aria-label="Seleccionar escenario"]').selectOption('ESC-08');
    await vp.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    await vp.waitForTimeout(5000);

    // Escena 3: Atlas codimensión 2 (~7 s)
    await vp.getByRole('button', { name: 'Atlas de regímenes', exact: true }).click();
    await vp.waitForTimeout(6000);

    // Escena 4: Optimización y Pareto (~7 s)
    await vp.getByRole('button', { name: 'Optimización', exact: true }).click();
    await vp.waitForTimeout(6000);

    const videoObj = vp.video();
    await vidCtx.close();
    if (videoObj) {
      const savedPath = await videoObj.path();
      const targetPath = path.join(PITCH_DIR, 'clip_dashboard.webm');
      fs.copyFileSync(savedPath, targetPath);
      fs.rmSync(TMP_VID_DIR, { recursive: true, force: true });
      const mb = (fs.statSync(targetPath).size / (1024 * 1024)).toFixed(2);
      console.log(`[OK] Clip grabado: ${targetPath} (${mb} MB)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
