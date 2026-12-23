import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 60000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
await page.evaluate(() => {
  const S = window.__legacy; const E = window.__E; let g = S.getState().game; let n = 0;
  while (g.queue.length && n++ < 30) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 0) : E.resolveMarriage(g, 0); }
  const head = g.characters[g.headId];
  ['Ар', 'Бор', 'Вера', 'Мал'].forEach((nm, i) => { g.characters['t' + i] = { ...structuredClone(head), id: 't' + i, name: nm, sex: i === 2 ? 'f' : 'm', birthYear: g.year - [24, 31, 28, 8][i], spouseId: undefined, traits: [], trial: undefined, wasHead: false }; });
  S.setState({ story: null, losses: [], game: { ...g, turn: 3, tips: ['ask'], flags: { ...g.flags, noTutorial: true }, stats: { ...g.stats, wealth: 14 } } });
});
await page.waitForTimeout(1200);
await page.locator('.deed').nth(0).click(); await page.waitForTimeout(900);
await page.screenshot({ path: 'tests/shots/outfit.jpg', quality: 80 });
console.log(await page.locator('[data-outfit]').innerText());
console.log(errs.slice(0, 5));
await browser.close();
