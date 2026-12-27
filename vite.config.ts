import { defineConfig } from 'vite';
import { BOOT_SAY } from './src/game/data/waiting';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'fs';
import { Footsteps } from './src/ui/Footsteps';

/** The first picture of the game: the same scene the menu shows, so nothing jumps when it is ready. */
const cover = fs.readFileSync('src/assets/boot/cover.webp').toString('base64');
/** The loading screen is part of the page itself, so the footsteps walk while the game is still on its way. */
const boot = () => ({
  name: 'boot', transformIndexHtml: (html: string) => html.replace('<!--boot-->', `<style>body{margin:0;background:#120c08}#boot{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;padding:clamp(18px,5.5vh,64px) 20px clamp(16px,3.6vh,40px);background:linear-gradient(transparent 55%,rgba(12,7,4,.86)),url(data:image/webp;base64,${cover}) center/cover #1a1030;transition:opacity .4s ease,visibility 0s}#boot.gone{opacity:0;visibility:hidden;pointer-events:none;transition:opacity .9s ease,visibility 0s .9s}#boot.quiet>:not(svg,.grow,p,.bar){visibility:hidden}#boot .grow{flex:1}#boot .steps{--cut:#1d1610;color:#ffe2aa;width:min(520px,80vw);height:auto;overflow:visible}#boot .foot{fill:currentColor;opacity:0;animation:footfall 3.4s linear infinite}#boot p{margin:6px 0 0;font:600 20px system-ui,sans-serif;color:#f3e3cd}#boot p b{display:inline-block;min-width:3.2em;color:#ffd98a;font-variant-numeric:tabular-nums}#boot .bar{width:min(320px,60vw);height:5px;margin-top:10px;border-radius:3px;background:rgba(255,226,170,.18);overflow:hidden}#boot .bar i{display:block;height:100%;width:0;border-radius:3px;background:#ffd98a;transition:width .25s}@keyframes footfall{0%{opacity:0}3%{opacity:.95}42%{opacity:.8}74%,100%{opacity:0}}</style><div id="boot"><div class="logo">LEGACY</div><div class="tagline">Один род. От первого костра до звёзд.</div><div class="grow"></div>${renderToStaticMarkup(createElement(Footsteps, { era: 0 }))}<p><span id="boots">${BOOT_SAY[0]}</span> <b id="bootp">0%</b></p><div class="bar"><i id="bootb"></i></div></div><script>(function(){var p=0,t=Date.now(),a=document.getElementById('bootp'),b=document.getElementById('bootb');window.__share=function(v){window.__boot=function(){};p=v;var n=Math.floor(v*100)+'%';a.textContent=n;b.style.width=n};window.__boot=function(v){if(v>1)v=1;if(v<=p)return;p=v;var n=Math.floor(p*100)+'%';a.textContent=n;b.style.width=n};var L=${JSON.stringify(BOOT_SAY)},k=0,s0=document.getElementById('boots');window.__say=function(l){L=l;k=0;s0.textContent=l[0]};setInterval(function(){s0.textContent=L[++k%L.length]},1700);var id=setInterval(function(){if(!document.getElementById('boot')||p>=.6)return clearInterval(id);var s=document.getElementById('gamecode'),n=window.__size;window.__boot(n?(s?Math.min(.58,.04+.54*[].reduce.call(s.childNodes,function(a,c){return a+c.length},0)/n):.03):.55*(1-Math.exp((t-Date.now())/4000)))},120)})()</script>`),
});
/** In the single file the code goes last: the browser shows the page before it has read fourteen megabytes. */
const codeLast = () => ({ name: 'code-last', closeBundle() { const f = 'dist-single/index.html'; const t = fs.readFileSync(f, 'utf8'); const i = t.indexOf('<script type="module"'), j = t.indexOf('</script>', i) + 9; if (i < 0 || i > t.lastIndexOf('<div id="root">')) return; const code = t.slice(i, j).replace('<script type="module"', '<script id="gamecode" type="module"'); const rest = (t.slice(0, i) + t.slice(j)).replace('<div id="boot">', () => `<script>window.__size=${code.length}</script><div id="boot">`); const k = rest.lastIndexOf('</body>'); fs.writeFileSync(f, rest.slice(0, k) + code + rest.slice(k)); } });

/** Models of the later ages (src/assets/era-props.json) stay out of the code: each age has its file in public/pack. */
const MENU_TEX = /^(grass|dirt|flame)/; // pictures the menu itself needs
const CAVE_TEX = /^(rock|caveart|totem)\./; // pictures of the cave travel with the first age, all the others in a file of their own
const eraProps = () => {
  const pictures = (want: (f: string) => boolean) => Object.fromEntries(fs.readdirSync('src/assets/tex').filter((f) => !MENU_TEX.test(f) && want(f)).map((f) => ['tex:' + f.replace(/\.\w+$/, ''), `data:image/${f.endsWith('jpg') ? 'jpeg' : f.split('.').pop()};base64,${fs.readFileSync('src/assets/tex/' + f).toString('base64')}`]));
  const write = (name: string, key: string, o: object) => { const file = `public/pack/${name}.js`, text = `(window.__legacyProps||(window.__legacyProps={}))[${key}]=${JSON.stringify(o)};`; if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text); };
  const map = JSON.parse(fs.readFileSync('src/assets/era-props.json', 'utf8')) as Record<string, number[]>;
  return {
    name: 'era-props', enforce: 'pre' as const,
    // every browser that can run the game reads woff2: the second copy of each font only made the page heavier
    transform: (code: string, id: string) => (/@fontsource.*\.css/.test(id) ? code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, '') : null),
    buildStart() {
      fs.mkdirSync('public/pack', { recursive: true });
      for (let e = 0; e < 7; e++) {
        const o = Object.fromEntries(Object.entries(map).filter(([, l]) => l.includes(e)).map(([n]) => [n, fs.readFileSync(`src/assets/props/${n}.glb`).toString('base64')]));
        if (e === 0) Object.assign(o, pictures((f) => CAVE_TEX.test(f)));
        write(`props${e}`, String(e), o);
      }
      // the people with their movements, and the things every age may ask for: the page itself carries only the code, so the menu is there first
      const b64 = (f: string) => fs.readFileSync(f).toString('base64'), glbs = (d: string) => fs.readdirSync(d).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
      write('people', '"people"', Object.fromEntries(glbs('src/assets/models').map((n) => [n, b64(`src/assets/models/${n}.glb`)])));
      write('common', '"common"', Object.fromEntries(glbs('src/assets/props').filter((n) => !(n in map)).map((n) => [n, b64(`src/assets/props/${n}.glb`)])));
      write('pictures', '"tex"', pictures((f) => !CAVE_TEX.test(f)));
    },
    load(id: string) { const x = /\/assets\/tex\/([^/?]+)\?/.exec(id)?.[1]; if (x && !MENU_TEX.test(x)) return 'export default ""'; return /\/assets\/(props|models)\/[^/]+\.glb\?/.test(id) ? 'export default ""' : null; },
  };
};

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __BUILT__: JSON.stringify(new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) },
  plugins: [eraProps(), react(), boot(), ...(mode === 'single' ? [viteSingleFile(), codeLast()] : [])],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000, assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    rollupOptions: mode === 'single' ? {} : { output: { manualChunks: { three: ['three'], r3f: ['@react-three/fiber', '@react-three/drei'], react: ['react', 'react-dom', 'zustand'] } } },
  },
  assetsInclude: ['**/*.glb'],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
