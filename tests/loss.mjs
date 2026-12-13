import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
const skip = page.getByText('Пропустить'); if (await skip.count()) await skip.click();
await page.waitForTimeout(1000);
await page.locator('.event-modal .choice').first().click(); await page.waitForTimeout(300);
await page.evaluate(() => window.__legacy.setState({ story: null }));
// add two relatives, then advance with them doomed: one dies of age, one is exiled
await page.evaluate(() => { const st = window.__legacy.getState(); st.apply((g) => { const h = g.characters[g.headId]; const mk = (id, name, sex, age) => ({ ...structuredClone(h), id, name, sex, birthYear: g.year - age, spouseId: undefined, notes: [], blood: true, fatherId: h.id, generation: h.generation + 1, traits: [] }); return { ...g, queue: [], characters: { ...g.characters, a1: mk('a1', 'Тала', 'f', 90), a2: mk('a2', 'Вар', 'm', 25), a3: mk('a3', 'Кая', 'f', 20) } }; }); });
await page.evaluate(() => window.__legacy.getState().act((g) => window.__legacy.E?.exile?.(g, 'a2') ?? g));
await page.evaluate(() => window.__legacy.getState().advance());
await page.waitForTimeout(1200);
for (let i = 0; i < 6 && !(await page.locator('.loss-card').count()); i++) { const b = page.locator('.event-modal .choice, .modal .cand, .story-card:not(.loss-card) button').first(); if (await b.count()) await b.click().catch(() => {}); await page.waitForTimeout(400); }
await page.evaluate(() => window.__legacy.setState({ story: null })); await page.waitForTimeout(500);
console.log(await page.evaluate(() => { const s = window.__legacy.getState(); return JSON.stringify({ losses: s.losses, story: s.story?.title, q: s.game.queue.map(q=>q.kind), a1: s.game.characters.a1?.status, ov: s.overlay }); }));
console.log('loss modal', await page.locator('.loss-card').count(), await page.locator('.loss').allInnerTexts());
await page.screenshot({ path: 'tests/shots/loss.jpg', quality: 80 });
console.log(await page.evaluate(() => document.querySelector('.report')?.outerHTML.slice(0, 1500)));
console.log(errs);
await browser.close();
