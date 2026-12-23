// The built game, played by real clicks to the first journey: does everything load, how long does it take?
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (/pack|glb/.test(r.url()) && !r.url().startsWith('data')) console.log(r.status(), r.url().split('/').pop()); });
const t0 = Date.now(); await p.goto(process.argv[2], { waitUntil: 'commit' }); await p.waitForSelector('#boot .foot', { state: 'attached' }); console.log('следы на экране, с:', (Date.now() - t0) / 1000); await p.screenshot({ path: 'tests/shots/boot.jpg' }); await p.waitForSelector('.cta'); await p.waitForFunction(() => !document.getElementById('boot') || document.querySelector('#boot.gone'), null, { timeout: 60000 }); console.log('загрузка, с:', (Date.now() - t0) / 1000);
await p.locator('.cta').last().click(); await p.getByText('Начать историю').click(); await p.waitForTimeout(800); const st = p.getByText('Начать', { exact: true }); if (await st.count()) await st.click();
await p.locator('.choice').first().click(); await p.locator('.story-card .btn.primary').first().click(); await p.getByText('Нет, сам разберусь').click();
for (let i = 0; i < 90; i++) {
  if (await p.locator('.place-head').count()) break;
  if (await p.locator('.depart').count()) { await p.locator('.depart .btn.primary').click(); await p.waitForTimeout(9000); continue; }
  const pr = p.locator('.modal .choice:not(:disabled), .modal .btn.primary:not(:disabled)').first();
  if (await pr.count()) { await pr.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(400); continue; }
  const deed = p.locator('.slot.deed').first(); if (await deed.count() && !(await deed.getAttribute('class')).includes(' on')) { await deed.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(400); if (await p.locator('.outfit').count()) { await p.locator('.outfit .btn.primary').click(); } }
  await p.locator('.advance:not(:disabled)').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700);
}
await p.waitForSelector('.veil', { state: 'detached', timeout: 60000 }); await p.waitForTimeout(4000); await p.screenshot({ path: 'tests/shots/dist.jpg', quality: 85 }); console.log(errs.slice(0, 5)); await b.close();
