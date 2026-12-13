import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
const out = await page.evaluate(async () => {
  const M = await import('/src/scene/models.ts');
  const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => null);
  const res = [];
  for (const [body, head] of [['ranger', 'knight2'], ['rogue2', 'rogue_hooded2'], ['knight', 'barbarian']]) {
    const [g, h, clips] = await Promise.all([M.loadModel(body), M.loadModel(head), M.clipsFor(body)]);
    const inst = M.instantiate(g, body, { model: body, head, scale: 1, hide: /(Cape)/, tintVariant: 0 }, 0, h);
    inst.updateMatrixWorld(true);
    const info = [];
    inst.traverse((o) => { if (o.isMesh && /_Head/i.test(o.name)) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; info.push(`${o.name} vis=${o.visible} geomY=${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}`); } if (o.isBone && o.name === 'head') { const v = o.getWorldPosition(new o.position.constructor()); info.push('headbone y=' + v.y.toFixed(2)); } });
    res.push(body + '+' + head + ': ' + info.join(' | ') + ' clips=' + clips.length);
  }
  return res;
});
console.log(out.join('\n'));
await browser.close();
