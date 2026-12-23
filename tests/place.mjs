import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
const settle = async () => page.evaluate(() => { const S = window.__legacy; S.setState({ story: null, losses: [] }); const E = window.__E; let g = S.getState().game; let n = 0;
  while (g.queue.length && n++ < 30) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 0) : q.kind === 'marriage' ? E.resolveMarriage(g, 0) : q.kind === 'succession' ? E.resolveSuccession(g, E.successionCandidates(g)[0].id, 'equal') : q.kind === 'era' ? E.declineEra(g) : E.resolveFinale(g, 'ai'); }
  S.setState({ game: { ...g, tips: ['ask'], flags: { ...g.flags, noTutorial: true } } }); });
await settle();
const era = Number(process.argv[2] ?? 0);
await page.evaluate((era) => { const S = window.__legacy; const g = S.getState().game;
  S.setState({ game: { ...g, era, stats: { ...g.stats, wealth: 120, knowledge: 40 }, visit: { era, party: [g.headId], picks: 2, log: [] } }, veil: true });
  setTimeout(() => S.setState({ trip: { phase: 'place', ids: [g.headId], name: 'Поход', era } }), 300);
  setTimeout(() => S.setState({ veil: false, dive: performance.now() }), 1500); }, era);
await page.waitForTimeout(700); await page.screenshot({ path: `tests/shots/p${era}-veil.jpg`, quality: 75 });

await page.waitForTimeout(1500); await page.screenshot({ path: `tests/shots/p${era}-dive.jpg`, quality: 75 });
console.log(await page.evaluate(() => { const c = window.__cam; return JSON.stringify({ z: c.zoom, p: c.position, up: c.up }); }));
await page.waitForTimeout(2500); console.log(await page.evaluate(() => { const c = window.__cam; return JSON.stringify({ z: c.zoom, p: c.position, up: c.up }); }));
await page.screenshot({ path: `tests/shots/p${era}-place.jpg`, quality: 75 });
const tag = page.locator('.spot-tag').first(); if (await tag.count()) { await tag.click({ force: true }); await page.waitForTimeout(600); await page.screenshot({ path: `tests/shots/p${era}-spot.jpg`, quality: 75 }); await page.locator('.spot-card .choice').nth(1).click(); await page.waitForTimeout(600); await page.screenshot({ path: `tests/shots/p${era}-res.jpg`, quality: 75 }); }
console.log(errs.slice(0, 4), await page.evaluate(() => JSON.stringify({ trip: window.__legacy.getState().trip?.phase, visit: !!window.__legacy.getState().game.visit })));
await browser.close();
