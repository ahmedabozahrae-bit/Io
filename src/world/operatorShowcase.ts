import * as THREE from 'three';
import {
  getArmSkinMaps,
  getBalaclavaMaps,
  getBootLeatherMaps,
  getChestPatchTexture,
  getHumanFaceTexture,
  getKhakiCargoMaps,
  getMolleCorduraMaps,
  getNavyShirtMaps,
  getSkinTextureBundle,
  getTacticalCharcoalGloveMaps,
} from '../core/skinTextures';
import { OperatorId, OPERATORS, WeaponFinishId, WEAPON_FINISHES, WeaponId } from '../core/types';

export interface SquadShowcaseMember {
  id: string;
  operator: OperatorId;
  weapon: WeaponId;
  skin: WeaponFinishId;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.78)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** Smooth rounded-corner beveled ExtrudeGeometry plate (replaces sharp box plates) */
function makeBeveledPlateGeo(width: number, height: number, depth: number, radius = 0.032): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh * 0.62);
  // Subtle SAPI upper-corner shooter's cut!
  s.lineTo(hw * 0.64, hh);
  s.lineTo(-hw * 0.64, hh);
  s.lineTo(-hw, hh * 0.62);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  g.center();
  return g;
}

/** Contoured athletic human torso LatheGeometry (ascending Y => outward normals) */
function makeTorsoGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.205, 0.0),
    new THREE.Vector2(0.214, 0.09),
    new THREE.Vector2(0.228, 0.2),
    new THREE.Vector2(0.248, 0.34),
    new THREE.Vector2(0.264, 0.45),
    new THREE.Vector2(0.252, 0.53),
    new THREE.Vector2(0.205, 0.585),
    new THREE.Vector2(0.115, 0.61),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** Organic cargo thigh with quadriceps swell and realistic trouser drape folds */
function makeThighGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.084, -0.44),
    new THREE.Vector2(0.092, -0.39), // gather ripple above knee pad
    new THREE.Vector2(0.09, -0.35),
    new THREE.Vector2(0.101, -0.26),
    new THREE.Vector2(0.114, -0.14),
    new THREE.Vector2(0.122, -0.05),
    new THREE.Vector2(0.118, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/** Organic cargo calf with gastrocnemius curve and ankle cloth folds above boot collar */
function makeCalfGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.072, -0.34),
    new THREE.Vector2(0.084, -0.3), // bunched blouse over boot collar
    new THREE.Vector2(0.079, -0.26),
    new THREE.Vector2(0.088, -0.19),
    new THREE.Vector2(0.098, -0.1),
    new THREE.Vector2(0.093, -0.03),
    new THREE.Vector2(0.088, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/** Natural muscular upper arm inside rolled navy shirt sleeve */
function makeUpperArmGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.064, -0.22),
    new THREE.Vector2(0.072, -0.18),
    new THREE.Vector2(0.078, -0.11), // bicep/tricep swell
    new THREE.Vector2(0.076, -0.04),
    new THREE.Vector2(0.072, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 22);
}

/** Bare muscular human forearm (tapers naturally from brachioradialis to wrist) */
function makeForearmGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.041, -0.24), // wrist
    new THREE.Vector2(0.044, -0.19),
    new THREE.Vector2(0.052, -0.11),
    new THREE.Vector2(0.06, -0.045), // brachioradialis bulge
    new THREE.Vector2(0.058, 0.0),
  ];
  return new THREE.LatheGeometry(pts, 22);
}

/** Realistic contoured 5-finger matte-charcoal tactical gloved hand (no blocky boxes!) */
function buildSculptedGlovedHand(
  side: number,
  gloveMat: THREE.MeshStandardMaterial,
  knuckleMat: THREE.MeshStandardMaterial,
  strapMat: THREE.MeshStandardMaterial
): THREE.Group {
  const hand = new THREE.Group();
  // Wrist cuff & Velcro strap
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.048, 18), strapMat);
  cuff.position.y = -0.012;
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.0455, 0.0055, 8, 18), knuckleMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.y = -0.005;
  hand.add(cuff, strap);

  // Rounded anatomical palm & thumb thenar pad
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 14), gloveMat);
  palm.scale.set(0.95, 1.12, 0.56);
  palm.position.set(0, -0.062, 0.002);
  hand.add(palm);

  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), gloveMat);
  thenar.scale.set(0.95, 1.25, 0.85);
  thenar.position.set(side * -0.032, -0.052, 0.018);
  hand.add(thenar);

  // Molded matte-rubber 4-knuckle bumper guard across back of hand
  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.052, 6, 12), knuckleMat);
  guard.rotation.z = Math.PI / 2;
  guard.scale.set(0.76, 1.0, 1.12);
  guard.position.set(0, -0.088, 0.024);
  hand.add(guard);

  // 4 individually posed curled fingers (proximal + distal phalanx + rounded fingertips)
  const fSpecs: [number, number, number][] = [
    [-0.026, 0.038, 0.0092],
    [-0.009, 0.043, 0.0096],
    [0.009, 0.04, 0.009],
    [0.026, 0.032, 0.0078],
  ];
  for (const [fx, flen, frad] of fSpecs) {
    const f = new THREE.Group();
    f.position.set(fx, -0.104, 0.008);
    f.rotation.x = -0.68; // natural tactical grip curl
    const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(frad, flen, 5, 10), gloveMat);
    p1.position.y = -flen * 0.55;
    const p2Pivot = new THREE.Group();
    p2Pivot.position.y = -flen * 1.05;
    p2Pivot.rotation.x = -0.78;
    const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(frad * 0.88, flen * 0.72, 5, 10), gloveMat);
    p2.position.y = -flen * 0.38;
    p2Pivot.add(p2);
    f.add(p1, p2Pivot);
    hand.add(f);
  }

  // Opposable thumb
  const thumb = new THREE.Group();
  thumb.position.set(side * -0.04, -0.064, 0.02);
  thumb.rotation.set(-0.48, side * 0.45, side * -0.45);
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 5, 10), gloveMat);
  t1.position.y = -0.02;
  const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.024, 5, 10), gloveMat);
  t2.position.set(0, -0.046, 0.008);
  t2.rotation.x = -0.42;
  thumb.add(t1, t2);
  hand.add(thumb);

  return hand;
}

/**
 * Grounded, anatomically sculpted special-forces 3D operator matching the
 * realistic FID tactical concept art (olive FAST helmet, Peltor headset,
 * detailed human eyes/brow, slate ribbed balaclava, dark neck gaiter,
 * dark-navy rolled-sleeve shirt, textured bare muscular forearms, full-finger
 * matte-charcoal armored tactical gloves, beveled MOLLE plate carrier with
 * bold yellow FID chest patch, khaki cargo trousers, knee pads, drop-leg
 * holster & contoured laced combat boots).
 */
export class OperatorShowcase {
  public root = new THREE.Group();
  private hero = new THREE.Group();
  private upperBody = new THREE.Group();
  private headGroup = new THREE.Group();
  private weaponGroup = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftArm = new THREE.Group();
  private helmetExtra = new THREE.Group();
  private ringMesh: THREE.Mesh;
  private innerRing: THREE.Mesh;

  // Photorealistic PBR materials
  private shirtMat: THREE.MeshPhysicalMaterial;
  private pantsMat: THREE.MeshStandardMaterial;
  private vestMat: THREE.MeshPhysicalMaterial;
  private helmetMat: THREE.MeshPhysicalMaterial;
  private gaiterMat: THREE.MeshStandardMaterial;
  private maskMat: THREE.MeshStandardMaterial;
  private skinMat: THREE.MeshPhysicalMaterial;
  private faceMat: THREE.MeshPhysicalMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private knuckleMat: THREE.MeshStandardMaterial;
  private bootMat: THREE.MeshStandardMaterial;
  private strapMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private visorMat: THREE.MeshPhysicalMaterial;
  private glassVisorMat: THREE.MeshPhysicalMaterial;
  private patchMat: THREE.MeshStandardMaterial;
  private patchBackMat: THREE.MeshStandardMaterial;
  private gearDarkMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshStandardMaterial;
  private chemMat: THREE.MeshBasicMaterial;

  private weapPrimaryMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.56 });
  private weapSecondaryMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.44, metalness: 0.62 });
  private weapAccentMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.28, metalness: 0.78 });
  private weapSteelMat = new THREE.MeshStandardMaterial({ color: 0x8d97a2, roughness: 0.24, metalness: 0.92 });

  private keyLight?: THREE.PointLight;
  private fillLight?: THREE.PointLight;
  private rimLight?: THREE.PointLight;
  private currentOp: OperatorId = 'vex';
  private currentWeapon: WeaponId = 'vx9';
  private currentSkin: WeaponFinishId = 'standard';
  private shadowTex: THREE.CanvasTexture;
  private mythicGoggleMesh: THREE.Mesh;
  private nvgTubesGroup: THREE.Group;
  private sceneRef: THREE.Scene;
  private isSquadMate: boolean;
  private userYawOffset = 0;
  private targetYawOffset = 0;
  private shopFocus: 'lobby' | 'operator' | 'skin' = 'lobby';
  private squadGroup = new THREE.Group();
  private squadRigs: OperatorShowcase[] = [];
  private squadSig = '';
  private squadCount = 0;
  private basePosX = 0;

  constructor(scene: THREE.Scene, isSquadMate = false) {
    this.sceneRef = scene;
    this.isSquadMate = isSquadMate;
    const navyMaps = getNavyShirtMaps();
    const corduraMaps = getMolleCorduraMaps();
    const khakiMaps = getKhakiCargoMaps();
    const bootMaps = getBootLeatherMaps();
    const gloveMaps = getTacticalCharcoalGloveMaps();
    const armSkinMaps = getArmSkinMaps();
    const maskMaps = getBalaclavaMaps();

    this.shirtMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: navyMaps.map,
      bumpMap: navyMaps.bumpMap,
      bumpScale: 0.018,
      roughnessMap: navyMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0x526587),
    });
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: khakiMaps.map,
      bumpMap: khakiMaps.bumpMap,
      bumpScale: 0.02,
      roughnessMap: khakiMaps.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.vestMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: corduraMaps.map,
      bumpMap: corduraMaps.bumpMap,
      bumpScale: 0.022,
      roughnessMap: corduraMaps.roughnessMap,
      roughness: 0.84,
      metalness: 0.08,
      sheen: 0.22,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color(0x7c8462),
    });
    this.helmetMat = new THREE.MeshPhysicalMaterial({
      color: 0x565d44,
      bumpMap: gloveMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.52,
      metalness: 0.16,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
    });
    this.gaiterMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f26,
      bumpMap: maskMaps.bumpMap,
      bumpScale: 0.018,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.maskMat = new THREE.MeshStandardMaterial({
      map: maskMaps.map,
      bumpMap: maskMaps.bumpMap,
      bumpScale: 0.018,
      color: 0xd0d5da,
      roughness: 0.94,
      metalness: 0.02,
    });
    // Photorealistic bare human forearm skin matching first-person arms identically!
    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: armSkinMaps.map,
      bumpMap: armSkinMaps.bumpMap,
      bumpScale: 0.011,
      roughnessMap: armSkinMaps.roughnessMap,
      roughness: 0.58,
      metalness: 0.02,
      sheen: 0.36,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffd2b5),
      emissive: 0x260a04,
      emissiveIntensity: 0.06,
    });
    this.faceMat = new THREE.MeshPhysicalMaterial({
      map: getHumanFaceTexture(),
      bumpMap: armSkinMaps.bumpMap,
      bumpScale: 0.004,
      roughness: 0.62,
      metalness: 0.02,
      sheen: 0.3,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xffd5b8),
    });
    this.gloveMat = new THREE.MeshStandardMaterial({
      color: 0x262a2f,
      map: gloveMaps.map,
      bumpMap: gloveMaps.bumpMap,
      bumpScale: 0.014,
      roughnessMap: gloveMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.knuckleMat = new THREE.MeshStandardMaterial({
      color: 0x2c3138,
      roughness: 0.54,
      metalness: 0.22,
    });
    this.bootMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bootMaps.map,
      bumpMap: bootMaps.bumpMap,
      bumpScale: 0.014,
      roughnessMap: bootMaps.roughnessMap,
      roughness: 0.62,
      metalness: 0.14,
    });
    this.strapMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.78, metalness: 0.12 });
    this.gearDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.54, metalness: 0.32 });
    this.steelMat = new THREE.MeshStandardMaterial({ color: 0x8b95a0, roughness: 0.26, metalness: 0.9 });
    this.accentMat = new THREE.MeshStandardMaterial({ color: 0xf4b400, roughness: 0.34, metalness: 0.5 });
    this.visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.08,
      metalness: 0.9,
      clearcoat: 1.0,
    });
    this.glassVisorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1f2937,
      roughness: 0.08,
      metalness: 0.16,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
    });
    this.patchMat = new THREE.MeshStandardMaterial({
      map: getChestPatchTexture('FID', '#ffca28', '#15181c'),
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.patchBackMat = new THREE.MeshStandardMaterial({
      map: getChestPatchTexture('ASHFALL', '#ffca28', '#15181c'),
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.chemMat = new THREE.MeshBasicMaterial({ color: 0x39ff14 });

    this.root.position.set(isSquadMate ? 0 : 0, 0, isSquadMate ? 0 : 14);
    scene.add(this.root);

    if (!isSquadMate) {
      scene.add(this.squadGroup);
    }

    // Grounded tactical turntable pedestal (hero only; squadmates share the floor cleanly!)
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(isSquadMate ? 0.56 : 1.72, isSquadMate ? 0.64 : 1.92, isSquadMate ? 0.06 : 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.44, metalness: 0.68 })
    );
    pad.position.y = isSquadMate ? 0.03 : 0.07;
    pad.receiveShadow = true;
    pad.visible = !isSquadMate;
    this.root.add(pad);

    const ringGeo = new THREE.RingGeometry(1.52, 1.63, 64);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xf4b400, transparent: true, opacity: 0.82 })
    );
    this.ringMesh.position.y = 0.15;
    this.ringMesh.visible = !isSquadMate;
    this.root.add(this.ringMesh);

    const innerGeo = new THREE.RingGeometry(0.95, 0.985, 48);
    innerGeo.rotateX(-Math.PI / 2);
    this.innerRing = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({ color: 0xeef4f8, transparent: true, opacity: 0.25 })
    );
    this.innerRing.position.y = 0.152;
    this.innerRing.visible = !isSquadMate;
    this.root.add(this.innerRing);

    this.shadowTex = makeContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(isSquadMate ? 1.25 : 1.88, isSquadMate ? 1.25 : 1.88),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = isSquadMate ? 0.015 : 0.153;
    this.root.add(shadowPlane);

    // Natural warm/cool 3-point studio lighting rig for lifelike human skin shading (hero only)
    if (!isSquadMate) {
      this.keyLight = new THREE.PointLight(0xffe9ce, 30, 16);
      this.keyLight.position.set(2.3, 3.0, 3.7);
      this.root.add(this.keyLight);
      this.fillLight = new THREE.PointLight(0xc8dcf4, 16, 13);
      this.fillLight.position.set(-2.7, 2.0, 2.8);
      this.root.add(this.fillLight);
      this.rimLight = new THREE.PointLight(0xffe0b2, 16, 13);
      this.rimLight.position.set(-1.5, 2.8, -2.3);
      this.root.add(this.rimLight);
    }

    this.hero.position.set(0, isSquadMate ? 0.0 : 0.14, 0);
    this.root.add(this.hero);

    // === 1. ANATOMICAL LEGS (Sculpted cargo trousers, pockets, drop-leg holster, curved knee pads, contoured combat boots) ===
    const thighGeo = makeThighGeo();
    const calfGeo = makeCalfGeo();
    const buildLeg = (side: number) => {
      const lg = new THREE.Group();
      lg.position.set(side * 0.185, 0.91, side < 0 ? 0.045 : -0.035);
      lg.rotation.y = side * -0.12;

      const thigh = new THREE.Mesh(thighGeo, this.pantsMat);
      thigh.castShadow = true;
      lg.add(thigh);

      // Rounded bellowed cargo pocket with stitched flap
      const pocket = new THREE.Mesh(makeBeveledPlateGeo(0.042, 0.18, 0.138, 0.015), this.pantsMat);
      pocket.position.set(side * 0.106, -0.24, 0.012);
      const pFlap = new THREE.Mesh(makeBeveledPlateGeo(0.048, 0.038, 0.145, 0.012), this.pantsMat);
      pFlap.position.set(side * 0.109, -0.16, 0.012);
      lg.add(pocket, pFlap);

      // Drop-leg Kydex sidearm holster on RIGHT leg (side < 0) hugging thigh contour
      if (side < 0) {
        const shroud = new THREE.Mesh(makeBeveledPlateGeo(0.028, 0.22, 0.145, 0.024), this.gearDarkMat);
        shroud.position.set(side * 0.122, -0.21, 0.018);
        const hShell = new THREE.Mesh(makeBeveledPlateGeo(0.062, 0.17, 0.102, 0.018), this.gearDarkMat);
        hShell.position.set(side * 0.145, -0.22, 0.025);
        const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.056), this.steelMat);
        pSlide.position.set(side * 0.145, -0.115, 0.044);
        const pGrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.065, 5, 10), this.gearDarkMat);
        pGrip.position.set(side * 0.145, -0.1, -0.012);
        pGrip.rotation.x = -0.34;
        lg.add(shroud, hShell, pSlide, pGrip);
        for (const sy of [-0.15, -0.28]) {
          const st = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.011, 8, 24), this.strapMat);
          st.rotation.x = Math.PI / 2;
          st.position.y = sy;
          const bk = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.016), this.steelMat);
          bk.position.set(0, sy, 0.116);
          lg.add(st, bk);
        }
        const drop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.19, 0.014), this.strapMat);
        drop.position.set(side * 0.118, -0.06, 0.018);
        lg.add(drop);
      }

      // Contoured knee pad shell with elastic strap rings
      const kpBase = new THREE.Mesh(new THREE.SphereGeometry(0.096, 20, 16), this.gearDarkMat);
      kpBase.scale.set(0.95, 1.06, 0.56);
      kpBase.position.set(0, -0.44, 0.082);
      const kpShell = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), this.vestMat);
      kpShell.scale.set(0.96, 1.02, 0.62);
      kpShell.position.set(0, -0.44, 0.106);
      for (const ky of [-0.402, -0.478]) {
        const kStrap = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.0085, 8, 22), this.strapMat);
        kStrap.rotation.x = Math.PI / 2;
        kStrap.position.y = ky;
        lg.add(kStrap);
      }
      lg.add(kpBase, kpShell);

      // Sculpted cargo calf
      const calf = new THREE.Mesh(calfGeo, this.pantsMat);
      calf.position.y = -0.44;
      calf.castShadow = true;
      lg.add(calf);

      // Realistic contoured leather combat boot (padded collar + sculpted vamp + rounded toe + deep tread!)
      const bootCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.12, 20), this.bootMat);
      bootCollar.position.set(0, -0.77, 0.0);
      const anklePad = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 10, 22), this.strapMat);
      anklePad.rotation.x = Math.PI / 2;
      anklePad.position.set(0, -0.72, 0.0);
      const bootVamp = new THREE.Mesh(new THREE.SphereGeometry(0.086, 20, 16), this.bootMat);
      bootVamp.scale.set(0.96, 0.72, 1.68);
      bootVamp.position.set(0, -0.842, 0.068);
      bootVamp.castShadow = true;
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 18, 14), this.gearDarkMat);
      toeCap.scale.set(1.02, 0.6, 1.05);
      toeCap.position.set(0, -0.855, 0.16);
      const heelCup = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.088, 18), this.gearDarkMat);
      heelCup.position.set(0, -0.846, -0.025);
      const sole = new THREE.Mesh(makeBeveledPlateGeo(0.155, 0.032, 0.285, 0.055), this.gearDarkMat);
      sole.position.set(0, -0.892, 0.065);
      // Instanced deep rubber tread lugs
      const lugs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.162, 0.015, 0.024), this.gearDarkMat, 7);
      const ld = new THREE.Object3D();
      for (let li = 0; li < 7; li++) {
        ld.position.set(0, -0.908, -0.058 + li * 0.042);
        ld.updateMatrix();
        lugs.setMatrixAt(li, ld.matrix);
      }
      lugs.instanceMatrix.needsUpdate = true;
      // Instanced cross-lacing bars
      const laces = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.068, 8), this.strapMat, 6);
      for (let lc = 0; lc < 6; lc++) {
        ld.position.set(0, -0.735 - lc * 0.018, 0.082 + lc * 0.013);
        ld.rotation.set(0, 0, Math.PI / 2);
        ld.updateMatrix();
        laces.setMatrixAt(lc, ld.matrix);
      }
      laces.instanceMatrix.needsUpdate = true;
      lg.add(bootCollar, anklePad, bootVamp, toeCap, heelCup, sole, lugs, laces);
      return lg;
    };
    this.hero.add(buildLeg(-1), buildLeg(1));

    // Rounded anatomical pelvis / hips bridge
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 18), this.pantsMat);
    pelvis.scale.set(1.06, 0.48, 0.68);
    pelvis.position.y = 0.89;
    this.hero.add(pelvis);

    // === 2. HEAVY COBRA-BUCKLE DUTY BELT & POUCHES ===
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.248, 0.072, 28), this.gearDarkMat);
    belt.scale.set(1.07, 1, 0.69);
    belt.position.y = 0.96;
    this.hero.add(belt);
    const buckle = new THREE.Mesh(makeBeveledPlateGeo(0.066, 0.052, 0.022, 0.01), this.steelMat);
    buckle.position.set(0, 0.96, 0.175);
    this.hero.add(buckle);
    for (const sx of [-0.19, 0.19]) {
      const bp = new THREE.Mesh(makeBeveledPlateGeo(0.078, 0.095, 0.055, 0.014), this.vestMat);
      bp.position.set(sx, 0.955, 0.15);
      const frag = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.052, 6, 12), this.gearDarkMat);
      frag.position.set(sx * 1.12, 0.955, -0.125);
      this.hero.add(bp, frag);
    }

    // === 3. SCULPTED UPPER BODY (Athletic torso, sloped trapezius, beveled SAPI plate carrier, FID patch, radio + coiled cord) ===
    this.upperBody.position.set(0, 0.99, 0);
    this.hero.add(this.upperBody);

    const torso = new THREE.Mesh(makeTorsoGeo(), this.shirtMat);
    torso.scale.set(1.12, 1, 0.64);
    torso.castShadow = true;
    this.upperBody.add(torso);

    // Natural muscular trapezius slope joining shoulders seamlessly to neck
    const traps = new THREE.Mesh(new THREE.SphereGeometry(0.23, 24, 16), this.shirtMat);
    traps.scale.set(1.22, 0.36, 0.68);
    traps.position.y = 0.56;
    this.upperBody.add(traps);

    // Rounded anatomical shoulder deltoids
    for (const sx of [-1, 1]) {
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 16), this.shirtMat);
      delt.scale.set(1.04, 0.94, 0.94);
      delt.position.set(sx * 0.295, 0.495, -0.005);
      delt.castShadow = true;
      this.upperBody.add(delt);
    }

    // Sculpted beveled SAPI plate carrier bags & contoured side cummerbund
    const cummer = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.232, 0.26, 26), this.vestMat);
    cummer.scale.set(1.06, 1, 0.72);
    cummer.position.y = 0.29;
    this.upperBody.add(cummer);

    const frontPlate = new THREE.Mesh(makeBeveledPlateGeo(0.365, 0.37, 0.052, 0.036), this.vestMat);
    frontPlate.position.set(0, 0.365, 0.168);
    frontPlate.rotation.x = -0.055;
    frontPlate.castShadow = true;
    const backPlate = new THREE.Mesh(makeBeveledPlateGeo(0.365, 0.39, 0.048, 0.036), this.vestMat);
    backPlate.position.set(0, 0.37, -0.172);
    backPlate.rotation.x = 0.03;
    this.upperBody.add(frontPlate, backPlate);

    // Contoured padded shoulder straps hugging trapezius
    for (const sx of [-0.14, 0.14]) {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.515, 0.155),
        new THREE.Vector3(sx, 0.595, 0.04),
        new THREE.Vector3(sx, 0.585, -0.07),
        new THREE.Vector3(sx, 0.51, -0.16),
      ]);
      const strapMesh = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 18, 0.038, 10, false), this.vestMat);
      strapMesh.scale.set(1.12, 0.55, 1.0);
      const qClip = new THREE.Mesh(makeBeveledPlateGeo(0.052, 0.034, 0.032, 0.008), this.gearDarkMat);
      qClip.position.set(sx, 0.53, 0.148);
      this.upperBody.add(strapMesh, qClip);
    }

    // Light stone-grey upper chest yoke matching Archie/FID concept contrast!
    const yoke = new THREE.Mesh(
      makeBeveledPlateGeo(0.34, 0.14, 0.016, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xa4a9ae, roughness: 0.9, metalness: 0.02 })
    );
    yoke.position.set(0, 0.435, 0.194);
    yoke.rotation.x = -0.055;
    this.upperBody.add(yoke);

    // BOLD STITCHED VELCRO CHEST UNIT PATCH ("FID" in yellow on dark backing!)
    const patchFront = new THREE.Mesh(new THREE.PlaneGeometry(0.245, 0.114), this.patchMat);
    patchFront.position.set(0, 0.438, 0.214);
    patchFront.rotation.x = -0.055;
    const patchBack = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.105), this.patchBackMat);
    patchBack.position.set(0, 0.45, -0.208);
    patchBack.rotation.y = Math.PI;
    this.upperBody.add(patchFront, patchBack);

    // Dense instanced MOLLE webbing loops
    const molleGeo = new THREE.BoxGeometry(0.036, 0.013, 0.012);
    const molleMesh = new THREE.InstancedMesh(molleGeo, this.strapMat, 70);
    const md = new THREE.Object3D();
    let mi = 0;
    for (let row = 0; row < 5; row++) {
      const my = 0.205 + row * 0.044;
      for (let col = 0; col < 7; col++) {
        const mx = -0.144 + col * 0.048;
        md.position.set(mx, my, 0.206);
        md.rotation.set(0, 0, 0);
        md.updateMatrix();
        molleMesh.setMatrixAt(mi++, md.matrix);
        md.position.set(mx, my, -0.206);
        md.updateMatrix();
        molleMesh.setMatrixAt(mi++, md.matrix);
      }
    }
    molleMesh.instanceMatrix.needsUpdate = true;
    this.upperBody.add(molleMesh);

    // 3 beveled rifle mag pouches + elastic retention loops
    for (let i = -1; i <= 1; i++) {
      const mx = i * 0.106;
      const pouch = new THREE.Mesh(makeBeveledPlateGeo(0.078, 0.145, 0.046, 0.014), this.vestMat);
      pouch.position.set(mx, 0.245, 0.218);
      const flap = new THREE.Mesh(makeBeveledPlateGeo(0.082, 0.034, 0.052, 0.01), this.strapMat);
      flap.position.set(mx, 0.305, 0.222);
      const pull = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0035, 6, 12), this.gearDarkMat);
      pull.position.set(mx, 0.332, 0.228);
      this.upperBody.add(pouch, flap, pull);
    }

    // Tactical chest radio + antenna + curved PTT cable + shoulder PTT mic + chemlight
    const radio = new THREE.Mesh(makeBeveledPlateGeo(0.056, 0.118, 0.04, 0.012), this.gearDarkMat);
    radio.position.set(0.184, 0.285, 0.21);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0085, 0.25, 10), this.gearDarkMat);
    antenna.position.set(0.184, 0.445, 0.21);
    const ptt = new THREE.Mesh(makeBeveledPlateGeo(0.042, 0.056, 0.026, 0.008), this.gearDarkMat);
    ptt.position.set(-0.15, 0.495, 0.194);
    const pttLed = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), this.visorMat);
    pttLed.position.set(-0.15, 0.515, 0.212);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.145, 0.525, 0.18),
      new THREE.Vector3(-0.165, 0.56, 0.12),
      new THREE.Vector3(-0.145, 0.62, 0.03),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 12, 0.0045, 8, false), this.gearDarkMat);
    const chem = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.095, 6, 8), this.chemMat);
    chem.position.set(0.175, 0.465, 0.198);
    chem.rotation.z = -0.15;
    this.upperBody.add(radio, antenna, ptt, pttLed, cord, chem);

    // Compact tactical assault pack on back
    const pack = new THREE.Mesh(makeBeveledPlateGeo(0.3, 0.34, 0.125, 0.032), this.vestMat);
    pack.position.set(0, 0.34, -0.268);
    const packFin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.011, 0.03), this.steelMat, 6);
    for (let fi = 0; fi < 6; fi++) {
      md.position.set(0, 0.23 + fi * 0.034, -0.34);
      md.updateMatrix();
      packFin.setMatrixAt(fi, md.matrix);
    }
    packFin.instanceMatrix.needsUpdate = true;
    const whip1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.009, 0.4, 8), this.steelMat);
    whip1.position.set(-0.115, 0.66, -0.268);
    const whip2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0075, 0.27, 8), this.steelMat);
    whip2.position.set(0.115, 0.59, -0.268);
    this.upperBody.add(pack, packFin, whip1, whip2);

    // === 4. REALISTIC HUMAN HEAD, SCULPTED BALACLAVA, NECK GAITER, FAST HELMET & PELTOR COMMS ===
    this.headGroup.position.set(0, 0.625, 0);
    this.upperBody.add(this.headGroup);

    // Bunched dark navy-charcoal neck gaiter / collar wrapping smoothly into trapezius
    const gaiterPts = [
      new THREE.Vector2(0.132, -0.025),
      new THREE.Vector2(0.114, 0.02),
      new THREE.Vector2(0.104, 0.055),
      new THREE.Vector2(0.108, 0.095),
      new THREE.Vector2(0.102, 0.118),
    ];
    const neckGaiter = new THREE.Mesh(new THREE.LatheGeometry(gaiterPts, 28), this.gaiterMat);
    const gaiterFold = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.022, 10, 24), this.gaiterMat);
    gaiterFold.rotation.x = Math.PI / 2;
    gaiterFold.position.y = 0.068;
    this.headGroup.add(neckGaiter, gaiterFold);

    // Realistic oval human skull/face facing +Z
    const humanHead = new THREE.Mesh(new THREE.SphereGeometry(0.122, 36, 28), this.faceMat);
    humanHead.scale.set(0.92, 1.07, 0.99);
    humanHead.position.y = 0.184;
    humanHead.rotation.y = -Math.PI / 2;
    this.headGroup.add(humanHead);

    // Sculpted subtle brow ridge above eyes for authentic facial shadow depth
    const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.095, 6, 12), this.skinMat);
    browRidge.rotation.z = Math.PI / 2;
    browRidge.scale.set(0.7, 1, 0.65);
    browRidge.position.set(0, 0.222, 0.104);
    this.headGroup.add(browRidge);

    // Contoured ribbed grey-slate lower-face balaclava wrapping nose bridge, cheeks & chin
    const maskPts = [
      new THREE.Vector2(0.094, 0.088),
      new THREE.Vector2(0.108, 0.122),
      new THREE.Vector2(0.113, 0.16),
      new THREE.Vector2(0.106, 0.182),
    ];
    const lowerMask = new THREE.Mesh(new THREE.LatheGeometry(maskPts, 28), this.maskMat);
    lowerMask.scale.set(0.97, 1, 1.08);
    lowerMask.position.set(0, 0.0, 0.015);
    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.032, 6, 12), this.maskMat);
    noseBridge.scale.set(0.92, 1.0, 1.15);
    noseBridge.position.set(0, 0.175, 0.118);
    noseBridge.rotation.x = -0.32;
    this.headGroup.add(lowerMask, noseBridge);

    // Subtle smoked ballistic eye-pro shooting glasses (mythic goggles swap when equipped)
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.04, 0.048), this.glassVisorMat);
    glasses.position.set(0, 0.206, 0.108);
    this.headGroup.add(glasses);

    this.mythicGoggleMesh = new THREE.Mesh(makeBeveledPlateGeo(0.208, 0.056, 0.056, 0.018), this.visorMat);
    this.mythicGoggleMesh.position.set(0, 0.206, 0.114);
    this.mythicGoggleMesh.visible = false;
    this.headGroup.add(this.mythicGoggleMesh);

    // High-cut FAST ballistic helmet shell + edge trim + ARC rails + 3-hole NVG shroud
    const helmetDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.helmetMat
    );
    helmetDome.scale.set(0.98, 0.96, 1.09);
    helmetDome.position.set(0, 0.222, -0.008);
    helmetDome.castShadow = true;
    const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.012, 10, 32), this.strapMat);
    helmetRim.rotation.x = Math.PI / 2 - 0.1;
    helmetRim.scale.set(0.97, 1.09, 1);
    helmetRim.position.set(0, 0.218, -0.008);
    const nvgMount = new THREE.Mesh(makeBeveledPlateGeo(0.062, 0.066, 0.022, 0.012), this.gearDarkMat);
    nvgMount.position.set(0, 0.285, 0.152);
    nvgMount.rotation.x = -0.32;
    const nvgInner = new THREE.Mesh(makeBeveledPlateGeo(0.04, 0.044, 0.024, 0.008), this.accentMat);
    nvgInner.position.set(0, 0.285, 0.156);
    nvgInner.rotation.x = -0.32;
    for (const sx of [-1, 1]) {
      const arcRail = new THREE.Mesh(makeBeveledPlateGeo(0.016, 0.026, 0.155, 0.006), this.gearDarkMat);
      arcRail.position.set(sx * 0.152, 0.238, 0.008);
      this.headGroup.add(arcRail);
      // Helmet chinstrap webbing hugging cheek jaw
      const cStrap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.135, 0.016), this.strapMat);
      cStrap.position.set(sx * 0.106, 0.156, 0.032);
      cStrap.rotation.z = sx * 0.22;
      this.headGroup.add(cStrap);
    }
    const counterweight = new THREE.Mesh(makeBeveledPlateGeo(0.132, 0.054, 0.044, 0.014), this.gearDarkMat);
    counterweight.position.set(0, 0.244, -0.172);
    const strobe = new THREE.Mesh(makeBeveledPlateGeo(0.042, 0.018, 0.038, 0.008), this.visorMat);
    strobe.position.set(0, 0.372, -0.01);

    this.nvgTubesGroup = new THREE.Group();
    for (const nx of [-0.042, 0.042]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.078, 14), this.gearDarkMat);
      tube.rotation.x = Math.PI / 2 - 0.35;
      tube.position.set(nx, 0.33, 0.175);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), this.visorMat);
      lens.position.set(nx, 0.345, 0.214);
      lens.rotation.x = -0.35;
      this.nvgTubesGroup.add(tube, lens);
    }
    this.headGroup.add(helmetDome, helmetRim, nvgMount, nvgInner, counterweight, strobe, this.nvgTubesGroup, this.helmetExtra);

    // Peltor ComTac comms headset + curved TubeGeometry mic boom
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.044, 22), this.gearDarkMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.142, 0.19, -0.004);
      const cupTrim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 22), this.strapMat);
      cupTrim.rotation.y = Math.PI / 2;
      cupTrim.position.set(sx * 0.165, 0.19, -0.004);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.08, 8), this.steelMat);
      wire.position.set(sx * 0.154, 0.234, -0.004);
      this.headGroup.add(cup, cupTrim, wire);
    }
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.155, 0.168, 0.008),
      new THREE.Vector3(-0.125, 0.138, 0.08),
      new THREE.Vector3(-0.042, 0.134, 0.132),
    ]);
    const micBoom = new THREE.Mesh(new THREE.TubeGeometry(boomCurve, 12, 0.0048, 8, false), this.gearDarkMat);
    const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), this.gearDarkMat);
    micTip.position.set(-0.036, 0.134, 0.135);
    this.headGroup.add(micBoom, micTip);

    // === 5. ROLLED-SLEEVE DARK NAVY ARMS + TEXTURED BARE MUSCULAR FOREARMS + SCULPTED 5-FINGER GLOVED HANDS ===
    const upperArmGeo = makeUpperArmGeo();
    const forearmGeo = makeForearmGeo();

    // Right arm (pistol grip)
    this.rightArm.position.set(-0.312, 0.485, 0.035);
    this.rightArm.rotation.set(-0.82, 0.2, 0.16);
    const rSleeve = new THREE.Mesh(upperArmGeo, this.shirtMat);
    rSleeve.castShadow = true;
    const rCuff1 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 22), this.shirtMat);
    rCuff1.rotation.x = Math.PI / 2;
    rCuff1.position.y = -0.205;
    const rCuff2 = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.012, 10, 22), this.shirtMat);
    rCuff2.rotation.x = Math.PI / 2;
    rCuff2.position.y = -0.228;
    const rForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    rForearm.position.y = -0.22;
    rForearm.castShadow = true;
    const rHand = buildSculptedGlovedHand(1, this.gloveMat, this.knuckleMat, this.strapMat);
    rHand.position.y = -0.46;
    this.rightArm.add(rSleeve, rCuff1, rCuff2, rForearm, rHand);
    this.upperBody.add(this.rightArm);

    // Left arm (handguard + chronograph wrist watch seated flush on bare wrist skin)
    this.leftArm.position.set(0.312, 0.485, 0.035);
    this.leftArm.rotation.set(-1.02, -0.56, -0.2);
    const lSleeve = new THREE.Mesh(upperArmGeo, this.shirtMat);
    lSleeve.castShadow = true;
    const lCuff1 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 22), this.shirtMat);
    lCuff1.rotation.x = Math.PI / 2;
    lCuff1.position.y = -0.205;
    const lCuff2 = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.012, 10, 22), this.shirtMat);
    lCuff2.rotation.x = Math.PI / 2;
    lCuff2.position.y = -0.228;
    const lForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    lForearm.position.y = -0.22;
    lForearm.castShadow = true;
    const lWatch = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 8, 20), this.gearDarkMat);
    lWatch.rotation.x = Math.PI / 2;
    lWatch.position.y = -0.43;
    const lWatchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.009, 16), this.visorMat);
    lWatchDial.position.set(0, -0.43, 0.048);
    lWatchDial.rotation.x = Math.PI / 2;
    const lHand = buildSculptedGlovedHand(-1, this.gloveMat, this.knuckleMat, this.strapMat);
    lHand.position.y = -0.47;
    this.leftArm.add(lSleeve, lCuff1, lCuff2, lForearm, lWatch, lWatchDial, lHand);
    this.upperBody.add(this.leftArm);

    // Weapon mount angled cleanly across chest
    this.weaponGroup.position.set(-0.07, 0.26, 0.34);
    this.weaponGroup.rotation.set(0.08, -0.78, 0.08);
    this.upperBody.add(this.weaponGroup);

    this.applyLoadout('vex', 'vx9', 'standard');
  }

  public applyLoadout(opId: OperatorId, weaponId: WeaponId, skinId: WeaponFinishId): void {
    this.currentOp = opId;
    this.currentWeapon = weaponId;
    this.currentSkin = skinId;

    const op = OPERATORS[opId] || OPERATORS.vex;
    const isMythic = op.tier === 'mythic';
    const isCommon = op.id === 'vex';

    // Default VEX faithfully matches the realistic Archie (Faction: FID) operator!
    if (isCommon) {
      this.shirtMat.color.setHex(0xffffff); // pure navy fabric map color
      this.pantsMat.color.setHex(0xffffff); // pure stone-khaki ripstop map color
      this.vestMat.color.setHex(0xffffff);  // pure olive-drab Cordura map color
      this.helmetMat.color.setHex(0x565d44);
      this.accentMat.color.setHex(0xf4b400);
      this.visorMat.color.setHex(0x22d3ee);
      this.visorMat.emissive.setHex(0x22d3ee);
      this.visorMat.emissiveIntensity = 0.72;
      this.mythicGoggleMesh.visible = false;
      this.nvgTubesGroup.visible = false;
      if (this.rimLight) this.rimLight.color.setHex(0xffe0b2);
      (this.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(0xf4b400);
      this.patchMat.map = getChestPatchTexture('FID', '#ffca28', '#15181c');
      this.patchBackMat.map = getChestPatchTexture('ASHFALL', '#ffca28', '#15181c');
      this.patchMat.needsUpdate = true;
      this.patchBackMat.needsUpdate = true;
    } else {
      const shirtC = new THREE.Color(op.suitColor).offsetHSL(0, 0, 0.08);
      const pantsC = new THREE.Color(op.suitColor).lerp(new THREE.Color(0xb8b2a6), op.tier === 'mythic' ? 0.28 : 0.52);
      const vestC = new THREE.Color(op.armourColor).offsetHSL(0, 0, 0.12);
      this.shirtMat.color.copy(shirtC);
      this.pantsMat.color.copy(pantsC);
      this.vestMat.color.copy(vestC);
      this.helmetMat.color.copy(new THREE.Color(op.armourColor).offsetHSL(0, 0, 0.06));
      this.accentMat.color.setHex(op.accentColor);
      this.visorMat.color.setHex(op.visorColor);
      this.visorMat.emissive.setHex(op.emissive ?? op.visorColor);
      this.visorMat.emissiveIntensity = isMythic ? 1.8 : 1.15;
      this.mythicGoggleMesh.visible = op.tier === 'legendary' || isMythic;
      this.nvgTubesGroup.visible = op.tier === 'rare' || op.tier === 'epic' || isMythic;
      if (this.rimLight) this.rimLight.color.setHex(op.accentColor);
      (this.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(op.accentColor);
      const fgHex = '#' + new THREE.Color(op.tier === 'mythic' ? 0xffbe0b : op.accentColor).getHexString();
      this.patchMat.map = getChestPatchTexture(op.name.slice(0, 6), fgHex, '#14171c');
      this.patchBackMat.map = getChestPatchTexture('ASHFALL', fgHex, '#14171c');
      this.patchMat.needsUpdate = true;
      this.patchBackMat.needsUpdate = true;
    }
    this.gloveMat.color.setHex(isCommon ? 0xffffff : op.glove);
    this.knuckleMat.color.setHex(isCommon ? 0x2c3138 : op.knuckle);
    this.skinMat.color.setHex(opId === 'eternity' || opId === 'nemesis' ? 0xe0d2ca : 0xffffff);

    // Distinct operator helmet silhouette addons cleanly mounted on the realistic FAST helmet
    this.helmetExtra.clear();
    if (op.helmetStyle === 'recon') {
      const nv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.1), this.accentMat);
      nv.position.set(0, 0.345, 0.13);
      this.helmetExtra.add(nv);
    } else if (op.helmetStyle === 'heavy') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.33), this.vestMat);
      brow.position.set(0, 0.315, 0);
      this.helmetExtra.add(brow);
    } else if (op.helmetStyle === 'visor') {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.25), this.accentMat);
      crest.position.set(0, 0.395, 0);
      this.helmetExtra.add(crest);
    } else if (op.helmetStyle === 'wing') {
      for (const sx of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.14), this.accentMat);
        fin.position.set(sx * 0.17, 0.295, -0.02);
        this.helmetExtra.add(fin);
      }
    } else if (op.helmetStyle === 'apex') {
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.075), this.visorMat);
        horn.position.set(sx * 0.155, 0.375, 0.04);
        horn.rotation.z = sx * -0.25;
        this.helmetExtra.add(horn);
      }
    } else if (op.helmetStyle === 'crown') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.12), this.accentMat);
      brow.position.set(0, 0.345, 0.09);
      this.helmetExtra.add(brow);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.14), this.visorMat);
        wing.position.set(sx * 0.185, 0.365, -0.02);
        wing.rotation.z = sx * -0.32;
        wing.rotation.x = -0.22;
        this.helmetExtra.add(wing);
      }
    } else if (op.helmetStyle === 'juggernaut') {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.36), this.vestMat);
      collar.position.set(0, 0.315, 0);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.32), this.accentMat);
      ridge.position.set(0, 0.385, -0.01);
      this.helmetExtra.add(collar, ridge);
    } else if (op.helmetStyle === 'halo') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.015, 10, 36), this.visorMat);
      halo.rotation.x = Math.PI / 2 - 0.18;
      halo.position.set(0, 0.455, -0.02);
      this.helmetExtra.add(halo);
    } else if (op.helmetStyle === 'wings_halo') {
      const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 12, 40), this.visorMat);
      h1.rotation.x = Math.PI / 2 - 0.15;
      h1.position.set(0, 0.475, -0.03);
      this.helmetExtra.add(h1);
      for (const sx of [-1, 1]) {
        for (let f = 0; f < 3; f++) {
          const feather = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, 0.2 + f * 0.05, 0.065),
            f % 2 === 0 ? this.visorMat : this.accentMat
          );
          feather.position.set(sx * (0.19 + f * 0.03), 0.305 + f * 0.06, -0.04 - f * 0.04);
          feather.rotation.z = sx * (-0.38 - f * 0.1);
          feather.rotation.x = -0.25;
          this.helmetExtra.add(feather);
        }
      }
    } else if (op.helmetStyle === 'reaper') {
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.3, 8), this.visorMat);
        horn.position.set(sx * 0.16, 0.405, 0.02);
        horn.rotation.z = sx * -0.42;
        horn.rotation.x = -0.28;
        this.helmetExtra.add(horn);
      }
    } else if (op.helmetStyle === 'sovereign') {
      const rA = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.014, 12, 40), this.visorMat);
      rA.rotation.x = Math.PI / 2 - 0.25;
      rA.position.set(0, 0.465, -0.02);
      const rB = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.011, 10, 34), this.accentMat);
      rB.rotation.x = Math.PI / 2 + 0.22;
      rB.position.set(0, 0.485, -0.02);
      this.helmetExtra.add(rA, rB);
    } else if (op.helmetStyle === 'astralis') {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.014, 12, 44), this.visorMat);
      r1.rotation.set(Math.PI / 2 - 0.3, 0.25, 0);
      r1.position.set(0, 0.465, -0.02);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.011, 10, 38), this.accentMat);
      r2.rotation.set(Math.PI / 2 + 0.32, -0.25, 0.18);
      r2.position.set(0, 0.485, -0.02);
      this.helmetExtra.add(r1, r2);
    } else if (op.helmetStyle === 'phoenix') {
      for (let k = 0; k < 5; k++) {
        const plume = new THREE.Mesh(
          new THREE.ConeGeometry(0.03, 0.22 + (k === 2 ? 0.12 : 0), 7),
          k % 2 === 0 ? this.visorMat : this.accentMat
        );
        plume.position.set(0, 0.395 + (k === 2 ? 0.04 : 0), 0.1 - k * 0.075);
        plume.rotation.x = -0.35 - k * 0.15;
        this.helmetExtra.add(plume);
      }
    } else if (op.helmetStyle === 'celestial') {
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.24 + i * 0.06, 0.013, 12, 44),
          i % 2 === 0 ? this.visorMat : this.accentMat
        );
        ring.rotation.set(Math.PI / 2 + (i - 1) * 0.24, (i - 1) * 0.18, 0);
        ring.position.set(0, 0.465 + i * 0.028, -0.03);
        this.helmetExtra.add(ring);
      }
    } else if (op.helmetStyle === 'crown_prime') {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.024, 0.16 + (i === 0 ? 0.08 : 0), 6),
          i === 0 ? this.accentMat : this.visorMat
        );
        spike.position.set(i * 0.072, 0.415, 0.08 - Math.abs(i) * 0.032);
        spike.rotation.z = i * -0.18;
        this.helmetExtra.add(spike);
      }
    } else if (op.helmetStyle === 'void_crown') {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.016, 12, 36), this.visorMat);
      r1.rotation.x = Math.PI / 2 - 0.15;
      r1.position.set(0, 0.475, -0.02);
      const r2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), this.accentMat);
      r2.position.set(0, 0.525, -0.02);
      this.helmetExtra.add(r1, r2);
    } else if (op.helmetStyle === 'solaris_halo') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 12, 48), this.visorMat);
      halo.position.set(0, 0.425, -0.12);
      this.helmetExtra.add(halo);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.14, 5), this.accentMat);
        ray.position.set(Math.cos(a) * 0.37, 0.425 + Math.sin(a) * 0.37, -0.12);
        ray.rotation.z = a - Math.PI / 2;
        this.helmetExtra.add(ray);
      }
    }

    // Apply procedural PBR weapon finish textures
    const bundle = getSkinTextureBundle(skinId);
    const skin = WEAPON_FINISHES[skinId] || WEAPON_FINISHES.standard;
    this.weapPrimaryMat.color.setHex(0xffffff);
    this.weapPrimaryMat.map = bundle.map;
    this.weapPrimaryMat.bumpMap = bundle.bumpMap;
    this.weapPrimaryMat.bumpScale = 0.014;
    this.weapPrimaryMat.roughnessMap = bundle.roughnessMap;
    this.weapPrimaryMat.metalness = bundle.metalness;
    this.weapPrimaryMat.roughness = bundle.roughness;
    this.weapPrimaryMat.emissiveMap = bundle.emissiveMap ?? null;
    this.weapPrimaryMat.emissive.setHex(bundle.emissive);
    this.weapPrimaryMat.emissiveIntensity = bundle.emissiveIntensity;
    this.weapPrimaryMat.clearcoat = bundle.clearcoat;
    this.weapPrimaryMat.clearcoatRoughness = bundle.clearcoatRoughness;
    this.weapPrimaryMat.needsUpdate = true;

    this.weapSecondaryMat.color.setHex(skin.secondary);
    this.weapAccentMat.color.setHex(skin.accent);
    if (skin.emissive !== undefined) {
      this.weapAccentMat.emissive.setHex(skin.emissive);
      this.weapAccentMat.emissiveIntensity = skin.emissiveIntensity ?? 1.1;
    } else {
      this.weapAccentMat.emissive.setHex(0x000000);
      this.weapAccentMat.emissiveIntensity = 0;
    }

    // Detailed held showcase rifle/weapon with Picatinny rail teeth
    this.weaponGroup.clear();
    const len =
      weaponId === 'longbow'
        ? 1.24
        : weaponId === 'breaker12'
          ? 0.94
          : weaponId === 'sparrow'
            ? 0.68
            : weaponId === 'skylance'
              ? 1.28
              : 0.9;
    const h = weaponId === 'skylance' ? 0.17 : weaponId === 'breaker12' ? 0.115 : 0.105;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.088, h, len * 0.62), this.weapPrimaryMat);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(weaponId === 'skylance' ? 0.078 : 0.02, weaponId === 'skylance' ? 0.078 : 0.02, len * 0.5, 16),
      this.weapSteelMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, len * 0.37);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, len * 0.58), this.weapAccentMat);
    rail.position.set(0, h * 0.5 + 0.014, 0.02);
    const pTeeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.056, 0.011, 0.014), this.weapSecondaryMat, 22);
    const pd = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      pd.position.set(0, h * 0.5 + 0.032, THREE.MathUtils.lerp(-len * 0.25, len * 0.29, i / 21));
      pd.updateMatrix();
      pTeeth.setMatrixAt(i, pd.matrix);
    }
    pTeeth.instanceMatrix.needsUpdate = true;

    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, weaponId === 'sparrow' ? 0.22 : 0.24, 0.095),
      skin.tier === 'legendary' || skin.tier === 'mythic' ? this.weapPrimaryMat : this.weapSecondaryMat
    );
    mag.position.set(0, -0.14, 0.06);
    mag.rotation.x = 0.24;

    const stock = new THREE.Mesh(makeBeveledPlateGeo(0.064, 0.11, 0.25, 0.016), this.weapSecondaryMat);
    stock.position.set(0, -0.01, -len * 0.36);

    if (skin.tier !== 'common') {
      const stripH = skin.tier === 'mythic' ? 0.032 : skin.tier === 'legendary' ? 0.026 : 0.016;
      for (const sx of [-1, 1]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, stripH, len * 0.56), this.weapAccentMat);
        strip.position.set(sx * 0.048, 0.008, 0.02);
        this.weaponGroup.add(strip);
      }
    }
    this.weaponGroup.add(body, barrel, rail, pTeeth, mag, stock);

    if (weaponId === 'longbow') {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.3, 16), this.weapSecondaryMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.12, 0.02);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 16), this.visorMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.12, 0.17);
      this.weaponGroup.add(scope, lens);
    } else if (weaponId === 'breaker12') {
      const pump = new THREE.Mesh(makeBeveledPlateGeo(0.095, 0.064, 0.23, 0.018), this.weapAccentMat);
      pump.position.set(0, -0.035, 0.25);
      this.weaponGroup.add(pump);
    } else if (weaponId === 'vx9' || weaponId === 'sparrow') {
      const holo = new THREE.Mesh(makeBeveledPlateGeo(0.056, 0.062, 0.082, 0.012), this.weapAccentMat);
      holo.position.set(0, 0.098, 0);
      this.weaponGroup.add(holo);
    } else if (weaponId === 'skylance') {
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.16, 14), new THREE.MeshBasicMaterial({ color: 0xe52d3c }));
      warhead.rotation.x = Math.PI / 2;
      warhead.position.set(0, 0.02, len * 0.65);
      this.weaponGroup.add(warhead);
    }
  }

  public rotateBy(deltaRad: number): void {
    this.targetYawOffset += deltaRad;
  }

  public resetRotation(): void {
    this.targetYawOffset = 0;
  }

  public setShopFocus(focus: 'lobby' | 'operator' | 'skin'): void {
    this.shopFocus = focus;
  }

  public getSquadCount(): number {
    return this.squadCount;
  }

  /** Sync up to 4 real joined friends standing behind/beside the player in V-formation */
  public setSquadMembers(members: SquadShowcaseMember[]): void {
    if (this.isSquadMate) return;
    const clamped = members.slice(0, 4);
    const sig = clamped.map((m) => `${m.id}:${m.operator}:${m.weapon}:${m.skin}`).join('|');
    if (sig === this.squadSig) return;
    this.squadSig = sig;
    this.squadCount = clamped.length;

    // Ensure enough lightweight companion rigs exist (never spawn fake bots!)
    while (this.squadRigs.length < clamped.length) {
      const mate = new OperatorShowcase(this.sceneRef, true);
      this.squadGroup.add(mate.root);
      this.squadRigs.push(mate);
    }

    const slots: [number, number, number][] = [
      [-1.12, 13.35, 0.24],
      [1.12, 13.35, -0.24],
      [-2.12, 12.75, 0.34],
      [2.12, 12.75, -0.34],
    ];
    for (let i = 0; i < this.squadRigs.length; i++) {
      const rig = this.squadRigs[i];
      if (i < clamped.length) {
        const m = clamped[i];
        rig.root.visible = true;
        rig.root.position.set(slots[i][0], 0.0, slots[i][1]);
        rig.targetYawOffset = slots[i][2];
        rig.userYawOffset = slots[i][2];
        rig.applyLoadout(m.operator, m.weapon, m.skin);
      } else {
        rig.root.visible = false;
      }
    }
  }

  public update(dt: number, elapsed: number, visible: boolean, screenMode: string): void {
    this.root.visible = visible;
    if (!this.isSquadMate) {
      const showSquad = visible && (screenMode === 'title' || screenMode === 'online_lobby') && this.squadCount > 0;
      this.squadGroup.visible = showSquad;
      if (showSquad) {
        for (let i = 0; i < this.squadCount; i++) {
          this.squadRigs[i]?.update(dt, elapsed + (i + 1) * 1.37, true, 'squad');
        }
      }
    }
    if (!visible) return;

    this.userYawOffset = THREE.MathUtils.damp(this.userYawOffset, this.targetYawOffset, 8.5, dt);

    // Position hero center-stage in the new lobby; shift subtly right inside Shop so catalog never occludes!
    if (!this.isSquadMate) {
      const targetX = screenMode === 'shop' || screenMode === 'armoury' ? 0.58 : 0.0;
      this.basePosX = THREE.MathUtils.damp(this.basePosX, targetX, 6.0, dt);
      this.root.position.x = this.basePosX;
    }

    const breath = Math.sin(elapsed * 2.0);
    this.upperBody.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.008);
    this.upperBody.position.y = 0.99 + breath * 0.009;
    this.headGroup.rotation.y = Math.sin(elapsed * 0.72) * 0.14;
    this.headGroup.rotation.x = Math.sin(elapsed * 0.95) * 0.03;

    // Emphasize weapon angle when previewing weapon skins in the Shop before purchase!
    const isSkinPreview = (screenMode === 'shop' || screenMode === 'armoury') && this.shopFocus === 'skin';
    const wTargetY = isSkinPreview ? 0.34 : 0.26;
    const wTargetZ = isSkinPreview ? 0.44 : 0.34;
    const wTargetRotY = isSkinPreview ? -0.96 : -0.78;
    const wTargetRotX = isSkinPreview ? 0.03 : 0.08;
    this.weaponGroup.position.y = THREE.MathUtils.damp(this.weaponGroup.position.y, wTargetY + breath * 0.007, 7, dt);
    this.weaponGroup.position.z = THREE.MathUtils.damp(this.weaponGroup.position.z, wTargetZ, 7, dt);
    this.weaponGroup.rotation.y = THREE.MathUtils.damp(this.weaponGroup.rotation.y, wTargetRotY, 7, dt);
    this.weaponGroup.rotation.x = THREE.MathUtils.damp(this.weaponGroup.rotation.x, wTargetRotX, 7, dt);

    if (this.isSquadMate) {
      this.hero.rotation.y = this.userYawOffset + Math.sin(elapsed * 0.45) * 0.08;
    } else if (screenMode === 'shop' || screenMode === 'armoury') {
      const idleSpin = isSkinPreview ? Math.sin(elapsed * 0.55) * 0.14 : Math.sin(elapsed * 0.48) * 0.22;
      this.hero.rotation.y = (isSkinPreview ? 0.36 : -0.18) + idleSpin + this.userYawOffset;
    } else {
      this.hero.rotation.y = -0.12 + Math.sin(elapsed * 0.42) * 0.12 + this.userYawOffset;
    }
  }

  public getLoadedSignature(): string {
    return `${this.currentOp}:${this.currentWeapon}:${this.currentSkin}`;
  }

  public dispose(): void {
    for (const mate of this.squadRigs) mate.dispose();
    this.squadRigs = [];
    this.squadGroup.parent?.remove(this.squadGroup);
    this.root.parent?.remove(this.root);
    this.shadowTex.dispose();
    this.shirtMat.dispose();
    this.pantsMat.dispose();
    this.vestMat.dispose();
    this.helmetMat.dispose();
    this.gaiterMat.dispose();
    this.maskMat.dispose();
    this.skinMat.dispose();
    this.faceMat.dispose();
    this.gloveMat.dispose();
    this.knuckleMat.dispose();
    this.bootMat.dispose();
    this.strapMat.dispose();
    this.accentMat.dispose();
    this.visorMat.dispose();
    this.glassVisorMat.dispose();
    this.patchMat.dispose();
    this.patchBackMat.dispose();
    this.gearDarkMat.dispose();
    this.steelMat.dispose();
    this.chemMat.dispose();
    this.weapPrimaryMat.dispose();
    this.weapSecondaryMat.dispose();
    this.weapAccentMat.dispose();
    this.weapSteelMat.dispose();
    this.keyLight?.dispose();
    this.fillLight?.dispose();
    this.rimLight?.dispose();
  }
}
