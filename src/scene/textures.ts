import * as THREE from 'three';
import { texUrl } from './prop-packs';

// Hand-painted textures generated in Figma AI (see README). Fallback: procedural canvas painters below.
const files = import.meta.glob('../assets/tex/*.{jpg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const PAINTED: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) PAINTED[path.split('/').pop()!.replace(/\.(jpg|png|webp)$/, '')] = url;

// Procedurally painted textures, generated once and cached.
type Painter = (g: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void;

function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const shade = (hex: string, amt: number) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return '#' + c.getHexString();
};
function blotches(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, base: string, n: number, spread: number, size: number, alpha = 0.35) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * r();
    g.fillStyle = shade(base, (r() - 0.5) * spread);
    const x = r() * w, y = r() * h, s = size * (0.3 + r());
    g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.8), r() * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

const P: Record<string, Painter> = {
  caveart: (g, w, h, r) => {
    g.fillStyle = '#8a7a6c'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#8a7a6c', 300, 0.2, 30, 0.5);
    g.strokeStyle = '#7a2a14'; g.fillStyle = '#7a2a14'; g.lineWidth = 5; g.lineCap = 'round';
    const animal = (x: number, y: number, k: number) => {
      g.beginPath(); g.ellipse(x, y, 34 * k, 18 * k, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x + 30 * k, y - 6 * k); g.lineTo(x + 50 * k, y - 22 * k); g.stroke();
      g.beginPath(); g.arc(x + 52 * k, y - 22 * k, 8 * k, 0, 7); g.fill();
      for (const dx of [-22, -10, 14, 24]) { g.beginPath(); g.moveTo(x + dx * k, y + 10 * k); g.lineTo(x + dx * k, y + 34 * k); g.stroke(); }
      g.beginPath(); g.moveTo(x + 48 * k, y - 28 * k); g.lineTo(x + 40 * k, y - 50 * k); g.moveTo(x + 56 * k, y - 28 * k); g.lineTo(x + 66 * k, y - 50 * k); g.stroke();
    };
    const man = (x: number, y: number) => {
      g.beginPath(); g.arc(x, y - 30, 8, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x, y + 6); g.moveTo(x, y + 6); g.lineTo(x - 10, y + 28); g.moveTo(x, y + 6); g.lineTo(x + 10, y + 28);
      g.moveTo(x, y - 14); g.lineTo(x - 14, y - 2); g.moveTo(x, y - 14); g.lineTo(x + 16, y - 26); g.lineTo(x + 46, y - 40); g.stroke();
    };
    animal(170, 170, 1.4); animal(360, 130, 1); animal(330, 300, 1.2);
    man(90, 330); man(140, 350); man(450, 380);
    g.fillStyle = '#c47a2a'; for (let i = 0; i < 6; i++) { g.globalAlpha = 0.8; g.beginPath(); g.arc(60 + i * 70, 450, 18, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#e8d8b0';
    for (let i = 0; i < 4; i++) { const x = 380 + i * 30; g.beginPath(); g.ellipse(x, 230, 9, 13, 0, 0, 7); g.fill(); }
  },
  stars: (g, w, h, r) => {
    const grd = g.createRadialGradient(w * 0.6, h * 0.4, 10, w / 2, h / 2, w * 0.7);
    grd.addColorStop(0, '#2a3b7a'); grd.addColorStop(0.5, '#141b3d'); grd.addColorStop(1, '#070a18');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.globalAlpha = 0.4 + r() * 0.6; g.fillStyle = r() < 0.2 ? '#9fd8ff' : '#ffffff'; const s = r() * 2.2; g.fillRect(r() * w, r() * h, s, s); }
    g.globalAlpha = 1;
    g.fillStyle = '#d98a4a'; g.beginPath(); g.arc(w * 0.72, h * 0.7, 46, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(w * 0.74, h * 0.68, 44, 0, 7); g.fill();
  },
  fresco: (g, w, h, r) => {
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#e8dcc0', 120, 0.06, 30, 0.3);
    g.fillStyle = '#5f8a8b'; g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#9b4a2a';
    for (let i = 0; i < 3; i++) { const x = 90 + i * 160; g.beginPath(); g.moveTo(x - 50, h * 0.62); g.lineTo(x + 50, h * 0.62); g.lineTo(x + 30, h * 0.72); g.lineTo(x - 30, h * 0.72); g.fill(); g.fillRect(x - 3, h * 0.35, 6, h * 0.27); g.beginPath(); g.moveTo(x, h * 0.35); g.lineTo(x + 40, h * 0.58); g.lineTo(x, h * 0.58); g.fill(); }
    g.fillStyle = '#2f2a26'; for (let i = 0; i < w; i += 32) { g.fillRect(i, 10, 20, 6); g.fillRect(i + 14, 10, 6, 20); g.fillRect(i, 24, 20, 6); }
  },
  city: (g, w, h, r) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#2b3f6b'); grd.addColorStop(0.55, '#d98b5a'); grd.addColorStop(1, '#f2c27a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const bw = 20 + r() * 40, bh = 80 + r() * 260, x = r() * w;
      g.fillStyle = '#26304a'; g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = '#ffd98a';
      for (let yy = h - bh + 8; yy < h - 6; yy += 12) for (let xx = x + 4; xx < x + bw - 4; xx += 8) if (r() < 0.35) g.fillRect(xx, yy, 4, 6);
    }
  },

  dirt: (g, w, h, r) => {
    g.fillStyle = '#6d4b33'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#6d4b33', 500, 0.18, 26);
    for (let i = 0; i < 260; i++) { g.fillStyle = shade('#8a7766', (r() - 0.5) * 0.3); const s = 1 + r() * 4; g.fillRect(r() * w, r() * h, s, s * 0.8); }
  },
  rock: (g, w, h, r) => {
    g.fillStyle = '#7b6c62'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#7b6c62', 400, 0.22, 30, 0.5);
    g.strokeStyle = 'rgba(40,30,25,0.45)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    blotches(g, w, h, r, '#5d7a3a', 30, 0.1, 18, 0.35);
  },
  planks: (g, w, h, r) => {
    const rows = 8; const ph = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 200;
      while (x < w) {
        const len = 160 + r() * 220;
        g.fillStyle = shade('#7a4e2c', (r() - 0.5) * 0.12); g.fillRect(x, i * ph, len, ph);
        g.strokeStyle = 'rgba(60,35,18,0.35)'; g.lineWidth = 1;
        for (let k = 0; k < 6; k++) { g.beginPath(); const y = i * ph + r() * ph; g.moveTo(x, y); g.bezierCurveTo(x + len / 3, y + (r() - 0.5) * 6, x + (2 * len) / 3, y + (r() - 0.5) * 6, x + len, y); g.stroke(); }
        g.fillStyle = 'rgba(30,16,8,0.8)'; g.fillRect(x, i * ph, 3, ph);
        g.fillStyle = 'rgba(30,16,8,0.6)'; g.beginPath(); g.arc(x + 12, i * ph + ph / 2, 2, 0, 7); g.arc(x + len - 12, i * ph + ph / 2, 2, 0, 7); g.fill();
        x += len;
      }
      g.fillStyle = 'rgba(25,12,5,0.85)'; g.fillRect(0, i * ph, w, 3);
    }
  },
  flagstone: (g, w, h, r) => {
    g.fillStyle = '#3d342e'; g.fillRect(0, 0, w, h);
    const n = 5; const cs = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const off = (j % 2) * cs * 0.5;
      g.fillStyle = shade('#8a7d70', (r() - 0.5) * 0.16);
      const x = i * cs + off + 4, y = j * cs + 4, s = cs - 8;
      g.beginPath(); g.roundRect(x - (off ? cs : 0) * 0, y, s, s, 10); g.fill();
      if (off) { g.beginPath(); g.roundRect(x - w, y, s, s, 10); g.fill(); }
      blotches(g, cs, cs, r, '#8a7d70', 0, 0, 0);
    }
    blotches(g, w, h, r, '#8a7d70', 220, 0.18, 16, 0.3);
  },
  bricks: (g, w, h, r) => {
    g.fillStyle = '#4a352b'; g.fillRect(0, 0, w, h);
    const rows = 16, bw = w / 6, bh = h / rows;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 7; i++) {
      g.fillStyle = shade('#8c4a32', (r() - 0.5) * 0.14);
      g.fillRect(i * bw + (j % 2) * bw * 0.5 + 2, j * bh + 2, bw - 4, bh - 4);
    }
    blotches(g, w, h, r, '#8c4a32', 160, 0.14, 12, 0.25);
  },
  plaster: (g, w, h, r) => {
    g.fillStyle = '#d9c9a8'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#d9c9a8', 400, 0.08, 40, 0.3);
  },
  adobe: (g, w, h, r) => {
    g.fillStyle = '#b07a4c'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#b07a4c', 500, 0.12, 36, 0.35);
    g.strokeStyle = 'rgba(90,55,30,0.3)'; for (let i = 0; i < 60; i++) { g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 30, y + r() * 8); g.stroke(); }
  },
  mosaic: (g, w, h, r) => {
    g.fillStyle = '#d8cbb0'; g.fillRect(0, 0, w, h);
    const n = 32, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const border = i < 3 || j < 3 || i > n - 4 || j > n - 4;
      const ring = i === 5 || j === 5 || i === n - 6 || j === n - 6;
      const c = border ? ((i + j) % 2 ? '#8b3a22' : '#2f2a26') : ring ? '#a8582c' : (Math.hypot(i - n / 2, j - n / 2) < 6 ? ((i * j) % 3 ? '#6e8a8f' : '#c9a050') : '#d8cbb0');
      g.fillStyle = shade(c, (r() - 0.5) * 0.08); g.fillRect(i * s + 0.6, j * s + 0.6, s - 1.2, s - 1.2);
    }
  },
  grass: (g, w, h, r) => {
    g.fillStyle = '#4d6b2c'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#4d6b2c', 600, 0.18, 22, 0.45);
    for (let i = 0; i < 900; i++) { g.strokeStyle = shade('#6b8c3a', (r() - 0.5) * 0.25); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 4 - r() * 6); g.stroke(); }
  },
  earthside: (g, w, h, r) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#5b4030'); grd.addColorStop(1, '#2e211a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#5b4030', 300, 0.2, 20, 0.4);
    for (let i = 0; i < 28; i++) { g.fillStyle = shade('#5e5048', (r() - 0.5) * 0.2); g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 16, 5 + r() * 10, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#4e6b2b'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 4, 6 + r() * 14);
  },
  thatch: (g, w, h, r) => {
    g.fillStyle = '#a3823f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.strokeStyle = shade('#b8984d', (r() - 0.5) * 0.3); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + 20 + r() * 20); g.stroke(); }
  },
  fur: (g, w, h, r) => {
    g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.strokeStyle = shade('#8d643f', (r() - 0.5) * 0.35); g.lineWidth = 1.5; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 5, x + (r() - 0.5) * 4, y + 10); g.stroke(); }
  },
  rug: (g, w, h, r) => {
    g.fillStyle = '#7d1f1a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d6a44a'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40);
    g.strokeStyle = '#1f2d4a'; g.lineWidth = 16; g.strokeRect(44, 44, w - 88, h - 88);
    g.fillStyle = '#d6a44a';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(90 + i * (w - 180) / 4, 90 + j * (h - 180) / 4); g.rotate(Math.PI / 4); g.fillRect(-12, -12, 24, 24); g.restore(); }
    g.fillStyle = '#1f2d4a'; g.beginPath(); g.ellipse(w / 2, h / 2, 60, 90, 0, 0, 7); g.fill();
    blotches(g, w, h, r, '#7d1f1a', 200, 0.1, 10, 0.2);
  },
  wallpaper: (g, w, h, r) => {
    g.fillStyle = '#3e5a48'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4b6b55';
    for (let i = 0; i < 8; i++) g.fillRect(i * w / 8, 0, w / 16, h);
    g.fillStyle = 'rgba(210,180,110,0.35)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate(i * w / 4 + w / 8, j * h / 8 + h / 16); g.scale(1, 1.6); g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore(); }
    blotches(g, w, h, r, '#3e5a48', 100, 0.06, 30, 0.2);
  },
  parquet: (g, w, h, r) => {
    const s = w / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) {
      g.fillStyle = shade((i + j) % 2 ? '#8a5a34' : '#6f4527', (r() - 0.5) * 0.08);
      g.fillRect(i * s, j * s / 2, s, s / 2); g.strokeStyle = 'rgba(30,15,5,0.5)'; g.strokeRect(i * s, j * s / 2, s, s / 2);
    }
  },
  lightwood: (g, w, h, r) => {
    const rows = 10, ph = h / rows;
    for (let i = 0; i < rows; i++) { let x = -r() * 200; while (x < w) { const len = 200 + r() * 200; g.fillStyle = shade('#c49a6c', (r() - 0.5) * 0.08); g.fillRect(x, i * ph, len, ph); g.fillStyle = 'rgba(90,60,30,0.4)'; g.fillRect(x, i * ph, 2, ph); x += len; } g.fillStyle = 'rgba(90,60,30,0.5)'; g.fillRect(0, i * ph, w, 2); }
  },
  panel: (g, w, h) => {
    g.fillStyle = '#d7e1e6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#a9b8c0'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.roundRect(i * w / 4 + 6, j * h / 4 + 6, w / 4 - 12, h / 4 - 12, 14); g.stroke(); }
  },
  floorfuture: (g, w, h) => {
    g.fillStyle = '#2a3440'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3e4e5e'; g.lineWidth = 4;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); }
    g.fillStyle = '#4fd6e8'; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { g.beginPath(); g.arc(i * w / 8, j * h / 8, 3, 0, 7); g.fill(); }
  },
  fabric: (g, w, h, r) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.08; g.fillStyle = '#000';
    for (let i = 0; i < w; i += 3) g.fillRect(i, 0, 1, h);
    for (let j = 0; j < h; j += 3) g.fillRect(0, j, w, 1);
    g.globalAlpha = 1;
    blotches(g, w, h, r, '#ffffff', 80, 0.1, 30, 0.15);
  },
  painted: (g, w, h, r) => {
    g.fillStyle = '#e8dcc8'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#e8dcc8', 200, 0.05, 40, 0.25);
  },
  leaves: (g, w, h, r) => {
    g.fillStyle = '#3f6a2a'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, '#3f6a2a', 400, 0.25, 14, 0.6);
  },
};

// Painted images are loaded once; every repeat setting is a light copy that shares the same picture.
const images = new Map<string, Promise<HTMLImageElement>>();
const ready = new Map<string, HTMLImageElement>();
const imgLoader = new THREE.ImageLoader();
let onWay = 0;
/** How many pictures are still on their way. */
export const picturesOnWay = () => onWay;
export function loadImage(name: string): Promise<HTMLImageElement> {
  let p = images.get(name);
  if (!p) {
    onWay++; p = (PAINTED[name] ? Promise.resolve(PAINTED[name]) : texUrl(name)).then((u) => imgLoader.loadAsync(u)).then((i) => { ready.set(name, i); return i; });
    images.set(name, p); p.then(() => { onWay--; }, () => { onWay--; images.delete(name); }); // a lost picture is asked for again
  }
  return p;
}

/** Every painted picture, read and unpacked: a later age must find them ready, for copies of materials are made at once. */
export const preloadPainted = () => Promise.all(Object.keys(PAINTED).map((n) => loadImage(n).catch(() => null)));

const cache = new Map<string, THREE.Texture>();
const sources = new Map<string, THREE.Texture>();
function setup(t: THREE.Texture, aniso: number) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; }
/** The texture if its picture is here, else null (an empty map would render black). */
function texNow(name: string, repeat: [number, number]): THREE.Texture | null {
  const key = `${name}|${repeat.join(',')}`;
  const hit = cache.get(key); if (hit) return hit;
  let base = sources.get(name);
  if (!base) {
    if (name in PAINTED) {
      const img = ready.get(name); if (!img) return null;
      base = new THREE.Texture(img);
    } else {
      const size = 512; const c = document.createElement('canvas'); c.width = c.height = size;
      let seed = 0; for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) % 100000;
      P[name](c.getContext('2d')!, size, size, rng(seed + 7));
      base = new THREE.CanvasTexture(c);
    }
    setup(base, 8); base.needsUpdate = true; sources.set(name, base);
  }
  const t = base.clone(); t.repeat.set(repeat[0], repeat[1]); t.needsUpdate = true;
  cache.set(key, t);
  return t;
}
/** Give a material its picture as soon as there is one; until then it shows its plain colour, never black. */
function applyMap(m: THREE.MeshStandardMaterial | THREE.SpriteMaterial, name: string, repeat: [number, number] = [1, 1]) {
  const t = texNow(name, repeat);
  if (t) { m.map = t; return; }
  const fallback = '#' + m.color.getHexString();
  if (AVERAGE[name]) m.color.set(AVERAGE[name]);
  loadImage(name).then(() => { m.color.set(fallback); m.map = texNow(name, repeat); m.needsUpdate = true; const w = m.userData.twin as THREE.MeshStandardMaterial | undefined; if (w) { w.map = m.map; w.color.copy(m.color); w.needsUpdate = true; } }).catch(() => {});
}
const AVERAGE: Record<string, string> = { dirt: '#6d4b33', rock: '#7b6c62', planks: '#7a4e2c', flagstone: '#8a7d70', bricks: '#8c4a32', plaster: '#d9c9a8', adobe: '#b07a4c', mosaic: '#b8a888', grass: '#4d6b2c', earthside: '#5b4030', thatch: '#a3823f', parquet: '#7a5030', lightwood: '#c49a6c', panel: '#d7e1e6', floorfuture: '#2a3440', wallpaper: '#3e5a48' };

// ── material cache ──
export interface MatOpts { map?: string; rep?: [number, number]; rough?: number; metal?: number; emissive?: string; ei?: number; flat?: boolean; opacity?: number; basic?: boolean; side?: THREE.Side }
const mcache = new Map<string, THREE.Material>();
export function mat(color: string, o: MatOpts = {}): THREE.Material {
  const key = color + JSON.stringify(o);
  const hit = mcache.get(key);
  if (hit) return hit;
  let m: THREE.Material;
  // painted textures already carry their colour: soften tints so they don't turn muddy
  if (o.map && o.map in PAINTED && o.map !== 'fabric' && o.map !== 'tunic') color = '#' + new THREE.Color(color).lerp(new THREE.Color('#ffffff'), o.map === 'fur' || o.map === 'leather' ? 0.45 : o.map.startsWith('face') ? 0.55 : 0.62).getHexString();
  if (o.basic) {
    m = new THREE.MeshBasicMaterial({ color, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, toneMapped: false, depthWrite: o.opacity === undefined, side: o.side ?? THREE.FrontSide });
  } else {
    m = new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, flatShading: !!o.flat,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color(0),
      emissiveIntensity: o.ei ?? 1,
      transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide,
    });
  }
  if (o.map && !o.basic) applyMap(m as THREE.MeshStandardMaterial, o.map, o.rep);
  mcache.set(key, m);
  return m;
}

// soft radial glow for fire halos
let glowTex: THREE.Texture | null = null;
export function glow(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,220,140,1)'); grd.addColorStop(0.35, 'rgba(255,140,40,0.45)'); grd.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
const spriteCache = new Map<string, THREE.SpriteMaterial>();
export function flameMat(opacity: number, additive = false) {
  const k = opacity + ':' + additive;
  if (!spriteCache.has(k)) { const fm = new THREE.SpriteMaterial({ transparent: true, opacity, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }); applyMap(fm, 'flame'); spriteCache.set(k, fm); }
  return spriteCache.get(k)!;
}
export function glowMat() {
  if (!spriteCache.has('glow')) spriteCache.set('glow', new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  return spriteCache.get('glow')!;
}


/** The soft dark patch where a thing touches the ground. */
let shadowMat: THREE.MeshBasicMaterial | null = null;
export function softShadow(): THREE.Material {
  if (shadowMat) return shadowMat;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(20,14,8,.5)'); r.addColorStop(0.55, 'rgba(20,14,8,.26)'); r.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); return shadowMat;
}
