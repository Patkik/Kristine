# Graphics Research Bibliography for Three.js 3D Storytelling

Retrieved via `scientific-literature` (`literature-search-arxiv` and `literature-search-openalex`). Review each paper's individual license before reusing figures or text beyond engineering principles.

## 1. 3D Book & Developable Page Turning

- **Hong, Card, & Chen (2006)**, *"Turning Pages of 3D Electronic Books"*, IEEE VR 2006 / 3DUI 2006.
  - `https://doi.org/10.1109/vr.2006.135`
  - `https://doi.org/10.1109/tridui.2006.1618286`
  - **Core Principle:** Model a turning page as a rigid-width isometric strip constrained to a dynamic conical/cylindrical bending surface anchored along the spine so paper arc-length stays constant without stretching typography.
- **Liesaputra & Witten (2012)**, *"Realistic electronic books"*, International Journal of Human-Computer Studies.
  - `https://doi.org/10.1016/j.ijhcs.2012.02.003`
  - **Core Principle:** Combine physical book cues (thick cover boards, visible stacked page blocks that shift mass across turns, spine gutter shading, and synchronized soft rustle audio) for tactile credibility.
- **Bezier Developable Surfaces (arXiv:1702.02878v1)**:
  - `https://arxiv.org/pdf/1702.02878v1`
  - **Core Principle:** Enforce smooth $C^1$/$C^2$ bending envelopes across ruling lines so page curl lifts the outer fore-edge corner first and clears the opposite page stack without self-intersection.
- **Vertex Shader Domain Warping with Automatic Differentiation (arXiv:2405.07124v1)**:
  - `https://arxiv.org/pdf/2405.07124v1`
  - **Core Principle:** Compute analytic surface normals after nonlinear vertex bending so dynamic page lighting and warm gutter highlights stay accurate at every frame.

## 2. Grounding Objects: Contact Shadows & Interreflection

- **Madison, Thompson, & Kersten (2001)**, *"Use of interreflection and shadow for surface contact"*, Perception & Psychophysics.
  - `https://doi.org/10.3758/bf03194461`
  - **Core Principle:** Human vision relies jointly on tight ambient contact shadows directly beneath a base and warm/cool diffuse interreflection bounce onto the supporting surface to judge physical contact rather than floating.
- **Adams, Gagnon, & Creem-Regehr (2022)**, *"Stay in Touch! Shape and Shadow Influence Surface Contact in XR Displays"*.
  - `https://doi.org/10.48550/arxiv.2201.01889`
  - **Core Principle:** Ground-plane contact cues, cast shadow alignment, and local horizon framing eliminate depth ambiguity in perspective 3D cameras.

## 3. Skeletal Skinning & Stylized Secondary Motion

- **Kavan, Collins, Zara, & O'Sullivan (2008)**, *"Geometric skinning with approximate dual quaternion blending"*, ACM TOG.
  - `https://doi.org/10.1145/1409625.1409627`
  - **Core Principle:** Keep bone weight influences bounded (at most 4 normalized weights per vertex) and preserve bone rest frames so joint rotations bend smoothly without "candy-wrapper" volume collapse.
- **Rohmer, Tarini, Kalyanasundaram, et al. (2021)**, *"Velocity Skinning for Real-time Stylized Skeletal Animation"* (`arXiv:2104.04934v1`).
  - `https://arxiv.org/pdf/2104.04934v1`
  - **Core Principle:** Layer subtle phase-lagged secondary follow-through (head tilt lag, breathing chest expansion, overlapping wrist/finger wave motion) atop core skeletal poses for expressive life.

## 4. GLSL Noise, Curl-Noise Particles & Voronoi Fracture

- **Gustavson et al. (2012)**, *"Efficient computational noise in GLSL"* (`arXiv:1204.1461v1`).
  - `https://arxiv.org/pdf/1204.1461v1`
  - **Core Principle:** Use polynomial permutation simplex gradients in fragment shaders for fast, artifact-free animated water ripples, sky shimmer, and atmospheric glow without texture lookups.
- **Ding & Batty (2023)**, *"Differentiable Curl-Noise: Boundary-Respecting Procedural Incompressible Flows Without Discontinuities"*, ACM TOG.
  - `https://doi.org/10.1145/3585511`
  - **Core Principle:** Advect petals, embers, and stardust along divergence-free curl fields ($\nabla \times \psi$) so particle trails swirl organically without bunching or unnatural linear snaps.
- **Lagae, Lefebvre, Cook, et al. (2010)**, *"A Survey of Procedural Noise Functions"*, Computer Graphics Forum.
  - `https://doi.org/10.1111/j.1467-8659.2010.01827.x`
- **Huang et al. (2023)**, *"DeepFracture"* (`arXiv:2310.13344v2`).
  - `https://arxiv.org/pdf/2310.13344v2`
  - **Core Principle:** Combine weighted Voronoi fracture cells with luminous crack-propagation seams prior to shard separation for believable crystalline shatter and reassembly VFX.

## 5. PBR Shading, Tone Mapping & WebGL Delivery

- **Hill, McAuley, et al. (2014)**, *"Physically Based Shading in Theory and Practice"*, ACM SIGGRAPH Courses.
  - `https://doi.org/10.1145/3721241.3733991`
  - **Core Principle:** Calibrate roughness/metalness contrast alongside filmic tone mapping (`ACESFilmicToneMapping`) and image-based lighting so gilded foils, satin ribbons, matte skin, and cloth separate cleanly under moonlight and warm point lights.
- **Fanini et al. (2021)**, *"ATON: An Open-Source Framework for Creating Immersive, Collaborative and Liquid Web-Apps for Cultural Heritage"*, Applied Sciences.
  - `https://doi.org/10.3390/app112211062`
  - **Core Principle:** Compact binary glTF assets, dynamic DPR scaling, and lightweight PMREM environments enable high-frame-rate WebGL storytelling across desktop and mobile viewports.
