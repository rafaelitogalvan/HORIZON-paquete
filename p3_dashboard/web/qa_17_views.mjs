import { chromium } from 'playwright-core';
import fs from 'node:fs';
const paths=['radioenlace-3d','perfil-2d','arquitectura','respuesta-temporal','comparacion','contraste-26ghz','apc','estabilidad','planos-fase','bifurcaciones','atlas','superficies-3d','optimizacion','laboratorio','sensibilidad-mc','experimentos','multipanel'];
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const out='../../artifacts/visual-redesign/final'; fs.mkdirSync(out,{recursive:true});
for(const path of paths){let errors=[];page.removeAllListeners('pageerror');page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:5173/'+path);await page.waitForTimeout(['atlas','bifurcaciones','superficies-3d'].includes(path)?8000:2300);let result=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth-innerWidth,plots:document.querySelectorAll('.js-plotly-plot').length,canvases:document.querySelectorAll('canvas').length,body:document.body.innerText.length}));await page.screenshot({path:`${out}/${path}.png`});console.log(path,JSON.stringify(result),errors.length)}
await browser.close();
