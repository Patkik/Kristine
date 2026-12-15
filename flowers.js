import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {MeshSurfaceSampler} from 'three/addons/math/MeshSurfaceSampler.js';
import {EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode} from 'postprocessing';
import {createNoise3D} from 'simplex-noise';
import {loadCharacterAssets, createPJ, createViewerHand} from './pj.js';
import {createWorld} from './world.js';
import {companion} from './companion.js';
import {createBook} from './book.js';

const {sin, cos, pow, PI} = Math, TAU = PI * 2;
let seed = 445;
const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;

function surface(n, m, fn) {
 const geo = new T.PlaneGeometry(1, 1, n, m), p = geo.attributes.position;
 for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(i % (n + 1) / n, 1 - Math.floor(i / (n + 1)) / m));
 geo.computeVertexNormals();
 return geo;
}

// Each tepal stores its curved open shape and a second, closed bud shape.
const flowerMaterial = new T.ShaderMaterial({
 side: T.DoubleSide,
 uniforms: {bloom: {value: 1}, hue: {value: 0}},
 vertexShader: `
 attribute vec3 bud;
 varying vec2 st;
 varying vec3 point;
 uniform float bloom;
 void main(){
 st=uv;
 vec4 pos=modelViewMatrix*vec4(mix(bud,position,smoothstep(.0,1.,clamp(bloom*1.18-.17*uv.y+.055*sin(3.14*uv.y)*sin(4.*position.y),0.,1.))),1.);
 point=pos.xyz;
 gl_Position=projectionMatrix*pos;
 }`,
 fragmentShader: `
 varying vec2 st;
 varying vec3 point;
 uniform float hue;
 float rand(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
 void main(){
 vec3 N=normalize(cross(dFdx(point),dFdy(point)));
 float x=st.x*2.-1., t=st.y, w=abs(x);
 float vein=x*(.52+.45*sin(3.14*t))+.013*sin(t*11.+x*6.);
 float silk=sin(vein*56.)*.034+sin(vein*147.)*.018+sin(vein*273.)*.014;
 float wave=.5+.5*cos(x*7.5+t*3.);
 float light=dot(N,normalize(vec3(-.48,.74,.62)));
 float lum=.38*light+.46*t+.11*wave+.09*w+.68*silk+hue;
 lum+=.16*pow(1.-w,8.)+.17*pow(w,9.);
 vec3 col=mix(vec3(.008,.024,.16),vec3(.026,.143,.63),smoothstep(.04,.63,lum));
 col=mix(col,vec3(.14,.51,1.),smoothstep(.44,.98,lum));
 col=mix(col,vec3(.78,.92,1.),smoothstep(.80,1.12,lum));
 col=mix(col,vec3(.002,.012,.12),.95*(1.-smoothstep(.03,.46,t)));
 col+=vec3(.19,.32,.30)*exp(-w*54.)*smoothstep(.06,.35,t);
 vec2 q=vec2(x*7.,t*17.);
 vec2 cell=floor(q);
 float r=rand(cell);
 vec2 d=fract(q)-.23-.54*vec2(rand(cell+1.),rand(cell+2.));
 d.y*=.65;
 float freckles=(1.-smoothstep(.08,.15,length(d)/(r+.47)))*step(.45,r)
    *smoothstep(.12,.24,t)*(1.-smoothstep(.38,.69,t+.18*w));
 col=mix(col,vec3(.002,.012,.09),.95*freckles);
 col+=.15*pow(1.-abs(N.z),3.)*vec3(.5,.85,1.);
 col+=vec3(.24,.42,.64)*smoothstep(.965,1.,w)*smoothstep(.03,.45,t);
 col+=.09*pow(max(0.,light),12.)*vec3(.36,.59,.88);
 // Warm transmitted light from the stamens and a cool edge on the outer petals.
 col+=vec3(.36,.145,.028)*exp(-t*8.)*(.6+.4*wave);
 col+=vec3(.12,.08,.28)*pow(1.-abs(N.z),2.)*t;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
});

function petal(i) {
 const inner = i % 2, a = i * PI / 3 + .07 * sin(i * 6.7), phase = i * 9.46;
 function form(u, t, closed) {
  const x = 2 * u - 1, s = sin(PI * t), edge = x * x;
  const width = pow(Math.max(0, s), .78) * (.427 + .09 * t) * (inner ? 1.12 : .94);
  let l = .02 + 1.65 * t + .19 * sin(3.88 * t) + .045 * sin(t * 5 + phase) * t;
  let z = (inner ? .84 : .68) * sin(2.94 * t) - (.28 + .22 * inner) * pow(t, 5) + .18 * t * sin(phase);
  z += s * (.17 * edge - .065 * Math.abs(x) + .046 * cos(6 * x)) + .052 * edge * sin(21 * t + phase + 3 * x) * t;
  let b = width * x + .18 * t * t * sin(phase) + .028 * sin(8 * t) * s;
  if (closed) { l = .012 + .36 * s + .035 * inner - .14 * edge * s; b = x * width * .59; z = t * 1.8; }
  return [b * cos(a) - l * sin(a), l * cos(a) + b * sin(a), z];
 }
 const g = surface(18, 30, (u, t) => form(u, t, false));
 g.setAttribute('bud', surface(18, 30, (u, t) => form(u, t, true)).attributes.position);
 return g;
}

const petals = mergeGeometries(Array.from({length: 6}, (_, i) => petal(i)));
const mat = (color, extra = {}) => new T.MeshStandardMaterial({color, side: T.DoubleSide, roughness: .58, ...extra});
const stemMat = mat(0x267866), ivory = mat(0xffefc9), gold = mat(0xffcb69, {emissive: 0x994a0c, emissiveIntensity: 1.45}), white = mat(0xfaffff);
const sphere = new T.SphereGeometry(1, 8, 6);

function mesh(parent, g, m, x = 0, y = 0, z = 0) {
 const a = new T.Mesh(g, m); a.position.set(x, y, z); parent.add(a); return a;
}
function line(parent, pts, r, m) {
 return mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 12, r, 6, false), m);
}
function batch(group) {
 group.updateMatrixWorld(true);
 const bins = new Map();
 for (const obj of group.children) {
  const g = obj.geometry.clone().applyMatrix4(obj.matrix);
  if (!bins.has(obj.material)) bins.set(obj.material, []);
  bins.get(obj.material).push(g);
 }
 group.clear();
 for (const [m, gs] of bins) mesh(group, mergeGeometries(gs), m);
 return group;
}
function stamens() {
 const group = new T.Group();
 for (let k = 0; k < 7; k++) {
  const a = k * PI / 3 + .22, x = k === 6 ? 0 : .325 * cos(a), y = k === 6 ? .15 : .36 * sin(a) + .13, z = k === 6 ? 1.18 : .92 + .12 * sin(7 * k);
  line(group, [[0, 0, 0], [x * .4, y * .42 + .06, z * .58], [x, y, z]], .012, ivory);
  const tip = mesh(group, sphere, k === 6 ? ivory : gold, x, y, z);
  tip.scale.set(k === 6 ? .046 : .088, .032, .038);
  tip.rotation.set(.18, k * .39, a + .28);
 }
 return batch(group);
}
const crown = stamens();

function lily(parent, at, size, angles, hue = 0) {
 const plant = new T.Group(); parent.add(plant); plant.position.set(...at); plant.rotation.set(...angles); plant.scale.setScalar(size);
 const material = flowerMaterial.clone(); material.uniforms.hue.value = hue;
 const bloom = mesh(plant, petals, material); bloom.frustumCulled = false;
 const center = crown.clone(); plant.add(center);
 return v => { material.uniforms.bloom.value = v; center.scale.setScalar(Math.max(.001, v * v)); };
}

const greens = [mat(0x104456), mat(0x268586), mat(0x082443)];
function leaf(group, at, angle, h, w, tilt, index) {
 const g = surface(8, 18, (u, t) => {
  let x = u * 2 - 1;
  return [w * x * pow(sin(t * PI), .76) + .11 * sin(5 * t), h * t, .5 * sin(t * 4) + .13 * Math.abs(x) * sin(t * PI)];
 });
 mesh(group, g, greens[index % 3], ...at).rotation.set(tilt, 0, angle);
}
function foliage(group) {
 for (let i = 0; i < 16; i++) {
  const a = i * TAU / 16 + .06, r = 2.8 + .45 * random(), x = sin(a) * r, y = 1.43 + cos(a) * r * .83;
  if (y < .05) continue;
  line(group, [[0, -2.6, -.25], [x * .52, .04, -.4], [x, y, -.48]], .047, stemMat);
  leaf(group, [x * .53, y * .54 + .24, -.45], -a, 1.7 + random() * .69, .2 + random() * .12, random() * .45, i);
  for (let j = 0; j < 6; j++) {
   let pos = [x + random() * .82 - .41, y + random() * .88 - .32, .08 + random() * .45];
   line(group, [[x * .76, y - .74, -.6], [x, y - .2, -.3], pos], .014, greens[1]);
   for (let k = 0; k < 5; k++) mesh(group, sphere, white, pos[0] + .068 * cos(k * 1.257), pos[1] + .068 * sin(k * 1.257), pos[2]).scale.set(.054, .055, .041);
   mesh(group, sphere, gold, ...pos).scale.setScalar(.047);
  }
 }
}
function wrapping(group) {
 const papers = [mat(0xe0efff), mat(0x90ade1), mat(0xfff1d7)];
 for (let i = 0; i < 10; i++) {
  const a = i * TAU / 10, front = cos(a), h = 3.99 - 1.42 * front + .25 * sin(i * 73);
  mesh(group, surface(20, 12, (u, t) => {
   const d = a + (u - .5) * 1.06 + .28 * t, r = .49 + t * (2.87 + .26 * cos(u * 5.1) + .055 * sin(u * 16));
   return [sin(d) * r, -2.38 + t * (h + .55 * (u - .5)), cos(d) * r * .59 - .42 + .1 * t];
  }), papers[i % 3]);
 }
 mesh(group, surface(96, 8, (u, t) => {
  const a = u * TAU, r = .45 + t * (.34 + .14 * sin(a * 9) + .075 * sin(a * 15));
  return [sin(a) * r, -2.33 - t * (1.34 + .17 * cos(6 * a)), cos(a) * r * .78 - .4];
 }), papers[0]);
 for (let i = 0; i < 8; i++) line(group, [[.23 * sin(i), -2.32, -.4], [.3 * sin(i), -3.65, -.34], [.39 * sin(i), -4.02 + random() * .32, -.34]], .065, greens[i % 3]);
 const silk = mat(0x1c479d, {roughness: .26, metalness: .17});
 for (const side of [-1, 1]) {
  mesh(group, surface(9, 40, (u, t) => {
   const a = t * TAU, w = (u - .5) * (.16 + .54 * sin(PI * t));
   return [side * (.64 - .64 * cos(a)), -2.36 + .26 * sin(PI * t) + w + .14 * sin(a), .31 + .35 * sin(a) + .095 * cos(6 * u)];
  }), silk);
  mesh(group, surface(10, 42, (u, t) => {
   const w = (u - .5) * .4;
   return [side * (2.42 * t + .12 * sin(8 * t) + w * cos(t * 6)), -2.33 - 1.3 * t - .35 * sin(t * TAU) + w * sin(t * 6), .57 + .29 * sin(7 * t + side) + w * cos(7 * t)];
  }), silk);
 }
 mesh(group, sphere, silk, 0, -2.37, .7).scale.set(.26, .236, .215);
}

function banks() {
 const garden = new T.Group();
 for (const side of [-1, 1]) {
  const plants = new T.Group(), stems = new T.Group();
  const layout = [
   [.12, 2.64, .99, .13, -.15], [.97, 1.47, .86, .42, -.66],
   [-.69, 1.18, 1.04, .51, .5], [1.83, .36, .79, .38, .1],
   [2.72, .04, .58, .46, -1.2], [-.53, 3.92, .68, .65, -1.38]
  ];
  layout.forEach(([inset, y, size, pitch, z], i) => {
   const x = -side * inset; y += side > 0 ? [.43, -.17, .04, -.08, .12, .26][i] : 0;
   const pos = [x, y, z];
   const open = lily(plants, pos, size, [-pitch - .17, side * (-.48 + .13 * (i % 3)), side * (i * .88 - .51)], -.08 - .04 * (i % 2));
   open(i === 5 ? .69 : 1);
   line(stems, [[x + side * .58, -1.5, z - .38], [x + side * .31, y * .55, z - .19], pos], .038, stemMat);
  });
  for (let i = 0; i < 21; i++) {
   const inset = random() * 3.4 - .7;
   leaf(stems, [-side * inset, -.56, -.82 + random() * .61], side * (random() - .35) * 1.03, 1.46 + random() * (4.9 - Math.max(0, inset)), .115 + random() * .16, -.12, i);
  }
  for (let i = 0; i < 9; i++) {
   const x = -side * (random() * 3.45 - .15), y = 1.33 + random() * 1.2 - .38 * Math.abs(x), z = .48 + random() * .15;
   line(stems, [[x + .34 * side, -.4, z - .31], [x, y * .55, z], [x, y, z]], .012, greens[1]);
   for (let j = 0; j < 5; j++) {
    const xt = x + (random() - .5) * .69, yt = y + random() * .55;
    line(stems, [[x, y * .6, z], [x, y * .85, z], [xt, yt, z]], .006, greens[1]);
    for (let k = 0; k < 5; k++) mesh(stems, sphere, white, xt + .041 * cos(k * 1.257), yt + .041 * sin(k * 1.257), z).scale.set(.033, .034, .022);
    mesh(stems, sphere, gold, xt, yt, z + .02).scale.setScalar(.023);
   }
  }
  plants.add(batch(stems)); garden.add(plants);
 }
 return garden;
}

const ease = n => { n = T.MathUtils.clamp(n, 0, 1); return n * n * (3 - 2 * n); };
const blend = T.MathUtils.lerp;

export async function createScene(canvas, assets = {}) {
 const renderer = new T.WebGLRenderer({canvas, alpha: false, antialias: false, powerPreference: 'high-performance', stencil: false});
 renderer.outputColorSpace = T.SRGBColorSpace;
 renderer.toneMapping = T.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.06;

 const scene = new T.Scene();
 scene.background = new T.Color(0x020d20);

 // Procedural IBL via PMREMGenerator + RoomEnvironment for cohesive leather, gold, brass, and skin reflections
 const pmrem = new T.PMREMGenerator(renderer);
 const roomEnv = new RoomEnvironment();
 const envRT = pmrem.fromScene(roomEnv, 0.04);
 scene.environment = envRT.texture;
 scene.environmentIntensity = 0.42;
 roomEnv.dispose();
 pmrem.dispose();

 const camera = new T.PerspectiveCamera(36, 1, .08, 90);
 scene.add(new T.HemisphereLight(0xcbe8ff, 0x493474, .97));
 const sun = new T.DirectionalLight(0xffd0a6, 1.75); sun.position.set(-4, 6, 6); scene.add(sun);
 const rim = new T.DirectionalLight(0x63c5ff, 2.25); rim.position.set(3, 3, -4); scene.add(rim);

 const maxAniso = renderer.capabilities.getMaxAnisotropy();
 const {pjGltf, handGltf} = await loadCharacterAssets(assets);
 const pj = createPJ(scene, pjGltf);
 const hand = createViewerHand(scene, handGltf);
 const world = createWorld(scene, maxAniso, assets.lakeImg || null);
 const book = createBook(scene, assets.paintingImg || null, maxAniso);

 const bouquet = new T.Group(), garden = banks(), rabbit = companion(scene);
 // Divergence-free 3D curl-noise field via simplex-noise for organic petal & spark vortex
 const noise3D = createNoise3D();
 function curlOffset(x, y, z, t) {
  const e = 0.15, s = 0.45;
  const nx1 = noise3D(x * s, (y + e) * s, z * s + t), nx2 = noise3D(x * s, (y - e) * s, z * s + t);
  const ny1 = noise3D(x * s, y * s, (z + e) * s + t), ny2 = noise3D(x * s, y * s, (z - e) * s + t);
  const nz1 = noise3D((x + e) * s, y * s, z * s + t), nz2 = noise3D((x - e) * s, y * s, z * s + t);
  return [(ny1 - ny2) - (nz1 - nz2), (nz1 - nz2) - (nx1 - nx2), (nx1 - nx2) - (ny1 - ny2)];
 }

 const motes = Array.from({length: 20}, (_, i) => {
  const material = flowerMaterial.clone();
  material.uniforms.hue.value = .12;
  const g = new T.Mesh(petal(i % 6), material);
  scene.add(g);
  return g;
 });

 // 72 curl-advected golden starlight motes during gift formation
 const vortexCount = 72;
 const vortexPos = new Float32Array(vortexCount * 3);
 const vortexSeed = new Float32Array(vortexCount);
 for (let i = 0; i < vortexCount; i++) vortexSeed[i] = random();
 const vortexGeo = new T.BufferGeometry();
 vortexGeo.setAttribute('position', new T.BufferAttribute(vortexPos, 3));
 vortexGeo.setAttribute('aSeed', new T.BufferAttribute(vortexSeed, 1));
 const vortexMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  uniforms: {uAlpha: {value: 0}},
  vertexShader: `attribute float aSeed; varying float vSeed; void main(){ vSeed=aSeed; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp((42.0+26.0*aSeed)/-mv.z, 2.0, 9.0); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vSeed; uniform float uAlpha; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d)*2.0; float g=exp(-r*r*4.5); vec3 c=mix(vec3(0.55,0.85,1.0), vec3(1.0,0.88,0.55), step(0.35, vSeed)); gl_FragColor=vec4(c, g*uAlpha); }`
 });
 const vortexSparks = new T.Points(vortexGeo, vortexMat);
 scene.add(vortexSparks);

 const glow = new T.PointLight(0xffc884, 0, 6); scene.add(glow); glow.position.set(0, 1.53, 1.6);

 const weak = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
 let ceiling = weak ? 1050 : 1770;
 let useComposer = renderer.extensions.has('EXT_color_buffer_float');
 scene.add(garden, bouquet);

 const positions = [
  [-.18, 2.95, .25, 1.06, -.48, -.18, .17, .05],
  [-1.82, 1.92, .44, .98, -.34, -.74, .46, -.03],
  [1.66, 2.03, .52, 1.04, -.4, .69, -.36, .08],
  [-1.42, .64, 1.28, .89, .17, -.56, .27, .11],
  [1.45, .63, 1.21, .91, .15, .51, -.59, 0],
  [0, .02, 1.87, .85, .47, .08, -.42, .05],
  [0, 1.61, 2.04, 1.06, -.23, -.08, .11, .02]
 ];
 const bunch = positions.map(([x, y, z, s, a, b, c, h]) => lily(bouquet, [x, y, z], s, [a, b, c], h));
 const base = new T.Group();
 for (const [x, y, z] of positions) line(base, [[0, -2.35, -.44], [x * .65, y - .62, Math.min(z - .46, -.08)], [x, y, z]], .068, stemMat);
 foliage(base); wrapping(base); bouquet.add(batch(base));

 // Sample luminous golden-cyan starlight pollen points across the bouquet surface via MeshSurfaceSampler
 const samplePoints = [];
 const _samplePos = new T.Vector3();
 for (let bi = 0; bi < positions.length; bi++) {
  const bloomMesh = bouquet.children[bi].children[0];
  const sampler = new MeshSurfaceSampler(bloomMesh).build();
  const groupPos = new T.Vector3(positions[bi][0], positions[bi][1], positions[bi][2]);
  const euler = new T.Euler(positions[bi][4], positions[bi][5], positions[bi][6]);
  const scl = positions[bi][3];
  for (let k = 0; k < 20; k++) {
   sampler.sample(_samplePos);
   _samplePos.multiplyScalar(scl).applyEuler(euler).add(groupPos);
   samplePoints.push(_samplePos.x, _samplePos.y, _samplePos.z);
  }
 }
 const pollenGeo = new T.BufferGeometry();
 pollenGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(samplePoints), 3));
 const pollenMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  uniforms: {uTime: {value: 0}, uAlpha: {value: 0}},
  vertexShader: `uniform float uTime; varying float vTw; void main(){ vTw=0.45+0.55*sin(uTime*2.8+position.x*7.0+position.y*5.0); vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(36.0/-mv.z, 1.5, 5.5); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vTw; uniform float uAlpha; void main(){ vec2 d=gl_PointCoord-0.5; float g=exp(-dot(d,d)*16.0); gl_FragColor=vec4(vec3(1.0,0.90,0.62), g*vTw*uAlpha); }`
 });
 const bouquetPollen = new T.Points(pollenGeo, pollenMat);
 bouquet.add(bouquetPollen);

 // Interactive golden halo ring that pulses on the tapped lily in end phase
 const haloRing = new T.Mesh(
  new T.RingGeometry(0.62, 0.78, 36),
  new T.MeshBasicMaterial({color: 0xffe4a0, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false})
 );
 bouquet.add(haloRing);

 // HDR Postprocessing pipeline (EffectComposer + BloomEffect + VignetteEffect + ACES Filmic ToneMappingEffect)
 const composer = new EffectComposer(renderer, {frameBufferType: T.HalfFloatType, multisampling: 0});
 const renderPass = new RenderPass(scene, camera);
 const bloomEffect = new BloomEffect({mipmapBlur: true, luminanceThreshold: .88, luminanceSmoothing: .24, intensity: .57, radius: .72});
 const vignetteEffect = new VignetteEffect({offset: 0.32, darkness: 0.29});
 const toneMappingEffect = new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC});
 const effectPass = new EffectPass(camera, bloomEffect, vignetteEffect, toneMappingEffect);
 composer.addPass(renderPass);
 composer.addPass(effectPass);

 let w = 0, h = 0;
 const aim = new T.Vector3();
 const _handPos = new T.Vector3();
 const _handQ = new T.Quaternion();
 const _handEuler = new T.Euler();

 function resize() {
  w = Math.max(1, canvas.clientWidth);
  h = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(Math.max(devicePixelRatio, 1.23), 1.7, ceiling / Math.max(w, h));
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  composer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
 }

 function draw({time, travel, film, panX, panY, turn, tilt, phase, age, pick = -1, pulse = 0, dedication, speech, speechLineTime = 0.89}) {
  if (w !== canvas.clientWidth || h !== canvas.clientHeight) resize();
  const aspect = w / h, portrait = aspect < 1.02, r = film;
  camera.clearViewOffset();
  rabbit(phase,time,aspect,panX,panY,15.4);

  const inBook = ['book', 'speech', 'close'].includes(phase);
  const meeting = ['land', 'ask', 'give'].includes(phase);
  const giving = phase === 'give';
  const inSky = ['up', 'intro', 'cards', 'reach', 'return'].includes(phase);
  const reveal = giving ? age : 0, near = ease((reveal - 10.7) / 4.7);

  garden.visible = phase === 'start' || phase === 'up' || meeting;
  bouquet.visible = r >= 0 || (giving && age > 7.7);
  pj.root.visible = meeting;
  hand.palm.visible = phase === 'reach';
  glow.intensity = giving ? 1.45 * ease((age - 3) / 5) : 0;
  motes.forEach(m => m.visible = giving && age > 2.1 && age < 11.5);
  vortexSparks.visible = giving && age > 1.8 && age < 12.2;

  bouquet.position.set(0, 0, 0);
  bouquet.scale.setScalar(1);
  bouquet.rotation.set(0, 0, 0);

  let bookOpen = 0;
  sun.intensity = inBook ? .89 : meeting ? 1.52 : 1.47;
  rim.intensity = inBook ? .95 : meeting ? 3.7 : 2.35;

  if (inBook) {
   const bookRes = book.update({time, phase, age, panX, panY, portrait, dedication, speech, speechLineTime, camera});
   bookOpen = bookRes.open;
  } else {
   book.update({time, phase, age, panX, panY, portrait});
  }

  if (inBook) {
   // Camera positioned cleanly by book.update above
  } else if (meeting) {
   const intro = phase === 'land', push = intro ? ease(age / 6.4) : 1;
   const frame = giving ? 1 - ease(age / 2.3) : intro ? ease((age - 5.2) / 3.0) : 1;
   const wave = intro ? ease((age - 1.4) / 1.1) * (1 - ease((age - 4.6) / 1.2)) : giving ? ease(age / 1.1) * (1 - ease((age - 2.6) / 1.2)) : 0;
   pj.pose(time, wave, ease((reveal - 2.7) / 2.6), panX, panY);

   const look = blend(1.38, 1.54, push) + (portrait ? .12 : -.065) * frame;
   const az = (1 - push) * -0.59 + 0.042 * sin(time * 0.6) + 0.40 * sin(ease((reveal - 2) / 9) * PI * 2);
   const d = blend(9.52, portrait ? Math.max(8.4, 3.25 / aspect) : 6.5, push) - 1.5 * ease((reveal - 3.5) / 3.7) + 0.92 * ease((reveal - 8) / 3);
   camera.position.set(sin(az) * d, look + 1.05 * (1 - push) + 0.10 * sin(time * 0.58), cos(az) * d);
   camera.lookAt(0, look, 0);
   camera.setViewOffset(w, h, portrait ? -w * 0.075 * wave : -w * 0.215 * frame, portrait ? h * 0.167 * frame : 0, w, h);

   garden.children.forEach((g, i) => {
    g.position.set((i * 2 - 1) * (3.95 + d * 0.24 * aspect), -1.25, 0);
    g.scale.setScalar(Math.min(0.62 - 0.32 * frame, aspect * 0.46));
    g.rotation.z = 0.022 * sin(time + i);
   });

   if (giving) {
    motes.forEach((m, i) => {
     const j = i / 20, fly = ease((age - 2.1 - j * 3) / 5.8), a = (i % 2) * PI + fly * PI * 2.1 + i * 0.11;
     const radius = (1 - fly) * Math.min(3.9, aspect * 2.9) + 0.12;
     const bx = cos(a) * radius, by = blend(-0.35 + j * 0.65, 1.32, fly) + sin(fly * PI) * (1.2 + j * 0.6), bz = 0.65 + sin(a) * radius * 0.65;
     const [cx, cy, cz] = curlOffset(bx, by, bz, age * 0.35);
     const curlAmp = sin(fly * PI) * 0.32;
     m.position.set(bx + cx * curlAmp, by + cy * curlAmp, bz + cz * curlAmp);
     m.rotation.set(0.58 * sin(i + age), a + 0.35, age * 0.94 + i);
     m.scale.setScalar((.088 + .062 * sin(PI * fly)) * (1 - ease((fly - 0.82) / 0.18)));
    });

    // Update 72 curl-noise golden vortex sparks
    const vp = vortexGeo.attributes.position;
    for (let i = 0; i < vortexCount; i++) {
     const j = i / vortexCount, fly = ease((age - 1.8 - j * 2.8) / 6.2);
     const ang = j * TAU * 3 + fly * TAU * 1.4;
     const rad = (1 - fly) * Math.min(4.1, aspect * 3.1) + 0.15;
     const bx = cos(ang) * rad, by = blend(-0.5, 1.35, fly) + sin(fly * PI) * 1.1, bz = 0.65 + sin(ang) * rad * 0.65;
     const [cx, cy, cz] = curlOffset(bx * 0.8, by * 0.8, bz * 0.8, age * 0.55 + j);
     const k = sin(fly * PI) * 0.45;
     vp.setXYZ(i, bx + cx * k, by + cy * k, bz + cz * k);
    }
    vp.needsUpdate = true;
    vortexMat.uniforms.uAlpha.value = sin(ease((age - 1.8) / 10.2) * PI) * 0.95;

    const form = ease((age - 7.73) / 2.5);
    bouquet.scale.setScalar(0.174 * form + near * 0.185);
    bouquet.rotation.set(-0.18 * (1 - near), 0.22 * sin(age), -0.15 * (1 - near));
    bouquet.position.set(0.03 * sin(age), 1.28 + near * 0.52, 0.60 + (d - 1.94) * near);
    bunch.forEach((open, i) => open(ease((age - 7.7 - i * 0.17) / 1.67)));
   }
  } else if (r < 0) {
   // Start, Up, Intro, Cards, Reach, Return: grounded meadow banks below -> starry skyward crane above
   const dist = 15.4, span = dist * Math.tan(PI / 10);
   const size = Math.min(.83, aspect * 1.03);
   const push = travel * 0.67;
   garden.children.forEach((bank, i) => {
    const side = i * 2 - 1;
    bank.position.set(side * span * aspect, -span - 0.27 + sin(time * 0.65 + i) * 0.039, 0);
    bank.scale.setScalar(size);
    bank.rotation.z = 0.018 * sin(time * 0.58 + i * 1.73);
   });
   const lookUp = phase === 'up' ? ease(age / 3.4) * 5.2 : inSky ? 5.2 : 0;
   camera.position.set(0.42 * panX + 0.15 * sin(0.54 * time), 0.24 * panY + 0.12 * travel + lookUp * 0.18, dist - push);
   camera.lookAt(0.15 * panX, 0.08 * panY + lookUp, 0);
  } else {
   // Bloom & End phases: three cinematic shots pulling back to the full bouquet over the moonlit pier
   const start = [0.32, 2.15, 1.36, 0.86, 0.17, 3.65, -0.16];
   const end = [0, 1.68, 2.16, -0.29, 0.52, 5.68, 0.06];
   const high = [-0.65, 1.84, 0.65, -0.91, 1, 7.78, 0.18];
   const sweep = [0.66, 1.38, 1.1, 0.53, 0.24, 9.5, -0.11];
   const ribbon = [0.02, -2.21, 0.39, 0.57, -0.31, 5.72, 0.16];
   const dist = portrait ? Math.max(24.8, 14.4 / aspect) : Math.max(18.8, 26 / aspect);
   const full = [0, 0.29, 0.15, 0.04, 0.105, dist, 0];
   const mix = (a, b, s) => a.map((v, i) => blend(v, b[i], s));
   const stop = r < 2.95 ? mix(start, end, ease(r / 3.2)) : r < 5.75 ? mix(high, sweep, ease((r - 2.8) / 3.23)) : mix(ribbon, full, ease((r - 5.75) / 4.28));
   let [x, y, z, az, el, d, roll] = stop;
   const settle = ease((r - 7.55) / 2.6);
   az += 0.032 * sin(time * 0.83) + settle * (panX * 0.11 + turn);
   el += 0.018 * cos(time * 0.7) + settle * (panY * 0.066 + tilt);
   y += settle * 0.06 * sin(time * 1.23);
   aim.set(x, y, z);
   camera.position.set(x + d * cos(el) * sin(az), y + d * sin(el), z + d * cos(el) * cos(az));
   camera.lookAt(aim);
   camera.rotateZ(roll + 0.018 * sin(time * 0.72));
   camera.setViewOffset(w, h, portrait ? 0 : -w * 0.217 * settle, portrait ? -h * 0.028 * settle : 0, w, h);
   const delays = [1.65, 2.45, 3.13, 2.94, 3.56, 3.97, 0.05];
   bunch.forEach((open, i) => open(0.08 + 0.92 * ease((r - delays[i]) / (i === 6 ? 2.45 : 1.86))));
  }

  // Position sculpted reaching hand directly in camera-view space with cuff extending below screen
  if (hand.palm.visible) {
   camera.updateMatrixWorld();
   const s = ease(age / 3.7), grab = ease((age - 4) / 1.2);
   hand.palm.scale.setScalar(1.06 + .16*grab);
   _handPos.set(0.62 - 0.38 * s, -2.78 + .75 * s + .24 * grab, -6.4);
   hand.palm.position.copy(camera.localToWorld(_handPos));
   _handEuler.set(-0.34 + 0.14 * grab, 0.22 - 0.12 * s, 0.26 + 0.07 * sin(time * 1.36));
   _handQ.setFromEuler(_handEuler);
   hand.palm.quaternion.copy(camera.quaternion).multiply(_handQ);
   hand.curl(0.18 + grab * 0.78, time);
  }

  // Pollen glow & picked lily pulse
  pollenMat.uniforms.uTime.value = time;
  pollenMat.uniforms.uAlpha.value = bouquet.visible ? (phase === 'end' ? 0.82 : 0.45) : 0;
  bunch.forEach((_, i) => {
   const m = bouquet.children[i];
   m.scale.setScalar(positions[i][3] * (1 + (i === pick ? 0.135 * pulse : 0)));
   m.children[0].material.uniforms.hue.value = positions[i][7] + (i === pick ? 0.24 * pulse : 0);
  });

  if (pick >= 0 && pulse > 0.01 && phase === 'end') {
   const [px, py, pz, ps, pa, pb, pc] = positions[pick];
   haloRing.visible = true;
   haloRing.position.set(px, py, pz + 0.25);
   haloRing.rotation.set(pa, pb, pc);
   haloRing.scale.setScalar(ps * (0.9 + 1.35 * (1 - pulse)));
   haloRing.material.opacity = pulse * 0.78;
  } else {
   haloRing.visible = false;
  }

  world.update({
   time,
   phase,
   film: r,
   bookOpen,
   portrait,
   aspect,
   panX,
   panY,
   skyward: phase === 'up' ? ease(age / 3.4) : inSky ? 1 : 0
  });

  if (useComposer) {
   renderer.toneMapping = T.NoToneMapping;
   composer.render();
  } else {
   renderer.toneMapping = T.ACESFilmicToneMapping;
   renderer.render(scene, camera);
  }
 }

 draw.project = () => positions.map((p, i) => {
  const v = bouquet.children[i].getWorldPosition(new T.Vector3()).project(camera);
  return [(v.x + 1) * 0.5 * w, (1 - v.y) * 0.5 * h];
 });

 draw.simplify = () => {
  if (useComposer) {
   useComposer = false;
   ceiling = 970;
   resize();
  } else if (ceiling > 720) {
   ceiling = 720;
   resize();
  }
 };

 return draw;
}
