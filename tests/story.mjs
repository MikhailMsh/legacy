import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: `tests/shots/st-${n}.jpg`, quality: 80 });
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click(); await page.waitForTimeout(500); await shot('1-founder');
await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(1500); await shot('2-fire-event');
await page.locator('.event-modal .choice').first().click(); await page.waitForTimeout(600); await shot('3-story');
await page.getByText('Продолжить').click();
await page.waitForTimeout(400); await shot('4-hud');
await page.locator('button.advance').click(); await page.waitForTimeout(800);
for (let i = 0; i < 3; i++) { if (await page.locator('.event-modal').count()) { await page.locator('.event-modal .choice:not([disabled])').first().click(); await page.waitForTimeout(300); if (await page.getByText('Продолжить').count()) await page.getByText('Продолжить').click(); } }
await page.waitForTimeout(500); await shot('5-marriage');
if (await page.locator('.cands').count()) { await page.locator('.cand').first().click(); await page.waitForTimeout(500); await shot('6-wedding'); await page.getByText('Продолжить').click(); }
while (await page.locator('.story-card button').count()) { await page.locator('.story-card button').click(); await page.waitForTimeout(300); }
// force an era transition to film the warp
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, queue: [{ kind: 'era', from: 0, to: 1 }] })));
await page.waitForTimeout(800);
await page.getByText('Войти в новую эпоху').click();
for (const t of [300, 700, 1100]) { await page.waitForTimeout(t === 300 ? 500 : 700); await shot('7-warp-' + t); }
await page.waitForTimeout(3500); await shot('8-newera');
console.log('errors', errors);
await browser.close();
