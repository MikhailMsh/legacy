import { chromium } from 'playwright';
const url = process.env.URL || "http://127.0.0.1:5173/";
const out = process.argv[2] || 'tests/shots';
const eras = (process.env.ERAS || '0').split(',').map(Number);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto(url);
await page.waitForTimeout(4000);
await page.screenshot({ path: `${out}/menu.jpg`, quality: 80 });
await page.getByText('Новая игра').click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/newgame.jpg`, quality: 80 });
await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/intro.jpg`, quality: 80 });
await page.getByText('Пропустить').click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/game-event.jpg`, quality: 80 });
for (const e of eras) {
  await page.evaluate((era) => { const s = window.__legacy.getState(); s.apply((g) => ({ ...g, era, queue: [] })); }, e);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${out}/era${e}.jpg`, quality: 85 });
}
console.log(errors.slice(0, 20).join('\n'));
await browser.close();
