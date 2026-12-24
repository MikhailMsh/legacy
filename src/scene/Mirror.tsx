// Real reflections: the scene is drawn once more, from under the water or the floor, small and only now and then.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store';
import { QUALITY } from './quality';

export interface Mirror { tex: { value: THREE.Texture | null }; mx: { value: THREE.Matrix4 }; on: { value: number } }
export const newMirror = (): Mirror => ({ tex: { value: null }, mx: { value: new THREE.Matrix4() }, on: { value: 0 } });
/** A machine that cannot keep up gives reflections away first. */
export const mirrorsAllowed = { yes: true };
if (import.meta.env.DEV && typeof window !== 'undefined') Object.assign(window, { __mirrors: mirrorsAllowed });
const N = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), old = new THREE.Color();
let turn = 0; // two mirrors never work in the same frame

/** Draws what stands above the height `y` into the mirror; `hide` is the surface itself. */
export function useMirror(mirror: Mirror, y: number, hide: React.RefObject<THREE.Object3D>, enabled: boolean, width = 720) {
  const wanted = useStore((s) => QUALITY[s.settings.quality].mirrors); const go = enabled && wanted;
  const cam = useMemo(() => new THREE.OrthographicCamera(), []); const rt = useMemo(() => new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: false }), []);
  const me = useRef(-1), n = useRef(0);
  useEffect(() => { me.current = turn++; return () => { rt.dispose(); mirror.on.value = 0; }; }, [rt, mirror]);
  useFrame(({ gl, scene, camera, size }) => {
    if (!go || !mirrorsAllowed.yes || !(camera as THREE.OrthographicCamera).isOrthographicCamera) { mirror.on.value = 0; return; }
    if ((++n.current + me.current) % 3 && mirror.on.value) return;
    const w = width, h = Math.max(16, Math.round((width * size.height) / size.width)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camera.updateMatrixWorld(); pos.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir); up.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(N);
    cam.position.set(pos.x, 2 * y - pos.y, pos.z); dir.reflect(N); cam.up.copy(up); cam.lookAt(cam.position.x + dir.x, cam.position.y + dir.y, cam.position.z + dir.z);
    cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.mx.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const o = hide.current; const seen = o?.visible; if (o) o.visible = false; const target = gl.getRenderTarget(); gl.getClearColor(old); const a = gl.getClearAlpha();
    gl.setClearColor(0x000000, 0); gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(target); gl.setClearColor(old, a); if (o) o.visible = !!seen;
    mirror.tex.value = rt.texture; mirror.on.value = 1;
  });
}

/** A polished floor: the room stands in it upside down, softly, a little uneven. */
export function Gloss({ y, size, k, floor }: { y: number; size: number; k: number; floor: React.RefObject<THREE.Object3D> }) {
  const mirror = useMemo(newMirror, []); useMirror(mirror, y, floor, true, 560);
  const m = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uMir: mirror.tex, uMx: mirror.mx, uOn: mirror.on, uK: { value: k } },
    vertexShader: 'uniform mat4 uMx; varying vec4 vM; varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vM = uMx * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMir; uniform float uOn, uK; varying vec4 vM; varying vec2 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 u = vM.xy / vM.w + (vec2(n(vP * 5.0), n(vP * 5.0 + 9.0)) - 0.5) * 0.004; vec4 c = vec4(0.0); float s = 0.0;
        for (int i = -2; i <= 2; i++) { float w = 3.0 - abs(float(i)); c += texture2D(uMir, u + vec2(0.0012, 0.0022) * float(i)) * w; s += w; } c /= s;
        gl_FragColor = vec4(c.rgb / max(c.a, 0.001), c.a * uK * uOn * (0.72 + 0.5 * n(vP * 1.7)) * (0.25 + 0.75 * smoothstep(0.0, 0.16, dot(c.rgb, vec2(0.34, 0.33).xyy) / max(c.a, 0.001)))); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include'),
  }), [mirror, k]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y + 0.004, 0]} material={m} renderOrder={1}><planeGeometry args={[size, size]} /></mesh>;
}
