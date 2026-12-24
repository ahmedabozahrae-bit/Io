import * as THREE from 'three';
import { PhysicsWorld } from '../core/physics';
import { SandstoneTextureSet } from './sandstoneTextures';

export interface SandstoneMaterialLib {
  ashlar: THREE.MeshStandardMaterial;
  ashlarTrim: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  arabesque: THREE.MeshStandardMaterial;
  frieze: THREE.MeshStandardMaterial;
  flagstone: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  sandFloor: THREE.MeshStandardMaterial;
  pineCrate: THREE.MeshStandardMaterial;
  oliveCrate: THREE.MeshStandardMaterial;
  hazardOrange: THREE.MeshStandardMaterial;
  tubeWrap: THREE.MeshStandardMaterial;
  strap: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodMid: THREE.MeshStandardMaterial;
  woodDoor: THREE.MeshStandardMaterial;
  shutter: THREE.MeshStandardMaterial;
  awningPurple: THREE.MeshStandardMaterial;
  awningTerracotta: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  darkVoid: THREE.MeshBasicMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  dateCluster: THREE.MeshStandardMaterial;
  barrelWood: THREE.MeshStandardMaterial;
  redDrum: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  cable: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSandstoneMaterials(tex: SandstoneTextureSet): SandstoneMaterialLib {
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  return {
    ashlar: reg(
      new THREE.MeshStandardMaterial({
        map: tex.ashlarMap,
        normalMap: tex.ashlarNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: tex.ashlarRough,
        roughness: 0.92,
        metalness: 0.02,
      })
    ),
    ashlarTrim: reg(
      new THREE.MeshStandardMaterial({
        color: 0xe3cfad,
        normalMap: tex.plasterNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.88,
        metalness: 0.02,
      })
    ),
    plaster: reg(
      new THREE.MeshStandardMaterial({
        map: tex.plasterMap,
        normalMap: tex.plasterNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tex.plasterRough,
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    terracotta: reg(
      new THREE.MeshStandardMaterial({
        map: tex.terracottaMap,
        normalMap: tex.terracottaNormal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    arabesque: reg(
      new THREE.MeshStandardMaterial({
        map: tex.arabesqueMap,
        normalMap: tex.arabesqueNormal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughness: 0.86,
        metalness: 0.02,
      })
    ),
    frieze: reg(
      new THREE.MeshStandardMaterial({
        map: tex.friezeMap,
        normalMap: tex.friezeNormal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.86,
        metalness: 0.02,
      })
    ),
    flagstone: reg(
      new THREE.MeshStandardMaterial({
        map: tex.flagstoneMap,
        normalMap: tex.flagstoneNormal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: tex.flagstoneRough,
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    cobble: reg(
      new THREE.MeshStandardMaterial({
        map: tex.cobbleMap,
        normalMap: tex.cobbleNormal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: tex.cobbleRough,
        roughness: 0.88,
        metalness: 0.03,
      })
    ),
    sandFloor: reg(
      new THREE.MeshStandardMaterial({
        map: tex.sandFloorMap,
        normalMap: tex.sandFloorNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.96,
        metalness: 0.0,
      })
    ),
    pineCrate: reg(
      new THREE.MeshStandardMaterial({
        map: tex.pineCrateMap,
        normalMap: tex.pineCrateNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: tex.pineCrateRough,
        roughness: 0.86,
        metalness: 0.02,
      })
    ),
    oliveCrate: reg(
      new THREE.MeshStandardMaterial({
        map: tex.oliveCrateMap,
        normalMap: tex.oliveCrateNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughness: 0.78,
        metalness: 0.14,
      })
    ),
    hazardOrange: reg(
      new THREE.MeshStandardMaterial({
        map: tex.hazardOrangeMap,
        roughness: 0.65,
        metalness: 0.08,
      })
    ),
    tubeWrap: reg(
      new THREE.MeshStandardMaterial({
        map: tex.tubeWrapMap,
        normalMap: tex.tubeWrapNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.84,
        metalness: 0.05,
      })
    ),
    strap: reg(
      new THREE.MeshStandardMaterial({
        map: tex.strapMap,
        roughness: 0.9,
        metalness: 0.08,
      })
    ),
    woodDark: reg(
      new THREE.MeshStandardMaterial({
        color: 0x523926,
        roughness: 0.88,
        metalness: 0.04,
      })
    ),
    woodMid: reg(
      new THREE.MeshStandardMaterial({
        color: 0x7b583a,
        roughness: 0.86,
        metalness: 0.02,
      })
    ),
    woodDoor: reg(
      new THREE.MeshStandardMaterial({
        map: tex.woodDoorMap,
        normalMap: tex.woodDoorNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.84,
        metalness: 0.08,
      })
    ),
    shutter: reg(
      new THREE.MeshStandardMaterial({
        map: tex.shutterMap,
        normalMap: tex.shutterNormal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.76,
        metalness: 0.12,
      })
    ),
    awningPurple: reg(
      new THREE.MeshStandardMaterial({
        color: 0x5d435a,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    awningTerracotta: reg(
      new THREE.MeshStandardMaterial({
        color: 0x8f4b39,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    iron: reg(
      new THREE.MeshStandardMaterial({
        color: 0x3b3834,
        roughness: 0.44,
        metalness: 0.78,
      })
    ),
    darkVoid: reg(new THREE.MeshBasicMaterial({ color: 0x16120e })),
    palmBark: reg(
      new THREE.MeshStandardMaterial({
        map: tex.palmBarkMap,
        normalMap: tex.palmBarkNormal,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.95,
        metalness: 0.0,
      })
    ),
    palmFrond: reg(
      new THREE.MeshStandardMaterial({
        map: tex.palmFrondMap,
        alphaTest: 0.35,
        roughness: 0.76,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    dateCluster: reg(
      new THREE.MeshStandardMaterial({
        color: 0x9c6221,
        roughness: 0.72,
        metalness: 0.02,
      })
    ),
    barrelWood: reg(
      new THREE.MeshStandardMaterial({
        map: tex.barrelWoodMap,
        normalMap: tex.barrelWoodNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.88,
        metalness: 0.04,
      })
    ),
    redDrum: reg(
      new THREE.MeshStandardMaterial({
        color: 0x9b2c22,
        roughness: 0.56,
        metalness: 0.36,
      })
    ),
    brass: reg(
      new THREE.MeshStandardMaterial({
        color: 0xc29e58,
        roughness: 0.38,
        metalness: 0.82,
      })
    ),
    cable: reg(new THREE.MeshBasicMaterial({ color: 0x14171a })),
    dispose: () => {
      for (const m of mats) m.dispose();
    },
  };
}

export class SandstonePropBuilder {
  private geos: THREE.BufferGeometry[] = [];
  public palmCrowns: { crown: THREE.Group; phase: number }[] = [];

  constructor(
    private root: THREE.Group,
    private physics: PhysicsWorld,
    private mats: SandstoneMaterialLib
  ) {}

  private g<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  /**
   * Hero Strapped Raw Pine Military Crate on wooden skid pallet with
   * orange/charcoal diagonal hazard trim boards, diagonal canvas ratchet straps,
   * and 3D steel D-ring tie-downs (exact match to Reference Image 2 & 5!).
   */
  public addStrappedPineCrate(
    x: number,
    yBase: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY = 0,
    withHazardTop = true,
    collide = true
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    grp.rotation.y = rotY;

    const skidH = 0.14;
    // 3 slotted wooden pallet runners
    for (const sz of [-d * 0.38, 0, d * 0.38]) {
      const sk = new THREE.Mesh(this.g(new THREE.BoxGeometry(w + 0.08, skidH, 0.16)), this.mats.woodDark);
      sk.position.set(0, skidH * 0.5, sz);
      sk.castShadow = true;
      sk.receiveShadow = true;
      grp.add(sk);
    }

    // Main raw pine plank crate body
    const bodyH = h - skidH;
    const body = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, bodyH, d)), this.mats.pineCrate);
    body.position.set(0, skidH + bodyH * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Recessed wooden lid slats on top
    const lid = new THREE.Mesh(this.g(new THREE.BoxGeometry(w + 0.06, 0.07, d + 0.06)), this.mats.pineCrate);
    lid.position.set(0, h + 0.015, 0);
    lid.castShadow = true;
    lid.receiveShadow = true;
    grp.add(lid);

    // Orange & charcoal hazard warning stripe rails along upper rim
    if (withHazardTop) {
      const hazH = Math.min(0.14, bodyH * 0.14);
      const hazFB = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(w + 0.04, hazH, d + 0.04)),
        this.mats.hazardOrange
      );
      hazFB.position.set(0, h - hazH * 0.5 - 0.04, 0);
      hazFB.castShadow = true;
      grp.add(hazFB);
    }

    // Dark olive-charcoal canvas ratchet straps (vertical + diagonal!) & steel D-rings
    const strapW = 0.085;
    for (const sx of [-w * 0.3, w * 0.3]) {
      const vStrap = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(strapW, bodyH + 0.08, d + 0.07)),
        this.mats.strap
      );
      vStrap.position.set(sx, skidH + bodyH * 0.5 + 0.02, 0);
      grp.add(vStrap);

      // Steel D-ring tie-downs at front & back skid base
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(
          this.g(new THREE.TorusGeometry(0.065, 0.016, 6, 12)),
          this.mats.iron
        );
        ring.position.set(sx, skidH + 0.04, side * (d * 0.5 + 0.04));
        grp.add(ring);
      }
    }

    // Diagonal cross-straps on front & back faces (signature silhouette in Image 2!)
    const diagLen = Math.hypot(w * 0.58, bodyH * 0.92);
    const diagAng = Math.atan2(w * 0.58, bodyH * 0.92);
    for (const side of [-1, 1]) {
      const sA = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(strapW * 0.85, diagLen, 0.028)),
        this.mats.strap
      );
      sA.position.set(0, skidH + bodyH * 0.5, side * (d * 0.5 + 0.036));
      sA.rotation.z = diagAng;
      grp.add(sA);

      const sB = sA.clone();
      sB.rotation.z = -diagAng;
      grp.add(sB);
    }

    this.root.add(grp);
    if (collide) {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      const rsx = c * w + s * d;
      const rsz = s * w + c * d;
      this.physics.addBox(x, yBase + h * 0.5, z, rsx, h, rsz, 'concrete', true);
    }
    return grp;
  }

  /**
   * Stacked 5-tier Beige Cylindrical Artillery/Roll Tube Rack on Timber Pallet
   * with dark canvas straps (exact match to Image 2 left & Image 3 & 5!).
   */
  public addTubeRackPallet(
    x: number,
    yBase: number,
    z: number,
    rotY = 0,
    w = 2.0,
    tiers = 5,
    collide = true
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    grp.rotation.y = rotY;

    const d = 1.05;
    const tubeR = 0.185;
    const totalH = 0.16 + tiers * (tubeR * 2.02) + 0.14;

    // Pallet base skids & deck
    for (const sz of [-d * 0.36, 0, d * 0.36]) {
      const sk = new THREE.Mesh(this.g(new THREE.BoxGeometry(w + 0.12, 0.14, 0.16)), this.mats.woodDark);
      sk.position.set(0, 0.07, sz);
      sk.castShadow = true;
      sk.receiveShadow = true;
      grp.add(sk);
    }
    const deck = new THREE.Mesh(this.g(new THREE.BoxGeometry(w + 0.08, 0.06, d)), this.mats.woodMid);
    deck.position.set(0, 0.15, 0);
    grp.add(deck);

    // Horizontal stacked beige wrapped tubes with dark collar rings
    const tubeGeo = this.g(new THREE.CylinderGeometry(tubeR, tubeR, w, 12));
    tubeGeo.rotateZ(Math.PI / 2);
    const collarGeo = this.g(new THREE.CylinderGeometry(tubeR + 0.015, tubeR + 0.015, 0.08, 12));
    collarGeo.rotateZ(Math.PI / 2);

    for (let t = 0; t < tiers; t++) {
      const ty = 0.18 + tubeR + t * (tubeR * 2.01);
      for (const tz of [-0.22, 0.22]) {
        const tube = new THREE.Mesh(tubeGeo, this.mats.tubeWrap);
        tube.position.set(0, ty, tz);
        tube.castShadow = true;
        tube.receiveShadow = true;
        grp.add(tube);
        for (const cx of [-w * 0.44, w * 0.44]) {
          const col = new THREE.Mesh(collarGeo, this.mats.strap);
          col.position.set(cx, ty, tz);
          grp.add(col);
        }
      }
    }

    // Top timber cap bar
    const topBar = new THREE.Mesh(this.g(new THREE.BoxGeometry(w + 0.14, 0.1, d * 0.96)), this.mats.woodMid);
    topBar.position.set(0, totalH - 0.05, 0);
    topBar.castShadow = true;
    grp.add(topBar);

    // Heavy black vertical ratchet straps hugging the tube stack
    for (const sx of [-w * 0.3, w * 0.3]) {
      const strap = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(0.11, totalH + 0.02, d + 0.04)),
        this.mats.strap
      );
      strap.position.set(sx, totalH * 0.5, 0);
      grp.add(strap);
    }

    this.root.add(grp);
    if (collide) {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      this.physics.addBox(x, yBase + totalH * 0.5, z, c * w + s * d, totalH, s * w + c * d, 'metal', true);
    }
    return grp;
  }

  /**
   * Olive-Green Military Ammo Crate (exact match to Image 4 bomb platform!).
   */
  public addOliveAmmoCrate(
    x: number,
    yBase: number,
    z: number,
    w = 1.45,
    h = 0.95,
    d = 1.05,
    rotY = 0,
    tiltX = 0,
    collide = true
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase + h * 0.5, z);
    grp.rotation.order = 'YXZ';
    grp.rotation.y = rotY;
    grp.rotation.x = tiltX;

    const body = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, h, d)), this.mats.oliveCrate);
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Raised dark steel reinforcement battens + latches
    for (const bx of [-w * 0.42, 0, w * 0.42]) {
      const bat = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(0.08, h + 0.03, d + 0.03)),
        this.mats.iron
      );
      bat.position.set(bx, 0, 0);
      grp.add(bat);
    }
    this.root.add(grp);
    if (collide) {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      this.physics.addBox(x, yBase + h * 0.5, z, c * w + s * d, h, s * w + c * d, 'metal', true);
    }
    return grp;
  }

  /**
   * Detailed Desert Date Palm with curved ringed trunk, date clusters,
   * and 14–16 feathery pinnate fronds that sway in the breeze and cast sharp shadows!
   */
  public addDatePalm(
    x: number,
    yBase: number,
    z: number,
    height = 8.5,
    leanX = 0.5,
    leanZ = 0.25,
    phase = 0,
    withPlanter = false
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);

    let startY = 0;
    if (withPlanter) {
      const pOuter = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(2.6, 0.55, 2.6)),
        this.mats.ashlar
      );
      pOuter.position.set(0, 0.275, 0);
      pOuter.castShadow = true;
      pOuter.receiveShadow = true;
      grp.add(pOuter);
      const soil = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(2.1, 0.1, 2.1)),
        this.mats.sandFloor
      );
      soil.position.set(0, 0.52, 0);
      soil.receiveShadow = true;
      grp.add(soil);
      this.physics.addBox(x, yBase + 0.275, z, 2.6, 0.55, 2.6, 'concrete', true);
      startY = 0.45;
    }

    // Curved segmented ringed trunk
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startY, 0),
      new THREE.Vector3(leanX * 0.25, startY + height * 0.35, leanZ * 0.25),
      new THREE.Vector3(leanX * 0.72, startY + height * 0.7, leanZ * 0.65),
      new THREE.Vector3(leanX, startY + height, leanZ),
    ]);
    const trunkGeo = this.g(new THREE.TubeGeometry(curve, 12, 0.27, 8, false));
    const trunk = new THREE.Mesh(trunkGeo, this.mats.palmBark);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    grp.add(trunk);

    // Tapered collar rings near crown
    const top = curve.getPoint(1);
    const bulb = new THREE.Mesh(
      this.g(new THREE.SphereGeometry(0.42, 8, 6)),
      this.mats.palmBark
    );
    bulb.position.copy(top);
    bulb.scale.set(1, 1.35, 1);
    grp.add(bulb);

    // Swaying crown of arched feathery fronds + golden date clusters
    const crown = new THREE.Group();
    crown.position.copy(top);
    crown.position.y += 0.18;

    for (let d = 0; d < 3; d++) {
      const a = (d / 3) * Math.PI * 2 + phase;
      const cluster = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(0.2, 0)),
        this.mats.dateCluster
      );
      cluster.position.set(Math.cos(a) * 0.32, -0.32, Math.sin(a) * 0.32);
      cluster.scale.set(0.85, 1.4, 0.85);
      crown.add(cluster);
    }

    // Build arched frond geometry (bent PlaneGeometry along length so fronds droop gracefully)
    const frondGeo = this.g(new THREE.PlaneGeometry(1.15, 4.1, 1, 5));
    const pos = frondGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vy = pos.getY(i);
      const t = (vy + 2.05) / 4.1; // 0 at stem base -> 1 at tip
      const zDroop = t * t * 1.48;
      pos.setY(i, t * 3.85);
      pos.setZ(i, zDroop);
    }
    frondGeo.computeVertexNormals();

    const tiers = [
      { count: 7, tilt: 0.92, scale: 1.0, yOff: 0.15 },
      { count: 7, tilt: 1.48, scale: 0.88, yOff: -0.05 },
    ];
    for (const tier of tiers) {
      for (let i = 0; i < tier.count; i++) {
        const yaw = (i / tier.count) * Math.PI * 2 + tier.yOff * 4 + phase;
        const pivot = new THREE.Group();
        pivot.position.y = tier.yOff;
        pivot.rotation.y = yaw;
        const leaf = new THREE.Mesh(frondGeo, this.mats.palmFrond);
        leaf.rotation.x = tier.tilt;
        leaf.scale.setScalar(tier.scale);
        leaf.castShadow = true;
        pivot.add(leaf);
        crown.add(pivot);
      }
    }

    grp.add(crown);
    this.palmCrowns.push({ crown, phase });
    this.root.add(grp);
    this.physics.addBox(x, yBase + 2.2, z, 0.6, 4.4, 0.6, 'concrete', true);
    return grp;
  }

  /**
   * Timber Construction Scaffolding + Plank Catwalk + Twin Ladders
   * mounted flush against plastered sandstone walls (Image 2 & 5!).
   */
  public addScaffolding(
    x: number,
    yBase: number,
    z: number,
    width: number,
    height: number,
    rotY = 0
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    grp.rotation.y = rotY;
    const depth = 1.05;
    const poles = Math.max(3, Math.round(width / 2.6) + 1);

    // Vertical poles
    for (let i = 0; i < poles; i++) {
      const px = -width * 0.5 + (i / (poles - 1)) * width;
      for (const pz of [-depth * 0.42, depth * 0.42]) {
        const pole = new THREE.Mesh(
          this.g(new THREE.CylinderGeometry(0.055, 0.06, height, 6)),
          this.mats.woodDark
        );
        pole.position.set(px, height * 0.5, pz);
        pole.castShadow = true;
        grp.add(pole);
      }
    }

    // Horizontal plank catwalks & rails
    const levels = [height * 0.48, height * 0.92];
    for (const ly of levels) {
      const plank = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(width + 0.3, 0.09, depth * 0.92)),
        this.mats.woodMid
      );
      plank.position.set(0, ly, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      grp.add(plank);

      const rail = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(width + 0.25, 0.07, 0.07)),
        this.mats.woodDark
      );
      rail.position.set(0, ly + 0.85, depth * 0.42);
      grp.add(rail);
    }

    // Twin tall wooden ladders leaning against scaffolding
    for (const lx of [-width * 0.22, width * 0.24]) {
      const ladH = height * 0.95;
      const lad = new THREE.Group();
      lad.position.set(lx, 0, depth * 0.46);
      lad.rotation.x = -0.06;
      for (const sx of [-0.26, 0.26]) {
        const rail = new THREE.Mesh(
          this.g(new THREE.BoxGeometry(0.055, ladH, 0.055)),
          this.mats.woodDark
        );
        rail.position.set(sx, ladH * 0.5, 0);
        rail.castShadow = true;
        lad.add(rail);
      }
      const rungs = Math.floor(ladH / 0.42);
      for (let r = 1; r <= rungs; r++) {
        const rung = new THREE.Mesh(
          this.g(new THREE.BoxGeometry(0.54, 0.04, 0.04)),
          this.mats.woodMid
        );
        rung.position.set(0, r * 0.42, 0);
        lad.add(rung);
      }
      grp.add(lad);
    }

    this.root.add(grp);
    return grp;
  }

  /**
   * Recessed Louvered Shuttered Window with stone sill & curved purple/terracotta awning
   * (exact match to Image 2 right tower & Image 1 windows!).
   */
  public addShutteredWindow(
    x: number,
    y: number,
    z: number,
    rotY = 0,
    w = 1.25,
    h = 1.85,
    awningStyle: 'purple' | 'terracotta' | 'none' = 'purple'
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;

    // Raised stone window frame surround
    const frame = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(w + 0.34, h + 0.26, 0.2)),
      this.mats.ashlarTrim
    );
    frame.castShadow = true;
    grp.add(frame);

    // Louvered dark slate shutter plane
    const shut = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(w, h, 0.24)),
      this.mats.shutter
    );
    grp.add(shut);

    // Projecting carved stone sill
    const sill = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(w + 0.52, 0.16, 0.36)),
      this.mats.ashlarTrim
    );
    sill.position.set(0, -h * 0.5 - 0.14, 0.08);
    sill.castShadow = true;
    grp.add(sill);

    // Timber lintel beam + curved fabric sun awning
    if (awningStyle !== 'none') {
      const mat = awningStyle === 'purple' ? this.mats.awningPurple : this.mats.awningTerracotta;
      const awW = w + 0.65;
      const aw = new THREE.Mesh(
        this.g(new THREE.PlaneGeometry(awW, 0.95)),
        mat
      );
      aw.rotation.x = -Math.PI * 0.34;
      aw.position.set(0, h * 0.5 + 0.42, 0.42);
      aw.castShadow = true;
      grp.add(aw);
      for (const sx of [-awW * 0.46, awW * 0.46]) {
        const beam = new THREE.Mesh(
          this.g(new THREE.BoxGeometry(0.09, 0.09, 0.92)),
          this.mats.woodDark
        );
        beam.position.set(sx, h * 0.5 + 0.32, 0.4);
        beam.rotation.x = 0.46;
        grp.add(beam);
      }
    }

    this.root.add(grp);
    return grp;
  }

  /**
   * Extruded Pointed Moroccan Horseshoe/Ogee Archway Facade with carved arabesque relief
   * spandrel panels & frieze crown (hero centerpiece matching Image 2 right!).
   */
  public addOrnateArchPortal(
    x: number,
    yBase: number,
    z: number,
    rotY = 0,
    width = 6.4,
    height = 7.4,
    depth = 1.6,
    closedDoor = true,
    collide = true
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    grp.rotation.y = rotY;

    const archW = width * 0.62;
    const archH = height * 0.56;
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-width * 0.5, 0);
    wallShape.lineTo(width * 0.5, 0);
    wallShape.lineTo(width * 0.5, height);
    wallShape.lineTo(-width * 0.5, height);
    wallShape.closePath();

    // Pointed Islamic arch hole
    const hole = new THREE.Path();
    hole.moveTo(-archW * 0.5, 0);
    hole.lineTo(-archW * 0.5, archH * 0.56);
    hole.quadraticCurveTo(-archW * 0.5, archH * 0.92, 0, archH);
    hole.quadraticCurveTo(archW * 0.5, archH * 0.92, archW * 0.5, archH * 0.56);
    hole.lineTo(archW * 0.5, 0);
    hole.closePath();
    wallShape.holes.push(hole);

    const extrude = this.g(
      new THREE.ExtrudeGeometry(wallShape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    );
    extrude.translate(0, 0, -depth * 0.5);
    const frameMesh = new THREE.Mesh(extrude, this.mats.arabesque);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    grp.add(frameMesh);

    // Ornate carved frieze band above arch
    const frieze = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(width + 0.3, 0.72, depth + 0.22)),
      this.mats.frieze
    );
    frieze.position.set(0, height - 1.15, 0);
    frieze.castShadow = true;
    grp.add(frieze);

    // Cornice ledge cap
    const cap = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(width + 0.45, 0.38, depth + 0.34)),
      this.mats.ashlarTrim
    );
    cap.position.set(0, height + 0.16, 0);
    cap.castShadow = true;
    grp.add(cap);

    if (closedDoor) {
      const door = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(archW + 0.1, archH + 0.05, 0.24)),
        this.mats.woodDoor
      );
      door.position.set(0, archH * 0.5, -depth * 0.32);
      door.receiveShadow = true;
      grp.add(door);
      if (collide) {
        const c = Math.abs(Math.cos(rotY));
        const s = Math.abs(Math.sin(rotY));
        this.physics.addBox(x, yBase + height * 0.5, z, c * width + s * depth, height, s * width + c * depth, 'concrete', true);
      }
    } else if (collide) {
      // Open pass-through arch: collide left & right piers only so player walks straight through!
      const pierW = (width - archW) * 0.5;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (const side of [-1, 1]) {
        const lx = side * (archW * 0.5 + pierW * 0.5);
        const wx = x + lx * cosR;
        const wz = z - lx * sinR;
        this.physics.addBox(
          wx,
          yBase + height * 0.5,
          wz,
          Math.abs(cosR) * pierW + Math.abs(sinR) * depth,
          height,
          Math.abs(sinR) * pierW + Math.abs(cosR) * depth,
          'concrete',
          true
        );
      }
    }

    this.root.add(grp);
    return grp;
  }

  /**
   * Stepped Crenelated Sandstone Citadel Tower / Minaret rising behind walls
   * (exact match to Images 2, 3, and 5!).
   */
  public addMerlonTower(
    x: number,
    yBase: number,
    z: number,
    w: number,
    h: number,
    d: number,
    usePlaster = false,
    collide = true,
    rotY = 0
  ): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    grp.rotation.y = rotY;

    const wallMat = usePlaster ? this.mats.plaster : this.mats.ashlar;
    const body = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.set(0, h * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Upper carved frieze collar
    const frz = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(w + 0.24, 0.72, d + 0.24)),
      this.mats.frieze
    );
    frz.position.set(0, h - 1.15, 0);
    frz.castShadow = true;
    grp.add(frz);

    // Projecting cornice rim
    const rim = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(w + 0.36, 0.28, d + 0.36)),
      this.mats.ashlarTrim
    );
    rim.position.set(0, h + 0.08, 0);
    rim.castShadow = true;
    grp.add(rim);

    // Stepped merlon crenellations along all 4 sides
    const mGeo = this.g(new THREE.BoxGeometry(0.62, 0.78, 0.42));
    const countX = Math.max(3, Math.floor(w / 1.3));
    for (let i = 0; i < countX; i++) {
      const mx = -w * 0.5 + 0.45 + (i / (countX - 1)) * (w - 0.9);
      for (const side of [-1, 1]) {
        const mer = new THREE.Mesh(mGeo, wallMat);
        mer.position.set(mx, h + 0.55, side * (d * 0.5 - 0.16));
        mer.castShadow = true;
        grp.add(mer);
      }
    }
    const countZ = Math.max(3, Math.floor(d / 1.3));
    for (let i = 1; i < countZ - 1; i++) {
      const mz = -d * 0.5 + 0.45 + (i / (countZ - 1)) * (d - 0.9);
      for (const side of [-1, 1]) {
        const mer = new THREE.Mesh(mGeo, wallMat);
        mer.rotation.y = Math.PI / 2;
        mer.position.set(side * (w * 0.5 - 0.16), h + 0.55, mz);
        mer.castShadow = true;
        grp.add(mer);
      }
    }

    // Small arched recessed dark window openings on upper faces
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.15, 1.55, 0.18)), this.mats.shutter);
      win.position.set(0, h - 2.6, side * (d * 0.5 + 0.04));
      grp.add(win);
    }

    this.root.add(grp);
    if (collide) {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      this.physics.addBox(x, yBase + h * 0.5, z, c * w + s * d, h, s * w + c * d, 'concrete', true);
    }
    return grp;
  }

  /**
   * Weathered Wooden Merchant Barrel (Image 1 foreground!).
   */
  public addWoodBarrel(x: number, yBase: number, z: number, collide = true): THREE.Group {
    const grp = new THREE.Group();
    grp.position.set(x, yBase, z);
    const body = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.42, 0.39, 1.05, 12)),
      this.mats.barrelWood
    );
    body.position.y = 0.525;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);
    const hoopGeo = this.g(new THREE.TorusGeometry(0.42, 0.028, 6, 14));
    hoopGeo.rotateX(Math.PI / 2);
    for (const hy of [0.18, 0.52, 0.88]) {
      const h = new THREE.Mesh(hoopGeo, this.mats.iron);
      h.position.y = hy;
      grp.add(h);
    }
    this.root.add(grp);
    if (collide) this.physics.addBox(x, yBase + 0.525, z, 0.88, 1.05, 0.88, 'concrete', true);
    return grp;
  }

  /**
   * Sagging Overhead Utility Power Cable strung between rooftop walls
   * (iconic visual detail from Reference Image 2!).
   */
  public addOverheadCable(a: THREE.Vector3, b: THREE.Vector3, sag = 1.6): void {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const mesh = new THREE.Mesh(this.g(new THREE.TubeGeometry(curve, 16, 0.032, 4, false)), this.mats.cable);
    this.root.add(mesh);
  }

  public update(elapsed: number, windStrength = 0): void {
    const swayAmp = 0.018 + windStrength * 0.038;
    for (let i = 0; i < this.palmCrowns.length; i++) {
      const p = this.palmCrowns[i];
      p.crown.rotation.z = Math.sin(elapsed * 1.15 + p.phase) * swayAmp;
      p.crown.rotation.x = Math.cos(elapsed * 0.85 + p.phase * 1.3) * swayAmp * 0.7;
    }
  }

  public dispose(): void {
    for (const geo of this.geos) geo.dispose();
  }
}
