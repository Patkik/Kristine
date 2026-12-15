#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const failures = [];

function mustExist(rel, maxBytes) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    failures.push(`Missing required file: ${rel}`);
    return null;
  }
  const stat = fs.statSync(full);
  if (maxBytes && stat.size > maxBytes) {
    failures.push(`File ${rel} exceeds ${maxBytes} bytes (${stat.size} bytes)`);
  }
  return fs.readFileSync(full);
}

function readText(rel) {
  const buf = mustExist(rel);
  return buf ? buf.toString('utf8') : '';
}

const pkg = JSON.parse(readText('package.json') || '{}');
const deps = pkg.dependencies || {};
for (const lib of ['three', 'postprocessing', 'gsap', 'simplex-noise', 'd3-delaunay']) {
  if (!deps[lib]) failures.push(`package.json missing dependency: ${lib}`);
}

const flowers = readText('flowers.js');
const pj = readText('pj.js');
const book = readText('book.js');
const world = readText('world.js');
const letter = readText('letter.js');
const story = readText('story.js');
const page = readText('page.html');
const chaptersCss = readText('chapters.css');
const build = readText('build.cjs');

// 1. External Three.js ecosystem + HDR postprocessing + color management
if (!/from ['"]postprocessing['"]/.test(flowers) || !/EffectComposer/.test(flowers) || !/BloomEffect/.test(flowers)) {
  failures.push('flowers.js must use external postprocessing library (EffectComposer + BloomEffect)');
}
if (!/(ACESFilmicToneMapping|ACES_FILMIC|AgXToneMapping)/.test(flowers)) {
  failures.push('flowers.js must enable ACES Filmic / AgX tone mapping');
}
if (!/SRGBColorSpace/.test(flowers)) {
  failures.push('flowers.js must configure SRGBColorSpace');
}
if (!/PMREMGenerator/.test(flowers) || !/RoomEnvironment/.test(flowers)) {
  failures.push('flowers.js must build procedural PMREMGenerator + RoomEnvironment IBL');
}
if (!/MeshSurfaceSampler/.test(flowers)) {
  failures.push('flowers.js must use MeshSurfaceSampler from three/addons');
}
if (!/simplex-noise/.test(flowers)) {
  failures.push('flowers.js must use simplex-noise for curl-noise advection');
}
if (!/d3-delaunay/.test(letter) || !/gsap/.test(letter) || !/simplex-noise/.test(letter)) {
  failures.push('letter.js must use d3-delaunay, simplex-noise, and gsap');
}
if (!/gsap/.test(story)) {
  failures.push('story.js must use gsap for cinematic UI transitions');
}

// 2. Rigged glTF models loaded via GLTFLoader and bounded in size
mustExist('assets/pj.glb', 460 * 1024);
mustExist('assets/hand.glb', 460 * 1024);
if (!/GLTFLoader/.test(pj)) {
  failures.push('pj.js must use GLTFLoader for assets/pj.glb and assets/hand.glb');
}
if (!/restLocalQ|restQ|invParentQ/i.test(pj)) {
  failures.push('pj.js must preserve Blender bone rest quaternions when posing');
}

// 3. Real Three.js 3D book & grounded lakeside world wired into scene
if (!/\.\/book\.js/.test(flowers) || !/CanvasTexture/.test(book) || !/deformLeaf|deformPage|curv|bend/i.test(book)) {
  failures.push('flowers.js must integrate physical 3D book.js with CanvasTexture and curved page deformation');
}
if (!/\.\/world\.js/.test(flowers) || !/pier/i.test(world) || !/water/i.test(world) || !/shadow/i.test(world)) {
  failures.push('flowers.js must integrate grounded world.js with pier, water, and contact shadows');
}

// 4. Reduced-motion & DPR guards
if (!/prefers-reduced-motion/.test(page + '\n' + chaptersCss)) {
  failures.push('Styles must preserve prefers-reduced-motion support');
}
if (!/setPixelRatio/.test(flowers)) {
  failures.push('flowers.js must cap renderer pixel ratio via setPixelRatio');
}
if (!/globalCompositeOperation/.test(letter)) {
  failures.push('letter.js must render additive magic particle canvas');
}

// 5. Build script embeds GLB assets and produces offline index.html without remote asset URLs
if (!/pj\.glb/.test(build) || !/hand\.glb/.test(build)) {
  failures.push('build.cjs must embed assets/pj.glb and assets/hand.glb');
}
const indexPath = path.join(root, 'index.html');
if (fs.existsSync(indexPath)) {
  const htmlNoComments = fs.readFileSync(indexPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const urls = htmlNoComments.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  const badUrls = urls.filter((u) => !u.startsWith('http://www.w3.org/') && !u.startsWith('https://gsap.com'));
  if (badUrls.length > 0) {
    failures.push(`index.html contains remote runtime URLs: ${badUrls.slice(0, 5).join(', ')}`);
  }
}

if (failures.length > 0) {
  console.error('FAIL: threejs-3d-storytelling verification failed:');
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}

console.log('PASS: All threejs-3d-storytelling scene, external library, asset, and offline bundle checks passed.');
