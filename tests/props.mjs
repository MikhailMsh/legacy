// Contact sheet of props: node tests/props.mjs <regex> <out>
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
p.on('pageerror', (e) => console.log(e.message)); p.on('console', (m) => m.type() === 'warning' && /prop/.test(m.text()) && console.log(m.text()));
await p.goto('http://127.0.0.1:5173/tests/lab.html'); await p.waitForFunction(() => window.__M, null, { timeout: 60000 });
const n = await p.evaluate(async (rx) => { const M = window.__M; const names = M.PROP_NAMES.filter((x) => new RegExp(rx).test(x)); const out = [];
  for (const x of names) { try { out.push([x, await M.propIcon(x)]); } catch (e) { out.push([x, '']); } }
  document.body.innerHTML = `<div style="display:flex;flex-wrap:wrap;background:#cfc6b4;font:10px sans-serif;color:#000">${out.map(([k, u]) => `<div style="width:92px;overflow:hidden"><img src="${u}" width=90><br>${k}</div>`).join('')}</div>`; document.body.style.overflow = 'auto'; document.body.style.position='static'; return names.length; }, process.argv[2]);
await p.waitForTimeout(500); await p.screenshot({ path: process.argv[3], fullPage: false }); console.log(n); await b.close();
