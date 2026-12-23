// Shared by the model scripts: textures become vertex colours, and soft contact shadows are baked into them.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import sharp from 'sharp';
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Every primitive gets COLOR_0 from its material: colour × the texture under each vertex (softened towards its average). */
export async function bakeColours(doc, { lift = 1.12, detail = 0.7, res = 48 } = {}) {
  const root = doc.getRoot(); const S = res; const tex = new Map();
  for (const t of root.listTextures()) {
    try {
      const { data } = await sharp(Buffer.from(t.getImage())).ensureAlpha().resize(S, S, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
      let r = 0, g = 0, b = 0, n = 0; const px = new Float32Array(S * S * 3);
      for (let i = 0; i < S * S; i++) { const c = [lin(data[i * 4] / 255), lin(data[i * 4 + 1] / 255), lin(data[i * 4 + 2] / 255)]; px.set(c, i * 3); if (data[i * 4 + 3] > 60) { r += c[0]; g += c[1]; b += c[2]; n++; } }
      tex.set(t, { px, avg: n ? [r / n, g / n, b / n] : [1, 1, 1] });
    } catch { tex.set(t, null); }
  }
  const flat = doc.createMaterial('vcolor').setRoughnessFactor(0.8).setMetallicFactor(0); const buf = root.listBuffers()[0];
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    const m = p.getMaterial(); const bt = m?.getBaseColorTexture(); const T = bt ? tex.get(bt) : null;
    if (m && m.getAlphaMode() !== 'OPAQUE' && (bt || m.getBaseColorFactor()[3] < 0.3)) { p.dispose(); continue; }
    const f = m ? m.getBaseColorFactor() : [0.8, 0.8, 0.8, 1], e = m ? m.getEmissiveFactor() : [0, 0, 0];
    const metal = m ? m.getMetallicFactor() : 0; // polished metal has little colour of its own without reflections
    const uv = p.getAttribute('TEXCOORD_0'), own = p.getAttribute('COLOR_0'), n = p.getAttribute('POSITION').getCount();
    const col = new Uint8Array(n * 4), U = [0, 0], O = [1, 1, 1, 1]; const wrap = (x) => ((x % 1) + 1) % 1;
    for (let i = 0; i < n; i++) {
      let c = [1, 1, 1];
      if (T) { c = T.avg; if (uv) { uv.getElement(i, U); const k = (Math.min(S - 1, wrap(U[1]) * S | 0) * S + Math.min(S - 1, wrap(U[0]) * S | 0)) * 3; c = c.map((a, j) => a * (1 - detail) + T.px[k + j] * detail); } }
      if (own) own.getElement(i, O);
      for (let j = 0; j < 3; j++) { let v = f[j] * c[j] * (own ? O[j] : 1) * (lift + metal * 0.5) + e[j] * 0.5; col[i * 4 + j] = Math.round(255 * Math.min(1, v)); }
      col[i * 4 + 3] = 255;
    }
    for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'].includes(s)) p.setAttribute(s, null);
    p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(col).setNormalized(true).setBuffer(buf)); p.setMaterial(flat);
  }
  for (const t of root.listTextures()) t.dispose();
}
/** Darkens every vertex by how much of the sky it cannot see: folds, bellies and joints get depth. */
export function bakeShade(doc, strength = 0.75, rays = 40) {
  const parts = []; let all = [];
  const scene = doc.getRoot().listScenes()[0];
  scene.traverse((node) => { const mesh = node.getMesh(); if (!mesh) return; const M = new THREE.Matrix4().fromArray(node.getSkin() ? new THREE.Matrix4().toArray() : node.getWorldMatrix()); const N = new THREE.Matrix3().getNormalMatrix(M);
    for (const p of mesh.listPrimitives()) { const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), idx = p.getIndices(); const n = pos.getCount(); const P = [], Q = []; const v = new THREE.Vector3(), e = [];
      for (let i = 0; i < n; i++) { pos.getElement(i, e); P.push(v.fromArray(e).applyMatrix4(M).clone()); if (nor) nor.getElement(i, e); else e.splice(0, 3, 0, 1, 0); Q.push(v.fromArray(e).applyMatrix3(N).normalize().clone()); }
      parts.push({ p, P, Q }); const c = idx ? idx.getCount() : n; for (let i = 0; i < c; i++) all.push(P[idx ? idx.getScalar(i) : i]); } });
  const g = new THREE.BufferGeometry().setFromPoints(all); g.computeBoundingBox(); const size = g.boundingBox.getSize(new THREE.Vector3()); const far = Math.max(size.x, size.y, size.z) * 0.3, floor = g.boundingBox.min.y;
  const bvh = new MeshBVH(g, { maxLeafTris: 4 }); const ray = new THREE.Ray(); const dirs = Array.from({ length: rays }, (_, i) => { const y = 1 - (i + 0.5) / rays, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); const done = new Set();
  for (const { p, P, Q } of parts) { const col = p.getAttribute('COLOR_0'); if (done.has(col)) continue; done.add(col); const A = [];
    for (let i = 0; i < P.length; i++) { q.setFromUnitVectors(up, Q[i]); let hit = 0, tot = 0;
      for (const d of dirs) { ray.direction.copy(d).applyQuaternion(q); ray.origin.copy(P[i]).addScaledVector(Q[i], far * 0.012); const w = d.y; tot += w; const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); if (h) hit += w * (1 - h.distance / far); else if (ray.direction.y < 0) { const t = (ray.origin.y - floor) / -ray.direction.y; if (t < far) hit += w * 0.7 * (1 - t / far); } }
      const k = 1 - strength * Math.pow(hit / tot, 0.85); col.getElement(i, A); col.setElement(i, [A[0] * k, A[1] * k, A[2] * k, 1]); } }
}
export const triangles = (doc) => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
/** Feet on the ground, middle over the origin. */
export function ground(doc, getBounds) {
  const sc = doc.getRoot().listScenes()[0]; const b = getBounds(sc); const top = doc.createNode('ground').setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  for (const c of sc.listChildren()) { sc.removeChild(c); top.addChild(c); } sc.addChild(top); return b;
}

/** Strong simplification that respects shape and paint (stripes and spots survive): normals are dropped so edges can move, tiny parts may vanish, then normals come back with creases. */
export function reduce(doc, simp, goal, crease = 0.75, paint = 0.02) {
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()); const data = [];
  let radius = 0;
  for (const p of prims) {
    const pos = p.getAttribute('POSITION'), col = p.getAttribute('COLOR_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), idx = p.getIndices(); const map = new Map(), P = [], C = [], src = [], I = []; const e = [], c = [];
    const n = idx ? idx.getCount() : pos.getCount();
    for (let i = 0; i < n; i++) { const v = idx ? idx.getScalar(i) : i; pos.getElement(v, e); col.getElement(v, c); const k = e.map((x) => x.toFixed(4)).join() + '|' + c.slice(0, 3).map((x) => (x * 12 | 0)).join(); let q = map.get(k); if (q === undefined) { q = src.length; map.set(k, q); src.push(v); P.push(e[0], e[1], e[2]); C.push(c[0], c[1], c[2]); radius = Math.max(radius, Math.hypot(...e)); } I.push(q); }
    data.push({ p, P: new Float32Array(P), C: new Float32Array(C), I: new Uint32Array(I), src });
  }
  const total = () => data.reduce((s, d) => s + d.I.length / 3, 0);
  // one absolute tolerance for the whole model, raised until it is light enough
  for (let tol = radius * 0.0008; total() > goal * 1.08 && tol < radius * 0.045; tol *= 1.35) for (const d of data) { if (d.I.length < 36) continue; const [out] = simp.simplifyWithAttributes(d.I, d.P, 3, d.C, 3, [radius * paint, radius * paint, radius * paint], null, 0, tol, ['ErrorAbsolute', 'Prune']); d.I = new Uint32Array(out); }
  const buf = doc.getRoot().listBuffers()[0];
  for (const d of data) {
    const { p, P, I, src } = d; if (!I.length) { p.dispose(); continue; }
    const F = [], at = new Map(); const key = (v) => P[v * 3].toFixed(4) + ',' + P[v * 3 + 1].toFixed(4) + ',' + P[v * 3 + 2].toFixed(4);
    for (let f = 0; f < I.length; f += 3) { const [a, b, c] = [I[f] * 3, I[f + 1] * 3, I[f + 2] * 3]; const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; F.push([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); for (let k = 0; k < 3; k++) { const q = key(I[f + k]); (at.get(q) ?? at.set(q, []).get(q)).push(f / 3); } }
    const len = (x) => Math.hypot(...x) || 1; const oP = [], oN = [], oS = [], oI = [], seen = new Map();
    for (let i = 0; i < I.length; i++) { const f = F[i / 3 | 0], L = len(f), n = [0, 0, 0]; for (const g of at.get(key(I[i]))) { const G = F[g], l = len(G); if ((G[0] * f[0] + G[1] * f[1] + G[2] * f[2]) / (l * L) > crease) for (let k = 0; k < 3; k++) n[k] += G[k]; } const l = len(n); const nn = n.map((x) => +(x / l).toFixed(2)); const kk = I[i] + '|' + nn.join(); let q = seen.get(kk); if (q === undefined) { q = oS.length; seen.set(kk, q); oS.push(src[I[i]]); oP.push(P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]); oN.push(...n.map((x) => x / l)); } oI.push(q); }
    for (const s of ['COLOR_0', 'JOINTS_0', 'WEIGHTS_0']) { const A = p.getAttribute(s); if (!A) continue; const k = A.getElementSize(), arr = new (A.getArray().constructor)(oS.length * k), sa = A.getArray(); oS.forEach((v, i) => { for (let j = 0; j < k; j++) arr[i * k + j] = sa[v * k + j]; }); p.setAttribute(s, doc.createAccessor().setType(A.getType()).setArray(arr).setNormalized(A.getNormalized()).setBuffer(buf)); }
    p.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(oP)).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(oN)).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(oS.length > 65535 ? new Uint32Array(oI) : new Uint16Array(oI)).setBuffer(buf));
  }
}

/** A machine of many moving parts becomes one mesh on a skeleton: every part follows its own node, all drawn at once. */
export function skinParts(doc) {
  const root = doc.getRoot(), sc = root.listScenes()[0], buf = root.listBuffers()[0]; const nodes = []; sc.traverse((n) => { if (n.getMesh()) nodes.push(n); });
  if (nodes.length < 2 || root.listSkins().length) return;
  const P = [], N = [], C = [], J = [], W = [], I = []; const e = []; const skin = doc.createSkin('parts'); const ibm = [];
  // vertices are stored where they stand at rest, so sizes are even and compress well
  nodes.forEach((n, j) => { const M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), Q = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3(); if (Math.abs(M.determinant()) < 1e-12) return; const flip = M.determinant() < 0;
    skin.addJoint(n); const k = skin.listJoints().length - 1; ibm.push(...M.clone().invert().elements);
    for (const p of n.getMesh().listPrimitives()) { const b = P.length / 3, pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), col = p.getAttribute('COLOR_0'), idx = p.getIndices();
      for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, e); v.fromArray(e).applyMatrix4(M); P.push(v.x, v.y, v.z); nor.getElement(i, e); v.fromArray(e).applyMatrix3(Q).normalize(); N.push(v.x, v.y, v.z); col.getElement(i, e); C.push(...e.slice(0, 3).map((x) => Math.round(x * 255)), 255); J.push(k, 0, 0, 0); W.push(255, 0, 0, 0); }
      const c = idx ? idx.getCount() : pos.getCount(); for (let i = 0; i < c; i += 3) { const t = [0, 1, 2].map((q) => b + (idx ? idx.getScalar(i + q) : i + q)); if (flip) t.reverse(); I.push(...t); } } });
  const mat = nodes[0].getMesh().listPrimitives()[0].getMaterial(); const acc = (type, arr, norm = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buf);
  skin.setInverseBindMatrices(acc('MAT4', new Float32Array(ibm)));
  const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(C), true)).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(J))).setAttribute('WEIGHTS_0', acc('VEC4', new Uint8Array(W), true)).setIndices(acc('SCALAR', P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I)));
  for (const n of nodes) n.setMesh(null);
  sc.addChild(doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(prim)).setSkin(skin));
}
