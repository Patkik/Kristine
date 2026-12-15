import * as T from 'three';

function makeWoodTexture(maxAniso = 4) {
 const c = document.createElement('canvas');
 c.width = c.height = 512;
 const g = c.getContext('2d');
 g.fillStyle = '#20334f';
 g.fillRect(0, 0, 512, 512);
 // Subtle weathered nocturnal timber grain + plank sheen
 for (let i = 0; i < 420; i++) {
  const y = (i / 420) * 512;
  const wave = Math.sin(i * 0.27) * 6 + Math.cos(i * 0.11) * 4;
  g.strokeStyle = i % 5 === 0 ? 'rgba(130, 178, 224, 0.075)' : i % 3 === 0 ? 'rgba(9, 19, 38, 0.24)' : 'rgba(65, 96, 136, 0.11)';
  g.lineWidth = 1 + (i % 4) * 0.45;
  g.beginPath();
  g.moveTo(0, y);
  g.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + wave * 0.3);
  g.stroke();
 }
 // Fine knots and soft cross wear
 for (let k = 0; k < 24; k++) {
  const kx = ((k * 173) % 480) + 16, ky = ((k * 251) % 480) + 16;
  const gr = g.createRadialGradient(kx, ky, 1, kx, ky, 18);
  gr.addColorStop(0, 'rgba(8, 16, 33, 0.28)');
  gr.addColorStop(1, 'rgba(8, 16, 33, 0)');
  g.fillStyle = gr;
  g.fillRect(kx - 20, ky - 20, 40, 40);
 }
 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 tex.wrapS = tex.wrapT = T.RepeatWrapping;
 tex.anisotropy = Math.min(8, maxAniso);
 return tex;
}

function makeGlowSprite() {
 const c = document.createElement('canvas');
 c.width = c.height = 128;
 const g = c.getContext('2d');
 const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
 r.addColorStop(0, 'rgba(255, 240, 196, 1)');
 r.addColorStop(0.22, 'rgba(255, 198, 110, 0.72)');
 r.addColorStop(0.55, 'rgba(245, 152, 66, 0.18)');
 r.addColorStop(1, 'rgba(245, 152, 66, 0)');
 g.fillStyle = r;
 g.fillRect(0, 0, 128, 128);
 const tex = new T.CanvasTexture(c);
 tex.colorSpace = T.SRGBColorSpace;
 return tex;
}

export function createWorld(scene, maxAniso = 4, lakeImg = null) {
 const root = new T.Group();
 scene.add(root);

 // Seamless nocturnal lake + moon horizon panorama mounted inside 3D HDR scene
 // so postprocessing bloom composites cleanly with zero transparent-edge artifacts.
 let backdrop = null;
 let backdropTex = null;
 if (lakeImg) {
  backdropTex = new T.Texture(lakeImg);
  backdropTex.colorSpace = T.SRGBColorSpace;
  backdropTex.needsUpdate = true;
  backdrop = new T.Mesh(
   new T.PlaneGeometry(2, 2),
   new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
     uMap: {value: backdropTex},
     uOffset: {value: new T.Vector2(0, 0)},
     uScale: {value: 1},
     uTime: {value: 0},
     uHorizon: {value: .21},
     uFocus: {value: 0},
     uAspect: {value: 16 / 9},
     uSkyward: {value: 0},
     uDim: {value: 0}
    },
    vertexShader: `
     varying vec2 vUv;
     void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
     }
    `,
    fragmentShader: `
     varying vec2 vUv;
     uniform sampler2D uMap;
     uniform vec2 uOffset;
     uniform float uScale;
     uniform float uAspect;
     uniform float uSkyward;
     uniform float uDim;
     uniform float uHorizon;
     uniform float uTime;
     uniform float uFocus;
     void main() {
      // Reframe the valley for the current lens. Keep the far shore behind the pier.
      float top = 1.0 - uHorizon;
      float scale = min(.76 / top, 1.70 / uAspect) / uScale;
      vec2 uv = vec2(.5 + (vUv.x - .5) * uAspect * scale * .5625,
                      .218 + (vUv.y - uHorizon) * scale) + uOffset;
      uv.y += .51 * uSkyward;
      float depth = max(0., .215 - uv.y);
      float water = smoothstep(.0,.026,depth);
      // Continue the village reflections under the dock. Ripples widen toward the lens.
      float p = uv.x * 115. + depth * 340.;
      float wobble = sin(p + uTime * 1.4 + sin(depth * 183.)) +
                     sin(uv.x * 172. - depth * 470. + sin(p) + uTime * .74);
      uv.x += water * (.00085 + depth * .009) * wobble;
      uv.y = max(uv.y, .012 + .040 * (1. - exp(-max(0.,-uv.y) * 12.)));
      uv.y += water * .003 * wobble;
      vec3 col = texture2D(uMap, clamp(uv, vec2(.002), vec2(.998))).rgb;
      col *= 1. - .86 * smoothstep(.055, .37, depth);
      col = mix(col, vec3(.002, .008, .038), smoothstep(.84,1.18,uv.y));
      col *= vec3(.78,.86,1.06) * (1. - .45 * uDim);
      col += vec3(.004,.009,.019) * water;
      col *= 1. - .56 * uFocus;
      // A moon with a warm penumbra, the same angular size on both aspect ratios.
      float mobile = 1.0 - smoothstep(.85,1.15,uAspect);
      vec2 moon = vec2(mix(.17,.205,mobile),mix(.779,.85,mobile));
      moon += uFocus * vec2(-.057, .087);
      moon.y -= .81 * uSkyward;
      vec2 m = (vUv - moon + uOffset*.23) * vec2(uAspect,1.);
      m /= min(1., .43 + uAspect * .52) * (1. - .38 * uFocus);
      float mr = length(m);
      float crescent = (1. - smoothstep(.055,.0568,mr)) *
                       smoothstep(.050,.052,length(m - vec2(.021,.019)));
      vec3 lunar = vec3(.118,.213,.57) * exp(-mr*13.) + vec3(.19,.112,.05)*exp(-mr*33.);
      lunar += crescent * vec3(3.8,2.85,1.42);
      col += lunar * (1. - .86*uFocus) * (1. - uDim) * (1. - uSkyward);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }
    `
   })
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1000;
  root.add(backdrop);
 }

 // 1. Grounded Moonlit Wooden Pier (top surface cleanly at y = 0.0 so characters/book sit solidly)
 const pier = new T.Group();
 root.add(pier);
 const woodTex = makeWoodTexture(maxAniso);
 const plankGeo = new T.BoxGeometry(12.6, 0.11, 0.416);
 const sideGeo = new T.BoxGeometry(0.28, 0.22, 6.9);
 const postGeo = new T.CylinderGeometry(0.145, 0.165, 1.52, 12);
 const capGeo = new T.CylinderGeometry(0.175, 0.175, 0.07, 12);

 const plankMats = [0, 1, 2].map(i => new T.MeshStandardMaterial({
  map: woodTex,
  color: [0xffffff, 0xe8eef8, 0xd8e2f2][i],
  roughness: 0.76 + i * 0.04,
  metalness: 0.06
 }));
 const timberMat = new T.MeshStandardMaterial({
  map: woodTex,
  color: 0xb9cbe0,
  roughness: 0.84,
  metalness: 0.04
 });

 for (let i = 0; i < 16; i++) {
  const z = -2.85 + i * 0.42;
  const p = new T.Mesh(plankGeo, plankMats[i % 3]);
  p.position.set(Math.sin(i * 2.1) * 0.04, -0.055 + Math.sin(i * 4.7) * 0.0025, z);
  p.rotation.z = Math.sin(i * 3.3) * 0.0022;
  pier.add(p);
 }
 for (const sx of [-1, 1]) {
  const stringer = new T.Mesh(sideGeo, timberMat);
  stringer.position.set(sx * 5.85, -0.11, 0.35);
  pier.add(stringer);
  for (const pz of [-2.55, 2.35]) {
   const post = new T.Mesh(postGeo, timberMat);
   post.position.set(sx * 5.65, 0.14, pz);
   pier.add(post);
   const cap = new T.Mesh(capGeo, timberMat);
   cap.position.set(sx * 5.65, 0.91, pz);
   pier.add(cap);
  }
  // Gently sagging mooring rope along side edge
  const ropeCurve = new T.CatmullRomCurve3([
   new T.Vector3(sx * 5.65, 0.74, -2.55),
   new T.Vector3(sx * 5.65, 0.48, -0.1),
   new T.Vector3(sx * 5.65, 0.74, 2.35),
  ]);
  const rope = new T.Mesh(new T.TubeGeometry(ropeCurve, 18, 0.024, 6, false), new T.MeshStandardMaterial({color: 0xc2ab82, roughness: 0.9}));
  pier.add(rope);
 }

 // 2. Animated GLSL Moonlit Lakeside Water (Gustavson-style procedural wave normals + moon shimmer)
 const waterMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
   uTime: {value: 0},
   uLanternPos: {value: new T.Vector3(-1.55, 0.35, 0.35)},
   uLanternPower: {value: 1.0}
  },
  vertexShader: `
   varying vec3 vWorld;
   varying vec2 vUv;
   void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
   }
  `,
  fragmentShader: `
   varying vec3 vWorld;
   varying vec2 vUv;
   uniform float uTime;
   uniform vec3 uLanternPos;
   uniform float uLanternPower;

   float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
   float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
     mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
     f.y
    );
   }
   float ripple(vec2 p, float t) {
    float h = 0.0;
    h += noise(p * vec2(1.15, 3.2) + vec2(t * 0.22, -t * 0.31)) * 0.52;
    h += noise(p * vec2(2.6, 6.8) + vec2(-t * 0.38, t * 0.19)) * 0.30;
    h += noise(p * vec2(5.4, 13.5) + vec2(t * 0.45, t * 0.34)) * 0.18;
    return h;
   }
   void main() {
    vec2 p = vWorld.xz * 0.62;
    float e = 0.08;
    float h0 = ripple(p, uTime);
    float hx = ripple(p + vec2(e, 0.0), uTime);
    float hz = ripple(p + vec2(0.0, e), uTime);
    vec3 N = normalize(vec3((h0 - hx) * 1.1, 1.0, (h0 - hz) * 1.6));
    vec3 V = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

    // Moon path aligned slightly left-of-center matching sky moon reflection
    vec3 moonDir = normalize(vec3(-0.24, 0.36, -0.90));
    vec3 H = normalize(moonDir + V);
    float spec = pow(max(dot(N, H), 0.0), 56.0);
    float axis = (vWorld.x + 1.8) * .16;
    float moonPath = exp(-axis * axis);

    // Warm lantern interreflection pool on water beneath pier edge
    float dL = length(vWorld.xz - uLanternPos.xz);
    float warmPool = exp(-dL * 0.34) * (0.45 + 0.55 * h0) * uLanternPower;

    vec3 deep = vec3(0.012, 0.044, 0.115);
    vec3 skyRef = vec3(0.08, 0.25, 0.50);
    vec3 col = mix(deep, skyRef, fresnel * 0.72 + h0 * 0.16);
    col += vec3(0.75, 0.88, 1.0) * spec * (0.42 + 0.95 * moonPath);
    col += vec3(1.0, 0.68, 0.30) * warmPool * 0.55;

    // Smooth blend into lake.webp horizon & side edges
    float fadeDist = 1.0 - smoothstep(14.0, 44.0, -vWorld.z);
    float fadeSide = 1.0 - smoothstep(26.0, 44.0, abs(vWorld.x));
    float nearFade = 1.0 - smoothstep(-.5, 4.9, vWorld.z);
    float alpha = fadeDist * fadeSide * nearFade * .19;
    col *= .58;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }
  `
 });
 const water = new T.Mesh(new T.PlaneGeometry(92, 64, 1, 1), waterMat);
 water.rotation.x = -Math.PI / 2;
 water.position.set(0, -0.56, -24);
 root.add(water);

 // 3. Grounded Mossy Earth Shoreline Mounds beneath foreground lily banks
 const mossMat = new T.MeshStandardMaterial({color: 0x091c2a, roughness: 0.94, metalness: 0.02});
 const mossMounds = new T.Group();
 root.add(mossMounds);
 for (const sx of [-1, 1]) {
  const mound = new T.Mesh(new T.SphereGeometry(1.0, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mossMat);
  mound.scale.set(3.2, 0.88, 2.1);
  mound.position.set(sx * 4.55, -0.92, -0.5);
  mossMounds.add(mound);
 }

 // 4. Warm Brass Lakeside Lantern (echoing memories/story.webp, anchored solidly at pier y=0)
 const lantern = new T.Group();
 root.add(lantern);
 const brassMat = new T.MeshStandardMaterial({color: 0x9b7236, roughness: 0.34, metalness: 0.76});
 const glassMat = new T.MeshStandardMaterial({
  color: 0xfff0c8,
  emissive: 0xffa940,
  emissiveIntensity: 2.3,
  roughness: 0.15,
  transparent: true,
  opacity: 0.92
 });
 const base = new T.Mesh(new T.CylinderGeometry(0.15, 0.18, 0.055, 8), brassMat);
 base.position.y = 0.0275;
 lantern.add(base);
 const glass = new T.Mesh(new T.CylinderGeometry(0.11, 0.095, 0.27, 8), glassMat);
 glass.position.y = 0.185;
 lantern.add(glass);
 for (let k = 0; k < 4; k++) {
  const a = k * Math.PI * 0.5 + Math.PI * 0.25;
  const bar = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.29, 6), brassMat);
  bar.position.set(Math.cos(a) * 0.125, 0.19, Math.sin(a) * 0.125);
  lantern.add(bar);
 }
 const cap = new T.Mesh(new T.ConeGeometry(0.175, 0.13, 8), brassMat);
 cap.position.y = 0.38;
 lantern.add(cap);
 const finial = new T.Mesh(new T.TorusGeometry(0.042, 0.009, 6, 16), brassMat);
 finial.position.y = 0.465;
 lantern.add(finial);

 const lanternLight = new T.PointLight(0xffa342, 2.4, 9.5, 1.45);
 lanternLight.position.set(0, 0.23, 0);
 lantern.add(lanternLight);

 const haloSprite = new T.Sprite(new T.SpriteMaterial({
  map: makeGlowSprite(),
  color: 0xffcf88,
  transparent: true,
  opacity: 0.65,
  blending: T.AdditiveBlending,
  depthWrite: false
 }));
 haloSprite.position.set(0, 0.21, 0);
 haloSprite.scale.set(1.15, 1.15, 1);
 lantern.add(haloSprite);

 // 5. Tight Contact Shadows on Pier Planks (Madison et al. 2001)
 const shadowMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
   uOpacity: {value: 0.72},
   uAspect: {value: 1.0}
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
   varying vec2 vUv;
   uniform float uOpacity;
   uniform float uAspect;
   void main() {
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    float d = length(q);
    float core = exp(-d * d * 4.5);
    float soft = exp(-d * d * 1.8) * 0.45;
    gl_FragColor = vec4(0.005, 0.015, 0.045, clamp((core + soft) * uOpacity, 0.0, 0.85));
   }
  `
 });
 const contactShadow = new T.Mesh(new T.PlaneGeometry(1, 1), shadowMat);
 contactShadow.rotation.x = -Math.PI / 2;
 contactShadow.position.set(0, 0.004, 0);
 root.add(contactShadow);

 // Subtle second shadow directly under the lantern plinth
 const lanternShadow = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), shadowMat.clone());
 lanternShadow.material.uniforms.uOpacity.value = 0.76;
 lanternShadow.rotation.x = -Math.PI / 2;
 lanternShadow.position.set(0, 0.004, 0);
 lantern.add(lanternShadow);

 // 6. 3D Layered Night Sky Starfield & Subtle Aurora Mist Ribbons (skyward phases)
 const celestial = new T.Group();
 root.add(celestial);
 const starCount = 320;
 const starPos = new Float32Array(starCount * 3);
 const starSeed = new Float32Array(starCount);
 let seed = 9187;
 const rng = () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296);
 for (let i = 0; i < starCount; i++) {
  starPos[i * 3] = (rng() - 0.5) * 44;
  starPos[i * 3 + 1] = 2.0 + rng() * 26;
  starPos[i * 3 + 2] = -6 - rng() * 32;
  starSeed[i] = rng() * 6.283;
 }
 const starGeo = new T.BufferGeometry();
 starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
 starGeo.setAttribute('aSeed', new T.BufferAttribute(starSeed, 1));
 const starMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: {uTime: {value: 0}, uAlpha: {value: 0.8}},
  vertexShader: `
   attribute float aSeed;
   varying float vTwinkle;
   varying float vWarm;
   uniform float uTime;
   void main() {
    vTwinkle = 0.45 + 0.55 * sin(uTime * 1.9 + aSeed * 11.0);
    vWarm = step(0.62, fract(aSeed * 3.17));
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp((28.0 + 18.0 * fract(aSeed * 7.1)) / -mv.z, 1.2, 5.2);
    gl_Position = projectionMatrix * mv;
   }
  `,
  fragmentShader: `
   varying float vTwinkle;
   varying float vWarm;
   uniform float uAlpha;
   void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    float glow = exp(-r * r * 5.0);
    vec3 col = mix(vec3(0.68, 0.88, 1.0), vec3(1.0, 0.88, 0.62), vWarm);
    gl_FragColor = vec4(col, glow * vTwinkle * uAlpha);
   }
  `
 });
 celestial.add(new T.Points(starGeo, starMat));

 const auroraMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
  uniforms: {uTime: {value: 0}, uAlpha: {value: 0}},
  vertexShader: `
   varying vec2 vUv;
   uniform float uTime;
   void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(uv.x * 5.5 + uTime * 0.35) * 1.4;
    p.y += cos(uv.x * 4.2 - uTime * 0.28) * 0.65;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
   }
  `,
  fragmentShader: `
   varying vec2 vUv;
   uniform float uTime;
   uniform float uAlpha;
   void main() {
    float wave = 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.55 + sin(vUv.y * 5.0) * 1.4);
    float edgeX = sin(vUv.x * 3.14159);
    float edgeY = pow(sin(vUv.y * 3.14159), 1.6);
    vec3 c1 = vec3(0.08, 0.30, 0.66);
    vec3 c2 = vec3(0.24, 0.56, 0.88);
    vec3 c3 = vec3(0.88, 0.72, 0.46);
    vec3 col = mix(c1, c2, wave);
    col = mix(col, c3, 0.12 * pow(wave, 3.0));
    gl_FragColor = vec4(col, edgeX * edgeY * (0.045 + 0.075 * wave) * uAlpha);
   }
  `
 });
 const aurora = new T.Mesh(new T.PlaneGeometry(46, 11.5, 32, 8), auroraMat);
 aurora.position.set(0, 14.5, -28);
 aurora.rotation.set(0.26, 0, -0.14);
 celestial.add(aurora);

 function update({time, phase, film, bookOpen = 0, portrait = false, aspect = 1.77, panX = 0, panY = 0, skyward = 0}) {
  const inSky = ['up', 'intro', 'cards', 'reach', 'return'].includes(phase);
  const inBook = ['book', 'speech', 'close'].includes(phase);
  const inMeet = ['land', 'ask', 'give'].includes(phase);
  const inBloom = phase === 'bloom' || phase === 'end' || film >= 0;

  if (backdrop) {
   const u = backdrop.material.uniforms;
   u.uAspect.value = aspect;
   u.uSkyward.value = skyward;
   u.uScale.value = 1 + skyward * .46;
   u.uTime.value = time;
   u.uHorizon.value = inMeet || inBloom ? .43 : .20;
   u.uFocus.value = inMeet ? .44 : inBloom ? .83 : 0;
   const center = portrait ? (inMeet || inBloom ? .12 : -.093) : 0;
   u.uOffset.value.set(center + panX * .01, -panY * .006);
   u.uDim.value = inBook ? .58 : 0;
  }

  // Keep pier cleanly at y=0 for book/PJ, or lowered beneath bouquet stems (-4.18) in bloom/end
  const pierY = inBloom ? -4.18 : 0;
  pier.position.set(0, pierY, inBloom ? 1.45 : 0);
  pier.scale.z = inBloom ? 2.8 : 1;
  water.position.y = pierY - 0.56;
  const showPier = inBook || inMeet || (inBloom && (film > 6.5 || phase === 'end'));
  pier.visible = showPier;
  water.visible = showPier && !inBook;
  mossMounds.visible = inMeet;
  lantern.visible = inBook || inMeet;

  // Gentle candle flicker on lakeside lantern
  const flicker = 1.0 + 0.055 * Math.sin(time * 6.8) + 0.032 * Math.sin(time * 13.7);
  waterMat.uniforms.uTime.value = time;
  starMat.uniforms.uTime.value = time;
  starMat.uniforms.uAlpha.value = inSky ? 1.0 : 0.42;
  auroraMat.uniforms.uTime.value = time;
  auroraMat.uniforms.uAlpha.value = inSky ? 0.55 : 0.12;

  if (inBook) {
   lantern.position.set(portrait ? -2.15 : -1.92, 0.0, portrait ? -0.55 : -.66);
   lantern.scale.setScalar(0.82);
   lanternLight.intensity = 2.15 * flicker;
   contactShadow.visible = true;
   contactShadow.position.set(-0.22 * bookOpen, 0.004, 0);
   contactShadow.scale.set(2.0 + 1.45 * bookOpen, 2.55, 1);
   shadowMat.uniforms.uOpacity.value = 0.72;
  } else if (inMeet) {
   lantern.position.set(portrait ? -1.25 : -1.85, 0.0, -0.32);
   lantern.scale.setScalar(0.95);
   lanternLight.intensity = 3.55 * flicker;
   contactShadow.visible = true;
   contactShadow.position.set(0, 0.004, -0.02);
   contactShadow.scale.set(1.28, 0.85, 1);
   shadowMat.uniforms.uOpacity.value = 0.74;
  } else if (phase === 'start') {
   lantern.position.set(-2.35, 0.0, -0.9);
   lantern.scale.setScalar(1.0);
   lanternLight.intensity = 2.0 * flicker;
   contactShadow.visible = false;
  } else if (inBloom) {
   lantern.visible = false;
   contactShadow.visible = pier.visible;
   contactShadow.position.set(0, pierY + 0.005, -0.2);
   contactShadow.scale.set(3.2, 2.2, 1);
   shadowMat.uniforms.uOpacity.value = 0.55;
  } else {
   contactShadow.visible = false;
  }

  if (lantern.visible) {
   waterMat.uniforms.uLanternPos.value.copy(lantern.position);
   waterMat.uniforms.uLanternPower.value = 0.95 * flicker;
   haloSprite.scale.setScalar(1.08 + 0.08 * flicker);
  } else {
   waterMat.uniforms.uLanternPower.value = 0.25;
  }
 }

 return {root, pier, water, lantern, contactShadow, celestial, update};
}
