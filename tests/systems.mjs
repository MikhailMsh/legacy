import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 880 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const S = (fn, arg) => page.evaluate(fn, arg);
const shot = (n) => page.screenshot({ path: `tests/shots/sys-${n}.jpg`, quality: 78 });
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(1200);
await page.locator('.event-modal .choice').first().click(); await page.waitForTimeout(400);
for (let i = 0; i < 3; i++) { const b = page.locator('.story-card button, .modal .btn.primary').first(); if (await b.count()) await b.click().catch(() => {}); await page.waitForTimeout(200); }
// give the family knowledge and wealth, open the inventions panel
await S(() => { const st = window.__legacy.getState(); st.apply((g) => ({ ...g, flags: { ...g.flags, lore: true, community: true }, stats: { ...g.stats, knowledge: 120, wealth: 70, honor: 40 }, queue: [] })); });
await page.locator('.top-buttons .icon-btn').first().click(); await page.waitForTimeout(500);
await shot('1-inventions');
await page.locator('.inv-item .btn.primary:not([disabled])').first().click(); await page.waitForTimeout(400);
await page.locator('.inv-item .btn.primary:not([disabled])').first().click(); await page.waitForTimeout(800);
console.log('inventions', await S(() => window.__legacy.getState().game.inventions.map((i) => i.id).join(',')));
await page.keyboard.press('Escape');
// advance with the world knowing farming → era becomes available
await S(() => { const st = window.__legacy.getState(); st.apply((g) => ({ ...g, world: { known: ['farming'], news: [] }, turnsInEra: 7, inv: false })); st.setInv(false); });
await S(() => window.__legacy.getState().advance());
await page.waitForTimeout(1500);
for (let i = 0; i < 6; i++) { const ev = page.locator('.event-modal .choice, .modal .cand, .story-card button, .modal .btn.primary').first(); if (await ev.count()) { await ev.click().catch(() => {}); await page.waitForTimeout(350); } }
console.log('eraReady', await S(() => window.__legacy.getState().game.eraReady), 'era', await S(() => window.__legacy.getState().game.era));
await page.waitForTimeout(600); await shot('2-ready');
const go = page.locator('.era-go'); console.log('era button', await go.count());
if (await go.count()) { await go.click(); await page.waitForTimeout(600); await shot('3-era-dialog'); await page.getByText('Пока остаться').click({ force: true }); await page.waitForTimeout(300); }
console.log('after decline era', await S(() => window.__legacy.getState().game.era));
await S(() => window.__legacy.setState({ story: null })); await page.waitForTimeout(300);
// ledger report
const lh = page.locator('.ledger-head'); if (await lh.count()) { await lh.click(); await page.waitForTimeout(300); }
await shot('4-ledger');
await S(() => window.__legacy.setState({ story: null }));
// relic shelf click
await page.locator('.shelf-item').first().click(); await page.waitForTimeout(500); await shot('5-relic');
// character profile & actions
await page.locator('.fam').nth(1).click().catch(() => {}); await page.waitForTimeout(500); await shot('6-char');
// rival
await S(() => { const st = window.__legacy.getState(); st.apply((g) => ({ ...g, flags: { ...g.flags, feud: true }, rival: { name: 'Змея', strength: 50, since: g.year }, era: 5 })); st.setShop(true); });
await page.waitForTimeout(2500); await shot('7-rival');
// accept era later
await S(() => { const st = window.__legacy.getState(); st.setShop(false); st.apply((g) => ({ ...g, era: 0 })); });
await page.waitForTimeout(2000);
if (await page.locator('.era-go').count()) { await page.locator('.era-go').click(); await page.getByText('Да, перейти').click(); await page.waitForTimeout(700); await shot('8-transform'); await page.waitForTimeout(3500); await shot('9-new-era'); }
console.log('final era', await S(() => window.__legacy.getState().game.era));
console.log('errors', errors.slice(0, 6));
await browser.close();
