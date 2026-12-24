import * as THREE from 'three';
import { ensureSecondaryUv, EnvAssetPack } from '../core/assetLoader';
import { AabbCollider, PhysicsWorld } from '../core/physics';
import { ProceduralTextureSet } from '../core/textures';
import { createSandstoneTextures } from './sandstoneTextures';
import { SandstonePropBuilder, createSandstoneMaterials } from './sandstoneProps';

export interface ExplosiveProp {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  blastRadius: number;
  damage: number;
  hp: number;
  exploded: boolean;
  mesh: THREE.Group;
  collider?: AabbCollider;
}

export interface CoverPoint {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface AirbaseData {
  spawnGates: THREE.Vector3[];
  airLanes: { start: THREE.Vector3; target: THREE.Vector3 }[];
  supplyDrops: THREE.Vector3[];
  coverPoints: CoverPoint[];
  explosives: ExplosiveProp[];
  radarDish: THREE.Object3D;
  groundMaterials: {
    sand: THREE.MeshStandardMaterial;
    asphalt: THREE.MeshStandardMaterial;
    concrete: THREE.MeshStandardMaterial;
  };
  updateDetail: (dt: number, elapsed: number, rainIntensity: number, windStrength: number) => void;
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Sunlit Sandstone Desert Medina City built with real 1K PBR materials (albedo, normal, ARM AO/roughness)
 * and detailed 3D GLTF props (pine crates, military crates, barrels, concrete barriers, ammo tins,
 * jerrycans, clay planters) plus ground wear decals, arches, scaffolding, and swaying date palms.
 */
export function buildAirbaseKestrel(
  scene: THREE.Scene,
  physics: PhysicsWorld,
  tex: ProceduralTextureSet,
  envAssets?: EnvAssetPack
): AirbaseData {
  const group = new THREE.Group();
  scene.add(group);

  const maxAniso = tex.sandMap.anisotropy || 4;
  const stex = createSandstoneTextures(maxAniso);
  const mats = createSandstoneMaterials(stex, envAssets);
  const props = new SandstonePropBuilder(group, physics, mats, envAssets);

  const geos: THREE.BufferGeometry[] = [];
  const extraMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ensureSecondaryUv(g);
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMats.push(m);
    return m;
  };

  // Helper: place masonry box with world-scaled tiling so stone blocks never stretch
  const wallBox = (
    x: number,
    yBase: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.MeshStandardMaterial = mats.ashlar,
    collide = true,
    castShadow = true,
    withCap = true
  ): THREE.Mesh => {
    const g = trackGeo(new THREE.BoxGeometry(sx, sy, sz));
    // Scale UVs so stone courses stay crisp and uniform across every wall length
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const faceDims: [number, number][] = [
      [sz, sy], [sz, sy], // +X, -X
      [sx, sz], [sx, sz], // +Y, -Y
      [sx, sy], [sx, sy], // +Z, -Z
    ];
    for (let f = 0; f < 6; f++) {
      const [uScale, vScale] = faceDims[f];
      const uTile = Math.max(1, uScale / 3.4);
      const vTile = Math.max(1, vScale / 3.4);
      for (let v = 0; v < 4; v++) {
        const idx = f * 4 + v;
        uv.setXY(idx, uv.getX(idx) * uTile, uv.getY(idx) * vTile);
      }
    }
    if (g.attributes.uv1) {
      g.setAttribute('uv1', uv);
    }
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, yBase + sy * 0.5, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);

    if (withCap && sy >= 2.2) {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx + 0.18, 0.2, sz + 0.18)),
        mats.ashlarTrim
      );
      cap.position.set(x, yBase + sy + 0.08, z);
      cap.castShadow = castShadow;
      cap.receiveShadow = true;
      group.add(cap);

      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx + 0.14, 0.24, sz + 0.14)),
        mats.ashlarTrim
      );
      plinth.position.set(x, yBase + 0.12, z);
      plinth.receiveShadow = true;
      group.add(plinth);
    }

    if (collide) {
      physics.addBox(x, yBase + sy * 0.5, z, sx, sy, sz, 'concrete', true);
    }
    return m;
  };

  // Floor slab helper with crisp repeating tile UVs
  const floorPad = (
    x: number,
    yTop: number,
    z: number,
    sx: number,
    sz: number,
    mat: THREE.MeshStandardMaterial,
    tileMeters = 3.2
  ): THREE.Mesh => {
    const g = trackGeo(new THREE.PlaneGeometry(sx, sz));
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (sx / tileMeters), uv.getY(i) * (sz / tileMeters));
    }
    if (g.attributes.uv1) {
      g.setAttribute('uv1', uv);
    }
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, yTop, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const coverPoints: CoverPoint[] = [];

  // ---------------------------------------------------------------------------
  // 1. CONTINUOUS GROUND: Warm outer sand + crisp sunlit flagstone city floor
  // ---------------------------------------------------------------------------
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(240, 240));
  const ogUv = outerGroundGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < ogUv.count; i++) {
    ogUv.setXY(i, ogUv.getX(i) * 28, ogUv.getY(i) * 28);
  }
  if (outerGroundGeo.attributes.uv1) outerGroundGeo.setAttribute('uv1', ogUv);
  const outerGround = new THREE.Mesh(outerGroundGeo, mats.sandFloor);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Main playable sandstone flagstone plaza
  floorPad(0, 0.01, 0, 126, 94, mats.flagstone, 3.6);

  // Cobblestone lane along West Site B & arched underpass (Image 4!)
  floorPad(-40, 0.025, 19, 26, 20, mats.cobble, 2.8);
  floorPad(-30, 0.025, -4, 30, 10, mats.cobble, 2.8);
  // Subtle sandy border drift along mid-corridor edges
  floorPad(0, 0.022, -29, 36, 12, mats.cobble, 3.0);

  // Ground wear, dust & soot decals along traffic choke points so courtyards look lived-in
  const wearSpots: [number, number, number, number, number, number][] = [
    [0, 0.03, -12, 6.2, 5.2, 0.3],
    [0, 0.03, 0, 7.5, 5.5, -0.4],
    [22.8, 0.03, -10.5, 4.2, 4.2, 0.2],
    [-16.2, 0.03, 3.0, 4.0, 4.0, 0.8],
    [-30.5, 0.03, 9.5, 4.2, 4.2, -0.5],
    [32.5, 0.035, -14.5, 6.0, 5.5, 0.1],
    [-28.0, 1.63, 19.0, 5.2, 4.8, 0.6],
    [0, 0.03, -29.0, 7.8, 5.2, 0.15],
    [-39.5, 0.035, 19.0, 5.4, 5.4, 0.0],
    [16.5, 0.03, -24.0, 4.4, 4.4, 1.1],
  ];
  for (const [wx, wy, wz, ww, wd, wr] of wearSpots) {
    props.addGroundWearDecal(wx, wy, wz, ww, wd, wr);
  }

  // ---------------------------------------------------------------------------
  // 2. OUTER CITY PERIMETER WALLS (high sandstone compounds + zero void edge!)
  // ---------------------------------------------------------------------------
  const perimH = 7.4;
  // North back wall
  wallBox(-40, 0, -47, 46, perimH, 2.2, mats.ashlar, true, true);
  wallBox(40, 0, -47, 46, perimH, 2.2, mats.ashlar, true, true);
  wallBox(0, 0, -47, 36, perimH + 1.4, 2.4, mats.plaster, true, true);
  // South back wall
  wallBox(-36, 0, 47, 54, perimH, 2.2, mats.ashlar, true, true);
  wallBox(36, 0, 47, 54, perimH, 2.2, mats.ashlar, true, true);
  wallBox(0, 0, 47, 20, perimH + 1.8, 2.4, mats.plaster, true, true);
  // West & East perimeter walls
  wallBox(-62, 0, 0, 2.2, perimH, 96, mats.ashlar, true, true);
  wallBox(62, 0, 0, 2.2, perimH, 96, mats.ashlar, true, true);

  // ---------------------------------------------------------------------------
  // 3. GRAND CENTRAL COURTYARD — HERO VISTA (Reference Image 2!)
  //    Lobby showcase stands at (0, 0, 14) looking North (-Z).
  //    Player single-player spawn at (0, 0, 22) is 100% open & clear!
  // ---------------------------------------------------------------------------
  // Flanking North facade wall with open central pointed Moroccan archway at (0, -12)
  props.addOrnateArchPortal(0, 0, -12, 0, 11.2, 8.2, 1.8, false, true);

  // Right hero plastered adobe tower + timber scaffolding + leaning ladders + purple awning shutters (Image 2!)
  wallBox(12.5, 0, -14.2, 13.8, 9.6, 5.2, mats.plaster, true, true);
  wallBox(19.0, 0, -9.2, 4.4, 8.6, 6.2, mats.ashlar, true, true);
  props.addScaffolding(11.4, 0, -11.0, 6.4, 6.8, 0);
  props.addShutteredWindow(14.8, 6.2, -11.55, 0, 1.25, 1.85, 'purple');
  props.addShutteredWindow(17.1, 6.2, -11.55, 0, 1.25, 1.85, 'purple');

  // Ornate carved Moroccan closed archway facade on right side of central plaza (Image 2 far-right!)
  props.addOrnateArchPortal(17.2, 0, -1.5, -Math.PI / 2, 7.6, 7.8, 1.5, true, true);

  // Left hero terracotta/burgundy plastered accent facade + ashlar buttress wall (Image 2 center-left!)
  wallBox(-11.2, 0, -13.6, 11.2, 7.6, 3.6, mats.terracotta, true, true);
  wallBox(-16.2, 0, -5.2, 3.4, 6.4, 13.2, mats.ashlar, true, true);
  props.addShutteredWindow(-10.8, 4.8, -11.75, 0, 1.25, 1.75, 'purple');
  props.addShutteredWindow(-14.4, 4.6, -2.5, Math.PI / 2, 1.15, 1.65, 'terracotta');

  // Crenelated sandstone citadel towers rising behind central courtyard (Images 2 & 3!)
  props.addMerlonTower(-9.5, 0, -19.5, 6.8, 12.6, 6.8, false, true);
  props.addMerlonTower(9.2, 0, -21.0, 7.4, 14.2, 7.4, true, true);
  props.addMerlonTower(0, 0, -39.5, 8.8, 16.5, 8.0, false, true);

  // Iconic diagonal sagging black utility power cables across bright blue sky (Image 2!)
  props.addOverheadCable(new THREE.Vector3(-15.5, 8.8, -1.5), new THREE.Vector3(11.8, 9.6, -13.5), 1.45);
  props.addOverheadCable(new THREE.Vector3(-8.5, 11.8, -18.5), new THREE.Vector3(28.5, 11.5, -24.5), 2.1);
  props.addOverheadCable(new THREE.Vector3(18.5, 8.4, 4.5), new THREE.Vector3(36.0, 9.2, 14.0), 1.25);

  // Hero foreground cover framing central courtyard (keeping x:-5..5, z:10..24 100% open!)
  // Right double-stacked strapped pine crates (Image 2!)
  props.addStrappedPineCrate(9.2, 0, 3.2, 2.2, 1.55, 1.65, 0.08, true, true);
  props.addStrappedPineCrate(9.2, 1.55, 3.2, 2.05, 1.35, 1.55, 0.1, true, true);
  props.addStrappedPineCrate(6.8, 0, 5.2, 1.9, 1.28, 1.35, -0.14, true, true);
  coverPoints.push({ x: 8.6, z: 6.4, nx: 0, nz: 1 });

  // Left stacked 5-tier beige artillery tube rack (Image 2 left!)
  props.addTubeRackPallet(-10.8, 0, 3.5, Math.PI / 2, 2.2, 5, true);
  props.addStrappedPineCrate(-8.4, 0, -4.6, 2.2, 1.45, 1.6, 0.04, true, true);
  coverPoints.push({ x: -8.4, z: -2.8, nx: 0, nz: 1 });

  // Mid courtyard staggered pine cover crates & concrete barriers (sniper peek angles)
  props.addStrappedPineCrate(3.8, 0, -3.5, 2.0, 1.32, 1.45, 0.12, true, true);
  props.addTubeRackPallet(12.2, 0, -5.8, 0, 2.1, 4, true);
  props.addConcreteBarrier(-5.2, 0, 2.4, 0.18, 2.25, true);
  props.addConcreteBarrier(11.6, 0, 0.4, -0.35, 2.15, true);
  props.addAmmoBoxCluster(7.9, 0, 4.9, 0.3, 1.65);
  props.addJerrycan(-9.2, 0, -3.8, 0.8, 1.3);
  props.addClayPlanter(-5.2, 0, -10.8, 2.5, false);
  props.addClayPlanter(5.2, 0, -10.8, 2.5, false);
  coverPoints.push({ x: 3.8, z: -1.6, nx: 0, nz: 1 });
  coverPoints.push({ x: -5.2, z: 3.8, nx: 0, nz: 1 });

  // ---------------------------------------------------------------------------
  // 4. SITE A — EAST SANDSTONE PLAZA & MINARETS (Reference Image 5!)
  //    Red Team spawn zone x: 42..54, z: -8..8 is WIDE OPEN & CLEAR!
  // ---------------------------------------------------------------------------
  // Bold crimson spray "A" painted directly on sunlit flagstones
  const siteAMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: stex.siteADecal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const siteADecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.4, 4.4)), siteAMat);
  siteADecal.rotation.x = -Math.PI / 2;
  siteADecal.position.set(32.5, 0.04, -14.5);
  group.add(siteADecal);

  // Tall plastered wall + multi-tier scaffolding on East side of Site A (Image 5!)
  wallBox(44.5, 0, -24.5, 3.8, 9.8, 18.0, mats.plaster, true, true);
  props.addScaffolding(41.8, 0, -22.5, 8.2, 7.6, -Math.PI / 2);

  // Twin ornate minaret/watchtowers rising above Site A compound (Image 5 background!)
  props.addMerlonTower(35.0, 0, -36.5, 6.2, 17.5, 6.2, false, true);
  props.addMerlonTower(50.5, 0, -34.0, 6.8, 15.8, 6.8, true, true);

  // Site A iconic double-stacked pine crates & beige tube rack pallets
  props.addStrappedPineCrate(26.5, 0, -14.2, 2.35, 1.5, 1.75, 0.05, true, true);
  props.addStrappedPineCrate(26.5, 1.5, -14.2, 2.2, 1.38, 1.65, 0.02, true, true);
  props.addStrappedPineCrate(26.6, 0, -16.8, 1.65, 1.2, 1.45, 0.08, true, true);
  props.addTubeRackPallet(35.5, 0, -19.2, 0, 2.2, 5, true);
  props.addTubeRackPallet(38.2, 0, -12.5, Math.PI / 2, 2.0, 4, true);
  props.addStrappedPineCrate(31.2, 0, -21.8, 2.1, 1.45, 1.6, -0.06, true, true);
  props.addConcreteBarrier(25.2, 0, -10.8, 0.25, 2.2, true);
  props.addMilitaryPairDiorama(33.4, 0, -24.2, -0.22, 1.25, true);
  props.addAmmoBoxCluster(27.8, 0, -13.6, -0.4, 1.7);
  props.addJerrycan(34.2, 0, -18.8, 0.6, 1.35);
  coverPoints.push({ x: 29.0, z: -14.0, nx: 1, nz: 0 });
  coverPoints.push({ x: 35.5, z: -17.2, nx: 0, nz: 1 });

  // Site A South flank sandstone courtyard wall & low tactical crates
  wallBox(30.0, 0, 14.5, 16.0, 5.2, 2.2, mats.ashlar, true, true);
  props.addOrnateArchPortal(40.5, 0, 14.5, 0, 6.8, 6.4, 2.2, false, true);
  props.addShutteredWindow(26.8, 3.2, 15.65, 0, 1.15, 1.65, 'purple');
  props.addStrappedPineCrate(30.5, 0, 21.8, 2.2, 1.5, 1.6, 0.14, true, true);
  props.addStrappedPineCrate(30.5, 1.5, 21.8, 2.0, 1.25, 1.45, 0.1, true, true);

  // Two-story sandstone building bordering East Spawn corridor (leaving x:42..54, z:-8..8 open!)
  wallBox(55.0, 0, 24.0, 10.0, 8.6, 18.0, mats.ashlar, true, true);
  props.addShutteredWindow(49.9, 5.2, 20.0, -Math.PI / 2, 1.2, 1.7, 'terracotta');
  props.addShutteredWindow(49.9, 5.2, 26.5, -Math.PI / 2, 1.2, 1.7, 'terracotta');

  // ---------------------------------------------------------------------------
  // 5. SITE B — WEST ELEVATED PLATFORM, OLIVE CRATES & ARCHED UNDERPASS (Image 4!)
  //    Blue Team spawn zone x: -54..-40, z: -8..8 is WIDE OPEN & CLEAR!
  // ---------------------------------------------------------------------------
  // Raised stone/brick platform (height = 1.6 m, solid & walkable!)
  const platX = -28.0;
  const platZ = 19.0;
  const platW = 14.0;
  const platD = 11.5;
  const platH = 1.6;
  wallBox(platX, 0, platZ, platW, platH, platD, mats.ashlar, true, true, false);
  floorPad(platX, platH + 0.02, platZ, platW - 0.1, platD - 0.1, mats.flagstone, 2.8);

  // Low perimeter masonry curb lip around platform corners
  wallBox(platX - platW * 0.5 + 0.25, platH, platZ + platD * 0.5 - 2.2, 0.45, 0.55, 4.4, mats.ashlarTrim, true, true, false);
  wallBox(platX + 2.5, platH, platZ - platD * 0.5 + 0.25, 5.0, 0.55, 0.45, mats.ashlarTrim, true, true, false);

  // Wide walkable stepped sandstone stairs on North & East faces of Site B platform
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const sy = ((i + 1) / steps) * platH;
    // East stairs ascending West (-X)
    wallBox(platX + platW * 0.5 + 2.4 - i * 0.46, 0, platZ, 0.52, sy, 3.6, mats.ashlarTrim, true, true, false);
    // North stairs ascending South (+Z)
    wallBox(platX - 2.6, 0, platZ - platD * 0.5 - 2.4 + i * 0.46, 3.6, sy, 0.52, mats.ashlarTrim, true, true, false);
  }

  // Crimson spray "B" decal on platform
  const siteBMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: stex.siteBDecal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const siteBDecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 3.8)), siteBMat);
  siteBDecal.rotation.x = -Math.PI / 2;
  siteBDecal.position.set(platX + 2.6, platH + 0.04, platZ + 1.8);
  group.add(siteBDecal);

  // Olive-green military ammo crates resting on Site B platform & tilted on side (exact match to Image 4!)
  props.addOliveAmmoCrate(platX - 3.6, platH, platZ - 2.2, 1.55, 1.0, 1.15, 0.06, 0, true);
  props.addOliveAmmoCrate(platX - 1.9, platH, platZ - 2.2, 1.5, 0.98, 1.1, -0.04, 0, true);
  props.addOliveAmmoCrate(platX - 2.9, platH + 1.0, platZ - 2.2, 1.38, 0.92, 1.02, 0.14, 0, true);
  props.addOliveAmmoCrate(platX + 2.8, platH, platZ - 2.5, 1.48, 0.95, 1.05, 0.1, 0, true);
  // Tilted olive crate resting against the South brick edge of Site B platform (signature Image 4 detail!)
  props.addOliveAmmoCrate(platX - 0.6, 0.35, platZ + platD * 0.5 + 0.55, 1.55, 0.92, 1.05, 0.08, -0.45, false);

  // Vaulted Semicircular Stone Archway Underpass beside Site B platform (Image 4 left!)
  const archWallX = -39.5;
  const archWallZ = 19.0;
  props.addOrnateArchPortal(archWallX, 0, archWallZ, Math.PI / 2, 11.4, 7.2, 4.4, false, true);
  // Small stacked wooden crates beside tunnel entrance
  props.addStrappedPineCrate(-37.0, 0, 13.8, 1.35, 0.9, 1.15, 0.1, false, true);
  props.addStrappedPineCrate(-37.0, 0.9, 13.8, 1.1, 0.85, 0.95, -0.15, false, true);

  // Rear sandstone compound wall with twin arched upper windows behind Site B (Image 4!)
  wallBox(-28.0, 0, 32.5, 28.0, 7.2, 3.2, mats.ashlar, true, true);
  props.addShutteredWindow(-32.5, 4.6, 30.85, Math.PI, 1.25, 1.55, 'none');
  props.addShutteredWindow(-27.2, 4.6, 30.85, Math.PI, 1.25, 1.55, 'none');
  props.addShutteredWindow(-21.8, 4.6, 30.85, Math.PI, 1.25, 1.55, 'none');
  props.addMerlonTower(-49.0, 0, 29.0, 7.4, 13.5, 7.4, false, true);
  props.addMerlonTower(-48.5, 0, -24.5, 7.6, 12.2, 7.6, true, true);
  props.addShutteredWindow(-44.6, 6.4, -24.5, Math.PI / 2, 1.25, 1.75, 'purple');

  // West Courtyard crates along lane (Image 3!)
  props.addTubeRackPallet(-26.5, 0, -14.0, Math.PI / 2, 2.2, 5, true);
  props.addStrappedPineCrate(-21.0, 0, -8.8, 2.1, 1.45, 1.55, 0.06, true, true);
  props.addStrappedPineCrate(-33.5, 0, -22.5, 2.2, 1.45, 1.65, -0.08, true, true);
  props.addStrappedPineCrate(-33.5, 1.45, -22.5, 1.9, 1.25, 1.45, -0.02, true, true);

  // ---------------------------------------------------------------------------
  // 6. MID LONG TACTICAL CORRIDOR (Image 3!) — z = -34..-20
  // ---------------------------------------------------------------------------
  wallBox(-22.0, 0, -34.0, 18.0, 6.8, 2.4, mats.ashlar, true, true);
  wallBox(20.0, 0, -34.0, 16.0, 6.8, 2.4, mats.ashlar, true, true);
  // Mid Tactical Corridor cover
  props.addStrappedPineCrate(-7.8, 0, -28.0, 2.15, 1.45, 1.55, 0.04, true, true);
  props.addStrappedPineCrate(9.5, 0, -29.2, 2.15, 1.45, 1.55, -0.08, true, true);
  props.addTubeRackPallet(1.8, 0, -30.5, 0, 2.0, 4, true);
  props.addConcreteBarrier(-1.5, 0, -24.6, 0.05, 2.35, true);
  props.addAmmoBoxCluster(-6.4, 0, -27.4, 0.5, 1.65);
  coverPoints.push({ x: -7.8, z: -26.2, nx: 0, nz: 1 });
  coverPoints.push({ x: 9.5, z: -27.2, nx: 0, nz: 1 });
  coverPoints.push({ x: -1.5, z: -23.1, nx: 0, nz: 1 });

  // ---------------------------------------------------------------------------
  // 7. SOUTH RESIDENTIAL COURTYARD, BARRELS & PALM OASIS (Image 1!)
  // ---------------------------------------------------------------------------
  wallBox(-12.5, 0, 39.5, 14.0, 7.6, 5.2, mats.plaster, true, true);
  wallBox(14.0, 0, 39.5, 15.0, 8.2, 5.6, mats.ashlar, true, true);
  props.addShutteredWindow(-15.5, 5.0, 36.85, Math.PI, 1.2, 1.65, 'terracotta');
  props.addShutteredWindow(-9.5, 5.0, 36.85, Math.PI, 1.2, 1.65, 'terracotta');
  props.addShutteredWindow(10.5, 5.2, 36.65, Math.PI, 1.25, 1.75, 'purple');
  props.addShutteredWindow(16.8, 5.2, 36.65, Math.PI, 1.25, 1.75, 'purple');

  // Realistic 3D barrels, clay planters, jerrycans & concrete cover along courtyard walls
  props.addWoodBarrel(-8.2, 0, 34.8, true, 0.2);
  props.addWoodBarrel(-7.2, 0, 35.4, true, 1.5);
  props.addJerrycan(-8.8, 0, 35.6, 0.4, 1.3);
  props.addWoodBarrel(11.4, 0, 34.6, true, 0.8);
  props.addWoodBarrel(12.5, 0, 35.2, true, 2.2);
  props.addClayPlanter(-5.8, 0, 36.2, 2.6, false);
  props.addClayPlanter(8.2, 0, 36.2, 2.6, false);
  props.addWoodBarrel(-18.2, 0, 6.2, true, 0.4);
  props.addWoodBarrel(-18.0, 0, 7.3, true, 1.8);
  props.addWoodBarrel(18.2, 0, 12.2, true, 0.9);
  props.addWoodBarrel(24.0, 0, -24.0, true, 1.2);
  props.addConcreteBarrier(platX + 5.8, platH, platZ + 3.6, 0.42, 1.95, true);
  props.addAmmoBoxCluster(platX + 2.4, platH, platZ - 1.2, 0.2, 1.5);
  props.addJerrycan(platX - 4.4, platH, platZ - 1.4, -0.5, 1.25);

  // ---------------------------------------------------------------------------
  // 8. SWAYING DESERT DATE PALMS (casting crisp feathery frond shadows!)
  // ---------------------------------------------------------------------------
  // Hero courtyard oasis planters (Image 1 & 5!)
  props.addDatePalm(19.5, 0, -21.0, 9.6, 0.85, 0.45, 0.2, true);
  props.addDatePalm(25.5, 0, -31.5, 11.2, -0.6, 0.5, 1.3, false);
  props.addDatePalm(44.5, 0, -10.5, 9.8, -0.95, 0.35, 2.4, true);
  props.addDatePalm(-18.5, 0, -16.5, 10.4, 0.9, 0.45, 0.8, true);
  props.addDatePalm(-16.5, 0, 29.0, 9.2, 0.65, -0.5, 3.1, true);
  props.addDatePalm(11.5, 0, 29.5, 8.8, -0.6, -0.45, 4.2, true);
  props.addDatePalm(-45.5, 0, 12.0, 10.2, 0.9, 0.3, 5.0, false);
  props.addDatePalm(47.0, 0, 14.0, 10.6, -0.8, -0.35, 1.9, false);

  // ---------------------------------------------------------------------------
  // 9. EXPLOSIVE RED-BANDED POWDER/FUEL DRUMS (3D GLTF barrel_03 clusters!)
  // ---------------------------------------------------------------------------
  const explosives: ExplosiveProp[] = [];
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe52d3c }));
  const addDrumCluster = (id: number, x: number, z: number) => {
    const g = props.addExplosiveBarrelCluster(x, z, beaconMat);
    const col = physics.addBox(x + 0.36, 0.56, z - 0.18, 1.55, 1.12, 1.55, 'metal', true);
    explosives.push({
      id,
      x: x + 0.36,
      y: 0.6,
      z: z - 0.18,
      radius: 1.15,
      blastRadius: 7.5,
      damage: 185,
      hp: 30,
      exploded: false,
      mesh: g,
      collider: col,
    });
  };
  addDrumCluster(1, 22.8, -10.5);
  addDrumCluster(2, -16.2, 3.0);
  addDrumCluster(3, -30.5, 9.5);
  addDrumCluster(4, 16.5, -24.0);
  addDrumCluster(5, 34.0, 22.0);
  addDrumCluster(6, -12.0, -24.0);

  // ---------------------------------------------------------------------------
  // 10. SUBTLE ROTATING ROOFTOP COMMS DISH (satisfies airbase.radarDish cleanly)
  // ---------------------------------------------------------------------------
  const radarDish = new THREE.Group();
  radarDish.position.set(0, 17.6, -39.5);
  const dishBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 1.2, 8)), mats.iron);
  dishBase.position.y = -0.6;
  radarDish.add(dishBase);
  const dishCup = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.85, 0.2, 0.34, 10, 1, false, 0, Math.PI * 1.4)),
    mats.ashlarTrim
  );
  dishCup.rotation.x = Math.PI / 2.3;
  radarDish.add(dishCup);
  group.add(radarDish);

  // ---------------------------------------------------------------------------
  // 11. LIGHTWEIGHT INSTANCED BRASS SHELL CASINGS ON COURTYARD GROUND
  // ---------------------------------------------------------------------------
  const casingCount = 240;
  const casingGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.056, 5));
  casingGeo.rotateZ(Math.PI / 2);
  const casings = new THREE.InstancedMesh(casingGeo, mats.brass, casingCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < casingCount; i++) {
    const cx = Math.sin(i * 12.9898) * 44;
    const cz = Math.cos(i * 78.233) * 30;
    dummy.position.set(cx, 0.025, cz);
    dummy.rotation.set(0, i * 1.73, 0);
    dummy.scale.setScalar(0.9 + (i % 3) * 0.14);
    dummy.updateMatrix();
    casings.setMatrixAt(i, dummy.matrix);
  }
  casings.instanceMatrix.needsUpdate = true;
  casings.computeBoundingSphere();
  group.add(casings);

  // ---------------------------------------------------------------------------
  // 12. TACTICAL NAVIGATION DATA (spawn gates, air lanes, supply drops)
  // ---------------------------------------------------------------------------
  const spawnGates = [
    new THREE.Vector3(-48, 0, 0),
    new THREE.Vector3(48, 0, 0),
    new THREE.Vector3(-22, 0, -28),
    new THREE.Vector3(24, 0, 26),
  ];

  const airLanes = [
    { start: new THREE.Vector3(-82, 28, -48), target: new THREE.Vector3(0, 19, 0) },
    { start: new THREE.Vector3(82, 30, -40), target: new THREE.Vector3(12, 19, -8) },
    { start: new THREE.Vector3(-76, 26, 46), target: new THREE.Vector3(-12, 18, 6) },
    { start: new THREE.Vector3(76, 30, 44), target: new THREE.Vector3(0, 20, -4) },
  ];

  const supplyDrops = [
    new THREE.Vector3(0, 0, 2),
    new THREE.Vector3(31, 0, -8),
    new THREE.Vector3(-28, platH, 19),
    new THREE.Vector3(-14, 0, -22),
    new THREE.Vector3(14, 0, -22),
    new THREE.Vector3(0, 0, 26),
  ];

  return {
    spawnGates,
    airLanes,
    supplyDrops,
    coverPoints,
    explosives,
    radarDish,
    groundMaterials: {
      sand: mats.sandFloor,
      asphalt: mats.cobble,
      concrete: mats.flagstone,
    },
    updateDetail: (_dt, elapsed, _rainIntensity, windStrength) => {
      props.update(elapsed, windStrength);
    },
    group,
    dispose: () => {
      scene.remove(group);
      props.dispose();
      geos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
      mats.dispose();
      stex.dispose();
    },
  };
}
