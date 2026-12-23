import { chromium } from 'playwright';
const [tag = 't', w = 1440, h = 810, more] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => /rror|prop/.test(m.text()) && errs.push(m.text().slice(0, 300)));
await p.goto('http://127.0.0.1:5173/'); await p.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 90000 }); await p.waitForTimeout(7000);
await p.screenshot({ path: `tests/shots/${tag}.jpg`, quality: 88 });
if (process.env.FIRE) for (let i = 0; i < 6; i++) { await p.waitForTimeout(500); await p.screenshot({ path: `tests/shots/fire${i}.png`, clip: { x: 540, y: 250, width: 360, height: 420 } }); }
if (more) { await p.locator('.cta').last().click(); await p.waitForTimeout(3000); await p.screenshot({ path: `tests/shots/${tag}-new.jpg`, quality: 88 }); }
console.log(errs.slice(0, 5), await p.evaluate(() => window.__tgl ? JSON.stringify(window.__tgl.info.render) : '')); await b.close();
