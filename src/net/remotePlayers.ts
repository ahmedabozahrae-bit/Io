import * as THREE from 'three';
import { raySphereIntersect } from '../core/physics';
import {
  getBalaclavaMaps,
  getCargoFabricMaps,
  getChestPatchTexture,
  getHumanFaceTexture,
  getSkinTextureBundle,
  getSleevePbrMaps,
} from '../core/skinTextures';
import {
  OperatorId,
  OPERATORS,
  RemotePlayerState,
  TeamId,
  WeaponFinishId,
  WEAPON_FINISHES,
} from '../core/types';

interface RemoteActor {
  id: string;
  team: TeamId;
  name: string;
  operatorId: OperatorId;
  skinId: WeaponFinishId;
  weaponId: string;
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  upper: THREE.Group;
  weaponGroup: THREE.Group;
  weaponPrimaryMat: THREE.MeshPhysicalMaterial;
  weaponAccentMat: THREE.MeshStandardMaterial;
  labelSprite: THREE.Sprite;
  tx: number;
  ty: number;
  tz: number;
  tyaw: number;
  tpitch: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  crouching: boolean;
  sliding: boolean;
  hitFlash: number;
}

export interface RemoteHitResult {
  playerId: string;
  team: TeamId;
  dist: number;
  isCrit: boolean;
  hitX: number;
  hitY: number;
  hitZ: number;
}

function makeNameSprite(name: string, team: TeamId): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = team === 'blue' ? 'rgba(11,15,20,0.78)' : 'rgba(28,12,15,0.78)';
  ctx.fillRect(16, 12, 224, 40);
  ctx.strokeStyle = team === 'blue' ? '#22d3ee' : '#e52d3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 12, 224, 40);
  ctx.fillStyle = team === 'blue' ? '#22d3ee' : '#ff6b77';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.85, 0.46, 1);
  sp.position.set(0, 2.28, 0);
  return sp;
}

function safeOp(id?: string): OperatorId {
  return id && id in OPERATORS ? (id as OperatorId) : 'vex';
}

function safeSkin(id?: string): WeaponFinishId {
  return id && id in WEAPON_FINISHES ? (id as WeaponFinishId) : 'standard';
}

export class RemotePlayerManager {
  private actors = new Map<string, RemoteActor>();
  private scene: THREE.Scene;

  private metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.34, metalness: 0.85 });
  private blueMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.4 });
  private redMat = new THREE.MeshStandardMaterial({ color: 0xe52d3c, emissive: 0xe52d3c, emissiveIntensity: 1.5 });

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public syncRoster(players: RemotePlayerState[], localId: string): void {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (p.id === localId) continue;
      aliveIds.add(p.id);
      const opId = safeOp(p.operator);
      const skinId = safeSkin(p.skin);
      let actor = this.actors.get(p.id);
      if (!actor || actor.team !== p.team || actor.operatorId !== opId) {
        if (actor) this.remove(p.id);
        actor = this.createActor(p, opId, skinId);
        this.actors.set(p.id, actor);
      } else if (actor.skinId !== skinId || actor.weaponId !== p.weapon) {
        this.applyActorSkinAndWeapon(actor, skinId, p.weapon);
      }
      actor.alive = p.alive;
      actor.root.visible = p.alive;
      actor.tx = p.x;
      actor.ty = p.y;
      actor.tz = p.z;
      actor.tyaw = p.yaw;
      actor.tpitch = p.pitch;
      actor.crouching = p.crouching;
      actor.sliding = p.sliding;
    }
    for (const id of Array.from(this.actors.keys())) {
      if (!aliveIds.has(id)) this.remove(id);
    }
  }

  private applyActorSkinAndWeapon(actor: RemoteActor, skinId: WeaponFinishId, weaponId: string): void {
    actor.skinId = skinId;
    actor.weaponId = weaponId;
    const bundle = getSkinTextureBundle(skinId);
    const skDef = WEAPON_FINISHES[skinId] || WEAPON_FINISHES.standard;

    actor.weaponPrimaryMat.map = bundle.map;
    actor.weaponPrimaryMat.bumpMap = bundle.bumpMap;
    actor.weaponPrimaryMat.bumpScale = 0.012;
    actor.weaponPrimaryMat.roughnessMap = bundle.roughnessMap;
    actor.weaponPrimaryMat.metalness = bundle.metalness;
    actor.weaponPrimaryMat.roughness = bundle.roughness;
    actor.weaponPrimaryMat.emissiveMap = bundle.emissiveMap ?? null;
    actor.weaponPrimaryMat.emissive.setHex(bundle.emissive);
    actor.weaponPrimaryMat.emissiveIntensity = bundle.emissiveIntensity;
    actor.weaponPrimaryMat.clearcoat = bundle.clearcoat;
    actor.weaponPrimaryMat.clearcoatRoughness = bundle.clearcoatRoughness;
    actor.weaponPrimaryMat.needsUpdate = true;

    actor.weaponAccentMat.color.setHex(skDef.accent);
    if (skDef.emissive !== undefined) {
      actor.weaponAccentMat.emissive.setHex(skDef.emissive);
      actor.weaponAccentMat.emissiveIntensity = skDef.emissiveIntensity ?? 1.0;
    } else {
      actor.weaponAccentMat.emissive.setHex(0x000000);
      actor.weaponAccentMat.emissiveIntensity = 0;
    }

    actor.weaponGroup.clear();
    const len =
      weaponId === 'longbow'
        ? 1.08
        : weaponId === 'breaker12'
          ? 0.88
          : weaponId === 'sparrow'
            ? 0.62
            : weaponId === 'skylance'
              ? 1.18
              : 0.84;
    const h = weaponId === 'skylance' ? 0.14 : 0.1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, h, len * 0.62), actor.weaponPrimaryMat);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(weaponId === 'skylance' ? 0.065 : 0.018, weaponId === 'skylance' ? 0.065 : 0.018, len * 0.45, 10),
      this.metalMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -len * 0.36);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, len * 0.56), actor.weaponAccentMat);
    rail.position.set(0, h * 0.5 + 0.015, 0);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.17, 0.08), this.metalMat);
    mag.position.set(0, -0.1, -0.05);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.016, len * 0.42), actor.weaponAccentMat);
    glowStrip.position.set(0, 0.01, -0.04);

    actor.weaponGroup.add(body, barrel, rail, mag, glowStrip);
    if (weaponId === 'longbow') {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.24, 10), this.metalMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.095, -0.02);
      actor.weaponGroup.add(scope);
    }
  }

  private createActor(p: RemotePlayerState, opId: OperatorId, skinId: WeaponFinishId): RemoteActor {
    const root = new THREE.Group();
    const teamMat = p.team === 'blue' ? this.blueMat : this.redMat;
    const op = OPERATORS[opId] || OPERATORS.vex;

    const sleeveMaps = getSleevePbrMaps();
    const cargoMaps = getCargoFabricMaps();
    const maskMaps = getBalaclavaMaps();
    const isVex = op.id === 'vex';

    const suitMat = new THREE.MeshStandardMaterial({
      color: isVex ? 0x25324a : op.suitColor,
      bumpMap: sleeveMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.84,
      metalness: isVex ? 0.05 : 0.14,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: isVex ? 0xa8a293 : new THREE.Color(op.suitColor).lerp(new THREE.Color(0x9b9484), 0.35),
      bumpMap: cargoMaps.bumpMap,
      bumpScale: 0.018,
      roughness: 0.9,
      metalness: 0.02,
    });
    const armourMat = new THREE.MeshStandardMaterial({
      color: isVex ? 0x4f593c : op.armourColor,
      bumpMap: sleeveMaps.bumpMap,
      bumpScale: 0.016,
      roughness: isVex ? 0.72 : 0.44,
      metalness: isVex ? 0.15 : 0.48,
    });
    const gearDarkMat = new THREE.MeshStandardMaterial({ color: 0x191d23, roughness: 0.65, metalness: 0.28 });
    const maskMat = new THREE.MeshStandardMaterial({
      map: maskMaps.map,
      bumpMap: maskMaps.bumpMap,
      bumpScale: 0.014,
      color: 0xbec5cc,
      roughness: 0.94,
    });
    const faceMat = new THREE.MeshStandardMaterial({ map: getHumanFaceTexture(), roughness: 0.65 });
    const opAccentMat = new THREE.MeshStandardMaterial({ color: op.accentColor, roughness: 0.3, metalness: 0.65 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: op.visorColor,
      emissive: op.emissive ?? op.visorColor,
      emissiveIntensity: op.tier === 'mythic' ? 1.6 : 1.1,
      roughness: 0.14,
      metalness: 0.9,
    });
    const patchFg = isVex ? '#ffbe0b' : '#' + new THREE.Color(op.tier === 'mythic' ? 0xffbe0b : op.accentColor).getHexString();
    const patchMat = new THREE.MeshStandardMaterial({
      map: getChestPatchTexture(isVex ? 'GD' : op.name.slice(0, 6), patchFg, '#191d22'),
      roughness: 0.85,
    });

    // Articulated tactical cargo legs with knee pads, drop-leg holster & combat boots (facing -Z)
    const makeLeg = (side: number) => {
      const lg = new THREE.Group();
      lg.position.set(side * 0.155, 0.8, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.088, 0.38, 12), pantsMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      const kp = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 8), gearDarkMat);
      kp.scale.set(1, 0.95, 0.55);
      kp.position.set(0, -0.39, -0.072);
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.074, 0.3, 12), pantsMat);
      calf.position.y = -0.54;
      calf.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.12, 0.24), gearDarkMat);
      boot.position.set(0, -0.74, -0.03);
      if (side > 0) {
        const holster = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.11), gearDarkMat);
        holster.position.set(0.12, -0.2, 0);
        lg.add(holster);
      }
      lg.add(thigh, kp, calf, boot);
      return lg;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    root.add(leftLeg, rightLeg);

    const upper = new THREE.Group();
    upper.position.set(0, 0.82, 0);
    root.add(upper);

    // Tactical duty belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.075, 16), gearDarkMat);
    belt.scale.set(1.06, 1, 0.68);
    belt.position.y = 0.04;
    upper.add(belt);

    // Athletic combat shirt torso + sloped shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.58, 16), suitMat);
    torso.scale.set(1.08, 1, 0.64);
    torso.position.y = 0.32;
    torso.castShadow = true;
    upper.add(torso);

    // MOLLE plate carrier vest + bold Velcro chest patch + mag pouches
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.33), armourMat);
    vest.position.y = 0.35;
    vest.castShadow = true;
    const chestPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.11), patchMat);
    chestPatch.position.set(0, 0.43, -0.172);
    chestPatch.rotation.y = Math.PI;
    const backPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), patchMat);
    backPatch.position.set(0, 0.44, 0.172);
    upper.add(vest, chestPatch, backPatch);
    for (let i = -1; i <= 1; i++) {
      const mp = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.05), armourMat);
      mp.position.set(i * 0.108, 0.24, -0.185);
      upper.add(mp);
    }

    // Distinct team shoulder beacons so friend/foe readability stays instant
    const sGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.18, 12);
    const ls = new THREE.Mesh(sGeo, teamMat);
    ls.rotation.z = Math.PI / 2;
    ls.position.set(-0.31, 0.52, 0);
    const rs = new THREE.Mesh(sGeo, teamMat);
    rs.rotation.z = Math.PI / 2;
    rs.position.set(0.31, 0.52, 0);
    upper.add(ls, rs);

    // Realistic head: neck gaiter + human face + lower ribbed mask + FAST helmet + Peltor earcups
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.118, 0.12, 14), gearDarkMat);
    gaiter.position.set(0, 0.65, 0);
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), faceMat);
    headSphere.scale.set(0.92, 1.04, 0.98);
    headSphere.position.set(0, 0.785, 0);
    headSphere.rotation.y = Math.PI / 2;
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.09, 0.1, 14), maskMat);
    mask.position.set(0, 0.735, -0.02);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armourMat
    );
    helmet.position.set(0, 0.815, 0.008);
    helmet.castShadow = true;
    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.03), gearDarkMat);
    nvgMount.position.set(0, 0.87, -0.145);
    upper.add(gaiter, headSphere, mask, helmet, nvgMount);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.04, 12), gearDarkMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(sx * 0.135, 0.79, 0);
      upper.add(ear);
    }

    if (op.tier === 'legendary' || op.tier === 'mythic') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.06), visorMat);
      visor.position.set(0, 0.805, -0.112);
      upper.add(visor);
    }

    if (op.helmetStyle === 'recon') {
      const nv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.1), opAccentMat);
      nv.position.set(0, 0.94, -0.12);
      upper.add(nv);
    } else if (op.helmetStyle === 'heavy' || op.helmetStyle === 'juggernaut') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.33), armourMat);
      brow.position.set(0, 0.91, 0);
      upper.add(brow);
    } else if (op.helmetStyle === 'visor') {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.24), opAccentMat);
      crest.position.set(0, 0.98, 0);
      upper.add(crest);
    } else if (op.helmetStyle === 'wing' || op.helmetStyle === 'crown') {
      for (const sx of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.14), visorMat);
        fin.position.set(sx * 0.175, 0.92, 0.01);
        fin.rotation.z = sx * -0.28;
        upper.add(fin);
      }
    } else if (op.helmetStyle === 'apex' || op.helmetStyle === 'reaper') {
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 6), visorMat);
        horn.position.set(sx * 0.16, 0.99, -0.02);
        horn.rotation.z = sx * -0.35;
        upper.add(horn);
      }
    } else if (
      op.helmetStyle === 'halo' ||
      op.helmetStyle === 'wings_halo' ||
      op.helmetStyle === 'sovereign' ||
      op.helmetStyle === 'astralis' ||
      op.helmetStyle === 'celestial' ||
      op.helmetStyle === 'void_crown' ||
      op.helmetStyle === 'solaris_halo'
    ) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 8, 28), visorMat);
      halo.rotation.x = Math.PI / 2 - 0.18;
      halo.position.set(0, 1.04, 0);
      upper.add(halo);
    } else if (op.helmetStyle === 'phoenix' || op.helmetStyle === 'crown_prime') {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 6), visorMat);
      plume.position.set(0, 1.02, 0);
      upper.add(plume);
    }

    // Held weapon displaying the player's equipped PBR Weapon Skin
    const weaponPrimaryMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.5 });
    const weaponAccentMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.3, metalness: 0.7 });
    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0.24, 0.36, -0.34);
    upper.add(weaponGroup);

    const labelSprite = makeNameSprite(p.name, p.team);
    root.add(labelSprite);

    root.position.set(p.x, p.y, p.z);
    this.scene.add(root);

    const actor: RemoteActor = {
      id: p.id,
      team: p.team,
      name: p.name,
      operatorId: opId,
      skinId,
      weaponId: p.weapon,
      root,
      leftLeg,
      rightLeg,
      upper,
      weaponGroup,
      weaponPrimaryMat,
      weaponAccentMat,
      labelSprite,
      tx: p.x, ty: p.y, tz: p.z, tyaw: p.yaw, tpitch: p.pitch,
      x: p.x, y: p.y, z: p.z, yaw: p.yaw,
      alive: p.alive,
      crouching: p.crouching,
      sliding: p.sliding,
      hitFlash: 0,
    };

    this.applyActorSkinAndWeapon(actor, skinId, p.weapon);
    return actor;
  }

  public applyState(msg: {
    id: string; x: number; y: number; z: number; yaw: number; pitch: number;
    weapon?: string; operator?: string; skin?: string; crouching: boolean; sliding: boolean;
  }): void {
    const a = this.actors.get(msg.id);
    if (!a) return;
    a.tx = msg.x;
    a.ty = msg.y;
    a.tz = msg.z;
    a.tyaw = msg.yaw;
    a.tpitch = msg.pitch;
    a.crouching = msg.crouching;
    a.sliding = msg.sliding;

    const nextSkin = msg.skin ? safeSkin(msg.skin) : a.skinId;
    const nextWeapon = msg.weapon || a.weaponId;
    if (nextSkin !== a.skinId || nextWeapon !== a.weaponId) {
      this.applyActorSkinAndWeapon(a, nextSkin, nextWeapon);
    }
  }

  public remove(id: string): void {
    const a = this.actors.get(id);
    if (!a) return;
    this.scene.remove(a.root);
    a.weaponPrimaryMat.dispose();
    a.weaponAccentMat.dispose();
    (a.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
    a.labelSprite.material.dispose();
    this.actors.delete(id);
  }

  public clearAll(): void {
    for (const id of Array.from(this.actors.keys())) {
      this.remove(id);
    }
  }

  public raycastOpponents(
    localTeam: TeamId,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): RemoteHitResult | null {
    let best: RemoteHitResult | null = null;
    let bestD = maxDist;
    for (const a of this.actors.values()) {
      if (!a.alive || a.team === localTeam) continue;
      // Head crit sphere
      const hY = a.y + (a.crouching || a.sliding ? 1.05 : 1.6);
      const ht = raySphereIntersect(ox, oy, oz, dx, dy, dz, a.x, hY, a.z, 0.3, bestD);
      if (ht >= 0) {
        bestD = ht;
        best = {
          playerId: a.id, team: a.team, dist: ht, isCrit: true,
          hitX: ox + dx * ht, hitY: oy + dy * ht, hitZ: oz + dz * ht,
        };
        continue;
      }
      // Body sphere
      const bY = a.y + (a.crouching || a.sliding ? 0.65 : 0.95);
      const bt = raySphereIntersect(ox, oy, oz, dx, dy, dz, a.x, bY, a.z, 0.56, bestD);
      if (bt >= 0) {
        bestD = bt;
        best = {
          playerId: a.id, team: a.team, dist: bt, isCrit: false,
          hitX: ox + dx * bt, hitY: oy + dy * bt, hitZ: oz + dz * bt,
        };
      }
    }
    return best;
  }

  public update(dt: number, elapsed: number): void {
    for (const a of this.actors.values()) {
      if (!a.alive) continue;
      const moveD = Math.hypot(a.tx - a.x, a.tz - a.z);
      a.x = THREE.MathUtils.damp(a.x, a.tx, 14, dt);
      a.y = THREE.MathUtils.damp(a.y, a.ty, 14, dt);
      a.z = THREE.MathUtils.damp(a.z, a.tz, 14, dt);

      let dyaw = a.tyaw - a.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      a.yaw += dyaw * Math.min(1, dt * 14);

      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.yaw;
      a.upper.position.y = a.crouching || a.sliding ? 0.56 : 0.82;
      a.upper.rotation.x = THREE.MathUtils.clamp(a.tpitch * 0.45, -0.4, 0.4);

      const swing = moveD > 0.04 ? Math.sin(elapsed * 12) * 0.48 : 0;
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;
    }
  }

  public getActors(): RemoteActor[] {
    return Array.from(this.actors.values());
  }
}
