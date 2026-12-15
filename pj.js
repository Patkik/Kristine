import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const {sin, cos, max, pow} = Math;
const loader = new GLTFLoader();

function parseGLB(b64) {
 const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
 return new Promise((resolve, reject) => loader.parse(bytes.buffer, '', resolve, reject));
}

export async function loadCharacterAssets(assets) {
 const [pjGltf, handGltf] = await Promise.all([
  assets?.pjGlb ? parseGLB(assets.pjGlb) : Promise.resolve(null),
  assets?.handGlb ? parseGLB(assets.handGlb) : Promise.resolve(null),
 ]);
 return {pjGltf, handGltf};
}

// Store each bone's restWorldQ once; update parent world matrix dynamically so
// character-space orientation deltas apply cleanly down arbitrary Rigify chains:
//   targetWorldQ = D_world * restWorldQ
//   b.quaternion = curParentWorldQ^-1 * targetWorldQ
function bindRig(root) {
 root.updateMatrixWorld(true);
 const bones = new Map();
 const restWorldQ = new Map();

 root.traverse(o => {
  if (o.isBone) {
   bones.set(o.name, o);
   restWorldQ.set(o.name, o.getWorldQuaternion(new T.Quaternion()));
  }
 });

 const _e = new T.Euler(0, 0, 0, 'XYZ');
 const _dq = new T.Quaternion();
 const _pw = new T.Quaternion();

 function poseBoneWorld(name, ex, ey, ez, order = 'XYZ') {
  const b = bones.get(name);
  if (!b) return;
  b.parent.updateWorldMatrix(true, false);
  b.parent.getWorldQuaternion(_pw);
  _e.set(ex, ey, ez, order);
  _dq.setFromEuler(_e);
  b.quaternion.copy(_pw).invert().multiply(_dq).multiply(restWorldQ.get(name));
  b.updateMatrixWorld(true);
 }

 const restLocalQ = new Map();
 for (const [n, b] of bones) restLocalQ.set(n, b.quaternion.clone());

 function poseBoneLocal(name, ex, ey, ez, order = 'XYZ') {
  const b = bones.get(name);
  if (!b) return;
  _e.set(ex, ey, ez, order);
  _dq.setFromEuler(_e);
  b.quaternion.copy(restLocalQ.get(name)).multiply(_dq);
 }

 return {bones, poseBone: poseBoneWorld, poseBoneLocal};
}

export function createPJ(scene, pjGltf) {
 if (!pjGltf) {
  const root = new T.Group();
  scene.add(root);
  return {root, pose() {}};
 }

 const root = pjGltf.scene;
 scene.add(root);
 // Ensure consistent upright scale (2.25m tall grounded at y = 0)
 root.scale.setScalar(1.22);
 root.position.set(0, 0, 0);

 const rig = bindRig(root);
 // A slightly larger head and warm edges help the expression read in a wide shot.
 const head = rig.bones.get('DEF-head');
 if (head) head.scale.setScalar(1.19);
 const eyes = [];
 const palette = {PJ_Shirt:0xe5d4b7,PJ_ShirtTrim:0x9cb8bf,PJ_Tee:0x1b4269,
  PJ_Pants:0x223658,PJ_Shoe:0xb8bdc3,PJ_Hair:0x231829,PJ_HairShine:0x352335,
  PJ_Cheek:0xcd7057,PJ_Skin:0xc78a70,PJ_EyeDark:0x281621};
 root.traverse(o => {
  if (o.isMesh) {
   o.frustumCulled = false;
   const m=o.material;
   if (palette[m.name]) m.color.setHex(palette[m.name]);
   if (m.name==='PJ_EyeDark') m.roughness=.19;
   if (m.name==='PJ_Skin') {m.roughness=.69;m.emissive.setHex(0x361014);m.emissiveIntensity=.34;}
   if (o.morphTargetInfluences && o.morphTargetInfluences.length > 0) eyes.push(o);
  }
 });

 function pose(t, wave = 0, give = 0, panX = 0, panY = 0) {
  const idle = 1 - Math.max(wave, give);
  const breathe = sin(t * 2.1);

  // Subtle grounded spine breathing & weight shift (feet remain anchored on pier y=0)
  rig.poseBone('DEF-spine', 0.015 * breathe, 0.03 * sin(t * 0.72), 0.012 * sin(t * 0.9));
  rig.poseBone('DEF-spine001', 0.018 * breathe, 0, 0);
  rig.poseBone('DEF-spine002', 0.02 * breathe + 0.04 * give, 0, -0.045 * wave);
  rig.poseBone('DEF-spine003', 0.025 * breathe + 0.04 * give, 0.03 * panX, -0.055 * wave);

  // Expressive head + delayed secondary tilt + subtle viewer look tracking
  rig.poseBone('DEF-neck', 0.04 * give - 0.04 * panY, 0.08 * panX, -0.03 * wave);
  rig.poseBone(
   'DEF-head',
   0.032 * sin(t * 1.45) + 0.19 * give + 0.04 * panY,
   -0.105 + 0.081 * sin(t * 0.68) + 0.14 * panX,
   0.052 * sin(t * 1.05) - 0.15 * wave + .033 * idle
  );

  // Smooth natural blink via exported Blender Shape Key morph target
  const blink = pow(max(0, cos(t * 1.55 + .49 * sin(t*.81))), 145);
  for (const eye of eyes) eye.morphTargetInfluences[0] = blink;

  // Right arm (screen left, -X): idle relaxed at side, cheerful wave, or cradling bouquet
  // Note: poseBone operates relative to REST A-pose world orientation.
  // In give, forearms and hands switch to 'YXZ' so Rx swings arms forward (+Z)
  // before Ry turns the forearms inward across the bouquet.
  const waveLift = wave;
  const waveSwing = sin(t * 6.75);
  const armOrder = 'YXZ';
  const rShX = -0.04 * idle - 0.14 * waveLift - 0.56 * give;
  const rShY = 0.16 * give;
  const rShZ = 0.418 * idle - 1.38 * waveLift + 0.42 * give + 0.03 * sin(t * 1.5) * idle;
  rig.poseBone('DEF-collarR', -0.04 * waveLift, 0.04 * give, -0.08 * waveLift);
  rig.poseBone('DEF-upper_armR', rShX, rShY, rShZ, armOrder);
  rig.poseBone(
   'DEF-forearmR',
   -0.18 * idle - 0.12 * waveLift - 1.02 * give,
   0.54 * give,
   0.42 * idle + (-2.38 + 0.28 * waveSwing) * waveLift + 0.38 * give,
   armOrder
  );
  rig.poseBone(
   'DEF-handR',
   -0.18 * idle - 0.12 * waveLift - 1.04 * give,
   -0.25 * waveLift + 0.68 * give,
   0.42 * idle + (-2.38 + 0.35 * waveSwing) * waveLift + 0.26 * give,
   armOrder
  );

  // Left arm (screen right, +X): relaxed by side or cradling bouquet warmly
  const lShX = -0.04 * idle - 0.04 * waveLift - 0.56 * give;
  const lShY = -0.16 * give;
  const lShZ = -0.41 * (idle + waveLift * 0.85) - 0.42 * give - 0.03 * sin(t * 1.5 + 0.6) * idle;
  rig.poseBone('DEF-collarL', 0, -0.04 * give, 0);
  rig.poseBone('DEF-upper_armL', lShX, lShY, lShZ, armOrder);
  rig.poseBone(
   'DEF-forearmL',
   -0.18 * (idle + waveLift) - 1.02 * give,
   -0.54 * give,
   -0.42 * (idle + waveLift) - 0.38 * give,
   armOrder
  );
  rig.poseBone(
   'DEF-handL',
   -0.18 * (idle + waveLift) - 1.04 * give,
   -0.68 * give,
   -0.42 * (idle + waveLift) - 0.26 * give,
   armOrder
  );
 }

 return {root, pose};
}

export function createViewerHand(scene, handGltf) {
 const palm = new T.Group();
 scene.add(palm);
 if (!handGltf) {
  return {palm, curl() {}};
 }

 const model = handGltf.scene;
 // Normalize hand height cleanly to match reach framing with sleeve past bottom edge
 model.scale.setScalar(0.42);
 palm.add(model);

 const rig = bindRig(model);
 const chains = [
  ['index_1', 'index_2', 'index_3', 1.0],
  ['middle_1', 'middle_2', 'middle_3', 1.08],
  ['ring_1', 'ring_2', 'ring_3', 1.15],
  ['pinky_1', 'pinky_2', 'pinky_3', 1.22],
 ];

 function curl(a, t = 0) {
  rig.poseBone('wrist', 0.14 * a + 0.04 * sin(t * 1.8), 0, 0.03 * sin(t * 1.3));
  for (const [b1, b2, b3, weight] of chains) {
   const c = a * weight;
   rig.poseBoneLocal(b1, c * 0.42, 0, 0);
   rig.poseBoneLocal(b2, c * 0.56, 0, 0);
   rig.poseBoneLocal(b3, c * 0.40, 0, 0);
  }
  // Opposing thumb curl inward across palm
  rig.poseBoneLocal('thumb_1', a * 0.24, 0.18 * a, -0.32 * a);
  rig.poseBoneLocal('thumb_2', a * 0.34, 0, -0.22 * a);
  rig.poseBoneLocal('thumb_3', a * 0.28, 0, -0.15 * a);
 }

 return {palm, curl};
}
