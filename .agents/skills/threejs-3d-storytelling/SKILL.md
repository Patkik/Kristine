---
name: threejs-3d-storytelling
description: Use when building, upgrading, or auditing interactive Three.js and WebGL 3D scenes, physical 3D books, rigged glTF/Blender character models, procedural shaders, magical particle transitions, or grounded 3D environments in web applications.
---

# Three.js 3D Storytelling & Asset Pipeline

## Overview
Build cohesive, physically grounded Three.js WebGL experiences combining external Three.js ecosystem libraries (`postprocessing`, `gsap`, `simplex-noise`, `d3-delaunay`, `three/addons`) with rigged Blender glTF characters, procedural PBR materials, and research-backed deformation math.

## Hard Invariants

| Domain | Requirement | Reference |
| :--- | :--- | :--- |
| **External Libraries** | Use `postprocessing` (`EffectComposer`, `BloomEffect`, `VignetteEffect`, `ToneMappingEffect`), `gsap`, `simplex-noise`, `d3-delaunay`, and `three/addons` (`GLTFLoader`, `RoomEnvironment`, `MeshSurfaceSampler`) | [blender-gltf-threejs-pipeline.md](references/blender-gltf-threejs-pipeline.md) |
| **Grounding** | Anchor figures, props, and flora onto physical geometry with contact shadows, local bounce light, and an opaque HDR backdrop | [graphics-research-bibliography.md](references/graphics-research-bibliography.md) |
| **3D Book** | Use curved developable page geometry, rigid beveled boards, articulated spine, and dirty-flagged `CanvasTexture` | [graphics-research-bibliography.md](references/graphics-research-bibliography.md) |
| **Blender to glTF** | Export Y-up binary `.glb`, `export_def_bones=True`, max 4 normalized weights per vertex, base64 embed for offline HTML | [blender-gltf-threejs-pipeline.md](references/blender-gltf-threejs-pipeline.md) |
| **Pose Math** | Store each bone's rest quaternion & parent world frame once; apply character-space deltas cleanly | [blender-gltf-threejs-pipeline.md](references/blender-gltf-threejs-pipeline.md) |
| **Color & PBR** | Enable `ACESFilmicToneMapping` (via renderer + `ToneMappingEffect`), `SRGBColorSpace`, and `PMREMGenerator` + `RoomEnvironment` IBL | [blender-gltf-threejs-pipeline.md](references/blender-gltf-threejs-pipeline.md) |
| **VFX & Motion** | Drive particles with `simplex-noise` 3D curl advection and `d3-delaunay` Voronoi fracture; honor `prefers-reduced-motion` and cap DPR | [graphics-research-bibliography.md](references/graphics-research-bibliography.md) |

## Quick Reference

1. **Asset Export (`bpy`)**: Keep character/prop `.glb` files compact (`< 450 KB` each) without remote CDN WASM decoders so offline single-file HTML builds load instantaneously.
2. **Visual Gate**: Always render multi-angle previews of newly exported `.glb` assets in headless Chromium before wiring camera choreography.
3. **HDR Postprocessing**: Mount a subtle opaque sky/horizon backdrop inside the Three.js scene before `EffectComposer` bloom so HDR highlights never bleed against transparent CSS canvas edges.
4. **Letter / Overlay VFX**: Keep semantic HTML accessible (`aria-hidden` on `d3-delaunay` shards, live dialog intact) and clean up transient DOM/canvas layers deterministically on close or resize.

## Common Mistakes

- **Overwriting Bone Quaternions**: Setting `bone.rotation.set(...)` directly breaks Blender Rigify bone roll axes and twists limbs inside out. Always apply character-space deltas via `invParentQ * D_world * restParentWorldQ * restLocalQ`.
- **Transparent Canvas + Unreal/Selective Bloom**: Compositing bloom over a transparent WebGL canvas causes dark or washed-out alpha halos; include the nocturnal backdrop inside the 3D pass.
- **Unbounded CanvasTexture Uploads**: Setting `texture.needsUpdate = true` every frame stalls WebGL; upload only when rendered ink or speech progress visibly changes.
- **External Decoder URLs**: Using remote CDN script/WASM URLs breaks standalone offline `file://` bundles.

## Verification

Run the deterministic scene and bundle audit before claiming completion:

```bash
node .agents/skills/threejs-3d-storytelling/scripts/verify-threejs-scene.cjs
```
