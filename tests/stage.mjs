import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.evaluate(() => { window.__legacy.getState().apply((g) => ({ ...g, era: 5, queue: [], tips: ['unity','wealth','knowledge','honor','shelf','shop'], flags: { ...g.flags, bought_vacation: true }, stats: { ...g.stats, unity: 70 }, inventions: ['fire','internet'].map((id) => ({ id, year: 0, era: 5, by: 'т', gen: 1 })) })); window.__legacy.setState({ story: null }); });
await page.waitForTimeout(7000); await page.screenshot({ path: 'tests/shots/st-modern.jpg', quality: 78 });
// era transition mid-animation
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, era: 6 })));
await page.waitForTimeout(700); await page.screenshot({ path: 'tests/shots/st-trans1.jpg', quality: 78 });
await page.waitForTimeout(1200); await page.screenshot({ path: 'tests/shots/st-trans2.jpg', quality: 78 });
// era dialog
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, era: 2, eraReady: true, turnsInEra: 7, queue: [{ kind: 'era', from: 2, to: 3 }] })));
await page.waitForTimeout(3000); await page.screenshot({ path: 'tests/shots/st-eracard.jpg', quality: 78 });
// ending screen
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, queue: [], phase: 'ending', ending: { kind: 'complete', choice: 'stars', tone: 'bright', era: 6, year: g.year } })));
await page.waitForTimeout(1500); await page.screenshot({ path: 'tests/shots/st-ending.jpg', quality: 78, fullPage: true });
console.log(errs.slice(0, 4));
await browser.close();
