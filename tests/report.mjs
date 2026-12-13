import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const w of [1100, 1500]) {
  const page = await browser.newPage({ viewport: { width: w, height: 760 } });
  await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2000);
  await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
  const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
  await page.locator('.event-modal .choice').first().click(); await page.locator('.story-card button').click();
  await page.locator('button.advance').click(); await page.waitForTimeout(800);
  while (await page.locator('.story-card button').count()) { await page.locator('.story-card button').click(); await page.waitForTimeout(300); }
  while (await page.locator('.event-modal .choice:not([disabled])').count() || await page.locator('.cand').count()) {
    if (await page.locator('.cand').count()) await page.locator('.cand').first().click(); else await page.locator('.event-modal .choice:not([disabled])').first().click();
    await page.waitForTimeout(300);
    while (await page.locator('.story-card button').count()) { await page.locator('.story-card button').click(); await page.waitForTimeout(300); }
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `tests/shots/report${w}.jpg`, quality: 80 });
  await page.close();
}
await browser.close();
