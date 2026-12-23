// The real thing by real clicks: menu, new game, a few decades, panels, a journey through the action bar.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160)));
await page.goto(process.argv[2] ?? 'http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 90000 });
const shot = async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: `tests/shots/q-${n}.jpg`, quality: 84 }); };
await page.evaluate(() => window.__legacy.getState().updateSettings({ quality: 'low' }));
await shot('menu');
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click(); await page.waitForTimeout(600);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
await shot('event');
await page.locator('.choice').first().click(); await shot('story'); await page.locator('.story-card .btn.primary').first().click(); await shot('tour');
await page.getByText('Нет, сам разберусь').click();
const quiet = () => page.evaluate(() => { const S = window.__legacy; const s = S.getState(); S.setState({ story: null, losses: [], game: { ...s.game, queue: [] } }); });
for (let i = 0; i < 4; i++) { await quiet(); await page.locator('.advance').click(); await page.waitForTimeout(500); }
await quiet(); await shot('report');
await page.evaluate(() => { const S = window.__legacy; const g = S.getState().game; const h = g.characters[g.headId]; g.characters.z1 = { ...structuredClone(h), id: 'z1', name: 'Ива', sex: 'f', birthYear: g.year - 22, traits: ['curious'], spouseId: undefined, trial: undefined }; S.setState({ game: { ...g, queue: [], flags: { ...g.flags, lore: true, community: true, explored_last: false }, stats: { wealth: 90, knowledge: 9, honor: 30, unity: 70 } } }); });
await page.locator('[data-tour=inv]').click(); await page.locator('.side-body').evaluate((e) => e.scrollTo(0, 260)); await shot('inv');
await page.getByText(/Отложить/).first().click(); await shot('inv2'); await page.locator('.side > .x').click();
await page.locator('[data-tour=shop]').click(); await shot('shop'); await page.locator('.side > .x').click();
await page.locator('[data-tour=shelf]').click(); await shot('shelf'); await page.locator('.side > .x').click();
await page.locator('.party .fam').first().click(); await shot('char'); await page.locator('.side > .x').click();
await page.locator('.slot.deed').first().click(); await shot('outfit');
await page.locator('.outfit .btn.primary').click(); await page.locator('.advance').click(); await page.waitForTimeout(3200); await shot('veil');
await page.waitForFunction(() => window.__legacy.getState().trip?.phase === 'place' && !window.__legacy.getState().veil, null, { timeout: 60000 }); await page.waitForTimeout(3500); await shot('place');
await page.getByText('Осмотреться').click(); await page.getByText('Домой').click(); await page.waitForTimeout(3000); await shot('home');
console.log(await page.evaluate(() => JSON.stringify([window.__legacy.getState().trip, !!window.__legacy.getState().game.visit])), errs.slice(0, 6)); await browser.close();
