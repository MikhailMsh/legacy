import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('SHELF')) && errs.push(m.text()));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(1000);
const all = ['fire','knife','bow','pot','needle','farming','loom','wheel','irrigation','brick','writing','bronze','aqueduct','coin','lever','chronicle','mill','glasses','compass','herbal','clock','steam','vaccine','telegraph','insurance','electricity'];
for (const era of [0, 1, 2, 3]) {
  await page.evaluate(([era, all]) => window.__legacy.getState().apply((g) => ({ ...g, era, queue: [], tips: ['unity','wealth','knowledge','honor','shelf','shop'], flags: { ...g.flags, fire: true }, inventions: all.map((id) => ({ id, year: 0, era: 0, by: 'тест', gen: 1 })) })), [era, all]);
  await page.evaluate(() => window.__legacy.setState({ story: null }));
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `tests/shots/e2-${era}.jpg`, quality: 75 });
}
console.log(errs.slice(-5)); console.log(await page.evaluate(() => { const st = window.__legacy.getState(); return st.game.inventions.length; }));
await browser.close();
