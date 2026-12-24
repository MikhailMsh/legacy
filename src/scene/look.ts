// The light of the whole game, tuned in one place: a thin sky rim on every solid thing, living ground, living water.
import * as THREE from 'three';
import type { Mirror } from './Mirror';

/** Haze may stand in a ring round the house instead of between the eye and the distance: a fog with a negative «near» is measured along the ground from the middle, with ragged edges. */
if (!THREE.ShaderChunk.fog_vertex.includes('vFogW')) {
  const C = THREE.ShaderChunk as Record<string, string>;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec2 vFogW;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogW = (transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz)).xz;\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec2 vFogW;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogD = fogNear < 0.0 ? length(vFogW) + sin(vFogW.x * 0.45 + vFogW.y * 0.2) * 0.9 + sin(vFogW.y * 0.7 - vFogW.x * 0.33) * 0.7 : vFogDepth;
      float fogFactor = smoothstep(abs(fogNear), fogFar, fogD);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif`;
}

const NOISE = /* glsl */`
float lkH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lkN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lkH(i), lkH(i + vec2(1, 0)), f.x), mix(lkH(i + vec2(0, 1)), lkH(i + vec2(1, 1)), f.x), f.y); }
`;
// Fresnel rim: edges that look up catch a little sky, so a figure separates from what is behind it.
const P = THREE.ShaderLib.physical;
P.fragmentShader = P.fragmentShader.replace('#include <opaque_fragment>', `{
  float lkRim = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0) * saturate(0.35 + 0.65 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  outgoingLight += (diffuseColor.rgb * 0.75 + 0.08) * vec3(0.92, 0.97, 1.0) * lkRim * 0.55;
}
#include <opaque_fragment>`);

type Sh = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };
function worldPos(sh: Sh) {
  sh.vertexShader = 'varying vec3 vLkW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec4 lkP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        lkP = instanceMatrix * lkP;
      #endif
      vLkW = (modelMatrix * lkP).xyz; }`);
  sh.fragmentShader = 'varying vec3 vLkW;\n' + NOISE + sh.fragmentShader;
}
/** KayKit ground: its yellow-green becomes the colour of the land, with patches, grain, small bumps and uneven gloss. */
export function groundShader(sh: Sh, color: string) {
  worldPos(sh); sh.uniforms.uLand = { value: new THREE.Color(color) };
  sh.fragmentShader = 'uniform vec3 uLand;\nfloat lkG;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 c = diffuseColor.rgb; lkG = step(abs(c.r - c.g), 0.17) * step(c.b, 0.42 * c.g) * step(0.16, c.g);
      vec2 w = vLkW.xz; float big = lkN(w * 0.33) * 0.6 + lkN(w * 0.9 + 7.0) * 0.4, fine = lkN(w * 5.0) * 0.55 + lkN(w * 13.0) * 0.45;
      vec3 land = uLand * (0.72 + 0.55 * c.g) * (0.86 + 0.2 * big + 0.12 * fine);
      land = mix(land, land * vec3(1.13, 1.04, 0.72), smoothstep(0.52, 0.85, big) * 0.6);
      diffuseColor.rgb = mix(c, land, lkG); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.78 + 0.22 * lkN(vLkW.xz * 1.7), lkG);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec2 w = vLkW.xz * 4.0; float e = 0.18; float h = lkN(w) + 0.5 * lkN(w * 2.7);
      vec2 d = vec2(lkN(w + vec2(e, 0.0)) + 0.5 * lkN((w + vec2(e, 0.0)) * 2.7) - h, lkN(w + vec2(0.0, e)) + 0.5 * lkN((w + vec2(0.0, e)) * 2.7) - h) / e;
      normal = normalize(normal - (viewMatrix * vec4(d.x, 0.0, d.y, 0.0)).xyz * 0.13 * lkG); }`);
}
/** The smooth land: patches of light and dark grass, blades, sand and wet earth by the water, bare rock on steep slopes, snow on the tops. */
export function terrainMaterial(color: string, snow = false, dry = false): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLand = { value: new THREE.Color(color) }; sh.uniforms.uSnow = { value: snow ? 1 : 0 }; sh.uniforms.uDry = { value: dry ? 1 : 0 };
    sh.vertexShader = 'varying vec3 vLkN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLkN = normal;');
    sh.fragmentShader = 'uniform vec3 uLand; uniform float uSnow, uDry; varying vec3 vLkN; float lkGr;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `{ vec2 w = vLkW.xz; float y = vLkW.y + (lkN(w * 2.3) - 0.5) * 0.10;
        float big = lkN(w * 0.21) * 0.6 + lkN(w * 0.55 + 7.0) * 0.4, mid = lkN(w * 1.9 + 3.0), fine = lkN(w * vec2(9.0, 17.0)) * 0.5 + lkN(w * vec2(23.0, 11.0) + 5.0) * 0.5;
        vec3 g = uLand * (0.80 + 0.26 * big + 0.12 * mid + 0.20 * (fine - 0.5));
        g = mix(g, g * vec3(1.16, 1.05, 0.70), smoothstep(0.5, 0.82, big) * 0.55); g = mix(g, g * vec3(0.72, 0.92, 0.72), smoothstep(0.55, 0.2, big) * 0.5);
        vec3 sand = mix(vec3(0.62, 0.52, 0.36), uLand, uDry * 0.5) * (0.86 + 0.2 * fine + 0.12 * mid); vec3 wet = sand * 0.55;
        float shore = 1.0 - smoothstep(-0.17, 0.0, y); g = mix(g, sand, shore); g = mix(g, wet, 1.0 - smoothstep(-0.30, -0.19, y));
        float steep = 1.0 - smoothstep(0.72, 0.88, normalize(vLkN).y); steep *= smoothstep(0.5, 1.4, vLkW.y); vec3 rock = vec3(0.40, 0.38, 0.38) * (0.7 + 0.35 * lkN(w * 1.3 + vLkW.y * 2.0) + 0.25 * mid);
        g = mix(g, rock, steep * (1.0 - uDry * 0.5)); g = mix(g, vec3(0.88, 0.92, 0.98), uSnow * smoothstep(3.4, 4.6, vLkW.y + big * 1.2) * (1.0 - steep * 0.55));
        lkGr = (1.0 - shore); diffuseColor.rgb = g; }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 w = vLkW.xz * 3.2; float e = 0.2; float h = lkN(w) + 0.5 * lkN(w * 2.9);
        vec2 d = vec2(lkN(w + vec2(e, 0.0)) + 0.5 * lkN((w + vec2(e, 0.0)) * 2.9) - h, lkN(w + vec2(0.0, e)) + 0.5 * lkN((w + vec2(0.0, e)) * 2.9) - h) / e;
        normal = normalize(normal - (viewMatrix * vec4(d.x, 0.0, d.y, 0.0)).xyz * 0.12 * lkGr); }`);
    worldPos(sh as unknown as Sh);
  };
  m.customProgramCacheKey = () => 'terrain'; return m;
}
/** A road without ruler-straight sides: the picture frays into the grass. */
export function softRoad(base: THREE.Material): THREE.Material {
  const m = (base as THREE.MeshStandardMaterial).clone(); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec2 vLkU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLkU = uv;');
    sh.fragmentShader = 'varying vec2 vLkU;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float s = (0.5 - abs((ROADX) - 0.5)) * 2.0; diffuseColor.a *= smoothstep(0.02, 0.34, s + (lkN(vLkW.xz * 2.6) - 0.5) * 0.34 + (lkN(vLkW.xz * 9.0) - 0.5) * 0.12); }`.replace('ROADX', m.userData.across === 'y' ? 'vLkU.y' : 'vLkU.x'));
    worldPos(sh as unknown as Sh);
  };
  const across = m.userData.across ?? 'x'; m.customProgramCacheKey = () => 'road' + across; return m;
}
export const lookTime = { value: 0 };
export const tickLook = () => { lookTime.value = performance.now() / 1000; };
/** Wind in one plant: `root` is its foot and `tall` its height, both in the units of the mesh, so roots stand and only tops sway. */
export interface Wind { power: number; root: THREE.Vector3; tall: number }
export function windShader(sh: Sh, w: Wind) {
  sh.uniforms.uWindT = lookTime; sh.uniforms.uWind = { value: w.power }; sh.uniforms.uRoot = { value: w.root }; sh.uniforms.uTall = { value: w.tall };
  sh.vertexShader = 'uniform float uWindT, uWind, uTall; uniform vec3 uRoot;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    { mat4 lkM = modelMatrix * instanceMatrix; vec3 foot = (lkM * vec4(uRoot, 1.0)).xyz; float s = length(lkM[1].xyz), tall = max(0.01, uTall * s);
      float k = clamp(((lkM * vec4(transformed, 1.0)).y - foot.y) / tall, 0.0, 1.2);
      // every plant has its own beat, and a slow gust walks across the land
      float phase = foot.x * 0.71 + foot.z * 1.13 + sin(foot.x * 3.7 - foot.z * 2.9) * 2.0;
      float gust = 0.65 + 0.35 * sin(uWindT * 0.37 - (foot.x + foot.z) * 0.12);
      vec2 d = vec2(sin(uWindT * 1.25 + phase) + 0.35 * sin(uWindT * 2.3 + phase * 1.7), 0.6 * sin(uWindT * 0.97 + phase * 1.3)) * gust * uWind * 0.1 * sqrt(tall) * k * k;
      // back into the mesh's own axes (turn and even scale only)
      transformed += transpose(mat3(lkM)) * vec3(d.x, 0.0, d.y) / (s * s); }
    #endif`);
}
/** A river: ripples running along it, a net of light on the bottom, sky at a low angle. */
export function waterMaterial(sky: string, mirror?: Mirror): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color: '#2f83b8', roughness: 0.16, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = lookTime; sh.uniforms.uSky = { value: new THREE.Color(sky) }; const mi = mirror ?? { tex: { value: null }, mx: { value: new THREE.Matrix4() }, on: { value: 0 } }; sh.uniforms.uMir = mi.tex; sh.uniforms.uMx = mi.mx; sh.uniforms.uOn = mi.on;
    sh.fragmentShader = `uniform float uT; uniform vec3 uSky; uniform sampler2D uMir; uniform mat4 uMx; uniform float uOn;
      float lkCell(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float h = lkH(i + g); vec2 o = 0.5 + 0.42 * sin(uT * 0.9 + 6.283 * vec2(h, lkH(i + g + 17.0))); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `{ vec2 r = vec2(vLkW.x - vLkW.z, vLkW.x + vLkW.z) * 0.7071; vec2 s = vec2(r.x - uT * 0.35, r.y);
        float deep = lkN(s * vec2(0.35, 0.9)); diffuseColor.rgb = mix(vec3(0.05, 0.25, 0.42), vec3(0.14, 0.46, 0.58), deep);
        float net = 1.0 - smoothstep(0.0, 0.16, lkCell(s * 1.25 + 0.25 * lkN(s * 2.0 + uT * 0.3))); diffuseColor.rgb += vec3(0.35, 0.55, 0.5) * net * (0.25 + 0.45 * deep); }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 r = vec2(vLkW.x - vLkW.z, vLkW.x + vLkW.z) * 0.7071; vec2 s = vec2(r.x - uT * 0.55, r.y) * vec2(2.4, 5.0); float e = 0.2, h = lkN(s); vec2 d = vec2(lkN(s + vec2(e, 0.0)) - h, lkN(s + vec2(0.0, e)) - h) / e;
        normal = normalize(normal - (viewMatrix * vec4(d.x + d.y, 0.0, d.y - d.x, 0.0)).xyz * 0.16); }`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, uSky, 0.12 + 0.6 * pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0));
        { vec2 rp = vec2(vLkW.x - vLkW.z, vLkW.x + vLkW.z) * 0.7071; vec4 q = uMx * vec4(vLkW, 1.0); vec2 wob = vec2(lkN(vec2(rp.x * 1.6 - uT * 0.6, rp.y * 5.0)), lkN(vec2(rp.x * 2.3 + uT * 0.5, rp.y * 6.0 + 7.0))) - 0.5;
          vec4 mr = texture2D(uMir, q.xy / q.w + wob * vec2(0.012, 0.02)); outgoingLight = mix(outgoingLight, mr.rgb / max(mr.a, 0.01), mr.a * uOn * 0.62); }
#include <opaque_fragment>`);
    worldPos(sh as unknown as Sh); // last: its helpers must stand above everything
  };
  m.customProgramCacheKey = () => 'water'; return m;
}
