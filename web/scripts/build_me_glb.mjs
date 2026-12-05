// Turn a plain character glb into the me.glb the resume scene expects (see README "Swapping the Character Model"):
// simplified mesh + 2K WebP textures, root scaled to ~1 unit, a 24fps "CameraAction" clip and focus-* empties.
// Résumé stops 1..5 each frame one sticker from src/data/stickers.json.
// Usage: node scripts/build_me_glb.mjs <src.glb> <out.glb> [baseColor.jpg] [targetTriangles=150000]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, textureCompress, dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
const [src, dst, colorMap, target = '150000'] = process.argv.slice(2);
const STICKERS = JSON.parse(readFileSync(new URL('../src/data/stickers.json', import.meta.url)));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot(), scene = root.listScenes()[0], buf = root.listBuffers()[0];


// --- shrink: weld + simplify to the triangle budget, textures to 2048 WebP
// body = the biggest primitive (eyeball meshes named *eye* may sit alongside it)
const prim = root.listMeshes().flatMap((m) => m.listPrimitives()).sort((x, y) => y.getAttribute('POSITION').getCount() - x.getAttribute('POSITION').getCount())[0];
if (colorMap) prim.getMaterial().getBaseColorTexture().setImage(readFileSync(colorMap)).setMimeType('image/jpeg');
const triCount = () => (prim.getIndices() ? prim.getIndices().getCount() : prim.getAttribute('POSITION').getCount()) / 3;
const before = triCount();
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, +target / before), error: 0.001 }),
  dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 88 }));
console.log('triangles', before, '->', triCount());

const wrap = doc.createNode('character').setScale([0.5, 0.5, 0.5]);
for (const n of scene.listChildren()) { scene.removeChild(n); wrap.addChild(n); }
scene.addChild(wrap);

// --- find each sticker's surface point the same way Stickers.tsx does (front ray at bbox fractions), in glb space
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(prim.getAttribute('POSITION').getArray(), 3));
g.setIndex(new THREE.BufferAttribute(prim.getIndices().getArray(), 1));
const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
mesh.scale.setScalar(0.5); mesh.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(mesh), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
const ray = new THREE.Raycaster();
const spots = STICKERS.map((st) => {
  ray.set(new THREE.Vector3(c.x + st.x * sz.x, c.y + st.y * sz.y, box.max.z + 1), new THREE.Vector3(0, 0, -1));
  const h = ray.intersectObject(mesh)[0];
  if (!h) throw new Error('sticker ray missed: ' + st.src);
  return { p: h.point.toArray(), n: h.face.normal.clone().transformDirection(mesh.matrixWorld) };
});
// Camera stop framing a sticker. Starts along the sticker's surface normal (or straight on with front), then:
//   yaw / pitch orbit the camera around the sticker (degrees; +pitch = from above), roll tilts the frame (Dutch angle).
// The résumé text sits centre-right on screen, so camera + target slide sideways to keep the sticker in the left third.
const deg = THREE.MathUtils.degToRad;
const at = (i, { dist = 0.9, lift = 0.03, up = 0, front = false, yaw = 0, pitch = 0, roll = 0, pan = 0 } = {}) => { // pan: slide camera sideways (− left, + right)
  const { p } = spots[i];
  const dir = (front ? new THREE.Vector3(0, 0, 1) : spots[i].n.clone()).normalize();
  dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), deg(yaw));
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  dir.applyAxisAngle(side, -deg(pitch)).normalize();
  const right = new THREE.Vector3().crossVectors(dir.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
  const t = new THREE.Vector3(...p).add(right.multiplyScalar(dist * 0.13 + pan)); t.y += up;
  return [[t.x + dir.x * dist, t.y + dir.y * dist + lift, t.z + dir.z * dist], t.toArray(), roll];
};
const FACE = [0, 0.22, 0.2];
// [frame, camera position, look-at target, focus empty name, roll°] — each stop gets its own distance, orbit and tilt
const keys = [
  [0, [0, 0.16, 2.7], FACE, 'focus-0', 0],
  [50, ...withName(at(0, { dist: 0.68, yaw: -36, pitch: 6, pan: -0.04, up: 0.02 }), 'focus-1')], // 1 intro: close, turned a little toward the face
  [100, ...withName(at(3, { dist: 0.95, yaw: -10, pitch: 9, pan: 0.03 }), 'focus-2')], // 2 achievement: a touch higher, looking slightly down
  [150, ...withName(at(5, { dist: 0.8, yaw: -14, pitch: -10, pan: -0.06 }), 'focus-3')], // 3 music: a gentle low angle up the neck
  [200, ...withName(at(6, { dist: 0.68, lift: 0.04, up: 0.03, front: true, pan: -0.05, yaw: 14 }), 'focus-4')], // 4 NTUST: straight-on chest shot (the earlier framing)
  [250, [0.9, 0.3, 2.3], [0.5, 0.22, 0.1], null, 0],
  [300, [1.9, 0.25, 2.4], [1.9, 0.22, 0.1], 'focus-works', 0], // model pushed fully out of frame (left) for the Works gallery
];
function withName([pos, target, roll], name) { return [pos, target, name, roll]; }

const cam = doc.createCamera('Camera').setType('perspective').setYFov(0.42).setZNear(0.01).setZFar(100).setAspectRatio(16 / 9);
const camNode = doc.createNode('Camera').setCamera(cam);
scene.addChild(camNode);
const times = [], pos = [], rot = [];
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
for (const [f, p, t, name, roll = 0] of keys) {
  times.push(f / 24); pos.push(...p);
  const view = new THREE.Vector3(...t).sub(new THREE.Vector3(...p)).normalize();
  const tilted = up.clone().applyAxisAngle(view, deg(roll)); // Dutch tilt
  m.lookAt(new THREE.Vector3(...p), new THREE.Vector3(...t), tilted); // camera looks down -Z, as glTF expects
  q.setFromRotationMatrix(m); rot.push(q.x, q.y, q.z, q.w);
  if (name) scene.addChild(doc.createNode(name).setTranslation(t));
}
camNode.setTranslation(keys[0][1]).setRotation(rot.slice(0, 4));
const acc = (type, arr) => doc.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buf);
const input = acc('SCALAR', times);
const anim = doc.createAnimation('CameraAction');
for (const [path, arr, type] of [['translation', pos, 'VEC3'], ['rotation', rot, 'VEC4']]) {
  const s = doc.createAnimationSampler().setInput(input).setOutput(acc(type, arr)).setInterpolation('LINEAR');
  anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(camNode).setTargetPath(path).setSampler(s));
}
await io.write(dst, doc);
console.log('wrote', dst);
