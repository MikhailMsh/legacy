import { chromium } from 'playwright';
const era = +(process.env.ERA || 3);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
// inject a varied family standing still, facing the camera
await page.evaluate((e) => window.__legacy.getState().apply((g) => {
  const n = structuredClone(g); n.era = e; n.queue = [];
  const base = Object.values(n.characters)[0];
  const mk = (id, sex, age, style, beard, hair, skin) => ({ ...structuredClone(base), id, name: id, sex, birthYear: n.year - age, look: { ...base.look, style, beard, hair, skin, cloth: style }, spouseId: undefined, status: 'alive' });
  [['m1', 'm', 30, 0, true, 1, 0], ['f1', 'f', 27, 0, false, 3, 1], ['m2', 'm', 40, 1, false, 0, 2], ['f2', 'f', 22, 1, false, 5, 0], ['k1', 'm', 8, 0, false, 2, 1], ['e1', 'm', 66, 1, true, 0, 0], ['e2', 'f', 64, 0, false, 1, 3]].forEach((a) => { n.characters[a[0]] = mk(...a); });
  return n;
}), era);
await page.waitForTimeout(2500);
await page.locator('.fam').nth(1).click();
await page.mouse.move(700, 430);
for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(100); }
await page.waitForTimeout(2500);
await page.screenshot({ path: `tests/shots/chars${era}.jpg`, quality: 85 });
await browser.close();
