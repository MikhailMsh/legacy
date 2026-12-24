// A living flame: two cards that always face the viewer, painted by a small shader. The pattern of hot air is folded
// over itself, every tongue has its own height, a draught leans the fire, tips tear off, and no moment repeats. Used by the hearths, the torches and the title scene.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv; uniform vec2 uSize;
void main() {
  vUv = uv;
  // stands upright and turns to the camera
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 up = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float s = length(modelMatrix[1].xyz);
  c.xyz += vec3(1.0, 0.0, 0.0) * position.x * uSize.x * s + mix(up, vec3(0.0, 1.0, 0.0), 0.6) * (position.y + 0.5) * uSize.y * s;
  gl_Position = projectionMatrix * c;
}`;
const FRAG = /* glsl */`
varying vec2 vUv; uniform float uTime; uniform float uSeed; uniform float uCore;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
const mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) { float v = n(p) * 0.53; p = R * p * 2.03 + 3.7; v += n(p) * 0.28; p = R * p * 2.01 + 1.9; v += n(p) * 0.19; return v; }
void main() {
  float t = uTime + uSeed; float y = vUv.y; float x = vUv.x * 2.0 - 1.0;
  // a draught leans the whole fire now one way, now the other; it never repeats
  float gust = n(vec2(t * 0.37, uSeed)) - 0.5 + (n(vec2(t * 1.1, uSeed + 9.0)) - 0.5) * 0.45;
  x += gust * 0.75 * pow(y, 1.4);
  // hot air drags the pattern upwards, arched in the middle, and folds it over itself
  float lift = t * 1.35 - 0.35 * abs(x);
  vec2 q = vec2(x * 1.7 + uSeed, y * 1.35 - lift * 0.8);
  vec2 w = vec2(fbm(q), fbm(q + vec2(5.2, 1.3 - t * 0.25))) - 0.5;
  float f = fbm(vec2(x * 2.6, y * 1.5 - lift * 1.25) + w * 2.3 + uSeed);
  x += w.x * (0.25 + y * 1.1);
  // several tongues, each living its own height
  float tall = 0.42 + 0.62 * n(vec2(x * 2.4 + uSeed * 2.0, t * 0.85)) + 0.14 * n(vec2(t * 2.3, uSeed + 3.0));
  float base = smoothstep(0.0, 0.10, y + 0.02) ;
  float wide = mix(0.55, 0.05, smoothstep(0.03, 0.9, y)) * (0.75 + 0.25 * sqrt(clamp(y / 0.14, 0.0, 1.0)));
  float heat = 1.05 - abs(x) / wide * 0.92 - pow(y / tall, 1.35) * 0.62 + (f - 0.5) * (0.9 + 2.1 * y);
  heat *= base;
  float a = smoothstep(0.04, 0.34, heat);
  // from dull red through orange to straw yellow, the way burning wood glows
  vec3 c = vec3(0.55, 0.06, 0.01);
  c = mix(c, vec3(1.0, 0.27, 0.03), smoothstep(0.05, 0.30, heat));
  c = mix(c, vec3(1.0, 0.55, 0.09), smoothstep(0.28, 0.55, heat));
  c = mix(c, vec3(1.0, 0.82, 0.36), smoothstep(0.52, 0.86, heat));
  c = mix(c, vec3(1.0, 0.95, 0.74), smoothstep(0.86, 1.25, heat) * uCore);
  c = mix(c, vec3(0.30, 0.36, 0.85), (1.0 - smoothstep(0.0, 0.10, y)) * (1.0 - smoothstep(0.2, 0.55, heat)) * 0.35);
  // thin smoke above the tips
  float sm = smoothstep(0.35, 0.8, y) * (1.0 - smoothstep(0.75, 1.0, y)) * smoothstep(0.55, 0.8, f) * (1.0 - smoothstep(0.1, 0.45, abs(x))) * (1.0 - a) * 0.13;
  float edge = 1.0 - smoothstep(0.88, 1.0, y); edge *= 1.0 - smoothstep(0.86, 1.0, abs(vUv.x * 2.0 - 1.0));
  // premultiplied: glows over dark, still solid in daylight
  float solid = a * mix(0.55, 0.96, smoothstep(0.15, 0.6, heat));
  gl_FragColor = vec4((c * a + vec3(0.33) * sm) * edge, (solid + sm) * edge);
}`;
const SPARK_V = /* glsl */`
attribute vec4 aSpark; uniform float uTime; uniform float uRise; uniform float uPx; varying float vLife; varying float vHot;
float r1(float x) { return fract(sin(x * 91.7) * 4375.5); }
void main() {
  float run = uTime * aSpark.w + aSpark.x; float life = fract(run); float id = floor(run) + aSpark.x * 37.0; vLife = life;
  // every flight is new: other direction, other height, some die at once
  float k1 = r1(id), k2 = r1(id + 1.7), k3 = r1(id + 5.1); vHot = step(0.35, k3) * (0.5 + k2 * 0.5);
  float up = life * (1.6 - 0.6 * life) * uRise * (0.35 + k1 * 0.85);
  float s = 0.10 + up * 0.22;
  vec3 p = vec3((k1 - 0.5) * 0.5 + sin(up * 4.0 + k2 * 20.0) * s + sin(up * 9.0 + k3 * 9.0) * s * 0.35, 0.15 + up, (k2 - 0.5) * 0.5 + cos(up * 3.3 + k3 * 20.0) * s);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.2, uPx * (0.35 + k2 * k2 * 1.1) * (1.0 - life * 0.7) / gl_Position.w);
}`;
const SPARK_F = /* glsl */`
varying float vLife; varying float vHot; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * smoothstep(0.0, 0.06, vLife) * pow(1.0 - vLife, 1.4) * vHot; gl_FragColor = vec4(mix(vec3(1.0, 0.8, 0.42), vec3(0.95, 0.22, 0.04), smoothstep(0.1, 0.8, vLife)), a); }`;

let haloTex: THREE.Texture | null = null;
function halo() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,170,80,.75)'); r.addColorStop(0.4, 'rgba(255,120,40,.22)'); r.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); haloTex = new THREE.CanvasTexture(c); haloTex.colorSpace = THREE.SRGBColorSpace; return haloTex;
}

export function Flame({ p, s = 1, light = true, intensity = 3.2, color = '#ff9a3c', dist = 9, sparks = 18, rise = 2.2 }: { p: [number, number, number]; s?: number; light?: boolean; intensity?: number; color?: string; dist?: number; sparks?: number; rise?: number }) {
  const l = useRef<THREE.PointLight>(null);
  const m = useMemo(() => {
    const seed = Math.random() * 50;
    const mk = (k: number, w: number, h: number, core: number) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uCore: { value: core }, uTime: { value: 0 }, uSeed: { value: seed + k }, uSize: { value: new THREE.Vector2(w, h) } } });
    const geo = new THREE.BufferGeometry(); const a = new Float32Array(sparks * 4);
    for (let i = 0; i < sparks; i++) a.set([Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1, 0.12 + Math.random() * 0.34], i * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparks * 3), 3)); geo.setAttribute('aSpark', new THREE.BufferAttribute(a, 4));
    const sm = new THREE.ShaderMaterial({ vertexShader: SPARK_V, fragmentShader: SPARK_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uTime: { value: seed }, uRise: { value: rise }, uPx: { value: 6 } } });
    return { back: mk(0, 2.1, 2.1, 0.4), front: mk(17, 1.45, 1.35, 1), geo, sm };
  }, [sparks, rise]);
  useFrame(({ clock, camera, size }) => {
    const t = clock.elapsedTime;
    m.back.uniforms.uTime.value = m.front.uniforms.uTime.value = t; m.sm.uniforms.uTime.value = t;
    const o = camera as THREE.OrthographicCamera;
    m.sm.uniforms.uPx.value = o.isOrthographicCamera ? o.zoom * 0.075 : size.height * 0.11;
    if (l.current) l.current.intensity = intensity * (0.94 + Math.sin(t * 1.9 + Math.sin(t * 0.7) * 2) * 0.035 + Math.sin(t * 4.3 + Math.sin(t * 1.3) * 3) * 0.02);
  });
  return (
    <group position={p} scale={s}>
      <sprite position={[0, 0.5, 0]} scale={[2.6, 2.6, 1]}><spriteMaterial map={halo()} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></sprite>
      <mesh material={m.back} frustumCulled={false} renderOrder={2}><planeGeometry /></mesh>
      <mesh material={m.front} frustumCulled={false} renderOrder={3} position={[0, -0.03, 0.12]}><planeGeometry /></mesh>
      <points geometry={m.geo} material={m.sm} frustumCulled={false} renderOrder={4} />
      {light && <pointLight ref={l} position={[0, 0.7, 0]} color={color} intensity={intensity} distance={dist} decay={1.6} />}
    </group>
  );
}

// Smoke and steam: a few soft puffs that are born small, rise, swell and melt away. Ordinary blending, so it never glows.
const PUFF_V = /* glsl */`
attribute vec3 aPuff; uniform float uTime, uRise, uSize, uPx; varying float vA; varying float vTurn;
void main() {
  float life = fract(uTime * aPuff.y + aPuff.x);
  float s = uSize * (0.45 + 1.35 * life);
  // the higher it climbs, the further the draught takes it
  vec3 p = vec3(sin(uTime * 0.7 + aPuff.z * 6.3 + life * 4.0) * s * 0.35 + life * life * uRise * 0.22, life * uRise, cos(uTime * 0.55 + aPuff.z * 9.1 + life * 3.0) * s * 0.3);
  vA = min(1.0, 1.4 * smoothstep(0.0, 0.18, life) * pow(1.0 - life, 1.1)); vTurn = aPuff.z;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, s * uPx * (0.85 + 0.3 * aPuff.z) / gl_Position.w);
}`;
const PUFF_F = /* glsl */`
uniform vec3 uColor; uniform float uAlpha; varying float vA; varying float vTurn;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  // a round puff with a slightly torn edge, not a perfect disc
  float a = atan(q.y, q.x + 1e-5); float d = length(q) * (1.0 + 0.14 * sin(a * 3.0 + vTurn * 17.0) + 0.08 * sin(a * 5.0 - vTurn * 29.0));
  gl_FragColor = vec4(uColor, uAlpha * vA * smoothstep(0.5, 0.16, d));
  #include <colorspace_fragment>
}`;
const bufferSize = new THREE.Vector2();
export function Smoke({ p, s = 0.4, n = 10, color = '#b9b4ae', rise = 1.6, alpha = 0.25 }: { p: [number, number, number]; s?: number; n?: number; color?: string; rise?: number; alpha?: number }) {
  const count = Math.min(14, n);
  const m = useMemo(() => {
    const geo = new THREE.BufferGeometry(); const a = new Float32Array(count * 3);
    // births are spread evenly, so the column never breaks or blinks
    for (let i = 0; i < count; i++) a.set([i / count, 0.2 + (i % 3) * 0.004, Math.random()], i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); geo.setAttribute('aPuff', new THREE.BufferAttribute(a, 3));
    const mat = new THREE.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, transparent: true, depthWrite: false, uniforms: { uTime: { value: Math.random() * 40 }, uRise: { value: rise }, uSize: { value: s }, uPx: { value: 50 }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: Math.min(0.25, alpha) } } });
    return { geo, mat, start: mat.uniforms.uTime.value as number };
  }, [count, rise, s, color, alpha]);
  useEffect(() => () => { m.geo.dispose(); m.mat.dispose(); }, [m]);
  const tick = (gl: THREE.WebGLRenderer, _: THREE.Scene, camera: THREE.Camera) => {
    m.mat.uniforms.uTime.value = m.start + performance.now() / 1000;
    // point sizes are in pixels of whatever is being drawn into, the screen or a mirror
    const c = camera as THREE.OrthographicCamera; const rt = gl.getRenderTarget(); const h = rt ? rt.height : gl.getDrawingBufferSize(bufferSize).y;
    if (c.isOrthographicCamera) m.mat.uniforms.uPx.value = (h * c.zoom) / (c.top - c.bottom);
    m.mat.uniformsNeedUpdate = true;
  };
  return <points position={p} geometry={m.geo} material={m.mat} frustumCulled={false} raycast={() => null} onBeforeRender={tick as never} />;
}
