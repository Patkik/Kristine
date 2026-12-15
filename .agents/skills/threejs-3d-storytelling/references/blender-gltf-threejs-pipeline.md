# Blender `bpy` to Three.js `.glb` & External Ecosystem Pipeline

## 1. Blender Preparation & Rig Hygiene (`bpy`)
- Disable untrusted auto-run scripts when opening `.blend` files: `bpy.context.preferences.filepaths.use_scripts_auto_execute = False` and `bpy.ops.wm.open_mainfile(..., use_scripts=False)`.
- Apply structural modifiers like `MIRROR` and `SUBSURF` *before* exporting, while keeping `ARMATURE` modifiers live (`export_def_bones=True`, `export_skins=True`).
- Clamp and normalize vertex weights before export:
  ```python
  bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
  bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
  ```
- Place the character's lowest foot sole cleanly at Blender `Z = 0.0` (exports to Three.js `Y = 0.0` with `export_yup=True`).
- Export binary `.glb` without remote Draco WASM dependencies so single-file offline HTML bundles stay self-contained (`< 460 KB` per asset).

## 2. Three.js r187 Loading & World-Space Delta Posing
- Parse embedded base64 `.glb` bytes synchronously via `GLTFLoader.parse(buffer, '', onLoad, onError)`:
  ```js
  import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(bytes.buffer, '', res, rej));
  ```
- Store `restLocalQ`, `restParentWorldQ`, and `invParentQ` once on `root.updateMatrixWorld(true)` so character-space Euler deltas apply cleanly across arbitrary Blender Rigify bone rolls:
  ```js
  q = invParentQ * D_world * restParentWorldQ * restLocalQ
  ```

## 3. External Libraries Integration
- **`postprocessing`**: Use `EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 })` with `RenderPass`, `BloomEffect`, `VignetteEffect`, and `ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })`.
- **`three/addons/environments/RoomEnvironment.js`**: Build compact procedural IBL via `PMREMGenerator.fromScene(new RoomEnvironment(), 0.04)` with moderated `scene.environmentIntensity`, then dispose the generator and temp environment.
- **`three/addons/math/MeshSurfaceSampler.js`**: Sample glowing pollen/starlight anchor points directly onto procedural floral meshes.
- **`simplex-noise`**: Use `createNoise3D` / `createNoise2D` for divergence-free curl-noise advection of petals, embers, and magical dust.
- **`d3-delaunay`**: Generate crack-free Voronoi shatter polygons via `Delaunay.from(seeds).voronoi([0, 0, w, h])`.
- **`gsap`**: Drive smooth UI/card/letter micro-timelines and spring-like easing while preserving `prefers-reduced-motion`.
