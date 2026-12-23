import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 600 } }); await p.goto('http://127.0.0.1:5173/'); await p.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 90000 });
for (const era of [0, 2, 4, 6]) { await p.evaluate((era) => { const S = window.__legacy, E = window.__E; let g = E.createGame(42); g = E.chooseFounder(g, Object.keys(g.characters)[0]); S.setState({ screen: 'game', overlay: null, story: null, game: { ...g, era, queue: [], tips: ['ask'], flags: { ...g.flags, noTutorial: true } }, veil: false }); }, era);
  await p.waitForTimeout(300); await p.evaluate(() => window.__legacy.setState({ veil: true })); await p.waitForSelector('.veil'); await p.addStyleTag({ content: '.foot{animation:none!important;opacity:.9!important}' }); await p.waitForTimeout(500); await p.screenshot({ path: `tests/shots/v${era}.jpg`, quality: 88, clip: { x: 200, y: 150, width: 800, height: 270 } }); }
await b.close();
