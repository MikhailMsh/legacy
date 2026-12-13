import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
await page.addInitScript(() => localStorage.setItem('legacy.settings.v1', JSON.stringify({ music: .5, sfx: .5, quality: 'low', introSeen: true, muted: true, difficulty: 'normal' })));
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(3000);
console.log(await page.evaluate(() => window.__legacy.getState().settings.quality));
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
for (const era of [2, 3]) {
  await page.evaluate((era) => window.__legacy.getState().apply((g) => ({ ...g, era, queue: [] })), era);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `tests/shots/low-${era}.jpg`, quality: 75 });
}
await browser.close();
