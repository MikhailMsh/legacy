import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.first().click();
await page.evaluate(() => window.__legacy.setState({ story: null }));
await page.waitForTimeout(1500);
let n = 0;
await page.getByText('Принести горящую ветвь').click();
for (let i = 0; i < 4; i++) { await page.waitForTimeout(900); const c = page.locator('.story-card .btn.primary, .modal .btn.primary').first(); if (await page.getByText('Да, покажите').count()) break; if (await c.count()) await c.click(); }
await page.screenshot({ path: `tests/shots/tour${n++}.jpg`, quality: 70 });
await page.getByText('Да, покажите').click();
for (let i = 0; i < 4; i++) { await page.waitForTimeout(700); await page.screenshot({ path: `tests/shots/tour${n++}.jpg`, quality: 70 }); await page.locator('.tour-box .btn').click(); }
// later steps: unlock stats, give shelf etc.
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, turn: 3, flags: { ...g.flags, lore: true, hunt: true, totem: true, hearth: true }, eraReady: true })));
for (let i = 0; i < 8; i++) { await page.waitForTimeout(700); if (!(await page.locator('.tour-box').count())) break; await page.screenshot({ path: `tests/shots/tour${n++}.jpg`, quality: 70 }); await page.locator('.tour-box .btn').click(); }
console.log('shots', n, errs.slice(0, 3));
await browser.close();
