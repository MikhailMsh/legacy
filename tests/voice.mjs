import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1, null, { timeout: 30000 });
await page.getByText('Новая игра').click(); await page.getByText('Начать историю').click();
await page.waitForTimeout(1200); await page.screenshot({ path: 'tests/shots/v-intro.jpg', quality: 75 });
const skip = page.getByText('Начать', { exact: true }); if (await skip.count()) await skip.click();
await page.waitForTimeout(1200); await page.screenshot({ path: 'tests/shots/v-fire.jpg', quality: 75 });
await page.evaluate(() => { const st = window.__legacy.getState(); st.apply((g) => ({ ...g, tips: ['ask'], flags: { ...g.flags, noTutorial: true }, queue: [{ kind: 'event', eventId: 'raid' }] })); });
await page.waitForTimeout(900); await page.screenshot({ path: 'tests/shots/v-raid0.jpg', quality: 75 });
await page.evaluate(() => window.__legacy.getState().apply((g) => ({ ...g, era: 3, queue: [{ kind: 'event', eventId: 'chalice', actorId: g.headId }] })));
await page.waitForTimeout(2500); await page.screenshot({ path: 'tests/shots/v-chalice.jpg', quality: 75 });
// chronicle of families
await page.evaluate(() => { localStorage.setItem('legacy.runs', JSON.stringify([{ key: 'a', when: Date.now(), family: 'Род Огня', difficulty: 'normal', ending: 'extinct', endingName: 'Последний из рода', era: 1, year: 340, generations: 6, cause: 'Не осталось кровных наследников.', why: ['120 г., Каменный век: «Буря» — Закрыть дыры кое-как (Единство −6, в роду на одного меньше)', '260 г., Первые поселения: «Засуха» — Закрыть амбары (Слава −4, Единство −5)'] }, { key: 'b', when: Date.now() - 86400000, family: 'Династия Соколовых', difficulty: 'hard', ending: 'stars', endingName: 'Звёздный ковчег', era: 6, year: 2210, generations: 31, cause: 'Финал: «Звёздный ковчег».', why: [] }])); window.__legacy.getState().setOverlay('runs'); });
await page.waitForTimeout(900); await page.screenshot({ path: 'tests/shots/v-runs.jpg', quality: 75 });
console.log(errs.slice(0, 3));
await browser.close();
