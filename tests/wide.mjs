import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
for (const era of [3, 5]) {
  await page.evaluate((era) => { window.__legacy.getState().apply((g) => ({ ...g, era, queue: [], tips: ['unity','wealth','knowledge','honor','shelf','shop'] })); window.__legacy.setState({ story: null }); }, era);
  await page.waitForTimeout(7000);
  // zoom out as far as allowed
  await page.mouse.move(640, 400);
  for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(40); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `tests/shots/wide-${era}.jpg`, quality: 78 });
}
await browser.close();
