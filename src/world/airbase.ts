import * as THREE from 'three';
import { AabbCollider, PhysicsWorld } from '../core/physics';
import { ProceduralTextureSet } from '../core/textures';
import { buildAirbaseUltraDetail } from './airbaseDetail';
import { buildAirbaseMicroDetail } from './airbaseMicroDetail';
import { buildAirbaseSwarmDetail } from './airbaseSwarmDetail';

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
  nx: number; // facing away from cover toward arena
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

export function buildAirbaseKestrel(
  scene: THREE.Scene,
  physics: PhysicsWorld,
  tex: ProceduralTextureSet
): AirbaseData {
  const group = new THREE.Group();
  scene.add(group);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials (Full PBR albedo + Sobel tangent-space normal + roughness maps)
  const sandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sandMap,
      normalMap: tex.sandNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: tex.sandRough,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.asphaltMap,
      normalMap: tex.asphaltNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: tex.asphaltRough,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.concreteMap,
      normalMap: tex.concreteNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: tex.concreteRough,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const corrugatedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.corrugatedMap,
      normalMap: tex.corrugatedNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: tex.corrugatedRough,
      roughness: 0.62,
      metalness: 0.58,
      side: THREE.DoubleSide,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.metalPanelMap,
      normalMap: tex.metalPanelNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: tex.metalPanelRough,
      color: 0x6e6961,
      roughness: 0.44,
      metalness: 0.78,
    })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f2c28,
      roughness: 0.46,
      metalness: 0.8,
    })
  );
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.sandbagMap,
      normalMap: tex.sandbagNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.crateMap,
      normalMap: tex.crateNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: tex.crateRough,
      roughness: 0.82,
      metalness: 0.14,
    })
  );
  const redBarrelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9c3228,
      roughness: 0.58,
      metalness: 0.34,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x5c5b52,
      roughness: 0.1,
      metalness: 0.74,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.8,
    })
  );
  const wreckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x736b5e,
      roughness: 0.78,
      metalness: 0.3,
      side: THREE.DoubleSide,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8b89e,
      roughness: 0.78,
      metalness: 0.14,
    })
  );
  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe52d3c })
  );
  const cyanLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf4dca8 })
  );
  const amberLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe8b254 })
  );
  const greenNavMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x529660 })
  );
  const warmLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffe8b6 })
  );
  const noseYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb89642,
      roughness: 0.58,
      metalness: 0.2,
    })
  );

  // Extra crisp procedural textures for industrial realism (zero external fetches)
  const makeHazardTex = (repeatX = 4) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b9933c';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = '#24201c';
    for (let x = -32; x < 160; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 2, 32);
      ctx.lineTo(x - 14, 32);
      ctx.closePath();
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const maxAniso = tex.sandMap.anisotropy || 4;
  const hazardTex = makeHazardTex(6);
  hazardTex.anisotropy = maxAniso;
  const barrelHazardTex = makeHazardTex(2);
  barrelHazardTex.anisotropy = maxAniso;
  const hazardStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.55,
      metalness: 0.2,
    })
  );
  const barrelBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: barrelHazardTex,
      roughness: 0.5,
      metalness: 0.28,
    })
  );
  const makeSignTex = (label: string, accent: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, 256, 80);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 72);
    ctx.fillStyle = '#eef4f8';
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 42);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const signTextures = [makeSignTex('H-01', '#22d3ee'), makeSignTex('H-02', '#e52d3c')];
  const signMats = signTextures.map((t) =>
    trackMat(new THREE.MeshBasicMaterial({ map: t }))
  );

  // Helper to attach handrails along a straight staircase run
  const addHandrail = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    posts = 4
  ) => {
    const p1 = new THREE.Vector3(x1, y1 + 0.92, z1);
    const p2 = new THREE.Vector3(x2, y2 + 0.92, z2);
    const len = p1.distanceTo(p2);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const rail = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042, 0.042, len, 6)),
      noseYellowMat
    );
    rail.position.copy(mid);
    rail.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      p2.clone().sub(p1).normalize()
    );
    group.add(rail);
    // Mid knee-rail
    const knee = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, len, 6)),
      darkSteelMat
    );
    knee.position.set(mid.x, mid.y - 0.42, mid.z);
    knee.quaternion.copy(rail.quaternion);
    group.add(knee);
    for (let i = 0; i <= posts; i++) {
      const f = i / posts;
      const sx = THREE.MathUtils.lerp(x1, x2, f);
      const sy = THREE.MathUtils.lerp(y1, y2, f);
      const sz = THREE.MathUtils.lerp(z1, z2, f);
      const post = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.96, 6)),
        darkSteelMat
      );
      post.position.set(sx, sy + 0.48, sz);
      group.add(post);
    }
  };

  // 1. Expansive outer desert ground (420 x 420 m so zero void edge)
  const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(420, 420)), sandMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Central Runway across Z = -11..11, X = -58..58
  const runway = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(116, 22)), asphaltMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.y = 0.04;
  runway.receiveShadow = true;
  group.add(runway);

  // Apron pads connecting hangars to runway
  const apronGeo = trackGeo(new THREE.PlaneGeometry(54, 18));
  const apron1 = new THREE.Mesh(apronGeo, concreteMat);
  apron1.rotation.x = -Math.PI / 2;
  apron1.position.set(-28, 0.03, -20);
  apron1.receiveShadow = true;
  group.add(apron1);

  const apron2 = new THREE.Mesh(apronGeo, concreteMat);
  apron2.rotation.x = -Math.PI / 2;
  apron2.position.set(28, 0.03, -20);
  apron2.receiveShadow = true;
  group.add(apron2);

  // Runway markings decal (polygonOffset prevents z-fighting)
  const decalMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.runwayDecalMap,
      transparent: true,
      depthWrite: false,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const markings = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(114, 21)), decalMat);
  markings.rotation.x = -Math.PI / 2;
  markings.position.y = 0.06;
  markings.receiveShadow = true;
  group.add(markings);

  // Runway edge guide lights (instanced warm amber markers)
  const rLightGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.28));
  const rLightCoords: [number, number][] = [];
  for (let x = -52; x <= 52; x += 13) {
    rLightCoords.push([x, -10.8], [x, 10.8]);
  }
  const rLights = new THREE.InstancedMesh(rLightGeo, amberLightMat, rLightCoords.length);
  const lDummy = new THREE.Object3D();
  rLightCoords.forEach(([lx, lz], i) => {
    lDummy.position.set(lx, 0.14, lz);
    lDummy.updateMatrix();
    rLights.setMatrixAt(i, lDummy.matrix);
  });
  rLights.instanceMatrix.needsUpdate = true;
  group.add(rLights);

  // Helper to place box visually + optionally in physics
  const box = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    collide = true,
    surface: 'concrete' | 'metal' | 'sand' = 'concrete',
    castShadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    group.add(m);
    if (collide) physics.addBox(x, y, z, sx, sy, sz, surface, true);
    return m;
  };

  // 3. Two Detailed Arched-Roof Hangars with USABLE INTERIORS (West & East North flank)
  const buildHangar = (cx: number, cz: number, idx: number) => {
    const hw = 20;
    const hd = 16;
    const wallH = 6.2;
    const wallT = 0.8;

    // Concrete interior floor slightly raised
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hw, 0.14, hd)), concreteMat);
    floor.position.set(cx, 0.07, cz);
    floor.receiveShadow = true;
    group.add(floor);

    // Side walls (left & right) with side doorway gap near front
    box(cx - hw / 2 + wallT / 2, wallH / 2, cz - 2.2, wallT, wallH, 10.6, corrugatedMat, true, 'metal');
    box(cx + hw / 2 - wallT / 2, wallH / 2, cz - 2.2, wallT, wallH, 10.6, corrugatedMat, true, 'metal');
    // Exterior concrete reinforcement buttresses on flanks
    for (const bz of [-5.8, -1.5, 2.6]) {
      box(cx - hw / 2 - 0.3, 2.6, cz + bz, 0.65, 5.2, 0.9, concreteMat, false, 'concrete', false);
      box(cx + hw / 2 + 0.3, 2.6, cz + bz, 0.65, 5.2, 0.9, concreteMat, false, 'concrete', false);
    }
    // Back wall (gap in center for flanking exit)
    box(cx - 5.8, wallH / 2, cz - hd / 2 + wallT / 2, 8.4, wallH, wallT, corrugatedMat, true, 'metal');
    box(cx + 5.8, wallH / 2, cz - hd / 2 + wallT / 2, 8.4, wallH, wallT, corrugatedMat, true, 'metal');
    // Header beam above open front + painted industrial hazard stripe + lower hangar skirting stripes
    box(cx, wallH + 0.5, cz + hd / 2 - 0.5, hw, 1.2, 1.0, darkSteelMat, true, 'metal');
    box(cx, wallH - 0.02, cz + hd / 2 + 0.04, hw - 0.6, 0.36, 0.08, hazardStripeMat, false, 'metal', false);
    box(cx - hw / 2 - 0.05, 0.38, cz - 2.2, 0.08, 0.62, 10.6, hazardStripeMat, false, 'metal', false);
    box(cx + hw / 2 + 0.05, 0.38, cz - 2.2, 0.08, 0.62, 10.6, hazardStripeMat, false, 'metal', false);
    // Hangar ID signboard (H-01 / H-02)
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 1.05)), signMats[idx]);
    sign.position.set(cx, wallH + 0.62, cz + hd / 2 + 0.08);
    group.add(sign);
    // Corner aviation warning beacons
    for (const sx of [-hw / 2 + 0.6, hw / 2 - 0.6]) {
      const bcn = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.18, 8, 8)),
        idx === 0 ? cyanLightMat : beaconMat
      );
      bcn.position.set(cx + sx, wallH + 0.55, cz + hd / 2 + 0.12);
      group.add(bcn);
    }

    // Arched corrugated roof (half cylinder shell)
    const archGeo = trackGeo(
      new THREE.CylinderGeometry(hw / 2, hw / 2, hd + 0.6, 16, 1, true, 0, Math.PI)
    );
    const arch = new THREE.Mesh(archGeo, corrugatedMat);
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.scale.set(1, 0.42, 1);
    arch.position.set(cx, wallH, cz);
    arch.castShadow = true;
    arch.receiveShadow = true;
    group.add(arch);

    // Rooftop exhaust vents / HVAC housings
    for (const vz of [-4.2, 2.8]) {
      box(cx, wallH + 4.35, cz + vz, 2.4, 0.9, 2.4, steelMat, true, 'metal', true);
      box(cx, wallH + 4.86, cz + vz, 1.7, 0.14, 1.7, darkSteelMat, true, 'metal', true);
    }

    // Interior steel framing trusses + overhead strip lamps (rich interior depth)
    for (let i = -6; i <= 6; i += 4) {
      box(cx - hw / 2 + 0.9, wallH / 2, cz + i, 0.45, wallH, 0.45, darkSteelMat, true, 'metal', true);
      box(cx + hw / 2 - 0.9, wallH / 2, cz + i, 0.45, wallH, 0.45, darkSteelMat, true, 'metal', true);
      if (i !== 6) {
        const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.1, 0.28)), warmLightMat);
        lamp.position.set(cx, wallH + 0.15, cz + i);
        group.add(lamp);
      }
    }

    // Painted interior lane floor trim
    box(cx - 8.2, 0.15, cz + 0.8, 0.28, 0.02, 12.2, hazardStripeMat, false, 'concrete', false);
    box(cx + 8.2, 0.15, cz + 0.8, 0.28, 0.02, 12.2, hazardStripeMat, false, 'concrete', false);

    // Interior supply crates for indoor gunfights
    box(cx - 5.2, 0.8, cz - 1.5, 2.2, 1.6, 2.2, crateMat, true, 'concrete');
    box(cx + 5.0, 0.75, cz + 2.2, 2.4, 1.5, 1.8, crateMat, true, 'concrete');
  };

  buildHangar(-28, -28, 0);
  buildHangar(28, -28, 1);

  // 4. Control Tower with EXTERIOR STAIRS, HANDRAILS & REACHABLE LOW ROOF (North Center)
  {
    const tx = 0;
    const tz = -31;
    // Lower ops bunker base (reachable roof at y = 4.2)
    box(tx, 2.1, tz, 11, 4.2, 9, concreteMat, true, 'concrete');
    // Armored entrance blast doorway recess + hazard framing on South face
    box(tx, 1.35, tz + 4.55, 2.6, 2.7, 0.18, darkSteelMat, false, 'metal', false);
    box(tx, 2.82, tz + 4.58, 3.0, 0.28, 0.16, hazardStripeMat, false, 'metal', false);
    const doorLamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.14, 0.22)), cyanLightMat);
    doorLamp.position.set(tx, 3.1, tz + 4.6);
    group.add(doorLamp);
    // Waist-high parapet rails on low roof
    box(tx, 4.65, tz + 4.25, 11, 0.9, 0.45, concreteMat, true, 'concrete');
    box(tx - 5.25, 4.65, tz, 0.45, 0.9, 8.5, concreteMat, true, 'concrete');
    box(tx + 5.25, 4.65, tz, 0.45, 0.9, 8.5, concreteMat, true, 'concrete');
    // Tower shaft rising behind low roof + vertical structural ribs
    box(tx, 8.2, tz - 2.0, 5.2, 8.4, 4.8, concreteMat, true, 'concrete');
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-4.2, 0.2]) {
        box(tx + sx, 8.2, tz + sz, 0.45, 8.4, 0.45, darkSteelMat, true, 'metal', true);
      }
    }
    // Observation cab with steel mullions framing the glass (solid collider so nothing clips in)
    box(tx, 12.8, tz - 2.0, 7.6, 0.65, 7.0, darkSteelMat, true, 'metal');
    const cabGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.8, 6.6)), glassMat);
    cabGlass.position.set(tx, 14.5, tz - 2.0);
    group.add(cabGlass);
    physics.addBox(tx, 14.5, tz - 2.0, 7.2, 2.8, 6.6, 'metal', true);
    // Cab corner & center mullions
    for (const mx of [-3.6, -1.2, 1.2, 3.6]) {
      box(tx + mx, 14.5, tz + 1.32, 0.18, 2.85, 0.18, darkSteelMat, false, 'metal', false);
      box(tx + mx, 14.5, tz - 5.32, 0.18, 2.85, 0.18, darkSteelMat, false, 'metal', false);
    }
    for (const mz of [-4.2, -2.0, 0.2]) {
      box(tx - 3.62, 14.5, tz + mz, 0.18, 2.85, 0.18, darkSteelMat, false, 'metal', false);
      box(tx + 3.62, 14.5, tz + mz, 0.18, 2.85, 0.18, darkSteelMat, false, 'metal', false);
    }
    // Warm interior cab console glow block
    box(tx, 13.7, tz - 2.0, 4.4, 0.9, 3.8, steelMat, false, 'metal', false);
    box(tx, 16.2, tz - 2.0, 8.4, 0.7, 7.6, darkSteelMat, false, 'metal');
    // Rooftop comms dish + antenna mast + red aviation beacon
    const miniDish = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.95, 0.25, 0.55, 10)),
      hazardMat
    );
    miniDish.position.set(tx - 2.0, 17.3, tz - 2.0);
    miniDish.rotation.z = 0.6;
    group.add(miniDish);
    physics.addBox(tx - 2.0, 17.3, tz - 2.0, 1.9, 1.0, 1.9, 'metal', true);
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.2, 5.5, 6)), steelMat);
    mast.position.set(tx + 1.8, 19.2, tz - 2.0);
    group.add(mast);
    physics.addBox(tx + 1.8, 19.2, tz - 2.0, 0.48, 5.5, 0.48, 'metal', true);
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 8)), beaconMat);
    beacon.position.set(tx + 1.8, 22.1, tz - 2.0);
    group.add(beacon);

    // Exterior staircase on the EAST side (14 smooth steps of 0.30 m + safety nosings + twin handrails!)
    const steps = 14;
    const stepH = 4.2 / steps;
    for (let i = 0; i < steps; i++) {
      const sy = (i + 1) * stepH;
      const sz = tz + 4.2 - i * 0.52;
      box(tx + 6.9, sy / 2, sz, 2.6, sy, 0.56, steelMat, true, 'metal');
      // High-visibility yellow anti-slip step nosing strip
      box(tx + 6.9, sy + 0.015, sz + 0.24, 2.52, 0.03, 0.08, noseYellowMat, false, 'metal', false);
    }
    // Twin yellow/steel side handrails + stanchion posts
    addHandrail(tx + 5.65, 0.3, tz + 4.4, tx + 5.65, 4.2, tz - 2.55, 5);
    addHandrail(tx + 8.15, 0.3, tz + 4.4, tx + 8.15, 4.2, tz - 2.55, 5);
    // Landing platform flush with roof edge + guard rail
    box(tx + 6.8, 4.05, tz - 3.6, 3.0, 0.3, 2.4, steelMat, true, 'metal');
    addHandrail(tx + 8.2, 4.2, tz - 2.5, tx + 8.2, 4.2, tz - 4.7, 2);
    addHandrail(tx + 5.5, 4.2, tz - 4.7, tx + 8.2, 4.2, tz - 4.7, 2);
    // Solid guardrail collision boxes on landing platform edge
    physics.addBox(tx + 8.2, 4.75, tz - 3.6, 0.16, 1.1, 2.3, 'metal', false);
    physics.addBox(tx + 6.85, 4.75, tz - 4.7, 2.8, 1.1, 0.16, 'metal', false);
  }

  // 5. Fuel Depot (South-West quadrant) with military tanker truck & detailed storage silos
  {
    const fx = -34;
    const fz = 26;
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.12, 16)), concreteMat);
    pad.position.set(fx, 0.06, fz);
    pad.receiveShadow = true;
    group.add(pad);

    // Horizontal cylindrical fuel silos with hazard bands & overhead manifold pipe
    for (let i = 0; i < 2; i++) {
      const sz = fz - 4.5 + i * 5.2;
      const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 9.5, 16)), hazardMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(fx - 4, 2.7, sz);
      tank.castShadow = true;
      tank.receiveShadow = true;
      group.add(tank);
      // Hazard belly stripe ring
      const band = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(2.14, 2.14, 0.55, 16)),
        barrelBandMat
      );
      band.rotation.z = Math.PI / 2;
      band.position.set(fx - 4, 2.7, sz);
      group.add(band);
      // Top valve dome hatch
      const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.52, 0.48, 10)), redBarrelMat);
      dome.position.set(fx - 4, 4.95, sz);
      group.add(dome);
      physics.addBox(fx - 4, 2.5, sz, 9.5, 4.5, 4.0, 'metal', true);
      // Cradle legs (solid)
      box(fx - 7.2, 0.8, sz, 0.8, 1.6, 3.4, darkSteelMat, true, 'metal', true);
      box(fx - 0.8, 0.8, sz, 0.8, 1.6, 3.4, darkSteelMat, true, 'metal', true);
    }
    // Connecting steel manifold pipe bridge (solid collider)
    box(fx - 4, 5.15, fz - 1.9, 0.28, 0.28, 5.2, steelMat, true, 'metal', true);

    // Military Fuel Tanker Truck with lights, exhaust stacks & safety rail
    const truck = new THREE.Group();
    truck.position.set(fx + 5.5, 0, fz + 2.5);
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 2.2, 2.5)), steelMat);
    cab.position.set(3.2, 1.8, 0);
    cab.castShadow = true;
    truck.add(cab);
    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.9, 2.0)), glassMat);
    windshield.position.set(4.58, 2.15, 0);
    truck.add(windshield);
    for (const hz of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.24, 0.36)), warmLightMat);
      hl.position.set(4.62, 1.25, hz);
      truck.add(hl);
    }
    const beaconCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 8)), amberLightMat);
    beaconCap.position.set(3.2, 3.04, 0);
    truck.add(beaconCap);
    for (const ez of [-1.18, 1.18]) {
      const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 6)), darkSteelMat);
      stack.position.set(1.75, 2.35, ez);
      truck.add(stack);
    }
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.65, 2.4)), darkSteelMat);
    chassis.position.set(0, 0.9, 0);
    chassis.castShadow = true;
    truck.add(chassis);
    const trailer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 5.6, 14)), hazardMat);
    trailer.rotation.z = Math.PI / 2;
    trailer.position.set(-1.3, 2.15, 0);
    trailer.castShadow = true;
    truck.add(trailer);
    const tBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.19, 1.19, 0.48, 14)), barrelBandMat);
    tBand.rotation.z = Math.PI / 2;
    tBand.position.set(-1.3, 2.15, 0);
    truck.add(tBand);
    const wGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 12));
    wGeo.rotateX(Math.PI / 2);
    for (const wx of [-3.4, -1.9, 2.8]) {
      for (const wz of [-1.25, 1.25]) {
        const w = new THREE.Mesh(wGeo, darkSteelMat);
        w.position.set(wx, 0.55, wz);
        truck.add(w);
      }
    }
    group.add(truck);
    physics.addBox(fx + 5.5, 1.6, fz + 2.5, 8.8, 3.2, 2.6, 'metal', true);
  }

  // 6. Detailed Wrecked Hollow Cargo Plane (East runway apron — player can RUN THROUGH!)
  {
    const px = 26;
    const pz = 20;
    const hullLen = 15;
    // Left & right curved fuselage walls leaving open hollow walkway down X axis
    box(px, 0.14, pz, hullLen, 0.28, 4.6, darkSteelMat, true, 'metal');
    box(px, 2.0, pz - 2.35, hullLen, 3.6, 0.38, wreckMat, true, 'metal');
    box(px, 2.0, pz + 2.35, hullLen, 3.6, 0.38, wreckMat, true, 'metal');
    // Interior curved steel rib arches framing the open walkway
    for (let rx = -6; rx <= 6; rx += 3) {
      box(px + rx, 2.0, pz - 2.08, 0.26, 3.4, 0.24, darkSteelMat, false, 'metal', false);
      box(px + rx, 2.0, pz + 2.08, 0.26, 3.4, 0.24, darkSteelMat, false, 'metal', false);
      box(px + rx, 3.55, pz, 0.26, 0.24, 4.3, darkSteelMat, false, 'metal', false);
    }
    // Partial broken roof sections (leaving open skylights)
    box(px - 3.6, 3.85, pz, 6.2, 0.36, 4.8, wreckMat, true, 'metal');
    box(px + 4.4, 3.7, pz, 4.4, 0.36, 4.8, wreckMat, true, 'metal');
    // Sculpted cockpit nose cone & tinted canopy frame on West end
    const nose = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(2.35, 3.8, 8)),
      wreckMat
    );
    nose.rotation.z = Math.PI / 2;
    nose.position.set(px - hullLen / 2 - 1.85, 1.9, pz);
    nose.castShadow = true;
    group.add(nose);
    physics.addBox(px - hullLen / 2 - 1.85, 1.9, pz, 3.8, 3.6, 3.8, 'metal', true);
    const canopy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 1.05, 2.85)),
      glassMat
    );
    canopy.position.set(px - hullLen / 2 - 0.85, 2.88, pz);
    canopy.rotation.z = 0.28;
    group.add(canopy);
    // Lowered rear cargo ramp angled to ground on East end (walkable stepped solid collider)
    const ramp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 0.24, 4.1)),
      darkSteelMat
    );
    ramp.position.set(px + hullLen / 2 + 1.65, 0.35, pz);
    ramp.rotation.z = -0.18;
    ramp.receiveShadow = true;
    group.add(ramp);
    physics.addBox(px + hullLen / 2 + 0.8, 0.24, pz, 1.8, 0.48, 4.0, 'metal', false);
    physics.addBox(px + hullLen / 2 + 2.5, 0.12, pz, 1.8, 0.24, 4.0, 'metal', false);
    // Swept broken wings angled down to touch ground for elevation/cover + wingtip nav lights
    const leftWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.38, 12.5)), wreckMat);
    leftWing.position.set(px - 1, 2.3, pz - 8.2);
    leftWing.rotation.x = 0.22;
    leftWing.rotation.y = -0.18;
    leftWing.castShadow = true;
    leftWing.receiveShadow = true;
    group.add(leftWing);
    const navRed = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 8)), beaconMat);
    navRed.position.set(px - 2.0, 0.98, pz - 14.1);
    group.add(navRed);

    const rightWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.38, 9.2)), wreckMat);
    rightWing.position.set(px + 0.5, 2.0, pz + 6.8);
    rightWing.rotation.x = -0.25;
    rightWing.rotation.y = 0.15;
    rightWing.castShadow = true;
    rightWing.receiveShadow = true;
    group.add(rightWing);
    const navGreen = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 8)), greenNavMat);
    navGreen.position.set(px + 1.2, 0.88, pz + 11.1);
    group.add(navGreen);

    // Stabilizer fin + signal red insignia stripe + rudder
    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 5.2, 0.45)), wreckMat);
    tail.position.set(px + 6.2, 5.2, pz);
    tail.rotation.z = -0.25;
    tail.castShadow = true;
    group.add(tail);
    const tailStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.72, 0.52)), redBarrelMat);
    tailStripe.position.set(px + 6.0, 6.2, pz);
    tailStripe.rotation.z = -0.25;
    group.add(tailStripe);
    const hStab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.28, 7.6)), wreckMat);
    hStab.position.set(px + 6.5, 3.8, pz);
    group.add(hStab);

    // Detailed wing turbofan engines with intake rings & dark turbine cores
    const engGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.58, 2.6, 12));
    engGeo.rotateZ(Math.PI / 2);
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.66, 0.08, 6, 14));
    ringGeo.rotateY(Math.PI / 2);
    for (const [ex, ey, ez] of [
      [px - 2.2, 1.35, pz - 6.8],
      [px - 0.8, 1.25, pz + 5.6],
    ]) {
      const eng = new THREE.Mesh(engGeo, darkSteelMat);
      eng.position.set(ex, ey, ez);
      group.add(eng);
      const ring = new THREE.Mesh(ringGeo, steelMat);
      ring.position.set(ex - 1.28, ey, ez);
      group.add(ring);
      const core = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 10)),
        amberLightMat
      );
      core.rotation.z = Math.PI / 2;
      core.position.set(ex - 1.12, ey, ez);
      group.add(core);
      physics.addBox(ex, ey, ez, 2.6, 1.38, 1.38, 'metal', true);
    }
    // Full solid impenetrable colliders for BOTH broken wings and tail stabilizer
    physics.addBox(px - 1, 1.2, pz - 8.2, 4.2, 2.4, 11.8, 'metal', true);
    physics.addBox(px + 0.5, 1.2, pz + 6.8, 4.0, 2.4, 8.6, 'metal', true);
    physics.addBox(px + 6.2, 5.2, pz, 4.6, 5.2, 0.7, 'metal', true);
  }

  // 7. Mobile Radar Dish on Trailer (North-East elevated vantage)
  const radarDish = new THREE.Group();
  {
    const rx = 44;
    const rz = 2;
    box(rx, 0.75, rz, 5.4, 1.5, 3.2, steelMat, true, 'metal');
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.85, 3.8, 8)), darkSteelMat);
    pedestal.position.set(rx, 3.2, rz);
    pedestal.castShadow = true;
    group.add(pedestal);
    radarDish.position.set(rx, 5.5, rz);
    const dish = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 0.9, 1.1, 14, 1, false, 0, Math.PI * 1.4)), hazardMat);
    dish.rotation.x = Math.PI / 2.2;
    dish.castShadow = true;
    radarDish.add(dish);
    const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 1.9, 6)), darkSteelMat);
    horn.rotation.x = -Math.PI / 2.2;
    horn.position.set(0, 0.6, 1.2);
    radarDish.add(horn);
    const dishBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), cyanLightMat);
    dishBeacon.position.set(0, 1.15, 1.6);
    radarDish.add(dishBeacon);
    group.add(radarDish);
    physics.addBox(rx, 2.8, rz, 2.4, 5.6, 2.4, 'metal', true);
  }

  // 8. Elevated Guard Platform (West side, reachable low deck) with stair nosings & handrails
  {
    const gx = -46;
    const gz = -2;
    box(gx, 1.4, gz, 8, 2.8, 6.5, concreteMat, true, 'concrete');
    box(gx + 3.7, 3.25, gz, 0.5, 0.9, 6.5, concreteMat, true, 'concrete');
    // Steps along north side with yellow safety nosings
    for (let i = 0; i < 9; i++) {
      const sy = (i + 1) * (2.8 / 9);
      const sx = gx - 2.6 + i * 0.6;
      box(sx, sy / 2, gz - 4.4, 0.62, sy, 2.2, steelMat, true, 'metal');
      box(sx - 0.25, sy + 0.015, gz - 4.4, 0.08, 0.03, 2.1, noseYellowMat, false, 'metal', false);
    }
    addHandrail(gx - 2.85, 0.3, gz - 5.45, gx + 2.4, 2.8, gz - 5.45, 4);
    addHandrail(gx - 2.85, 0.3, gz - 3.35, gx + 2.4, 2.8, gz - 3.35, 4);
  }

  // 9. Cover System — Concrete T-Walls, Sandbag Bunkers, Supply Crates (every ~8-10 m across runway!)
  const coverPoints: CoverPoint[] = [];
  const tWall = (x: number, z: number, horiz: boolean) => {
    const sx = horiz ? 5.2 : 0.75;
    const sz = horiz ? 0.75 : 5.2;
    box(x, 1.15, z, sx, 2.3, sz, concreteMat, true, 'concrete');
    // Wide footing slab
    box(x, 0.2, z, horiz ? 5.2 : 1.5, 0.4, horiz ? 1.5 : 5.2, concreteMat, false, 'concrete', false);
    if (horiz) {
      coverPoints.push({ x, z: z + 1.2, nx: 0, nz: 1 });
      coverPoints.push({ x, z: z - 1.2, nx: 0, nz: -1 });
    } else {
      coverPoints.push({ x: x + 1.2, z, nx: 1, nz: 0 });
      coverPoints.push({ x: x - 1.2, z, nx: -1, nz: 0 });
    }
  };

  tWall(-14, -8, true);
  tWall(14, -8, true);
  tWall(-22, 6, true);
  tWall(8, 7, true);
  tWall(0, -17, false);
  tWall(-38, -14, false);
  tWall(38, -14, false);
  tWall(-12, 24, true);
  tWall(6, 26, false);
  tWall(40, 26, true);

  // U-shaped sandbag bunkers
  const bunker = (x: number, z: number, rotY: number) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    const m1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 1.15, 0.95)), sandbagMat);
    m1.position.set(0, 0.58, -1.6);
    m1.castShadow = true;
    m1.receiveShadow = true;
    b.add(m1);
    const m2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.15, 3.2)), sandbagMat);
    m2.position.set(-2.2, 0.58, -0.4);
    m2.castShadow = true;
    b.add(m2);
    const m3 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.15, 3.2)), sandbagMat);
    m3.position.set(2.2, 0.58, -0.4);
    m3.castShadow = true;
    b.add(m3);
    group.add(b);
    // 3 exact individual solid wall colliders so player can stand inside U-bunker without clipping walls!
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const addBunkerSeg = (lx: number, lz: number, sx: number, sz: number) => {
      const wx = x + lx * cosR + lz * sinR;
      const wz = z - lx * sinR + lz * cosR;
      const rsx = Math.abs(cosR) * sx + Math.abs(sinR) * sz;
      const rsz = Math.abs(sinR) * sx + Math.abs(cosR) * sz;
      physics.addBox(wx, 0.58, wz, rsx, 1.16, rsz, 'sand', true);
    };
    addBunkerSeg(0, -1.6, 5.2, 0.95);
    addBunkerSeg(-2.2, -0.4, 0.95, 3.2);
    addBunkerSeg(2.2, -0.4, 0.95, 3.2);
    coverPoints.push({ x, z: z + cosR * 1.4, nx: sinR, nz: cosR });
  };
  bunker(-2, 11, Math.PI);
  bunker(-28, 12, Math.PI * 0.85);
  bunker(24, -12, 0.15);
  bunker(0, 34, Math.PI);

  // Supply Crate stacks (ALL crates solid & blocking bullets/grenades!)
  const crateStack = (x: number, z: number) => {
    box(x, 0.8, z, 2.2, 1.6, 2.2, crateMat, true, 'concrete');
    box(x + 1.9, 0.65, z + 0.3, 1.4, 1.3, 1.6, crateMat, true, 'concrete');
    box(x - 0.1, 2.1, z + 0.1, 1.3, 1.0, 1.3, crateMat, true, 'concrete');
    coverPoints.push({ x, z: z + 2.0, nx: 0, nz: 1 });
  };
  crateStack(-10, -20);
  crateStack(14, -21);
  crateStack(-42, 12);
  crateStack(38, 12);
  crateStack(-16, 34);
  crateStack(16, 34);

  // 10. Detailed Explosive Fuel Barrel Clusters (hazard bands, top valves, danger beacon)
  const explosives: ExplosiveProp[] = [];
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 12));
  const bandGeo = trackGeo(new THREE.CylinderGeometry(0.372, 0.372, 0.22, 12));
  const rimGeo = trackGeo(new THREE.TorusGeometry(0.36, 0.036, 5, 12));
  rimGeo.rotateX(Math.PI / 2);
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 6));

  const addBarrelCluster = (id: number, x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const offsets: [number, number][] = [
      [0, 0],
      [0.78, 0.15],
      [0.32, -0.74],
    ];
    for (const [ox, oz] of offsets) {
      const b = new THREE.Mesh(barrelGeo, redBarrelMat);
      b.position.set(ox, 0.525, oz);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
      const band = new THREE.Mesh(bandGeo, barrelBandMat);
      band.position.set(ox, 0.52, oz);
      g.add(band);
      const r1 = new THREE.Mesh(rimGeo, darkSteelMat);
      r1.position.set(ox, 0.26, oz);
      g.add(r1);
      const r2 = new THREE.Mesh(rimGeo, darkSteelMat);
      r2.position.set(ox, 0.78, oz);
      g.add(r2);
      const rTop = new THREE.Mesh(rimGeo, darkSteelMat);
      rTop.position.set(ox, 1.04, oz);
      g.add(rTop);
      const bung = new THREE.Mesh(capGeo, steelMat);
      bung.position.set(ox + 0.14, 1.07, oz - 0.1);
      g.add(bung);
    }
    // Red hazard beacon cap sitting between barrels so explosives stand out clearly
    const warnCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.22)), beaconMat);
    warnCap.position.set(0.35, 1.12, -0.18);
    g.add(warnCap);

    group.add(g);
    const barrelCol = physics.addBox(x + 0.35, 0.56, z - 0.18, 1.55, 1.12, 1.55, 'metal', true);
    explosives.push({
      id,
      x: x + 0.35,
      y: 0.6,
      z: z - 0.18,
      radius: 1.15,
      blastRadius: 7.5,
      damage: 185,
      hp: 30,
      exploded: false,
      mesh: g,
      collider: barrelCol,
    });
  };
  addBarrelCluster(1, -24, 24);
  addBarrelCluster(2, -16, -4);
  addBarrelCluster(3, 18, -3);
  addBarrelCluster(4, 24, 13);
  addBarrelCluster(5, -4, -18);
  addBarrelCluster(6, 36, -24);
  addBarrelCluster(7, -36, -24);
  addBarrelCluster(8, 2, 22);

  // 11. Perimeter Berms, Fencing & Instanced Fence Posts
  const bermH = 3.2;
  const bermGeoN = trackGeo(new THREE.BoxGeometry(132, bermH, 8));
  const bermGeoE = trackGeo(new THREE.BoxGeometry(8, bermH, 102));
  const berms: [number, number, THREE.BufferGeometry][] = [
    [0, -49, bermGeoN],
    [0, 49, bermGeoN],
    [-64, 0, bermGeoE],
    [64, 0, bermGeoE],
  ];
  for (const [bx, bz, geo] of berms) {
    const bm = new THREE.Mesh(geo, sandMat);
    bm.position.set(bx, bermH * 0.42, bz);
    bm.receiveShadow = true;
    group.add(bm);
  }
  // Solid impenetrable perimeter berm boundary walls blocking players, bullets & grenades
  physics.addBox(0, bermH * 0.65, -49, 132, bermH * 1.4, 8, 'sand', true);
  physics.addBox(0, bermH * 0.65, 49, 132, bermH * 1.4, 8, 'sand', true);
  physics.addBox(-64, bermH * 0.65, 0, 8, bermH * 1.4, 102, 'sand', true);
  physics.addBox(64, bermH * 0.65, 0, 8, bermH * 1.4, 102, 'sand', true);

  // Instanced perimeter light/fence posts (each post has a solid collider!)
  const postGeo = trackGeo(new THREE.BoxGeometry(0.24, 4.2, 0.24));
  const postPositions: [number, number][] = [];
  for (let x = -56; x <= 56; x += 14) {
    postPositions.push([x, -44.2]);
    postPositions.push([x, 44.2]);
  }
  for (let z = -34; z <= 34; z += 14) {
    postPositions.push([-59.2, z]);
    postPositions.push([59.2, z]);
  }
  const posts = new THREE.InstancedMesh(postGeo, darkSteelMat, postPositions.length);
  const dummy = new THREE.Object3D();
  postPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 2.1, pz);
    dummy.updateMatrix();
    posts.setMatrixAt(idx, dummy.matrix);
    physics.addBox(px, 2.1, pz, 0.34, 4.2, 0.34, 'metal', true);
  });
  posts.instanceMatrix.needsUpdate = true;
  posts.computeBoundingSphere();
  group.add(posts);

  // Corner watch/searchlight towers (solid legs + platforms)
  for (const [tx, tz] of [
    [-52, -38],
    [52, -38],
    [-52, 38],
    [52, 38],
  ]) {
    box(tx, 4.5, tz, 1.4, 9.0, 1.4, darkSteelMat, true, 'metal');
    box(tx, 9.2, tz, 2.8, 0.5, 2.8, steelMat, true, 'metal');
  }

  // 11b. Ultra-Detailed Solid Tactical Yard Props (EVERY prop has exact matching impenetrable collider!)
  {
    const containerCols = [0x3d4a3a, 0x7a684e, 0x5c2426, 0x323f4d];
    const isoMats = containerCols.map((col) =>
      trackMat(
        new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.72,
          metalness: 0.42,
        })
      )
    );
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.38, 0.14));
    const addShippingContainer = (x: number, z: number, horiz: boolean, colIdx: number) => {
      const len = 6.2;
      const w = 2.48;
      const h = 2.58;
      const sx = horiz ? len : w;
      const sz = horiz ? w : len;
      const mat = isoMats[colIdx % isoMats.length];
      box(x, h * 0.5, z, sx, h, sz, mat, true, 'metal');
      // Corner ISO castings (4 top, 4 bottom)
      for (const cx of [-sx * 0.5 + 0.14, sx * 0.5 - 0.14]) {
        for (const cz of [-sz * 0.5 + 0.14, sz * 0.5 - 0.14]) {
          box(x + cx, h - 0.1, z + cz, 0.3, 0.24, 0.3, darkSteelMat, false, 'metal', false);
          box(x + cx, 0.1, z + cz, 0.3, 0.22, 0.3, darkSteelMat, false, 'metal', false);
        }
      }
      // Side corrugation ribs + double locking bars on front end
      const ribCount = 9;
      for (let r = 0; r < ribCount; r++) {
        const off = -len * 0.42 + (r / (ribCount - 1)) * len * 0.84;
        for (const side of [-1, 1]) {
          const rm = new THREE.Mesh(ribGeo, darkSteelMat);
          if (horiz) rm.position.set(x + off, h * 0.5, z + side * (w * 0.5 + 0.03));
          else rm.position.set(x + side * (w * 0.5 + 0.03), h * 0.5, z + off);
          group.add(rm);
        }
      }
      // Stenciled hazard stripe band near end
      box(
        x + (horiz ? sx * 0.34 : 0),
        0.52,
        z + (horiz ? 0 : sz * 0.34),
        horiz ? 0.9 : w + 0.08,
        0.22,
        horiz ? w + 0.08 : 0.9,
        hazardStripeMat,
        false,
        'metal',
        false
      );
      coverPoints.push({ x, z: z + (horiz ? w * 0.5 + 1.1 : 0), nx: 0, nz: 1 });
    };
    addShippingContainer(-44, -22, false, 0);
    addShippingContainer(44, -22, false, 1);
    addShippingContainer(-48, 22, true, 2);
    addShippingContainer(46, 20, false, 3);
    addShippingContainer(-14, -39, true, 1);
    addShippingContainer(20, 39, true, 0);

    // 6 Solid Concrete Jersey Roadblock Barriers along runway approaches
    const addJerseyBarrier = (x: number, z: number, horiz: boolean) => {
      const sx = horiz ? 3.2 : 0.72;
      const sz = horiz ? 0.72 : 3.2;
      box(x, 0.24, z, sx, 0.48, sz, concreteMat, true, 'concrete');
      box(x, 0.76, z, horiz ? 3.16 : 0.38, 0.58, horiz ? 0.38 : 3.16, concreteMat, true, 'concrete');
      box(x, 1.09, z, horiz ? 3.12 : 0.32, 0.09, horiz ? 0.32 : 3.12, hazardStripeMat, false, 'concrete', false);
    };
    addJerseyBarrier(-30, -2, true);
    addJerseyBarrier(30, -2, true);
    addJerseyBarrier(-8, 16, true);
    addJerseyBarrier(10, 16, true);
    addJerseyBarrier(-22, -16, false);
    addJerseyBarrier(22, -16, false);

    // 4 Armored Diesel Generator Units with exhaust stacks, vents & green status LEDs
    const greenLedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    for (const [gx, gz] of [
      [-16, -26],
      [16, -26],
      [-32, 16],
      [34, 8],
    ]) {
      box(gx, 0.85, gz, 2.2, 1.7, 1.25, steelMat, true, 'metal');
      box(gx, 1.78, gz, 2.35, 0.16, 1.38, darkSteelMat, true, 'metal');
      box(gx + 0.65, 2.15, gz, 0.22, 0.75, 0.22, darkSteelMat, true, 'metal');
      box(gx, 0.85, gz + 0.65, 1.5, 0.9, 0.06, darkSteelMat, false, 'metal', false);
      box(gx, 1.38, gz + 0.66, 2.1, 0.14, 0.06, hazardStripeMat, false, 'metal', false);
      const led = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.06)), greenLedMat);
      led.position.set(gx - 0.78, 1.15, gz + 0.67);
      group.add(led);
    }

    // 16 Solid Yellow-Capped Steel Bollards protecting hangar entrances & fuel depot
    const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.05, 10));
    const bollardCapGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.18, 10));
    const bollards = new THREE.InstancedMesh(bollardGeo, darkSteelMat, 16);
    const bollardCaps = new THREE.InstancedMesh(bollardCapGeo, noseYellowMat, 16);
    const bollardCoords: [number, number][] = [
      [-36, -18], [-20, -18], [20, -18], [36, -18],
      [-32, -18], [-24, -18], [24, -18], [32, -18],
      [-43, 21], [-43, 25], [-43, 29], [-43, 33],
      [-26, 20], [-26, 25], [-26, 30], [-26, 34],
    ];
    bollardCoords.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.525, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bollards.setMatrixAt(i, dummy.matrix);
      dummy.position.set(bx, 0.98, bz);
      dummy.updateMatrix();
      bollardCaps.setMatrixAt(i, dummy.matrix);
      physics.addBox(bx, 0.525, bz, 0.36, 1.08, 0.36, 'metal', true);
    });
    bollards.instanceMatrix.needsUpdate = true;
    bollardCaps.instanceMatrix.needsUpdate = true;
    bollards.computeBoundingSphere();
    bollardCaps.computeBoundingSphere();
    group.add(bollards);
    group.add(bollardCaps);

    // 2 Solid Tactical Floodlight Tripod Towers illuminating central tarmac
    for (const [fx, fz] of [
      [-10, 4],
      [14, 10],
    ]) {
      box(fx, 0.45, fz, 1.15, 0.9, 1.15, darkSteelMat, true, 'metal');
      box(fx, 2.9, fz, 0.16, 4.2, 0.16, steelMat, true, 'metal');
      box(fx, 5.05, fz, 1.35, 0.28, 0.32, darkSteelMat, false, 'metal', false);
      for (const ox of [-0.42, 0.42]) {
        const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.18)), warmLightMat);
        lamp.position.set(fx + ox, 5.15, fz + 0.14);
        group.add(lamp);
      }
    }
  }

  // 11c. Heavy Armored Tactical Vehicles, Jet Blast Deflectors, Ammo Pallets, Helipads & Surface Infrastructure
  {
    const oliveArmorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b533d, roughness: 0.72, metalness: 0.34 }));
    const tanArmorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b8767, roughness: 0.76, metalness: 0.28 }));
    const rubberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.92, metalness: 0.05 }));
    const sockOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe85a1c, roughness: 0.78 }));

    // (1) 2 Armored Tactical MRAP/Humvee Vehicles (solid impenetrable body + turret colliders!)
    const addArmoredHumvee = (vx: number, vz: number, rotY: number, bodyMat: THREE.Material) => {
      const hv = new THREE.Group();
      hv.position.set(vx, 0, vz);
      hv.rotation.y = rotY;
      // Armored lower hull & sloped hood
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.92, 2.18)), bodyMat);
      hull.position.set(0, 0.92, 0);
      hull.castShadow = true;
      hull.receiveShadow = true;
      hv.add(hull);
      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.38, 2.02)), bodyMat);
      hood.position.set(1.52, 1.44, 0);
      hood.rotation.z = -0.09;
      hv.add(hood);
      // Crew armored cabin + recessed tinted bulletproof windshield
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.88, 2.06)), bodyMat);
      cab.position.set(-0.32, 1.76, 0);
      cab.castShadow = true;
      hv.add(cab);
      const wGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.56, 1.74)), glassMat);
      wGlass.position.set(1.02, 1.82, 0);
      wGlass.rotation.z = 0.24;
      hv.add(wGlass);
      for (const sz of [-1.04, 1.04]) {
        const sWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.42, 0.08)), glassMat);
        sWin.position.set(-0.2, 1.82, sz);
        hv.add(sWin);
      }
      // Roof armored turret cupola + heavy machine gun barrel + amber strobe
      const turret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.54, 0.34, 12)), darkSteelMat);
      turret.position.set(-0.35, 2.34, 0);
      hv.add(turret);
      const mg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.25, 8)), darkSteelMat);
      mg.rotation.z = Math.PI / 2;
      mg.position.set(0.42, 2.42, 0);
      hv.add(mg);
      const strobe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8)), amberLightMat);
      strobe.position.set(-1.35, 2.28, -0.65);
      hv.add(strobe);
      // Heavy steel bullbar + twin headlights + rear spare tire + exhaust
      const bumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.44, 2.28)), darkSteelMat);
      bumper.position.set(2.38, 0.72, 0);
      hv.add(bumper);
      for (const hz of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.18, 0.28)), warmLightMat);
        hl.position.set(2.32, 1.15, hz);
        hv.add(hl);
      }
      const wGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.34, 14));
      wGeo.rotateX(Math.PI / 2);
      const hubGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.37, 10));
      hubGeo.rotateX(Math.PI / 2);
      for (const wx of [-1.45, 1.45]) {
        for (const wz of [-1.1, 1.1]) {
          const wh = new THREE.Mesh(wGeo, rubberMat);
          wh.position.set(wx, 0.49, wz);
          hv.add(wh);
          const hb = new THREE.Mesh(hubGeo, steelMat);
          hb.position.set(wx, 0.49, wz);
          hv.add(hb);
        }
      }
      const spare = new THREE.Mesh(wGeo, rubberMat);
      spare.rotation.y = Math.PI / 2;
      spare.position.set(-2.42, 1.28, 0);
      hv.add(spare);
      group.add(hv);
      const horiz = Math.abs(Math.cos(rotY)) > 0.5;
      physics.addBox(vx, 1.15, vz, horiz ? 4.85 : 2.38, 2.3, horiz ? 2.38 : 4.85, 'metal', true);
    };
    addArmoredHumvee(-19, 13, 0.2, tanArmorMat);
    addArmoredHumvee(24, -8, Math.PI - 0.15, oliveArmorMat);

    // (2) 2 Reinforced Concrete Jet Blast Deflector Walls with steel buttress fins
    for (const [bx, bz, facing] of [
      [-51, 14, 1],
      [51, -16, -1],
    ]) {
      const defl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 3.4, 7.6)), concreteMat);
      defl.position.set(bx, 1.55, bz);
      defl.rotation.z = facing * -0.26;
      defl.castShadow = true;
      defl.receiveShadow = true;
      group.add(defl);
      box(bx - facing * 0.45, 0.35, bz, 1.75, 0.7, 7.6, concreteMat, true, 'concrete');
      box(bx, 3.12, bz, 0.88, 0.24, 7.62, hazardStripeMat, false, 'concrete', false);
      for (let fz = -3.0; fz <= 3.0; fz += 2.0) {
        box(bx - facing * 0.65, 1.2, bz + fz, 0.9, 2.2, 0.26, darkSteelMat, true, 'metal');
      }
      physics.addBox(bx, 1.7, bz, 1.65, 3.4, 7.6, 'concrete', true);
    }

    // (3) 2 Stacked Military Ammo Pallet Stations (solid impenetrable cover!)
    for (const [ax, az] of [
      [-6, -24],
      [8, -24],
    ]) {
      box(ax, 0.12, az, 2.8, 0.24, 2.0, darkSteelMat, true, 'metal');
      box(ax - 0.65, 0.64, az, 1.25, 0.8, 1.65, oliveArmorMat, true, 'metal');
      box(ax + 0.68, 0.56, az, 1.25, 0.64, 1.65, tanArmorMat, true, 'metal');
      box(ax - 0.12, 1.28, az, 1.45, 0.52, 1.35, oliveArmorMat, true, 'metal');
      box(ax, 0.26, az + 1.02, 2.75, 0.12, 0.06, hazardStripeMat, false, 'metal', false);
    }

    // (4) 2 Helipad H-Markings + Solid Windsock Masts with red aviation beacons
    for (const [hx, hz] of [
      [-40, 34],
      [40, 34],
    ]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(4.2, 4.75, 32)),
        noseYellowMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(hx, 0.062, hz);
      group.add(ring);
      // Bold painted 'H'
      for (const ox of [-1.25, 1.25]) {
        const bar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.65, 3.8)), noseYellowMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(hx + ox, 0.064, hz);
        group.add(bar);
      }
      const mid = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.6, 0.65)), noseYellowMat);
      mid.rotation.x = -Math.PI / 2;
      mid.position.set(hx, 0.064, hz);
      group.add(mid);
      // Solid Windsock mast at corner
      const mx = hx + (hx < 0 ? -5.1 : 5.1);
      const mz = hz - 4.4;
      box(mx, 2.6, mz, 0.22, 5.2, 0.22, steelMat, true, 'metal');
      const sock = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 1.8, 10, 1, true)), sockOrangeMat);
      sock.rotation.z = -Math.PI / 2 + 0.14;
      sock.position.set(mx + 0.92, 4.95, mz);
      group.add(sock);
      const tipB = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), beaconMat);
      tipB.position.set(mx, 5.32, mz);
      group.add(tipB);
    }

    // (5) 240 Instanced Concrete Curb Stones / Tarmac Cable Conduits + 120 Steel Drainage Grates
    const curbGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.18, 0.26));
    const curbs = new THREE.InstancedMesh(curbGeo, concreteMat, 240);
    let cIdx = 0;
    for (let i = 0; i < 120; i++) {
      const side = i < 60 ? -1 : 1;
      const k = i % 60;
      dummy.position.set(-48 + k * 1.62, 0.09, side * 9.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbs.setMatrixAt(cIdx++, dummy.matrix);
    }
    for (let i = 0; i < 120; i++) {
      const side = i < 60 ? -1 : 1;
      const k = i % 60;
      dummy.position.set(-48 + k * 1.62, 0.09, side * 19.2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.85, 0.72, 1.25);
      dummy.updateMatrix();
      curbs.setMatrixAt(cIdx++, dummy.matrix);
    }
    curbs.instanceMatrix.needsUpdate = true;
    curbs.computeBoundingSphere();
    group.add(curbs);

    const grateGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.04, 0.42));
    const grates = new THREE.InstancedMesh(grateGeo, darkSteelMat, 120);
    let gIdx = 0;
    for (let i = 0; i < 120; i++) {
      const row = i < 60 ? -1 : 1;
      const k = i % 60;
      dummy.position.set(-46 + k * 1.56, 0.052, row * 7.6);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      grates.setMatrixAt(gIdx++, dummy.matrix);
    }
    grates.instanceMatrix.needsUpdate = true;
    grates.computeBoundingSphere();
    group.add(grates);
  }

  // 12. Stratified Flat-Topped Desert Mesas / Buttes with stepped sandstone caps for grounded cinematic horizon
  const mesaCoords: [number, number, number, number, number][] = [
    [-110, -98, 42, 19, 30],
    [0, -125, 70, 26, 36],
    [118, -90, 46, 22, 34],
    [130, 35, 38, 17, 50],
    [-128, 42, 48, 24, 54],
    [20, 128, 76, 21, 34],
    [-92, 118, 44, 16, 30],
  ];
  const mesaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6cdb0,
      map: tex.mesaMap,
      normalMap: tex.mesaNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  for (const [mx, mz, mw, mh, md] of mesaCoords) {
    // Broad talus apron base
    const base = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(mw * 0.66, mw * 1.12, mh * 0.56, 11)),
      mesaMat
    );
    base.scale.set(1, 1, md / mw);
    base.position.set(mx, mh * 0.25, mz);
    group.add(base);
    // Steep flat-topped sandstone cap cliff
    const cap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(mw * 0.44, mw * 0.6, mh * 0.54, 10)),
      mesaMat
    );
    cap.scale.set(1, 1, md / mw);
    cap.position.set(mx, mh * 0.72, mz);
    group.add(cap);
  }

  // 12b. Ultra-Dense Instanced Micro-Geometry (rivets, roof ribs, wall ribs, sandbag cushions, runway studs, 1,600 rocks/rubble, spent brass)
  {
    const idDummy = new THREE.Object3D();
    let seed = 42077;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // (a) Structural steel wall rivets & bolts across hangars, tower, fuel depot, tanker truck & cargo plane
    const rivetPos: [number, number, number][] = [];
    for (const cx of [-28, 28]) {
      const cz = -28;
      // Hangar front header triple rivet rows
      for (let x = -9.6; x <= 9.6; x += 0.45) {
        rivetPos.push([cx + x, 6.32, cz + 8.03]);
        rivetPos.push([cx + x, 6.68, cz + 8.03]);
        rivetPos.push([cx + x, 7.04, cz + 8.03]);
      }
      // Interior framing truss bolt columns
      for (let i = -6; i <= 6; i += 4) {
        for (let y = 0.5; y <= 6.0; y += 0.5) {
          rivetPos.push([cx - 8.86, y, cz + i]);
          rivetPos.push([cx + 8.86, y, cz + i]);
        }
      }
      // Exterior buttress tie bolts
      for (const bz of [-5.8, -1.5, 2.6]) {
        for (let y = 0.6; y <= 5.0; y += 0.55) {
          rivetPos.push([cx - 10.64, y, cz + bz]);
          rivetPos.push([cx + 10.64, y, cz + bz]);
        }
      }
      // Back wall framing bolts
      for (let x = -9.4; x <= 9.4; x += 0.85) {
        if (Math.abs(x) < 2.2) continue;
        rivetPos.push([cx + x, 0.8, cz - 8.03]);
        rivetPos.push([cx + x, 3.2, cz - 8.03]);
        rivetPos.push([cx + x, 5.6, cz - 8.03]);
      }
    }
    // Control tower shaft vertical rib bolts & parapet tie studs
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-4.2, 0.2]) {
        for (let y = 4.4; y <= 12.2; y += 0.55) {
          rivetPos.push([sx, y, -31 + sz + (sz > -2 ? 0.24 : -0.24)]);
        }
      }
    }
    for (let x = -5.2; x <= 5.2; x += 0.65) {
      rivetPos.push([x, 4.95, -26.52]);
    }
    // Fuel depot silo seam rivets
    for (const sz of [21.5, 26.7]) {
      for (let x = -42.6; x <= -33.4; x += 0.55) {
        rivetPos.push([x, 4.78, sz]);
        rivetPos.push([x, 2.7, sz + 2.13]);
        rivetPos.push([x, 2.7, sz - 2.13]);
      }
    }
    // Wrecked cargo plane fuselage rivet lines
    for (let rx = 18.8; rx <= 33.2; rx += 0.5) {
      rivetPos.push([rx, 0.85, 17.44]);
      rivetPos.push([rx, 2.0, 17.44]);
      rivetPos.push([rx, 3.15, 17.44]);
      rivetPos.push([rx, 0.85, 22.56]);
      rivetPos.push([rx, 2.0, 22.56]);
      rivetPos.push([rx, 3.15, 22.56]);
    }

    const rivetGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    const rivets = new THREE.InstancedMesh(rivetGeo, steelMat, rivetPos.length);
    rivetPos.forEach(([x, y, z], i) => {
      idDummy.position.set(x, y, z);
      idDummy.rotation.set(0, 0, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      rivets.setMatrixAt(i, idDummy.matrix);
    });
    rivets.instanceMatrix.needsUpdate = true;
    rivets.computeBoundingSphere();
    group.add(rivets);

    // (b) Corrugated hangar roof stiffening rib fins following curved arches + exterior vertical wall ribs
    const ribCountPerHangar = 24 * 14;
    const ribGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.88));
    const ribs = new THREE.InstancedMesh(ribGeo, darkSteelMat, ribCountPerHangar * 2);
    let rIdx = 0;
    for (const cx of [-28, 28]) {
      const cz = -28;
      for (let zi = 0; zi < 14; zi++) {
        const z = cz - 7.6 + zi * 1.16;
        for (let ai = 0; ai < 24; ai++) {
          const theta = ((ai + 0.5) / 24) * Math.PI;
          const lx = Math.cos(theta) * 10.06;
          const ly = 6.2 + Math.sin(theta) * 4.23;
          idDummy.position.set(cx + lx, ly, z);
          idDummy.rotation.set(0, 0, theta - Math.PI / 2);
          idDummy.scale.setScalar(1);
          idDummy.updateMatrix();
          ribs.setMatrixAt(rIdx++, idDummy.matrix);
        }
      }
    }
    ribs.instanceMatrix.needsUpdate = true;
    ribs.computeBoundingSphere();
    group.add(ribs);

    // Vertical corrugated siding fins on both hangars
    const vRibGeo = trackGeo(new THREE.BoxGeometry(0.14, 6.0, 0.16));
    const vRibCoords: [number, number][] = [];
    for (const cx of [-28, 28]) {
      for (let z = -35.2; z <= -25.2; z += 0.72) {
        vRibCoords.push([cx - 10.06, z]);
        vRibCoords.push([cx + 10.06, z]);
      }
    }
    const vRibs = new THREE.InstancedMesh(vRibGeo, darkSteelMat, vRibCoords.length);
    vRibCoords.forEach(([vx, vz], i) => {
      idDummy.position.set(vx, 3.05, vz);
      idDummy.rotation.set(0, 0, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      vRibs.setMatrixAt(i, idDummy.matrix);
    });
    vRibs.instanceMatrix.needsUpdate = true;
    vRibs.computeBoundingSphere();
    group.add(vRibs);

    // (c) Reflective runway centerline & shoulder cat's-eye studs (192 gleaming steel studs)
    const studGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.08, 8));
    const studCoords: [number, number, number][] = [];
    for (let x = -56; x <= 56; x += 3.5) {
      studCoords.push([x, 0.065, 0]);
      if (Math.abs(x) % 7 < 3.5) {
        studCoords.push([x, 0.065, -9.8]);
        studCoords.push([x, 0.065, 9.8]);
      }
    }
    const studs = new THREE.InstancedMesh(studGeo, amberLightMat, studCoords.length);
    studCoords.forEach(([sx, sy, sz], i) => {
      idDummy.position.set(sx, sy, sz);
      idDummy.rotation.set(0, 0, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      studs.setMatrixAt(i, idDummy.matrix);
    });
    studs.instanceMatrix.needsUpdate = true;
    studs.computeBoundingSphere();
    group.add(studs);

    // (d) Individual rounded stacked sandbag pillow cushions along the 4 U-shaped bunkers (256 cushions!)
    const bagGeo = trackGeo(new THREE.SphereGeometry(0.32, 10, 7));
    const bagAnchors: [number, number, number][] = [
      [-2, 11, Math.PI],
      [-28, 12, Math.PI * 0.85],
      [24, -12, 0.15],
      [0, 34, Math.PI],
    ];
    const bagPos: [number, number, number, number][] = [];
    for (const [bx, bz, rotY] of bagAnchors) {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      for (let row = 0; row < 4; row++) {
        const y = 0.18 + row * 0.27;
        for (let i = -4; i <= 4; i++) {
          const lx = i * 0.56 + (row % 2) * 0.14;
          const lz = -1.6;
          bagPos.push([bx + lx * cos + lz * sin, y, bz - lx * sin + lz * cos, rotY]);
        }
        for (let s = -1; s <= 1; s += 2) {
          for (let k = 0; k < 4; k++) {
            const lx = s * 2.2;
            const lz = -1.3 + k * 0.58;
            bagPos.push([bx + lx * cos + lz * sin, y, bz - lx * sin + lz * cos, rotY + Math.PI / 2]);
          }
        }
      }
    }
    const bags = new THREE.InstancedMesh(bagGeo, sandbagMat, bagPos.length);
    bags.castShadow = false;
    bags.receiveShadow = true;
    bagPos.forEach(([x, y, z, ry], i) => {
      idDummy.position.set(x, y, z);
      idDummy.rotation.set(0, ry + (rand() - 0.5) * 0.18, 0);
      idDummy.scale.set(1.05, 0.48, 0.85);
      idDummy.updateMatrix();
      bags.setMatrixAt(i, idDummy.matrix);
    });
    bags.instanceMatrix.needsUpdate = true;
    bags.computeBoundingSphere();
    group.add(bags);

    // (e) Ground desert boulders, rocks, gravel & rubble removed for clean ground surface

    // (f) Dense scattered spent brass shell casings around every bunker, T-wall & guard platform
    const casingGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 6));
    casingGeo.rotateZ(Math.PI / 2);
    const casingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc8a448,
        roughness: 0.3,
        metalness: 0.9,
      })
    );
    const casingAnchors: [number, number][] = [
      [-2, 12.2],
      [-28, 13.1],
      [24, -10.8],
      [0, 35.1],
      [-14, -6.8],
      [14, -6.8],
      [-22, 7.2],
      [8, 8.2],
      [-46, -2],
    ];
    const perAnchor = 64;
    const casings = new THREE.InstancedMesh(casingGeo, casingMat, casingAnchors.length * perAnchor);
    let cIdx = 0;
    for (const [ax, az] of casingAnchors) {
      for (let j = 0; j < perAnchor; j++) {
        idDummy.position.set(ax + (rand() - 0.5) * 4.8, 0.04, az + (rand() - 0.5) * 2.4);
        idDummy.rotation.set(0, rand() * Math.PI * 2, 0);
        idDummy.scale.setScalar(1);
        idDummy.updateMatrix();
        casings.setMatrixAt(cIdx++, idDummy.matrix);
      }
    }
    casings.instanceMatrix.needsUpdate = true;
    casings.computeBoundingSphere();
    group.add(casings);

    // (g) Hangar roof exhaust louver blades (1 draw call!)
    const louverGeo = trackGeo(new THREE.BoxGeometry(1.8, 0.06, 0.24));
    const louvers = new THREE.InstancedMesh(louverGeo, darkSteelMat, 48);
    let lIdx = 0;
    for (const cx of [-28, 28]) {
      for (const lz of [-31.5, -24.5]) {
        for (let b = 0; b < 12; b++) {
          idDummy.position.set(cx, 10.65 + (b % 2) * 0.02, lz - 0.9 + b * 0.16);
          idDummy.rotation.set(0.45, 0, 0);
          idDummy.scale.setScalar(1);
          idDummy.updateMatrix();
          louvers.setMatrixAt(lIdx++, idDummy.matrix);
        }
      }
    }
    louvers.instanceMatrix.needsUpdate = true;
    louvers.computeBoundingSphere();
    group.add(louvers);

    // (h) 360 instanced runway tire skid-mark patches & tarmac oil stains (polygonOffset flush!)
    const stainGeo = trackGeo(new THREE.PlaneGeometry(1.0, 1.0));
    stainGeo.rotateX(-Math.PI / 2);
    const stainMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const stainCount = 360;
    const stains = new THREE.InstancedMesh(stainGeo, stainMat, stainCount);
    const stainCol = new THREE.Color();
    for (let i = 0; i < stainCount; i++) {
      const isSkid = i < 240;
      if (isSkid) {
        const laneZ = (i % 2 === 0 ? -2.2 : 2.2) + (rand() - 0.5) * 3.8;
        idDummy.position.set(-46 + rand() * 92, 0.058, laneZ);
        idDummy.rotation.set(0, (rand() - 0.5) * 0.06, 0);
        idDummy.scale.set(2.4 + rand() * 5.2, 1, 0.22 + rand() * 0.26);
        stainCol.setHex(rand() > 0.35 ? 0x161618 : 0x262420);
      } else {
        idDummy.position.set(-40 + rand() * 80, 0.058, -22 + rand() * 44);
        idDummy.rotation.set(0, rand() * Math.PI, 0);
        const rad = 0.65 + rand() * 2.1;
        idDummy.scale.set(rad, 1, rad * (0.65 + rand() * 0.5));
        stainCol.setHex(rand() > 0.5 ? 0x1f1d19 : 0x3b3328);
      }
      idDummy.updateMatrix();
      stains.setMatrixAt(i, idDummy.matrix);
      stains.setColorAt(i, stainCol);
    }
    stains.instanceMatrix.needsUpdate = true;
    if (stains.instanceColor) stains.instanceColor.needsUpdate = true;
    stains.computeBoundingSphere();
    group.add(stains);

    // (i) 96 instanced concrete T-wall expansion-joint pilasters & steel lifting-hook rebar caps
    const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.75, 0.26));
    const rebarCapGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.018, 6, 12, Math.PI));
    const pilasters = new THREE.InstancedMesh(pilasterGeo, concreteMat, 96);
    const rebarCaps = new THREE.InstancedMesh(rebarCapGeo, darkSteelMat, 96);
    let pIdx = 0;
    for (let i = 0; i < 48; i++) {
      const side = i < 24 ? -1 : 1;
      const idx = i % 24;
      const wx = -54 + idx * 4.7;
      const wz = side * 37.8;
      // Pilaster column joint
      idDummy.position.set(wx, 1.38, wz);
      idDummy.rotation.set(0, 0, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      pilasters.setMatrixAt(pIdx, idDummy.matrix);
      // Lifting hook arch on top
      idDummy.position.set(wx, 2.78, wz);
      idDummy.rotation.set(0, side > 0 ? 0 : Math.PI, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      rebarCaps.setMatrixAt(pIdx, idDummy.matrix);
      pIdx++;
    }
    for (let i = 0; i < 48; i++) {
      const side = i < 24 ? -1 : 1;
      const idx = i % 24;
      const wx = side * 56.5;
      const wz = -34.5 + idx * 3.0;
      idDummy.position.set(wx, 1.38, wz);
      idDummy.rotation.set(0, Math.PI / 2, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      pilasters.setMatrixAt(pIdx, idDummy.matrix);
      idDummy.position.set(wx, 2.78, wz);
      idDummy.rotation.set(0, Math.PI / 2, 0);
      idDummy.scale.setScalar(1);
      idDummy.updateMatrix();
      rebarCaps.setMatrixAt(pIdx, idDummy.matrix);
      pIdx++;
    }
    pilasters.instanceMatrix.needsUpdate = true;
    rebarCaps.instanceMatrix.needsUpdate = true;
    pilasters.computeBoundingSphere();
    rebarCaps.computeBoundingSphere();
    group.add(pilasters);
    group.add(rebarCaps);

    // (j) 240 instanced rooftop steel rivet/gusset plates across hangars and control tower
    const rivetPlateGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.055, 0.42));
    const rivetPlates = new THREE.InstancedMesh(rivetPlateGeo, darkSteelMat, 240);
    let rpIdx = 0;
    for (const hx of [-28, 28]) {
      for (let rx = 0; rx < 10; rx++) {
        for (let rz = 0; rz < 10; rz++) {
          if (rpIdx >= 200) break;
          idDummy.position.set(hx - 10.5 + rx * 2.33, 9.76, -34 + rz * 1.48);
          idDummy.rotation.set(0, 0, 0);
          idDummy.scale.set(0.9 + (rx % 2) * 0.25, 1, 0.9 + (rz % 2) * 0.25);
          idDummy.updateMatrix();
          rivetPlates.setMatrixAt(rpIdx++, idDummy.matrix);
        }
      }
    }
    // Control tower roof perimeter steel gussets (40 plates anchored flush on actual tower roof at 0, 16.58, -33)
    for (let i = 0; i < 40 && rpIdx < 240; i++) {
      const side = i % 4;
      const step = Math.floor(i / 4) / 9 - 0.5;
      const tx = 0;
      const tz = -33;
      const px = side < 2 ? tx + step * 7.8 : tx + (side === 2 ? -3.9 : 3.9);
      const pz = side >= 2 ? tz + step * 7.0 : tz + (side === 0 ? -3.5 : 3.5);
      idDummy.position.set(px, 16.58, pz);
      idDummy.rotation.set(0, side >= 2 ? Math.PI / 2 : 0, 0);
      idDummy.scale.set(0.7, 1, 0.7);
      idDummy.updateMatrix();
      rivetPlates.setMatrixAt(rpIdx++, idDummy.matrix);
    }
    rivetPlates.instanceMatrix.needsUpdate = true;
    rivetPlates.computeBoundingSphere();
    group.add(rivetPlates);

    // (k) 96 instanced coiled concertina razor-wire loops along perimeter T-walls
    const wireCoilGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.022, 6, 14));
    const wireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b727a,
        metalness: 0.82,
        roughness: 0.36,
      })
    );
    const wireCoils = new THREE.InstancedMesh(wireCoilGeo, wireMat, 96);
    let wIdx = 0;
    for (let i = 0; i < 48; i++) {
      const side = i < 24 ? -1 : 1;
      const idx = i % 24;
      const wx = -52 + idx * 4.55;
      idDummy.position.set(wx, 3.05, side * 37.8);
      idDummy.rotation.set(0.28, (idx % 3) * 0.22, 0.14);
      idDummy.scale.set(1, 0.92 + (idx % 2) * 0.12, 1);
      idDummy.updateMatrix();
      wireCoils.setMatrixAt(wIdx++, idDummy.matrix);
    }
    for (let i = 0; i < 48; i++) {
      const side = i < 24 ? -1 : 1;
      const idx = i % 24;
      const wz = -33 + idx * 2.85;
      idDummy.position.set(side * 56.5, 3.05, wz);
      idDummy.rotation.set(0.14, Math.PI / 2 + (idx % 3) * 0.2, 0.26);
      idDummy.scale.set(1, 0.9 + (idx % 2) * 0.14, 1);
      idDummy.updateMatrix();
      wireCoils.setMatrixAt(wIdx++, idDummy.matrix);
    }
    wireCoils.instanceMatrix.needsUpdate = true;
    wireCoils.computeBoundingSphere();
    group.add(wireCoils);

    // (l) 32 instanced runway edge strobe marker pedestals & emissive cyan/amber caps
    const markerBaseGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.26, 8));
    const markerLensGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 10));
    const markerLensMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const markerBases = new THREE.InstancedMesh(markerBaseGeo, darkSteelMat, 32);
    const markerLenses = new THREE.InstancedMesh(markerLensGeo, markerLensMat, 32);
    const lensCol = new THREE.Color();
    let mIdx = 0;
    for (let i = 0; i < 16; i++) {
      const mx = -46 + i * 6.1;
      for (const side of [-1, 1]) {
        const mz = side * 6.8;
        idDummy.position.set(mx, 0.13, mz);
        idDummy.rotation.set(0, 0, 0);
        idDummy.scale.setScalar(1);
        idDummy.updateMatrix();
        markerBases.setMatrixAt(mIdx, idDummy.matrix);

        idDummy.position.set(mx, 0.31, mz);
        idDummy.updateMatrix();
        markerLenses.setMatrixAt(mIdx, idDummy.matrix);
        lensCol.setHex(i < 2 || i > 13 ? 0xff9e2c : 0x62e8ff);
        markerLenses.setColorAt(mIdx, lensCol);
        mIdx++;
      }
    }
    markerBases.instanceMatrix.needsUpdate = true;
    markerLenses.instanceMatrix.needsUpdate = true;
    if (markerLenses.instanceColor) markerLenses.instanceColor.needsUpdate = true;
    markerBases.computeBoundingSphere();
    markerLenses.computeBoundingSphere();
    group.add(markerBases);
    group.add(markerLenses);

    // (m) 24 instanced rooftop aviation warning beacon domes on hangars & tower
    const beaconGeo = trackGeo(new THREE.SphereGeometry(0.14, 10, 8));
    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff2b3a })
    );
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, 24);
    let bIdx = 0;
    for (const hx of [-28, 28]) {
      for (const bx of [-11.5, 0, 11.5]) {
        for (const bz of [-35.5, -19.5]) {
          if (bIdx >= 20) break;
          idDummy.position.set(hx + bx, 9.95, bz);
          idDummy.rotation.set(0, 0, 0);
          idDummy.scale.setScalar(1);
          idDummy.updateMatrix();
          beacons.setMatrixAt(bIdx++, idDummy.matrix);
        }
      }
    }
    // Control tower roof corners (4 red beacons anchored flush on actual tower roof at 0, 16.7, -33)
    for (const tx of [-4.0, 4.0]) {
      for (const tz of [-36.6, -29.4]) {
        if (bIdx >= 24) break;
        idDummy.position.set(tx, 16.7, tz);
        idDummy.scale.setScalar(1.25);
        idDummy.updateMatrix();
        beacons.setMatrixAt(bIdx++, idDummy.matrix);
      }
    }
    while (bIdx < 24) {
      idDummy.position.set(0, -10, 0);
      idDummy.scale.setScalar(0.01);
      idDummy.updateMatrix();
      beacons.setMatrixAt(bIdx++, idDummy.matrix);
    }
    beacons.instanceMatrix.needsUpdate = true;
    beacons.computeBoundingSphere();
    group.add(beacons);

    // (n) 380 suspended sunlit desert dust motes with soft circular sprite (no hard squares!)
    const moteCount = 380;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (rand() - 0.5) * 116;
      motePos[i * 3 + 1] = 0.8 + rand() * 14.5;
      motePos[i * 3 + 2] = (rand() - 0.5) * 82;
    }
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const mctx = moteCanvas.getContext('2d')!;
    const mgrad = mctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    mgrad.addColorStop(0, 'rgba(255, 245, 224, 1)');
    mgrad.addColorStop(0.45, 'rgba(244, 227, 197, 0.55)');
    mgrad.addColorStop(1, 'rgba(244, 227, 197, 0)');
    mctx.fillStyle = mgrad;
    mctx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanvas);
    signTextures.push(moteTex);
    const moteGeo = trackGeo(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = trackMat(
      new THREE.PointsMaterial({
        map: moteTex,
        color: 0xf4e3c5,
        size: 0.28,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      })
    );
    const motes = new THREE.Points(moteGeo, moteMat);
    group.add(motes);
  }

  // Marked tactical data
  const spawnGates = [
    new THREE.Vector3(-54, 0, -4),
    new THREE.Vector3(54, 0, -4),
    new THREE.Vector3(-24, 0, 40),
    new THREE.Vector3(24, 0, 40),
  ];

  const airLanes = [
    { start: new THREE.Vector3(-90, 26, -55), target: new THREE.Vector3(0, 18, 0) },
    { start: new THREE.Vector3(90, 28, -45), target: new THREE.Vector3(10, 18, -5) },
    { start: new THREE.Vector3(-85, 24, 52), target: new THREE.Vector3(-12, 16, 6) },
    { start: new THREE.Vector3(85, 30, 50), target: new THREE.Vector3(0, 20, -4) },
  ];

  const supplyDrops = [
    new THREE.Vector3(-16, 0, 4),
    new THREE.Vector3(14, 0, 4),
    new THREE.Vector3(0, 0, -12),
    new THREE.Vector3(-28, 0, -24),
    new THREE.Vector3(28, 0, -24),
    new THREE.Vector3(0, 0, 24),
  ];

  // Ultra-detailed living airbase layer (cables, radar/fans, scrub/cacti, canyon ridges, decals, puddles, jets)
  const detailHandle = buildAirbaseUltraDetail(group, tex.sandMap.anisotropy || 4);
  // Second ultra-dense micro-detail layer (parked stealth helicopter, rabbit strobes, smoke/fire/steam, hangar dioramas, hawks, slabs/debris)
  const microHandle = buildAirbaseMicroDetail(group, physics, tex.sandMap.anisotropy || 4);
  // Third ultra-dense static swarm layer (32,000 grounded 3D models = 4,000 in each of 8 categories, only 8 draw calls)
  const swarmHandle = buildAirbaseSwarmDetail(group);

  return {
    spawnGates,
    airLanes,
    supplyDrops,
    coverPoints,
    explosives,
    radarDish,
    groundMaterials: {
      sand: sandMat,
      asphalt: asphaltMat,
      concrete: concreteMat,
    },
    updateDetail: (dt, elapsed, rainIntensity, windStrength) => {
      detailHandle.update(dt, elapsed, rainIntensity, windStrength);
      microHandle.update(dt, elapsed, rainIntensity, windStrength);
    },
    group,
    dispose: () => {
      swarmHandle.dispose();
      microHandle.dispose();
      detailHandle.dispose();
      scene.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      hazardTex.dispose();
      barrelHazardTex.dispose();
      signTextures.forEach((t) => t.dispose());
    },
  };
}
