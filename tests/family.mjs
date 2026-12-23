import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(800);
const st = page.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
const settle = async () => page.evaluate(() => { const S = window.__legacy; S.setState({ story: null, losses: [] }); const E = window.__E; let g = S.getState().game; let n = 0;
  while (g.queue.length && n++ < 30) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 1) : q.kind === 'marriage' ? E.resolveMarriage(g, 0) : q.kind === 'succession' ? E.resolveSuccession(g, E.successionCandidates(g)[0].id, 'equal') : q.kind === 'era' ? E.declineEra(g) : E.resolveFinale(g, 'ai'); }
  S.setState({ game: { ...g, difficulty: 'easy', tips: ['ask'], flags: { ...g.flags, noTutorial: true } } }); });
await settle();
for (let t = 0; t < 5; t++) { await page.evaluate(() => window.__legacy.getState().advanceNow()); await settle(); }
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, era: 3 })));
await page.waitForTimeout(4000);
await page.addStyleTag({ content: '.hud, .panel, .modal-wrap, .tour, .toast { display: none !important }' });
await page.evaluate(() => { const c = window.__cam; c.zoom *= 1.6; c.updateProjectionMatrix(); });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'tests/shots/family.jpg', quality: 80 });
console.log(await page.evaluate(() => { const g = window.__legacy.getState().game; return Object.values(g.characters).filter((c) => c.status === 'alive').map((c) => `${c.name} ${c.sex} ${g.year - c.born}`).join(', '); }));
await browser.close();
