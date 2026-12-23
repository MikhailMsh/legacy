import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
const shot = (n) => page.screenshot({ path: `tests/shots/d-${n}.jpg`, quality: 75 });
// resolve whatever is pending through the engine, then advance via the real button
const settle = async () => {
  await page.evaluate(() => { const S = window.__legacy; S.setState({ story: null, losses: [] }); const E = window.__E; let g = S.getState().game; let n = 0;
    while (g.queue.length && n++ < 30) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 0) : q.kind === 'marriage' ? E.resolveMarriage(g, 0) : q.kind === 'succession' ? E.resolveSuccession(g, E.successionCandidates(g)[0].id, 'equal') : q.kind === 'era' ? E.declineEra(g) : E.resolveFinale(g, 'ai'); }
    S.setState({ game: { ...g, tips: ['ask'], flags: { ...g.flags, noTutorial: true } } }); });
  await page.waitForTimeout(300);
};
await settle();
for (let t = 0; t < 9; t++) { await page.evaluate(() => window.__legacy.getState().advanceNow()); await settle(); }
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, stats: { ...g.stats, wealth: 300 } })));
await page.waitForTimeout(1500); await shot('bar');
for (let i = 0; i < 2; i++) { await page.locator('.deed').nth(1).click(); await page.waitForTimeout(150); await page.locator('.advance').click(); await page.waitForTimeout(700); await settle(); }
await page.waitForTimeout(300); await shot('built');
const exOk = await page.locator('.deed').nth(0).isEnabled();
console.log('explore enabled', exOk, await page.locator('.deed').nth(0).innerText());
if (exOk) {
  await page.locator('.deed').nth(0).click(); await page.waitForTimeout(200);
  await page.locator('.advance').click(); await page.waitForTimeout(1500); await shot('out');
  await page.waitForTimeout(1700); await shot('away1');
  await page.waitForTimeout(2000); await shot('away2');
  await page.locator('.travel-card .btn').click(); await page.waitForTimeout(1600); await shot('back');
}
console.log(errs.slice(0, 5));
await browser.close();
