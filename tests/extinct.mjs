import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
// resolve first event, then kill every blood relative through real engine via a forced risky state
await page.locator('.event-modal .choice').first().click();
await page.evaluate(() => { const st = window.__legacy.getState(); st.apply((g) => { const n = structuredClone(g); for (const c of Object.values(n.characters)) if (c.blood && c.id !== n.headId) { c.status = 'dead'; c.deathYear = n.year; c.deathCause = 'тест'; } n.characters[n.headId].birthYear = -95; return n; }); });
for (let i = 0; i < 12; i++) {
  const ph = await page.evaluate(() => window.__legacy.getState().game.phase);
  if (ph === 'ending') break;
  if (await page.locator('.heirs').count()) { await page.getByText('Утвердить наследника').click(); continue; }
  if (await page.locator('.cands').count()) { await page.getByText('Пока не время').click(); continue; }
  if (await page.locator('.event-modal').count()) { await page.locator('.event-modal .choice:not([disabled])').last().click(); continue; }
  if (await page.locator('.era-overlay').count()) { await page.getByText('Войти в новую эпоху').click(); continue; }
  await page.getByText('Прожить 5 лет').click(); await page.waitForTimeout(300);
}
await page.waitForTimeout(1500);
console.log(JSON.stringify(await page.evaluate(() => window.__legacy.getState().game.ending)));
await page.screenshot({ path: 'tests/shots/extinct.jpg', quality: 75 });
console.log('errors', errors);
await browser.close();
