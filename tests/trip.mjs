// Journeys for the eye: node tests/trip.mjs <tag> "era.land.weather ..." [open]
import { chromium } from 'playwright';
const [tag = 'j', list = '0.0.clear', open] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: open ? { width: 1100, height: 620 } : { width: 1440, height: 810 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => /prop|Error/.test(m.text()) && errs.push(m.text().slice(0, 200)));
for (const it of list.split(' ')) {
  await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1 && window.__M, null, { timeout: 90000 });
  const [era, land, weather, finds] = it.split('.'); // optional 4th: ids joined by a comma
  await page.evaluate(async ([era, land, weather, finds]) => {
    const S = window.__legacy, E = window.__E; let g = E.createGame(40 + era * 3 + land); g = E.chooseFounder(g, Object.keys(g.characters)[0]); g = E.resolveEvent(g, 0); g = { ...g, queue: [], year: 200, era, turn: 8, turnsInEra: 3, stats: { wealth: 160, knowledge: 60, honor: 50, unity: 70 }, tips: ['ask'], flags: { ...g.flags, noTutorial: true, lore: true, community: true } };
    const h = g.characters[g.headId]; h.birthYear = 165;
    [['Вера', 'f', 24, ['curious']], ['Ар', 'm', 30, ['brave']], ['Лада', 'f', 20, []]].forEach(([n, sex, a, tr], i) => { g.characters['t' + i] = { ...structuredClone(h), id: 't' + i, name: n, sex, birthYear: 200 - a, traits: tr, look: { ...h.look, hair: i, cloth: i + 1, style: i } }; });
    g = E.setPlan(E.chooseDeed(g, 'explore'), {}); g.deedPlan = { party: ['t0', 't1', 't2'], food: false, arms: false, gifts: false };
    g = E.advanceTurn(g); g = { ...g, queue: [], visit: { ...g.visit, land, weather, party: ['t0', 't1', 't2'].filter((x) => g.characters[x].status === 'alive'), lead: 't0' } };
    if (finds) g.visit.finds = finds.split(',');
    await window.__pack?.(era);
    const L = E.LANDS[era][land]; await window.__M.preloadProps([...L.far, ...L.trees, ...L.small, 'hex_grass', 'hex_river_A', 'hex_road_A', ...g.visit.finds.flatMap((id) => E.findOf(g.visit, id).parts.map((p) => p[0]))]);
    S.setState({ screen: 'game', overlay: null, story: null, losses: [], spot: null, walk: null, acting: null, outcome: -1, game: g, trip: { phase: 'place', ids: g.visit.party, name: '', era } });
  }, [+era, +land, weather, finds]);
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `tests/shots/${tag}${era}${land}.jpg`, quality: 84 }); console.log(it, await page.evaluate(() => JSON.stringify(window.__gl.info.render)));
  if (open) { await page.evaluate(() => window.__legacy.getState().updateSettings({ quality: 'low' }));
    await page.getByText('Осмотреться').click(); await page.waitForTimeout(400); await page.locator('.find-tag').nth(1).click(); await page.waitForFunction(() => window.__legacy.getState().spot, null, { timeout: 45000 }).catch(() => errs.push('не дошли'));
    console.log(await page.evaluate(() => { const s = window.__legacy.getState(); return JSON.stringify([s.spot, s.walk, s.outcome, s.acting, document.querySelector('.place-foot')?.innerText]); }));
  await page.waitForTimeout(700); await page.screenshot({ path: `tests/shots/${tag}${era}${land}-card.jpg`, quality: 84 });
    await page.locator('.find-choice:not(:disabled)').first().click(); await page.waitForTimeout(1100); await page.screenshot({ path: `tests/shots/${tag}${era}${land}-act.jpg`, quality: 84 });
    await page.waitForFunction(() => window.__legacy.getState().outcome >= 0, null, { timeout: 15000 }).catch(() => errs.push('нет итога')); await page.waitForTimeout(700); await page.screenshot({ path: `tests/shots/${tag}${era}${land}-out.jpg`, quality: 84 });
  }
}
console.log(errs.slice(0, 8)); await browser.close();
