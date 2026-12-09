// Frame-exact renderer: steps window.renderFrame(t) at fixed fps, screenshots each frame.
// Usage: node render_scene.js <scene.html> <outdir> [fps] [start] [end]
const puppeteer = require('puppeteer-core');
const fs = require('fs');
(async () => {
  const [,, html, outdir, fpsArg, startArg, endArg] = process.argv;
  const fps = parseFloat(fpsArg || '30');
  fs.mkdirSync(outdir, {recursive: true});
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--window-size=1920,1080','--force-color-profile=srgb']
  });
  const page = await browser.newPage();
  await page.setViewport({width:1920, height:1080, deviceScaleFactor:1});
  page.on('console', m => { const t = m.text(); if (!t.includes('THREE.WebGLRenderer')) console.log('[page]', t.slice(0,200)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0,300)));
  await page.goto('file://' + require('path').resolve(html), {waitUntil:'networkidle0', timeout:120000});
  await page.waitForFunction('typeof window.renderFrame === "function" && typeof window.SCENE_DURATION === "number"', {timeout:120000});
  const dur = await page.evaluate('window.SCENE_DURATION');
  const start = parseFloat(startArg || '0'), end = endArg ? parseFloat(endArg) : dur;
  const n0 = Math.round(start*fps), n1 = Math.round(end*fps);
  console.log(`scene duration ${dur}s, rendering frames ${n0}..${n1-1} @${fps}fps`);
  const t0 = Date.now();
  for (let n = n0; n < n1; n++) {
    const t = n / fps;
    await page.evaluate(tt => window.renderFrame(tt), t);
    await page.screenshot({path: `${outdir}/f_${String(n).padStart(6,'0')}.jpg`, type:'jpeg', quality:92, clip:{x:0,y:0,width:1920,height:1080}});
    if ((n-n0) % 60 === 0) console.log(`frame ${n}/${n1} elapsed ${(Date.now()-t0)/1000|0}s`);
  }
  console.log(`done ${n1-n0} frames in ${(Date.now()-t0)/1000|0}s`);
  await browser.close();
})();
