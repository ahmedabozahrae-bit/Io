# GUN DOWN — Game Bible

**Title:** GUN DOWN  
**Pitch:** A fast first-person wave shooter. One operator holds a desert airbase (Airbase KESTREL) against a private army of soldiers, war machines and aircraft. Kill fast and with variety to keep your HEAT rank up, pick a field upgrade after every wave, and bring down the SKYBREAKER.

**Platforms:** Desktop browsers (keyboard + mouse, gamepad) and phones/tablets in LANDSCAPE with touch.

**Visual Identity:**
- Grounded, realistic military hardware with procedural PBR materials; dusty high-desert airbase.
- Enemy force (soldiers, machines, aircraft) wears matte charcoal armour with red visor and sensor lights.
- UI: steel white (`#eef4f8`), cyan for friendly/armour (`#22d3ee`), signal red for brand/alerts (`#e52d3c`), dark translucent panels (`rgba(11,15,20,0.82)`) with thin cut-corner chamfered frames. Condensed bold display type (`Barlow Condensed`) + readable UI font (`Plus Jakarta Sans`) + tabular mono (`JetBrains Mono`).
- Tone: no blood or gore. Hits show sparks, dust and armour fragments.

**Lighting Arc:**
- Waves 1–3: Late afternoon (`afternoon`)
- Waves 4–7: Dusk (`dusk`)
- Waves 8–9: Night with searchlights and tracers (`night`)
- Wave 10 / Boss: Dust storm (`storm`)

**Player:**
- 100 health (restored by pickups only)
- 100 armour (regenerates after 4 s without damage)
- Walk 5 m/s, sprint 7.5 m/s, jump (coyote time + jump buffer), crouch, slide (burst + decay, 1 s cooldown), step-up 0.35 m, head bob & landing dip respecting "reduce camera motion".

**Weapons (all held in first person by the player's two gloved arms):**
- **VX-9 Carbine:** automatic, 30 rounds, 660 rpm, 22 damage, crit x2, light climbing recoil.
- **Breaker-12:** pump shotgun, 7 shells, 9 pellets × 11 damage, strong falloff after 12 m, shell-by-shell reload interruptible by firing.
- **Skylance:** lock-on anti-air launcher (unlocked from wave 4).
- **Sparrow SMG:** unlockable at level 3 (40 rounds, 900 rpm, 15 damage, tight moving accuracy).
- **Longbow DMR:** unlockable at level 6 (12 rounds, semi-auto, 70 damage, crit x2.5).
- **Frag Grenade:** 2 carried, thrown on an arc, 1.6 s fuse, 6 m blast radius with falloff; chains explosive barrels & PINWHEELs.

**Enemies (every enemy has a glowing/head weak point):**
- Infantry: `TROOPER` (80 hp, rifle, cover), `RUSHER` (60 hp, shotgun, zig-zag), `GUNNER` (350 hp, LMG, sweeping laser, helmet breaks on 3 crits).
- Machines: `PINWHEEL` (35 hp, rolling mine, 4 m blast), `BULWARK` (600 hp, hover tank, frontal cyan shield, rear reactor vent x3 crit), `LOBBER` (180 hp, mortar crawler, 1.2 s red landing circle).
- Air: `GNAT` (swarm drone), `VULTURE` (ducted-fan gunship), `JAVELIN` (strike jet bombing run), `MULE` (dropship carrying infantry).
- Boss: `SKYBREAKER` (flying fortress: Phase 1 engine pods, Phase 2 turrets, Phase 3 exposed core).

**Modes & Difficulties:**
- `ASSAULT`: 10 waves; wave 10 is SKYBREAKER.
- `ENDLESS`: scaling budget waves; boss every 10th wave.
- Difficulties: `RECRUIT`, `VETERAN`, `ELITE`.

**HEAT & FURY:**
- Ranks: `COLD x1.0`, `WARM x1.5`, `HOT x2.0`, `BLAZING x3.0`, `INFERNO x4.0`, `GUN DOWN x5.0`.
- Variety bonuses: Critical, Air Kill, Slide Kill, Airborne, Multi, Long Range, Weapon Swap, Explosive Chain.
- Decays after 3 s without scoring; drops when hit.
- FURY fills from HEAT gains; activate for 8 s of +50% fire rate, no reloads, enemies slowed to 60%.

**Field Upgrades:** 14 total cards; pick 1 of 3 after each wave.

**Salvage Drops:** Health (green / colour-blind safe), Armour (cyan), Ammo (white), pulled to player within 4 m, biased to shortages.

**Architecture:**
- `src/core`: types, storage, textures, materials, physics, engine
- `src/input`: unified action layer (keyboard/mouse, touch, gamepad)
- `src/world`: Airbase KESTREL geometry/landmarks, 0.5 m A* & flow-field nav, lighting/sky/dust
- `src/combat`: two-armed weapon view models & procedural reload clips, pooled FX/projectiles/salvage
- `src/enemies`: composite enemy models, AI state machines, attack tokens, boss phases
- `src/director`: waves, HEAT/FURY, upgrades, onboarding
- `src/audio`: Web Audio procedural mixer, buses, adaptive music layers, explosion ducking
- `src/ui`: HUD, Touch Controls, Menus & Touch Layout Editor
