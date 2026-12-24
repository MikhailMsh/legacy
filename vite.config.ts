import { defineConfig } from 'vite';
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
  name: 'boot', transformIndexHtml: (html: string) => html.replace('<!--boot-->', `<style>body{margin:0;background:#120c08}#boot{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;padding:clamp(18px,5.5vh,64px) 20px clamp(16px,3.6vh,40px);background:linear-gradient(transparent 55%,rgba(12,7,4,.86)),url(data:image/webp;base64,${cover}) center/cover #1a1030;transition:opacity .8s}#boot.gone{opacity:0;pointer-events:none}#boot .grow{flex:1}#boot .steps{--cut:#1d1610;color:#ffe2aa;width:min(520px,80vw);height:auto;overflow:visible}#boot .foot{fill:currentColor;opacity:0;animation:footfall 3.4s linear infinite}#boot p{margin:6px 0 0;font:600 20px system-ui,sans-serif;color:#f3e3cd}@keyframes footfall{0%{opacity:0}3%{opacity:.95}42%{opacity:.8}74%,100%{opacity:0}}</style><div id="boot"><div class="logo">LEGACY</div><div class="tagline">Один род. От первого костра до звёзд.</div><div class="grow"></div>${renderToStaticMarkup(createElement(Footsteps, { era: 0 }))}<p>Загрузка…</p></div>`),
});
/** In the single file the code goes last: the browser shows the page before it has read fourteen megabytes. */
const codeLast = () => ({ name: 'code-last', closeBundle() { const f = 'dist-single/index.html'; const t = fs.readFileSync(f, 'utf8'); const i = t.indexOf('<script type="module"'), j = t.indexOf('</script>', i) + 9; if (i < 0 || i > t.lastIndexOf('<div id="root">')) return; const code = t.slice(i, j); const rest = t.slice(0, i) + t.slice(j); const k = rest.lastIndexOf('</body>'); fs.writeFileSync(f, rest.slice(0, k) + code + rest.slice(k)); } });

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), boot(), ...(mode === 'single' ? [viteSingleFile(), codeLast()] : [])],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000, assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    rollupOptions: mode === 'single' ? {} : { output: { manualChunks: { three: ['three'], r3f: ['@react-three/fiber', '@react-three/drei'], react: ['react', 'react-dom', 'zustand'] } } },
  },
  assetsInclude: ['**/*.glb'],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
