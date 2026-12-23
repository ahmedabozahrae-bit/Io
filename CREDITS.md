# CREDITS — GUN DOWN

All 3D models, PBR surface textures, sky domes, decals, particles, and audio in this build are **100% procedurally generated in code** with zero external binary dependencies or copyrighted assets:

- **3D Engine**: [Three.js](https://threejs.org/) (MIT License)
- **Icons**: [Lucide](https://lucide.dev/) (ISC License)
- **Typography**: Barlow Condensed, Plus Jakarta Sans, JetBrains Mono (Google Fonts, SIL Open Font License)
- **Textures & PBR Maps**: Generated procedurally via HTML5 2D Canvas (`src/core/textures.ts`)
- **Environment Lighting**: Procedural `RoomEnvironment` PMREM + custom sky gradient shader (`src/world/lighting.ts`)
- **Models**: Procedural multi-part Three.js `Group` assemblies (`src/world/airbase.ts`, `src/combat/viewModel.ts`, `src/enemies/enemyModels.ts`)
- **Audio & Adaptive Music**: Procedural Web Audio API synthesizer (`src/audio/audioEngine.ts`)
