import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: `tests/shots/sb-${n}.jpg`, quality: 80 });
await page.goto('http://127.0.0.1:5173/'); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(2500);
await page.evaluate(() => document.querySelector('.modal-wrap').style.display = 'none'); await shot('1-dark'); await page.evaluate(() => document.querySelector('.modal-wrap').style.display = '');
await page.locator('.event-modal .choice').nth(1).click(); await page.waitForTimeout(600); await shot('2-story-chips');
await page.locator('.story-card button').click(); await page.waitForTimeout(2500); await shot('3-fire');
// force a crisis
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, queue: [{ kind: 'event', eventId: 'raid' }] })));
await page.waitForTimeout(800); await shot('4-crisis');
await page.locator('.event-modal .choice').nth(1).click(); await page.waitForTimeout(600); await shot('5-crisis-result');
console.log('errors', errors); await browser.close();
