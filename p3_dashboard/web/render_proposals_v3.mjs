import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_FILE = 'C:\\Users\\ESTUDIANTE\\.gemini\\antigravity\\brain\\a4ba2add-6193-4b60-b87a-8c05b8228388\\scratch\\redesign_v3\\propuestas_diseno_v3.png';
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; font-family: "Inter", "Segoe UI", sans-serif; }
  body { margin: 0; padding: 24px; background: #0b111a; color: #e2e8f0; }
  h1 { margin: 0 0 4px; font-size: 20px; letter-spacing: 0.3px; }
  .sub { color: #94a3b8; font-size: 13px; margin-bottom: 18px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
  .card { background: #111827; border: 1px solid #263244; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
  .card.selected { border: 2px solid #0ea5e9; box-shadow: 0 0 0 3px rgba(14,165,233,0.18); }
  .head { padding: 10px 14px; border-bottom: 1px solid #263244; display: flex; justify-content: space-between; align-items: center; }
  .badge { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.5px; }
  .badge.sel { background: #0ea5e9; color: #082f49; }
  .badge.alt { background: #1e293b; color: #94a3b8; }
  .mock { height: 290px; position: relative; border-bottom: 1px solid #263244; overflow: hidden; }
  .body { padding: 12px 14px; font-size: 12px; line-height: 1.5; color: #cbd5e1; }
  .swatches { display: flex; gap: 6px; margin: 8px 0; }
  .sw { width: 22px; height: 14px; border-radius: 2px; border: 1px solid rgba(255,255,255,0.15); }
</style>
</head>
<body>
  <h1>HORIZON v3.0 · Tres propuestas visuales diferenciadas (Estación de Ingeniería RF)</h1>
  <div class="sub">Referencias: CST Studio Suite · Ansys HFSS · Keysight PathWave ADS · COMSOL Multiphysics · MATLAB R2024b · ParaView</div>
  <div class="grid">
    <!-- PROPUESTA A -->
    <div class="card selected">
      <div class="head">
        <strong>Propuesta A · CST / HFSS Carbon-Slate RF</strong>
        <span class="badge sel">Seleccionada</span>
      </div>
      <div class="mock" style="background:#0f172a;display:flex;flex-direction:column;">
        <div style="height:24px;background:#111827;border-bottom:1px solid #263244;display:flex;align-items:center;justify-content:space-between;padding:0 10px;font-size:10px;color:#38bdf8;font-weight:700;">
          <span>HORIZON RF WORKSTATION</span><span style="color:#94a3b8;font-family:Consolas;">26.0 GHz · b=0.439 m</span>
        </div>
        <div style="height:26px;background:#172030;border-bottom:1px solid #263244;display:flex;align-items:center;gap:6px;padding:0 8px;font-size:9px;color:#cbd5e1;">
          <span style="background:#0ea5e9;color:#082f49;padding:2px 6px;border-radius:2px;font-weight:700;">General</span>
          <span>Long.</span><span>Transv.</span><span style="border-left:1px solid #334155;padding-left:6px;">Detalle Sync</span>
        </div>
        <div style="flex:1;display:flex;">
          <div style="width:46px;background:#111827;border-right:1px solid #263244;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:8px;">
            <div style="width:24px;height:24px;border-radius:3px;background:#0ea5e922;border:1px solid #0ea5e9;"></div>
            <div style="width:20px;height:14px;background:#263244;border-radius:2px;"></div>
            <div style="width:20px;height:14px;background:#263244;border-radius:2px;"></div>
          </div>
          <div style="flex:1;background:linear-gradient(180deg,#1a2638 0%,#2d4158 65%,#1c2735 100%);position:relative;display:flex;align-items:center;justify-content:center;">
            <svg viewBox="0 0 280 150" width="95%" height="95%">
              <ellipse cx="140" cy="75" rx="115" ry="22" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.4"/>
              <ellipse cx="140" cy="75" rx="108" ry="13" fill="rgba(245,158,11,0.18)" stroke="#f59e0b" stroke-width="1.1" stroke-dasharray="4 2"/>
              <line x1="25" y1="75" x2="255" y2="75" stroke="#10b981" stroke-width="1.6"/>
              <rect x="131" y="72" width="18" height="44" fill="#334155" stroke="#f59e0b" stroke-width="1.5"/>
              <circle cx="25" cy="75" r="5" fill="#e2e8f0"/><circle cx="255" cy="75" r="5" fill="#e2e8f0"/>
            </svg>
            <div style="position:absolute;right:8px;bottom:8px;width:92px;height:66px;background:#0f172a;border:1px solid #38bdf8;border-radius:3px;padding:4px;font-size:8px;color:#38bdf8;">
              DETALLE h(t)
              <svg viewBox="0 0 80 46" width="100%" height="44">
                <circle cx="40" cy="22" r="18" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="1"/>
                <circle cx="40" cy="22" r="11" fill="none" stroke="#f59e0b" stroke-width="1" stroke-dasharray="2 2"/>
                <rect x="30" y="20" width="20" height="24" fill="#475569" stroke="#f59e0b"/>
              </svg>
            </div>
          </div>
          <div style="width:95px;background:#e5ebf2;padding:6px;display:flex;flex-direction:column;gap:4px;">
            <div style="background:#fff;border:1px solid #94a3b8;flex:1;padding:4px;color:#0f172a;font-size:8px;font-weight:700;">MATLAB Sheet
              <svg viewBox="0 0 80 60" width="100%"><polyline points="4,12 28,12 46,50 56,16 76,12" fill="none" stroke="#0072bd" stroke-width="2"/></svg>
            </div>
          </div>
        </div>
      </div>
      <div class="body">
        <div class="swatches">
          <div class="sw" style="background:#111827"></div><div class="sw" style="background:#1c2a3c"></div>
          <div class="sw" style="background:#0ea5e9"></div><div class="sw" style="background:#f59e0b"></div><div class="sw" style="background:#ffffff"></div>
        </div>
        <strong>Por qué se selecciona:</strong> Marco oscuro grafito-acero tipo CST/HFSS + visor 3D sobre cielo de estudio oscuro donde destacan metales PBR y Fresnel translúcido + escena de detalle sincronizada + hojas de gráficas MATLAB en blanco puro de máxima legibilidad. Cambio visual radical e inequívoco frente a v2.5.0.
      </div>
    </div>

    <!-- PROPUESTA B -->
    <div class="card">
      <div class="head">
        <strong>Propuesta B · COMSOL Silver-Aluminum</strong>
        <span class="badge alt">Evaluada</span>
      </div>
      <div class="mock" style="background:#e6ebf2;display:flex;flex-direction:column;">
        <div style="height:24px;background:#1b3a5c;color:#fff;padding:0 10px;display:flex;align-items:center;font-size:10px;font-weight:700;">HORIZON · COMSOL Steel Style</div>
        <div style="height:26px;background:#dce3ec;border-bottom:1px solid #b6c2d1;display:flex;gap:6px;align-items:center;padding:0 8px;font-size:9px;color:#1e293b;">
          <span style="background:#fff;border:1px solid #94a3b8;padding:2px 6px;">Geometría</span><span>Malla</span><span>Resultados</span>
        </div>
        <div style="flex:1;display:flex;">
          <div style="width:74px;background:#f1f5f9;border-right:1px solid #cbd5e1;padding:6px;font-size:8px;color:#334155;">Árbol modelo<br/>▸ Parámetros<br/>▸ Enlace<br/>▸ Estudio</div>
          <div style="flex:1;background:linear-gradient(180deg,#cfdbe8 0%,#edf2f7 100%);display:flex;align-items:center;justify-content:center;">
            <svg viewBox="0 0 240 140" width="90%"><ellipse cx="120" cy="70" rx="95" ry="18" fill="rgba(0,114,189,0.18)" stroke="#0072bd"/></svg>
          </div>
        </div>
      </div>
      <div class="body">
        <div class="swatches">
          <div class="sw" style="background:#1b3a5c"></div><div class="sw" style="background:#dce3ec"></div>
          <div class="sw" style="background:#f8fafc"></div><div class="sw" style="background:#0072bd"></div>
        </div>
        <strong>Diagnóstico:</strong> Estética técnica limpia de escritorio claro, pero demasiado cercana cromáticamente a v2.5.0 (superficies blancas y azul marino), con menor contraste para materiales metálicos PBR y envolventes translúcidas en el visor 3D.
      </div>
    </div>

    <!-- PROPUESTA C -->
    <div class="card">
      <div class="head">
        <strong>Propuesta C · ADS Dark Oscilloscope</strong>
        <span class="badge alt">Evaluada</span>
      </div>
      <div class="mock" style="background:#090d12;display:flex;flex-direction:column;">
        <div style="height:24px;background:#0d131b;border-bottom:1px solid #1f2937;color:#22d3ee;padding:0 10px;display:flex;align-items:center;font-size:10px;font-weight:700;">HORIZON · SPECTRUM CONSOLE</div>
        <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px;">
          <div style="background:#0d131b;border:1px solid #1e293b;padding:8px;">
            <svg viewBox="0 0 120 90" width="100%"><polyline points="4,15 45,15 70,76 88,24 115,15" fill="none" stroke="#22d3ee" stroke-width="2"/></svg>
          </div>
          <div style="background:#0d131b;border:1px solid #1e293b;padding:8px;">
            <svg viewBox="0 0 120 90" width="100%"><circle cx="60" cy="45" r="30" fill="none" stroke="#f59e0b" stroke-width="1.5"/></svg>
          </div>
        </div>
      </div>
      <div class="body">
        <div class="swatches">
          <div class="sw" style="background:#090d12"></div><div class="sw" style="background:#111827"></div>
          <div class="sw" style="background:#22d3ee"></div><div class="sw" style="background:#f59e0b"></div>
        </div>
        <strong>Diagnóstico:</strong> Alto impacto visual tipo instrumento VNA, pero las gráficas científicas en fondo negro se apartan del estándar MATLAB de publicación y reducen la claridad al leer múltiples curvas, contornos y exportaciones.
      </div>
    </div>
  </div>
</body>
</html>`;

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1520, height: 610 } });
    await page.setContent(html);
    await page.waitForTimeout(150);
    await page.screenshot({ path: OUT_FILE, fullPage: true });
    console.log('PROPOSALS BOARD SAVED:', OUT_FILE);
  } finally {
    await browser.close();
  }
}

run();
