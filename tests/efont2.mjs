import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.evaluate(() => window.__legacy.setState({ story: null }));
for (let to = 0; to <= 6; to++) {
  await page.evaluate((to) => window.__legacy.getState().apply((g) => ({ ...g, era: Math.max(0, to - 1), eraReady: true, turnsInEra: 7, tips: ['unity','wealth','knowledge','honor','shelf','shop'], queue: [{ kind: 'era', from: Math.max(0, to - 1), to }] })), to);
  await page.waitForTimeout(1800);
  const card = page.locator('.era-card'); await card.screenshot({ path: `tests/shots/efc${to}.png` });
}
await browser.close();
