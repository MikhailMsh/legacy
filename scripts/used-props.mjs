// Lists props the game never mentions, and deletes them with --rm.
import fs from 'fs'; import path from 'path';
const src = fs.readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/test/.test(f)).map((f) => fs.readFileSync(path.join('src', f), 'utf8')).join('\n');
const names = fs.readdirSync('src/assets/props').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
const dead = names.filter((n) => !new RegExp(`['"\`]${n}['"\`]`).test(src));
const words = new Set([...src.matchAll(/\[?'([a-zA-Z0-9_]+)', ?-?[\d.]+/g)].map((m) => m[1]));
console.log('нет файла:', [...words].filter((w) => /_/.test(w) && !names.includes(w)));
let kb = 0; for (const n of dead) { const f = `src/assets/props/${n}.glb`; kb += fs.statSync(f).size / 1024; if (process.argv[2] === '--rm') fs.unlinkSync(f); }
console.log('не используются:', dead.length, Math.round(kb) + ' КБ; остаётся', names.length - dead.length);
if (process.argv[2] === '--rm') { const l = JSON.parse(fs.readFileSync('scripts/props-list.json')); l.KAYKIT = l.KAYKIT.filter((n) => !dead.includes(n)); for (const n of dead) delete l.VINISH[n]; fs.writeFileSync('scripts/props-list.json', JSON.stringify(l, null, 0)); const s = JSON.parse(fs.readFileSync('src/assets/prop-sizes.json')); for (const n of dead) delete s[n]; fs.writeFileSync('src/assets/prop-sizes.json', JSON.stringify(s)); }
