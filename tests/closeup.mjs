import { chromium } from 'playwright';
const era = +(process.env.ERA || 0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.evaluate((e) => window.__legacy.getState().apply((g) => ({ ...g, era: e, queue: [] })), era);
await page.waitForTimeout(3500);
await page.mouse.move(700, 470);
for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(120); }
await page.waitForTimeout(2500);
await page.screenshot({ path: `tests/shots/close${era}.jpg`, quality: 85 });
await browser.close();
