// Watches the built game for flashes and black surfaces: mean brightness of the picture over time.
import { chromium } from 'playwright'; import sharp from 'sharp';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('requestfailed', (r) => errs.push(r.url().slice(0, 80)));
await p.goto(process.argv[2]); await p.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 90000 });
await p.getByText('Новая игра').click(); await p.getByText('Начать историю').click(); await p.waitForTimeout(800);
await p.evaluate(() => { const S = window.__legacy; const g = S.getState().game; S.setState({ overlay: null, story: null, game: { ...g, queue: [], tips: ['ask'], flags: { ...g.flags, fire: true, noTutorial: true } } }); });
const run = async (n) => { const out = []; for (let i = 0; i < n; i++) { const { data } = await sharp(await p.screenshot({ type: 'jpeg', quality: 60 })).resize(32, 20).greyscale().raw().toBuffer({ resolveWithObject: true }); out.push(Math.round(data.reduce((a, x) => a + x, 0) / data.length)); } return out; };
await p.waitForTimeout(3000); console.log('покой', (await run(20)).join(' '));
for (const e of [1, 5]) { await p.evaluate((e) => { const S = window.__legacy; S.setState({ game: { ...S.getState().game, era: e } }); }, e); console.log('переход в', e, (await run(24)).join(' ')); }
console.log(errs.slice(0, 5)); await b.close();
