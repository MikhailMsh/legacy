import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [tag, list] of [['painted', []], ['proc', ['planks', 'dirt', 'rock', 'plaster', 'flagstone', 'mosaic', 'parquet', 'wallpaper', 'bricks', 'adobe', 'lightwood']]]) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  await page.addInitScript((l) => { globalThis.__procTex = l; }, list);
  await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(3000);
  await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
  const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
  for (const era of [1, 3, 4]) {
    await page.evaluate((era) => window.__legacy.getState().apply((g) => ({ ...g, era, queue: [] })), era);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `tests/shots/mat-${tag}-${era}.jpg`, quality: 75 });
  }
  await page.close();
}
await browser.close();
