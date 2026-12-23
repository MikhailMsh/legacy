// A living flame: one card that always faces the viewer, painted by a small shader (tongues of fire that rise,
// split and die), with round sparks above it. Used by the hearths, the torches and the title scene.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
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
varying vec2 vUv; uniform float uTime; uniform float uSeed;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return n(p) * 0.55 + n(p * 2.1 + 7.3) * 0.3 + n(p * 4.3 + 3.1) * 0.15; }
void main() {
  float t = uTime + uSeed; vec2 u = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  // the higher, the more the flame sways and tears into tongues
  float sway = fbm(vec2(u.x * 0.9 + uSeed, u.y * 1.4 - t * 1.25)) - 0.5;
  u.x += sway * u.y * 0.95;
  float turb = fbm(vec2(u.x * 3.6 + uSeed, u.y * 2.0 - t * 2.1));
  float round_ = sqrt(max(0.0, 1.0 - pow(1.0 - min(1.0, u.y / 0.24), 2.0))); // rounded, full base
  float width = 0.8 * round_ * pow(max(0.0, 1.0 - u.y), 0.95) + 0.015;
  float body = 1.0 - abs(u.x) / width;
  float v = body * 0.95 + (turb - 0.5) * (0.35 + u.y * 2.7) - u.y * 0.1;
  float a = smoothstep(0.0, 0.1, v);
  vec3 c = mix(vec3(0.93, 0.24, 0.04), vec3(1.0, 0.47, 0.07), smoothstep(0.02, 0.24, v));
  c = mix(c, vec3(1.0, 0.72, 0.18), smoothstep(0.24, 0.46, v - u.y * 0.1));
  c = mix(c, vec3(1.0, 0.95, 0.68), smoothstep(0.5, 0.82, v - u.y * 0.55));
  gl_FragColor = vec4(c, a * smoothstep(1.0, 0.82, vUv.y));
}`;
const SPARK_V = /* glsl */`
attribute vec4 aSpark; uniform float uTime; uniform float uRise; uniform float uPx; varying float vLife;
void main() {
  float life = fract(uTime * aSpark.w + aSpark.x); vLife = life;
  vec3 p = vec3(aSpark.y * 0.3 + sin(life * 7.0 + aSpark.x * 20.0) * 0.22 * life * uRise * 0.5, 0.25 + life * uRise, aSpark.z * 0.3 + cos(life * 5.0 + aSpark.x * 9.0) * 0.12 * life * uRise * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = uPx * (0.5 + aSpark.w * 2.2) * (1.0 - life * 0.6) / gl_Position.w;
}`;
const SPARK_F = /* glsl */`
varying float vLife; void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * smoothstep(0.0, 0.08, vLife) * (1.0 - vLife); gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.38, 0.1), vLife), a); }`;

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
    const mk = (k: number, w: number, h: number) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: { value: 0 }, uSeed: { value: seed + k }, uSize: { value: new THREE.Vector2(w, h) } } });
    const geo = new THREE.BufferGeometry(); const a = new Float32Array(sparks * 4);
    for (let i = 0; i < sparks; i++) a.set([Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1, 0.16 + Math.random() * 0.3], i * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparks * 3), 3)); geo.setAttribute('aSpark', new THREE.BufferAttribute(a, 4));
    const sm = new THREE.ShaderMaterial({ vertexShader: SPARK_V, fragmentShader: SPARK_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uTime: { value: seed }, uRise: { value: rise }, uPx: { value: 6 } } });
    return { back: mk(0, 1.5, 1.6), front: mk(17, 1.0, 1.0), geo, sm };
  }, [sparks, rise]);
  useFrame(({ clock, camera, size }) => {
    const t = clock.elapsedTime;
    m.back.uniforms.uTime.value = m.front.uniforms.uTime.value = t; m.sm.uniforms.uTime.value = t;
    const o = camera as THREE.OrthographicCamera;
    m.sm.uniforms.uPx.value = o.isOrthographicCamera ? o.zoom * 0.075 : size.height * 0.11;
    if (l.current) l.current.intensity = intensity * (0.94 + Math.sin(t * 2.3) * 0.04 + Math.sin(t * 3.7) * 0.02);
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
