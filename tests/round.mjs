import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const shot = (n) => page.screenshot({ path: `tests/shots/r-${n}.jpg`, quality: 78 });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(1200);
await shot('1-firstfire');
await page.locator('.event-modal .choice').first().click(); await page.waitForTimeout(400);
await page.evaluate(() => window.__legacy.setState({ story: null }));
await page.evaluate(() => window.__legacy.getState().advance()); await page.waitForTimeout(1200);
// walk through modals, screenshot each kind once
const seen = new Set();
for (let i = 0; i < 14; i++) {
  const kind = await page.evaluate(() => document.querySelector('.tip-card') ? 'tip' : document.querySelector('.loss-card') ? 'loss' : document.querySelector('.event-modal') ? 'event' : document.querySelector('.story-card') ? 'story' : document.querySelector('.modal') ? 'modal' : null);
  if (!kind) break;
  if (!seen.has(kind)) { seen.add(kind); await shot('2-' + kind); }
  const b = page.locator('.tip-card button, .loss-card button, .event-modal .choice:not([disabled]), .story-card button, .modal .cand, .modal .btn.primary').first();
  await b.click({ force: true }).catch(() => {}); await page.waitForTimeout(450);
}
console.log('modals seen', [...seen]);
// era button clickability: make era ready and click the button centre
await page.evaluate(() => { const st = window.__legacy.getState(); st.apply((g) => ({ ...g, queue: [], tips: ['unity','wealth','knowledge','honor','shelf','shop'], eraReady: true, turnsInEra: 7, inventions: ['fire','knife','bow','pot','needle','farming'].map((id) => ({ id, year: 0, era: 0, by: 'т', gen: 1 })), traditions: ['hearthkeepers', 'hospitality'] })); window.__legacy.setState({ story: null, losses: [] }); });
await page.waitForTimeout(800);
console.log(await page.evaluate(() => { const s = window.__legacy.getState(); return JSON.stringify({ ph: s.game.phase, er: s.game.eraReady, scr: s.screen, ov: s.overlay }); }));
console.log(await page.evaluate(() => [document.querySelectorAll('.era-go').length, document.querySelector('.goal')?.innerText, document.querySelectorAll('.hud').length]));
const box = await page.locator('.era-go').boundingBox({ timeout: 5000 });
const topEl = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return el?.className; }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
console.log('element at era button centre:', topEl);
await shot('3-era-button');
// many family members to see faces/bodies and spacing
await page.evaluate(() => { const st = window.__legacy.getState(); st.apply((g) => { const h = g.characters[g.headId]; const ch = { ...g.characters }; for (let i = 0; i < 9; i++) { const sex = i % 2 ? 'f' : 'm'; ch['p' + i] = { ...structuredClone(h), id: 'p' + i, name: 'П' + i, sex, birthYear: g.year - (16 + i * 5), generation: 1 + (i % 3), look: { ...h.look, style: i % 4, hair: (i * 3) % 7, cloth: i % 4, skin: i % 3, build: 1 }, notes: [], spouseId: undefined }; } return { ...g, characters: ch }; }); });
await page.waitForTimeout(6000); await shot('4-family');
console.log(errs.slice(0, 5));
await browser.close();
