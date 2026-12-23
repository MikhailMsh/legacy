import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
const settle = async () => page.evaluate(() => { const S = window.__legacy; S.setState({ story: null, losses: [] }); const E = window.__E; let g = S.getState().game; let n = 0;
  while (g.queue.length && n++ < 30) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 0) : q.kind === 'marriage' ? E.resolveMarriage(g, 0) : q.kind === 'succession' ? E.resolveSuccession(g, E.successionCandidates(g)[0].id, 'equal') : q.kind === 'era' ? E.declineEra(g) : E.resolveFinale(g, 'ai'); }
  S.setState({ game: { ...g, tips: ['ask'], flags: { ...g.flags, noTutorial: true } } }); });
await settle();
for (let t = 0; t < 12; t++) { await page.evaluate(() => window.__legacy.getState().advanceNow()); await settle(); }
await page.waitForTimeout(2000);
await settle();
await page.addStyleTag({ content: 'body > #root > *:not(canvas):not(div:has(canvas)) { display: none !important } .hud, .panel, .modal-wrap, .tour, .toast { display: none !important }' });
// freeze the trip in the "out" phase to watch the walk
await page.evaluate(() => { const S = window.__legacy; const g = S.getState().game; const E = window.__E; S.setState({ trip: { phase: 'out', ids: E.explorersFor(g).map((c) => c.id), name: 'Поход', era: g.era } }); });
for (let i = 0; i < 3; i++) { await page.waitForTimeout(1100); await page.screenshot({ path: `tests/shots/out${i}.jpg`, quality: 70 }); }
await page.evaluate(() => window.__legacy.setState({ trip: { ...window.__legacy.getState().trip, phase: 'back' } }));
await page.waitForTimeout(900); await page.screenshot({ path: 'tests/shots/out3.jpg', quality: 70 });
await browser.close();
