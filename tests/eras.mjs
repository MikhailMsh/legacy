// Screenshots of every era's house with a full family, for the eye. usage: node tests/eras.mjs [tag] [eras]
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'e'; const eras = (process.argv[3] ?? '0123456').split('').map(Number);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
for (const era of eras) {
  await page.goto('http://127.0.0.1:5173/'); await page.waitForFunction(() => window.__legacy?.getState().loading >= 1 && window.__INV && window.__E, null, { timeout: 90000 });
  await page.evaluate((era) => {
    const S = window.__legacy, E = window.__E; let g = E.createGame(42); g = E.chooseFounder(g, Object.keys(g.characters)[0]); g = E.resolveEvent(g, 0); g = { ...g, queue: [] };
    const head = g.characters[g.headId]; g.year = 200;
    head.birthYear = 160;
    [['Вера', 'f', 34], ['Ар', 'm', 24], ['Лада', 'f', 20], ['Мал', 'm', 8], ['Дед', 'm', 66]].forEach(([n, sex, a], i) => { g.characters['t' + i] = { ...structuredClone(head), id: 't' + i, name: n, sex, birthYear: 200 - a, look: { ...head.look, hair: i, cloth: i + 1, style: i }, wasHead: false }; });
    const inv = (window.__INV ?? []).filter((v) => v.era <= era && !v.branch).map((v) => v.id);
    S.setState({ screen: 'game', overlay: null, story: null, losses: [], trip: null, game: { ...g, era, turn: 6 + era * 7, turnsInEra: 3, tips: ['ask'], inventions: inv.length ? inv.map((id) => ({ id, year: 1, era: 0, by: 'Ар' })) : g.inventions,
      flags: { ...g.flags, noTutorial: true, hunt: true, lore: true, community: true, did_craft: true }, stats: { wealth: 120, knowledge: 60, honor: 60, unity: 70 } } });
  }, era);
  await page.waitForTimeout(+(process.argv[4] ?? 7000));
  console.log(era, await page.evaluate(() => JSON.stringify(window.__gl.info.render)));
  await page.screenshot({ path: `tests/shots/${tag}${era}.jpg`, quality: 82 });
}
console.log(errs.slice(0, 5));
await browser.close();
