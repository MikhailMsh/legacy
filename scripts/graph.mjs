// The map of the code: who calls whom and where. Built on this machine, no model is asked, nothing is sent anywhere.
// npm run graph                      build or refresh
// npm run graph -- outline src/game/engine.ts    ask (outline, def, callers, callees, affected, explain, query)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const VERSION = '0.9.133', win = process.platform === 'win32', bin = path.join('.graph', win ? 'Scripts' : 'bin');
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
if (!fs.existsSync(bin)) { run(win ? 'python' : 'python3', ['-m', 'venv', '.graph']); run(path.join(bin, win ? 'python.exe' : 'python'), ['-m', 'pip', 'install', '-q', `graphifyy==${VERSION}`]); }
const ask = process.argv.slice(2), graphify = path.join(bin, win ? 'graphify.exe' : 'graphify');
try { run(graphify, ask.length ? ask : ['update', '.']); } catch (e) { process.exit(e.status ?? 1); }
