import { chromium } from 'playwright';
import fs from 'fs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
const urls = await page.evaluate(async () => {
  const M = await import('/src/scene/models.ts');
  const out = [];
  for (let i = 0; i < 16; i++) {
    const c = { id: 'x' + i, sex: i % 2 ? 'f' : 'm', generation: i % 3, look: { skin: i % 3, hair: (i * 5) % 7, style: i % 4, cloth: i % 4, build: 1, face: i % 5 } };
    const l = M.lookFor(c, 30, 0);
    out.push([l.model + '+' + l.head, await M.renderPortrait(c, 30, 0)]);
  }
  return out;
});
for (const [i, [n, u]] of urls.entries()) { fs.writeFileSync(`tests/shots/p${i}.png`, Buffer.from(u.split(',')[1], 'base64')); console.log(i, n); }
await browser.close();
