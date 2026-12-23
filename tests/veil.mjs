import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 600 } }); await p.goto('http://127.0.0.1:5173/'); await p.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 90000 });
await p.evaluate(() => { const S = window.__legacy, E = window.__E; let g = E.createGame(42); g = E.chooseFounder(g, Object.keys(g.characters)[0]); S.setState({ screen: 'game', overlay: null, game: { ...g, queue: [] }, veil: true }); });
await p.waitForSelector('.veil'); for (let i = 0; i < 2; i++) { await p.waitForTimeout(1100); await p.screenshot({ path: `tests/shots/veil${i}.jpg`, quality: 85 }); }
await b.close();
