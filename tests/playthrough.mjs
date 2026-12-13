// Plays a full game through the real UI. Usage: node tests/playthrough.mjs [outDir]
import { chromium } from 'playwright';
const url = process.env.URL || 'http://127.0.0.1:5173/';
const out = process.argv[2] || 'tests/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 860 } });
await ctx.addInitScript(() => { if (!localStorage.getItem('legacy.settings.v1')) localStorage.setItem('legacy.settings.v1', JSON.stringify({ music: 0, sfx: 0, quality: 'low', introSeen: false })); });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const shot = (n) => page.screenshot({ path: `${out}/pt-${n}.jpg`, quality: 75 });
const vis = async (sel) => (await page.locator(sel).count()) > 0 && (await page.locator(sel).first().isVisible());
const state = () => page.evaluate(() => { const g = window.__legacy.getState().game; return g && { phase: g.phase, era: g.era, turn: g.turn, q: g.queue.map((x) => x.kind), heads: g.heads.length, ending: g.ending }; });

await page.goto(url); await page.waitForTimeout(2500);
await page.getByText('Новая игра').click();
await page.locator('.name-row input').fill('Сокола');
await page.locator('.founder').nth(1).click();
await page.getByText('Начать историю').click();
await page.waitForTimeout(500);
while (await page.getByText('Далее').count()) await page.getByText('Далее').click();
await page.getByText('Начать', { exact: true }).click();
const seen = new Set(); let steps = 0; let reloaded = false; let interacted = 0;
while (steps++ < 400) {
  const s = await state();
  if (!s) { console.log('no game'); break; }
  if (s.phase === 'ending') break;
  if (await vis('.story-card')) { if (!seen.has('story')) { seen.add('story'); await shot('story'); } await page.locator('.story-card button').click(); continue; }
  if (await vis('.era-overlay')) { if (!seen.has('era' + s.era)) { seen.add('era' + s.era); await shot('era-card-' + s.era); } await page.getByText('Войти в новую эпоху').click(); await page.waitForTimeout(3200); await shot('after-era-' + (s.era + 1)); continue; }
  if (await vis('.heirs')) { if (!seen.has('succ')) { seen.add('succ'); await shot('succession'); } await page.locator('.testament').nth(steps % 3).click(); await page.getByText('Утвердить наследника').click(); continue; }
  if (await vis('.cands')) { if (!seen.has('mar')) { seen.add('mar'); await shot('marriage'); } await page.locator('.cand').first().click(); continue; }
  if (await vis('.finale')) { await shot('finale'); await page.locator('.finale .choice').first().click(); continue; }
  if (await vis('.event-modal')) {
    if (await page.getByText('Первый огонь').count()) { await page.locator('.event-modal .choice').first().click(); continue; }
    const n = await page.locator('.event-modal .choice:not([disabled])').count();
    await page.locator('.event-modal .choice:not([disabled])').nth(steps % n).click(); continue;
  }
  // free turn: occasionally interact, switch focus via the world, open panels
  if (s.turn === 2 && !seen.has('sel')) { seen.add('sel'); await page.locator('.fam').nth(2).click(); await page.waitForTimeout(400); await shot('character'); const b = page.locator('.interact'); if (await b.isEnabled()) { await b.click(); interacted++; } await page.locator('.side .x').click(); }
  if (s.turn === 4 && !seen.has('tree')) { seen.add('tree'); await page.keyboard.press('t'); await page.waitForTimeout(500); await page.locator('.tn').first().click(); await shot('tree'); await page.keyboard.press('Escape'); }
  if (s.turn === 6 && !reloaded) { reloaded = true; await page.reload(); await page.waitForTimeout(2500); await page.getByText('Продолжить').click(); await page.waitForTimeout(800); const s2 = await state(); console.log('reload ok:', s2.turn === s.turn, s2.turn); continue; }
  if (s.turn === 8 && !seen.has('chron')) { seen.add('chron'); await page.keyboard.press('l'); await page.waitForTimeout(400); await shot('chronicle'); await page.keyboard.press('Escape'); }
  await page.locator('.focus').nth(s.turn % 4).click();
  await page.locator('button.advance').click();
  await page.waitForTimeout(300);
  if (s.turn === 1) await shot('turn-report');
}
await page.waitForTimeout(1500);
await shot('ending');
console.log('final', JSON.stringify(await state()), 'steps', steps, 'interacted', interacted);
console.log('errors:', errors.length, errors.slice(0, 10).join('\n'));
await browser.close();
