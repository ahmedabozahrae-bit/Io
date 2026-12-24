import * as THREE from 'three';
import {
  applyHandEvolutionTier,
  buildHandEvolutionRig,
  HandEvolutionRig,
  HandTier,
  updateHandEvolutionMotion,
} from './handJointRig';
import { addHandMicroDetail, addWeaponMicroDetail } from './viewModelMicroDetail';
import {
  getArmSkinMaps,
  getCarbonKnuckleMaps,
  getFingerlessGloveMaps,
  getGloveCrestTexture,
  getGloveCuffMaps,
  getGlovePbrMaps,
  getNavyShirtMaps,
  getSkinTextureBundle,
  getSleevePbrMaps,
  getTacticalCharcoalCuffMaps,
  getTacticalCharcoalGloveMaps,
  getWoodFurnitureMaps,
} from '../core/skinTextures';
import {
  GLOVE_STYLES,
  GloveStyleId,
  OperatorId,
  OPERATORS,
  WEAPON_FINISHES,
  WeaponFinishId,
  WeaponId,
} from '../core/types';

interface FingerJoints {
  mcp: THREE.Group; // proximal knuckle pivot
  pip: THREE.Group; // middle phalanx joint pivot
  dip: THREE.Group; // distal tip joint pivot
  baseC1: number;
  baseC2: number;
  baseC3: number;
  baseSplay: number; // Z-axis finger spread/abduction
  baseYaw: number;   // Y-axis swivel (thumb opposition)
}

interface HandJoints {
  arm: THREE.Group;
  wrist: THREE.Group;
  fingers: FingerJoints[]; // [index, middle, ring, pinky]
  thumb: FingerJoints;
}

interface WeaponRig {
  root: THREE.Group;
  mag: THREE.Object3D;
  bolt: THREE.Object3D;
  muzzle: THREE.Object3D;
  tierStrips: THREE.Object3D[];
  magRestPos: THREE.Vector3;
  boltRestZ: number;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  hipRot?: THREE.Euler;
  leftHandRestPos: THREE.Vector3;
  leftHandRestRot: THREE.Euler;
  rightHandRestPos: THREE.Vector3;
  rightHandRestRot: THREE.Euler;
  isShotgun?: boolean;
  hideOnFullAds?: boolean;
}

export function buildRealisticGrenadeMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4936, roughness: 0.68, metalness: 0.28 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x222b1f, roughness: 0.85, metalness: 0.2 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7a848f, roughness: 0.26, metalness: 0.9 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x313841, roughness: 0.36, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb59b56, roughness: 0.32, metalness: 0.86 });
  const yellowBandMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.48, metalness: 0.14 });
  const redBandMat = new THREE.MeshBasicMaterial({ color: 0xe52d3c });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

  // Segmented cast-iron frag body (pineapple/M67 hybrid silhouette)
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.072, 20), bodyMat);
  g.add(core);
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
  topCap.position.y = 0.036;
  g.add(topCap);
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bodyMat);
  botCap.position.y = -0.036;
  g.add(botCap);

  // Horizontal frag fragmentation grooves + vertical ribs (high-detail cast grid!)
  for (const ry of [-0.028, -0.014, 0, 0.014, 0.028]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.0358, 0.0022, 6, 20), grooveMat);
    groove.rotation.x = Math.PI / 2;
    groove.position.y = ry;
    g.add(groove);
  }
  const ribGeo = new THREE.BoxGeometry(0.003, 0.068, 0.004);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const vRib = new THREE.Mesh(ribGeo, grooveMat);
    vRib.position.set(Math.sin(a) * 0.0352, 0, Math.cos(a) * 0.0352);
    vRib.rotation.y = a;
    g.add(vRib);
  }

  // Painted HE yellow band + signal red hazard collar
  const yellowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0372, 0.0372, 0.0085, 20), yellowBandMat);
  yellowBand.position.y = 0.023;
  g.add(yellowBand);
  const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0374, 0.0374, 0.0055, 20), redBandMat);
  redBand.position.y = 0.0315;
  g.add(redBand);

  // Threaded steel fuse bushing & collar neck
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.008, 16), darkSteelMat);
  basePlate.position.y = 0.066;
  g.add(basePlate);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0185, 0.024, 16), steelMat);
  neck.position.y = 0.078;
  g.add(neck);
  const threadRing = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0018, 6, 16), darkSteelMat);
  threadRing.rotation.x = Math.PI / 2;
  threadRing.position.y = 0.073;
  g.add(threadRing);

  // Brass striker mechanism housing + hinge axis pin + percussion cap
  const striker = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.023, 0.028), brassMat);
  striker.position.y = 0.098;
  g.add(striker);
  const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.036, 10), steelMat);
  hingePin.rotation.z = Math.PI / 2;
  hingePin.position.set(0, 0.104, -0.006);
  g.add(hingePin);
  const fuseSpark = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), sparkMat);
  fuseSpark.position.set(0, 0.111, 0);
  fuseSpark.visible = false;
  g.add(fuseSpark);

  // Detachable curved safety lever spoon (animated flying off during throw!)
  const spoonGroup = new THREE.Group();
  const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0055, 0.046), steelMat);
  spoonTop.position.set(0, 0.108, 0.016);
  const spoonBend = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.02, 0.006), steelMat);
  spoonBend.position.set(0, 0.098, 0.038);
  spoonBend.rotation.x = -0.35;
  const spoonSide = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.114, 0.0055), steelMat);
  spoonSide.position.set(0, 0.042, 0.044);
  spoonSide.rotation.x = -0.14;
  const spoonTip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.005), darkSteelMat);
  spoonTip.position.set(0, -0.016, 0.056);
  spoonTip.rotation.x = 0.25;
  spoonGroup.add(spoonTop, spoonBend, spoonSide, spoonTip);
  g.add(spoonGroup);

  // Detachable cotter pin & split pull-ring
  const pinGroup = new THREE.Group();
  const pinStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.038, 8), steelMat);
  pinStem.rotation.z = Math.PI / 2;
  pinStem.position.set(0.006, 0.096, 0.005);
  const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0024, 8, 18), steelMat);
  pinRing.position.set(0.026, 0.096, 0.005);
  pinRing.rotation.y = Math.PI / 2;
  pinGroup.add(pinStem, pinRing);
  g.add(pinGroup);

  // Bottom filler plug cap
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 8), darkSteelMat);
  plug.position.y = -0.07;
  g.add(plug);

  g.userData.spoon = spoonGroup;
  g.userData.pin = pinGroup;
  g.userData.spark = fuseSpark;
  return g;
}

export class ViewModelRig {
  public root: THREE.Group;
  private swayPivot: THREE.Group;
  private recoilPivot: THREE.Group;
  private leftHand: HandJoints;
  private rightHand: HandJoints;
  private heldMag: THREE.Mesh;
  private heldShell: THREE.Group;
  private grenadeMesh: THREE.Group;
  private muzzleFlash: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private shellPool: {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    life: number;
    active: boolean;
  }[] = [];
  private shellCursor = 0;
  private barrelHeat = 0;
  private barrelHeatUniform = { value: 0 };
  private flashTimer = 0;

  private weapons: Record<WeaponId, WeaponRig>;
  private activeId: WeaponId = 'vx9';
  private pendingWeaponId: WeaponId | null = null;
  private switchPhase: 'none' | 'holster' | 'draw' = 'none';
  private switchT = 0;

  // PBR Materials updated dynamically by procedural skin textures
  private primaryMat: THREE.MeshPhysicalMaterial;
  private secondaryMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private sleeveMat: THREE.MeshStandardMaterial;
  private sleeveDarkMat: THREE.MeshStandardMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private glovePadMat: THREE.MeshStandardMaterial;
  private knuckleMat: THREE.MeshPhysicalMaterial;
  private fingerlessMat: THREE.MeshPhysicalMaterial;
  private gloveCuffMat: THREE.MeshStandardMaterial;
  private gloveCrestMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshPhysicalMaterial;
  private opticGlassMat: THREE.MeshPhysicalMaterial;
  private skinMat: THREE.MeshPhysicalMaterial;
  private skinCreaseMat: THREE.MeshStandardMaterial;
  private nailMat: THREE.MeshPhysicalMaterial;
  private nailTipMat: THREE.MeshStandardMaterial;
  private opAccentMat: THREE.MeshStandardMaterial;
  private opVisorMat: THREE.MeshStandardMaterial;
  private opArmorPlateMat: THREE.MeshPhysicalMaterial;
  private opWatchTickMat: THREE.MeshBasicMaterial;
  private boneMat: THREE.MeshStandardMaterial;
  private tendonMat: THREE.MeshStandardMaterial;
  private handExoParts: THREE.Object3D[] = [];
  private handPulseParts: THREE.Object3D[] = [];
  private handCrestParts: THREE.Object3D[] = [];
  private fingerTipSkinMeshes: THREE.Mesh[] = [];
  private fingerCreaseMeshes: THREE.Mesh[] = [];
  private fingerNailParts: THREE.Object3D[] = [];
  private fingerHemRings: THREE.Object3D[] = [];
  private fullFingerMode = false;
  private navyShirtMaps!: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  private woodMat!: THREE.MeshStandardMaterial;
  private vx9WoodParts: THREE.Mesh[] = [];
  private handTendons: { mesh: THREE.Mesh; baseY: number; fingerIdx: number; isRight: boolean }[] = [];
  private radiusUlnaPivots: { group: THREE.Group; isRight: boolean }[] = [];
  private evoRigs: { rig: HandEvolutionRig; isRight: boolean }[] = [];
  public handTier: HandTier = 1;
  private handFlexT = 0;

  // Dynamic spring/blend states
  public adsBlend = 0;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private slideBlend = 0;
  private recoilZ = 0;
  private recoilPitch = 0;
  private recoilRoll = 0;
  private strafeRoll = 0;
  private strafeShiftX = 0;
  private airLagY = 0;
  private idleTime = 0;
  private boltKick = 0;
  private triggerPull = 0;
  private shotPulse = 0;
  private magReleaseT = 0;
  private swayX = 0;
  private swayY = 0;
  private smoothSwayX = 0;
  private smoothSwayY = 0;
  private swayRoll = 0;
  private bobPhase = 0;
  private landDip = 0;
  private reloadActive = false;
  private reloadEmpty = false;
  private reloadShell = false;
  private pumpT = 0;
  private grenadeT = 0;

  private _tmpPos = new THREE.Vector3();
  private _vA = new THREE.Vector3();
  private _vB = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera) {
    this.root = new THREE.Group();
    this.swayPivot = new THREE.Group();
    this.recoilPivot = new THREE.Group();
    this.root.add(this.swayPivot);
    this.swayPivot.add(this.recoilPivot);
    // Warm sunlit desert bounce + subtle sky rim fill scoped strictly to the viewmodel (~1.3m radius, no shadows)
    const vmSunBounce = new THREE.PointLight(0xffdfba, 0.48, 1.35, 1.8);
    vmSunBounce.position.set(-0.24, 0.14, -0.14);
    this.root.add(vmSunBounce);
    const vmSkyRim = new THREE.PointLight(0xb2d8ff, 0.2, 1.3, 2.0);
    vmSkyRim.position.set(0.28, 0.26, -0.26);
    this.root.add(vmSkyRim);
    camera.add(this.root);

    const gloveMaps = getGlovePbrMaps();
    const sleeveMaps = getSleevePbrMaps();
    const armSkinMaps = getArmSkinMaps();
    const fingerlessMaps = getTacticalCharcoalGloveMaps();
    const carbonKnuckleMaps = getCarbonKnuckleMaps();
    const cuffMaps = getTacticalCharcoalCuffMaps();
    const crestTex = getGloveCrestTexture('#b81d2a', '#d5d8dc');

    const woodMaps = getWoodFurnitureMaps();
    this.navyShirtMaps = getNavyShirtMaps();
    this.woodMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodMaps.map,
      bumpMap: woodMaps.bumpMap,
      bumpScale: 0.012,
      roughnessMap: woodMaps.roughnessMap,
      roughness: 0.54,
      metalness: 0.06,
    });
    this.primaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.8,
      anisotropy: 0.72,
      anisotropyRotation: 0.15,
      clearcoat: 0.14,
      clearcoatRoughness: 0.36,
    });
    this.secondaryMat = new THREE.MeshStandardMaterial({ color: 0x242220, roughness: 0.4, metalness: 0.72 });
    this.accentMat = new THREE.MeshStandardMaterial({ color: 0x5c5750, roughness: 0.3, metalness: 0.82 });
    this.steelMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c7872,
      roughness: 0.22,
      metalness: 0.94,
      anisotropy: 0.85,
      anisotropyRotation: 0.0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.26,
    });
    this.steelMat.onBeforeCompile = (shader) => {
      shader.uniforms.uBarrelHeat = this.barrelHeatUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBarrelLocalPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBarrelLocalPos = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBarrelHeat;\nvarying vec3 vBarrelLocalPos;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float muzzleMask = smoothstep(-0.18, -0.58, vBarrelLocalPos.z);
           float carbonSoot = muzzleMask * 0.22;
           diffuseColor.rgb *= (1.0 - carbonSoot);
           float heat = clamp(uBarrelHeat * muzzleMask, 0.0, 1.0);
           vec3 heatGlow = mix(vec3(0.35, 0.25, 0.72), vec3(1.55, 0.48, 0.08), smoothstep(0.15, 0.85, heat));
           totalEmissiveRadiance += heatGlow * heat * 0.75;`
        );
    };
    this.steelMat.customProgramCacheKey = () => 'gunmetal_barrel_heat_v1';
    this.sleeveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.navyShirtMaps.map,
      bumpMap: this.navyShirtMaps.bumpMap,
      bumpScale: 0.016,
      roughnessMap: this.navyShirtMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.03,
    });
    this.sleeveDarkMat = new THREE.MeshStandardMaterial({
      color: 0x192335,
      bumpMap: sleeveMaps.bumpMap,
      bumpScale: 0.014,
      roughnessMap: sleeveMaps.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.gloveMat = new THREE.MeshStandardMaterial({
      color: 0x262a2f,
      bumpMap: gloveMaps.bumpMap,
      bumpScale: 0.011,
      roughnessMap: gloveMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.1,
    });
    this.glovePadMat = new THREE.MeshStandardMaterial({
      color: 0x32373d,
      bumpMap: gloveMaps.bumpMap,
      bumpScale: 0.012,
      roughnessMap: gloveMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.12,
    });
    this.fingerlessMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fingerlessMaps.map,
      bumpMap: fingerlessMaps.bumpMap,
      bumpScale: 0.022,
      roughnessMap: fingerlessMaps.roughnessMap,
      roughness: 0.68,
      metalness: 0.08,
      clearcoat: 0.22,
      clearcoatRoughness: 0.52,
    });
    this.gloveCuffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cuffMaps.map,
      bumpMap: cuffMaps.bumpMap,
      bumpScale: 0.022,
      roughnessMap: cuffMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.06,
    });
    this.gloveCrestMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: crestTex,
      roughness: 0.3,
      metalness: 0.56,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.knuckleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonKnuckleMaps.map,
      bumpMap: carbonKnuckleMaps.bumpMap,
      bumpScale: 0.018,
      roughnessMap: carbonKnuckleMaps.roughnessMap,
      roughness: 0.38,
      metalness: 0.32,
      clearcoat: 0.68,
      clearcoatRoughness: 0.24,
    });
    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: armSkinMaps.map,
      bumpMap: armSkinMaps.bumpMap,
      bumpScale: 0.011,
      roughnessMap: armSkinMaps.roughnessMap,
      roughness: 0.5,
      metalness: 0.02,
      sheen: 0.48,
      sheenRoughness: 0.54,
      sheenColor: new THREE.Color(0xffdac0),
      clearcoat: 0.08,
      clearcoatRoughness: 0.44,
      emissive: 0x3a1c0e,
      emissiveIntensity: 0.055,
      envMapIntensity: 1.05,
    });
    this.skinCreaseMat = new THREE.MeshStandardMaterial({
      color: 0x8a5b40,
      roughness: 0.84,
      metalness: 0.01,
    });
    this.boneMat = new THREE.MeshStandardMaterial({
      color: 0xe8dfd0,
      roughness: 0.42,
      metalness: 0.04,
      emissive: 0x383126,
      emissiveIntensity: 0.14,
    });
    this.tendonMat = new THREE.MeshStandardMaterial({
      color: 0xc89a7e,
      bumpMap: armSkinMaps.bumpMap,
      bumpScale: 0.006,
      roughness: 0.54,
      metalness: 0.02,
    });
    this.nailMat = new THREE.MeshPhysicalMaterial({
      color: 0xe4bfa8,
      roughness: 0.2,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    this.nailTipMat = new THREE.MeshStandardMaterial({
      color: 0xf1e6da,
      roughness: 0.34,
      metalness: 0.01,
    });
    this.opAccentMat = new THREE.MeshStandardMaterial({ color: 0xe52d3c, roughness: 0.28, metalness: 0.72 });
    this.opVisorMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.9,
    });
    this.opArmorPlateMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e242b,
      bumpMap: gloveMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.26,
      metalness: 0.78,
      clearcoat: 0.75,
      clearcoatRoughness: 0.16,
    });
    this.opWatchTickMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    this.opticGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x4cc9f0,
      roughness: 0.04,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    });

    // Build BOTH ARTICULATED GLOVED ARMS with 3-phalanx finger joints + wrist pivots
    this.rightHand = this.buildArticulatedArm(true);
    this.leftHand = this.buildArticulatedArm(false);
    this.recoilPivot.add(this.rightHand.arm);
    this.recoilPivot.add(this.leftHand.arm);

    // Held magazine proxy attached to left wrist pivot so fingers wrap cleanly around it!
    this.heldMag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.06), this.secondaryMat);
    this.heldMag.position.set(0.0, -0.042, -0.038);
    this.heldMag.visible = false;
    this.leftHand.wrist.add(this.heldMag);

    // Held 12-gauge red shotgun shell w/ brass rim for realistic shell-by-shell loading
    this.heldShell = new THREE.Group();
    const shHull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0082, 0.0082, 0.056, 14),
      new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.38, metalness: 0.18 })
    );
    shHull.rotation.x = Math.PI / 2;
    this.heldShell.add(shHull);
    const shBrass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0088, 0.0088, 0.014, 14),
      new THREE.MeshStandardMaterial({ color: 0xd4ae4f, roughness: 0.25, metalness: 0.92 })
    );
    shBrass.rotation.x = Math.PI / 2;
    shBrass.position.z = 0.022;
    this.heldShell.add(shBrass);
    this.heldShell.position.set(0.008, -0.03, -0.046);
    this.heldShell.visible = false;
    this.leftHand.wrist.add(this.heldShell);

    // Realistic multi-part frag grenade cradled inside articulated left fingers
    this.grenadeMesh = buildRealisticGrenadeMesh();
    this.grenadeMesh.position.set(0.0, -0.04, -0.046);
    this.grenadeMesh.scale.setScalar(0.95);
    this.grenadeMesh.visible = false;
    this.leftHand.wrist.add(this.grenadeMesh);

    // Multi-layer volumetric star muzzle flash + dynamic local muzzle light (zero shadows)
    this.muzzleFlash = new THREE.Group();
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashPlumeMat = new THREE.MeshBasicMaterial({
      color: 0xffa63b,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), flashCoreMat);
    const finGeo = new THREE.ConeGeometry(0.028, 0.14, 4);
    finGeo.rotateX(-Math.PI / 2);
    const plumeFwd = new THREE.Mesh(finGeo, flashPlumeMat);
    plumeFwd.position.z = -0.055;
    const crossA = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.042), flashPlumeMat);
    const crossB = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.042), flashPlumeMat);
    crossB.rotation.z = Math.PI / 2;
    const crossC = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.036), flashCoreMat);
    crossC.rotation.z = Math.PI / 4;
    this.muzzleFlash.add(core, plumeFwd, crossA, crossB, crossC);
    this.muzzleFlash.visible = false;
    this.recoilPivot.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 6.5, 2.0);
    this.recoilPivot.add(this.muzzleLight);

    // Pooled physical brass shell casings ejected on fire (zero GC in loop)
    const casingGeo = new THREE.CylinderGeometry(0.0046, 0.0052, 0.024, 8);
    casingGeo.rotateX(Math.PI / 2);
    const casingMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9ad4e,
      roughness: 0.24,
      metalness: 0.94,
      clearcoat: 0.25,
    });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(casingGeo, casingMat);
      m.visible = false;
      this.swayPivot.add(m);
      this.shellPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0, active: false });
    }

    // Build all 5 enriched weapon rigs
    this.weapons = {
      vx9: this.buildVx9(),
      breaker12: this.buildBreaker12(),
      sparrow: this.buildSparrow(),
      longbow: this.buildLongbow(),
      skylance: this.buildSkylance(),
    };

    for (const id of Object.keys(this.weapons) as WeaponId[]) {
      addWeaponMicroDetail(id, this.weapons[id].root, this.steelMat, this.secondaryMat, this.accentMat);
      this.weapons[id].root.visible = id === this.activeId;
      this.recoilPivot.add(this.weapons[id].root);
    }

    this.applyWeaponLayout();
    this.setFullFingerMode(false);
    this.setHandTier(1);
  }

  /** Toggle between full-finger armored charcoal gloves (FID operator default) and fingerless shop gloves */
  private setFullFingerMode(full: boolean): void {
    this.fullFingerMode = full;
    for (const m of this.fingerTipSkinMeshes) {
      m.material = full ? this.gloveMat : this.skinMat;
    }
    for (const m of this.fingerCreaseMeshes) {
      m.material = full ? this.glovePadMat : this.skinCreaseMat;
    }
    for (const obj of this.fingerNailParts) {
      obj.visible = !full;
    }
    for (const obj of this.fingerHemRings) {
      obj.visible = !full;
    }
  }

  private buildArticulatedFinger(
    len1: number,
    len2: number,
    len3: number,
    rad: number,
    baseC1: number,
    baseC2: number,
    baseC3: number
  ): FingerJoints {
    const mcp = new THREE.Group();
    // Proximal knuckle ball (MCP joint) wrapped inside matte black fingerless leather stub
    const kn = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.15, 16, 12), this.gloveMat);
    mcp.add(kn);

    // Gloved fingerless stub covering proximal phalanx up to before middle knuckle
    const stubLen = len1 * 0.94;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.0, rad * 1.09, stubLen, 16), this.gloveMat);
    p1.rotation.x = Math.PI / 2;
    p1.position.z = -stubLen * 0.5;
    mcp.add(p1);
    const p1Guard = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.14, rad * 0.4, stubLen * 0.65), this.glovePadMat);
    p1Guard.position.set(0, rad * 0.92, -stubLen * 0.48);
    mcp.add(p1Guard);
    // Thick rolled leather binding hem ring + inner contrast seam where bare finger exits fingerless glove
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.06, rad * 0.18, 10, 20), this.glovePadMat);
    hemRing.position.z = -stubLen;
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.11, rad * 0.055, 6, 18), this.gloveMat);
    hemTrim.position.z = -stubLen + rad * 0.12;
    mcp.add(hemRing, hemTrim);
    this.fingerHemRings.push(hemRing, hemTrim);

    // Internal articulated proximal phalangeal bone + condyle head (moves with MCP joint)
    const boneP1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(rad * 0.42, Math.max(0.004, len1 * 0.62), 5, 8),
      this.boneMat
    );
    boneP1.rotation.x = Math.PI / 2;
    boneP1.position.z = -len1 * 0.5;
    mcp.add(boneP1);
    const condyle1 = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.56, 8, 6), this.boneMat);
    condyle1.scale.set(1.22, 0.85, 0.9);
    mcp.add(condyle1);

    // PIP joint (middle finger joint) — armored charcoal glove on FID operator, bare skin on fingerless shop gloves
    const pip = new THREE.Group();
    pip.position.z = -len1;
    const j1 = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.02, 16, 12), this.gloveMat);
    j1.scale.set(1.06, 0.96, 1.04);
    pip.add(j1);
    this.fingerTipSkinMeshes.push(j1);
    // Subtle twin dorsal knuckle condyle bumps so bending joints visibly articulate!
    for (const cs of [-1, 1]) {
      const condyle = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.42, 8, 6), this.gloveMat);
      condyle.position.set(cs * rad * 0.36, rad * 0.66, 0);
      pip.add(condyle);
      this.fingerTipSkinMeshes.push(condyle);
    }
    // Internal middle phalangeal bone + articular head (moves with PIP joint)
    const boneP2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(rad * 0.36, Math.max(0.003, len2 * 0.62), 5, 8),
      this.boneMat
    );
    boneP2.rotation.x = Math.PI / 2;
    boneP2.position.z = -len2 * 0.5;
    pip.add(boneP2);
    // Dual anatomical flex crease rings (leather pleat on full glove, skin fold on fingerless)
    const cRing1 = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.95, rad * 0.095, 6, 16), this.glovePadMat);
    cRing1.position.set(0, rad * 0.09, 0.0018);
    pip.add(cRing1);
    const cRing1b = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.93, rad * 0.075, 6, 14), this.glovePadMat);
    cRing1b.position.set(0, rad * 0.06, -0.0022);
    pip.add(cRing1b);
    this.fingerCreaseMeshes.push(cRing1, cRing1b);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.87, rad * 0.96, len2, 16), this.gloveMat);
    p2.rotation.x = Math.PI / 2;
    p2.position.z = -len2 * 0.5;
    pip.add(p2);
    // Slight fleshy palmar pad cushion / grip reinforcement
    const pad2 = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.72, 10, 8), this.gloveMat);
    pad2.scale.set(0.95, 0.52, 1.3);
    pad2.position.set(0, -rad * 0.58, -len2 * 0.5);
    pip.add(pad2);
    this.fingerTipSkinMeshes.push(p2, pad2);
    mcp.add(pip);

    // DIP joint (distal fingertip phalanx) with flex rib & toggleable nail for fingerless styles
    const dip = new THREE.Group();
    dip.position.z = -len2;
    const j2 = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.9, 14, 12), this.gloveMat);
    j2.scale.set(1.04, 0.96, 1.02);
    dip.add(j2);
    // Internal distal phalangeal bone (moves with DIP joint)
    const boneP3 = new THREE.Mesh(
      new THREE.CapsuleGeometry(rad * 0.28, Math.max(0.002, len3 * 0.58), 4, 8),
      this.boneMat
    );
    boneP3.rotation.x = Math.PI / 2;
    boneP3.position.z = -len3 * 0.5;
    dip.add(boneP3);
    const cRing2 = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.84, rad * 0.085, 6, 14), this.glovePadMat);
    cRing2.position.set(0, rad * 0.07, 0.0012);
    dip.add(cRing2);
    this.fingerCreaseMeshes.push(cRing2);
    const p3 = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad * 0.85, len3, 16), this.gloveMat);
    p3.rotation.x = Math.PI / 2;
    p3.position.z = -len3 * 0.5;
    dip.add(p3);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.73, 14, 12), this.gloveMat);
    tip.position.z = -len3;
    dip.add(tip);
    this.fingerTipSkinMeshes.push(j2, p3, tip);
    // Multi-layered realistic dorsal fingernail: pink-peach nail bed + pale white free edge + lunula + cuticle arc
    const nail = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.63, 16, 12), this.nailMat);
    nail.scale.set(0.9, 0.28, 1.18);
    nail.position.set(0, rad * 0.64, -len3 * 0.74);
    dip.add(nail);
    const nailTip = new THREE.Mesh(
      new THREE.TorusGeometry(rad * 0.44, rad * 0.085, 6, 14, Math.PI),
      this.nailTipMat
    );
    nailTip.rotation.x = Math.PI / 2;
    nailTip.rotation.z = Math.PI;
    nailTip.position.set(0, rad * 0.64, -len3 * 1.02);
    dip.add(nailTip);
    const lunula = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.28, 12, 0, Math.PI), this.nailTipMat);
    lunula.rotation.x = -Math.PI / 2;
    lunula.position.set(0, rad * 0.74, -len3 * 0.48);
    dip.add(lunula);
    const cuticle = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.46, rad * 0.08, 6, 14, Math.PI), this.skinCreaseMat);
    cuticle.rotation.x = Math.PI / 2;
    cuticle.position.set(0, rad * 0.62, -len3 * 0.4);
    dip.add(cuticle);
    this.fingerNailParts.push(nail, nailTip, lunula, cuticle);
    pip.add(dip);

    mcp.rotation.x = baseC1;
    pip.rotation.x = baseC2;
    dip.rotation.x = baseC3;

    return { mcp, pip, dip, baseC1, baseC2, baseC3, baseSplay: 0, baseYaw: 0 };
  }

  private dampFinger(
    f: FingerJoints,
    c1: number,
    c2: number,
    c3: number,
    speed: number,
    dt: number,
    splay = f.baseSplay,
    yaw = f.baseYaw
  ): void {
    f.mcp.rotation.x = THREE.MathUtils.damp(f.mcp.rotation.x, c1, speed, dt);
    f.pip.rotation.x = THREE.MathUtils.damp(f.pip.rotation.x, c2, speed, dt);
    f.dip.rotation.x = THREE.MathUtils.damp(f.dip.rotation.x, c3, speed, dt);
    f.mcp.rotation.z = THREE.MathUtils.damp(f.mcp.rotation.z, splay, speed, dt);
    f.mcp.rotation.y = THREE.MathUtils.damp(f.mcp.rotation.y, yaw, speed, dt);
  }

  private buildArticulatedArm(isRight: boolean): HandJoints {
    const arm = new THREE.Group();
    const s = isRight ? 1 : -1;

    // Articulated wrist pivot — palm + fingers + knuckles rotate independently from forearm!
    const wrist = new THREE.Group();
    arm.add(wrist);

    // Sculpted, rounded anatomical palm matching Standoff 2 / CS2 matte tactical glove silhouette
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 18), this.gloveMat);
    palm.scale.set(0.86, 0.48, 1.06);
    palm.position.set(0, -0.004, 0.015);
    wrist.add(palm);

    // Contoured curved dorsal ballistic shell (subdivided dome preserves planar top UVs & eliminates boxy corners!)
    const backShellGeo = new THREE.BoxGeometry(0.072, 0.014, 0.084, 10, 1, 10);
    const bp = backShellGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < bp.count; vi++) {
      const vx = bp.getX(vi);
      const vy = bp.getY(vi);
      const vz = bp.getZ(vi);
      const nx = vx / 0.036;
      const nz = vz / 0.042;
      const arch = 1 - Math.min(1, nx * nx * 0.48 + nz * nz * 0.24);
      const edgeTaper = 1 - Math.pow(Math.min(1, Math.abs(nx)), 2.2) * 0.22;
      bp.setY(vi, vy * edgeTaper + arch * 0.0085);
      bp.setZ(vi, vz + (1 - Math.min(1, nx * nx)) * -0.003);
    }
    backShellGeo.computeVertexNormals();
    const backArmorMats = [
      this.gloveMat,
      this.gloveMat,
      this.fingerlessMat, // +Y curved dorsal backhand ballistic texture ONLY
      this.gloveMat,
      this.gloveMat,
      this.gloveMat,
    ];
    const backArmor = new THREE.Mesh(backShellGeo, backArmorMats);
    backArmor.position.set(0, 0.012, 0.014);
    wrist.add(backArmor);

    // 3 sculpted curved horizontal tactical armor segments separated by recessed dark flex-seam channels
    const segSpecs: [number, number, number, number][] = [
      [-0.018, 0.0115, 0.0315, 0.021], // front knuckle ridge segment
      [0.01, 0.0125, 0.0335, 0.0238],  // wide mid-metacarpal dome segment
      [0.038, 0.011, 0.031, 0.0205],   // lower carpal wrist arch segment
    ];
    for (const [sz, sr, sw, sy] of segSpecs) {
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(sr, sw * 1.48, 8, 16), this.glovePadMat);
      seg.rotation.z = Math.PI / 2;
      seg.scale.set(0.62, 1.0, 1.08);
      seg.position.set(0, sy - 0.001, sz);
      wrist.add(seg);
    }
    // Dark recessed flex-seam groove bars accentuating segment articulation
    for (const gz of [-0.004, 0.024]) {
      const groove = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.068, 10), this.gloveMat);
      groove.rotation.z = Math.PI / 2;
      groove.scale.set(0.65, 1.0, 1.15);
      groove.position.set(0, 0.0228, gz);
      wrist.add(groove);
    }

    // Molded leather palm grip ribs underneath
    for (let i = 0; i < 3; i++) {
      const gripRib = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.004, 0.01), this.glovePadMat);
      gripRib.position.set(0, -0.023, -0.008 + i * 0.022);
      wrist.add(gripRib);
    }
    const heelPad = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), this.gloveMat);
    heelPad.scale.set(1.12, 0.68, 1.04);
    heelPad.position.set(s * 0.012, -0.018, 0.046);
    wrist.add(heelPad);
    // Sculpted thumb thenar muscle web pad connecting thumb cleanly to palm
    const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), this.gloveMat);
    thenar.scale.set(0.95, 0.88, 1.28);
    thenar.position.set(-s * 0.032, -0.004, 0.018);
    wrist.add(thenar);

    // Sculpted curved 4-knuckle matte-rubber bumper arch across MCP joints
    const knuckleBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, 0.044, 8, 16), this.knuckleMat);
    knuckleBar.rotation.z = Math.PI / 2;
    knuckleBar.scale.set(0.76, 1.0, 1.14);
    knuckleBar.position.set(0, 0.0212, -0.0255);
    wrist.add(knuckleBar);
    for (let i = 0; i < 4; i++) {
      const kx = -0.024 + i * 0.016;
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.0108, 18, 14), this.knuckleMat);
      kn.scale.set(0.98, 0.85, 1.28);
      kn.position.set(kx, 0.022, -0.0265);
      wrist.add(kn);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.0044, 0.0028, 0.0072), this.gloveMat);
      vent.position.set(kx, 0.0292, -0.0255);
      wrist.add(vent);
      // Breathable inter-finger gusset webbing between proximal knuckles
      if (i < 3) {
        const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.0078, 0.011, 0.022), this.gloveMat);
        gusset.position.set(kx + 0.008, 0.004, -0.025);
        wrist.add(gusset);
      }
    }

    // Raised beveled hexagonal armored crest emblem plate (hidden on default Standoff 2 tactical charcoal glove!)
    const crestBevel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0255, 0.0275, 0.0055, 6),
      this.gloveMat
    );
    crestBevel.rotation.y = Math.PI / 6;
    crestBevel.position.set(0, 0.027, 0.017);
    crestBevel.visible = false;
    wrist.add(crestBevel);
    this.handCrestParts.push(crestBevel);

    const crestFaceGeo = new THREE.CircleGeometry(0.0238, 6);
    const crestFace = new THREE.Mesh(crestFaceGeo, this.gloveCrestMat);
    crestFace.rotation.x = -Math.PI / 2;
    crestFace.position.set(0, 0.03, 0.017);
    crestFace.visible = false;
    wrist.add(crestFace);
    this.handCrestParts.push(crestFace);

    // 6 micro steel hex rivets around the perimeter of the crest bezel
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.0022, 6), this.steelMat);
      rv.position.set(Math.cos(a) * 0.0195, 0.0308, 0.017 + Math.sin(a) * 0.0195);
      rv.visible = false;
      wrist.add(rv);
      this.handCrestParts.push(rv);
    }

    // Subtle operator-reactive dorsal energy pulse slit (shown on rare+ mythic operators)
    const pulseSlit = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.0032, 0.004), this.opVisorMat);
    pulseSlit.position.set(0, 0.0285, -0.012);
    wrist.add(pulseSlit);
    this.handPulseParts.push(pulseSlit);

    // 4 full 3-phalanx articulated fingers
    const specs: [number, number, number, number, number][] = [
      [-0.024, 0.028, 0.022, 0.018, 0.0086], // index
      [-0.008, 0.031, 0.024, 0.019, 0.0089], // middle
      [0.008, 0.029, 0.022, 0.018, 0.0084], // ring
      [0.024, 0.024, 0.018, 0.015, 0.0074], // pinky
    ];
    const fingers: FingerJoints[] = specs.map(([fx, l1, l2, l3, rad], idx) => {
      let c1 = 0;
      let c2 = 0;
      let c3 = 0;
      if (isRight) {
        if (idx === 0) {
          // Natural extended trigger finger resting along frame/trigger guard (never hyperextended back!)
          c1 = -0.06;
          c2 = -0.22;
          c3 = -0.14;
        } else {
          // Firm wrap around frontstrap of vertical pistol grip
          c1 = -0.74 - (idx - 1) * 0.03;
          c2 = -1.04;
          c3 = -0.62;
        }
      } else {
        // Natural C-clamp wrap curling INWARD around the rifle handguard (negative X!)
        c1 = -0.52;
        c2 = -0.68;
        c3 = -0.42;
      }
      const f = this.buildArticulatedFinger(l1, l2, l3, rad, c1, c2, c3);
      f.mcp.position.set(isRight && idx === 0 ? -0.025 : fx, 0.005, -0.028);
      wrist.add(f.mcp);
      return f;
    });

    // Articulated 3-segment thumb with visible CMC saddle joint ball for opposition/pinching
    const thumbCmc = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 12, 10), this.gloveMat);
    thumbCmc.position.set(-s * 0.034, 0.004, 0.008);
    wrist.add(thumbCmc);
    const thumb = this.buildArticulatedFinger(
      0.026,
      0.022,
      0.016,
      0.0098,
      isRight ? -0.44 : -0.24,
      isRight ? -0.56 : -0.32,
      isRight ? -0.28 : -0.18
    );
    thumb.mcp.position.set(-s * 0.036, 0.006, 0.004);
    thumb.baseYaw = s * 0.56;
    thumb.mcp.rotation.y = thumb.baseYaw;
    wrist.add(thumb.mcp);

    // Internal articulated carpal bone cluster (8 bones) + 5 metacarpal shafts (1 draw call + 5 shafts)
    const carpalMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.0065, 1), this.boneMat, 8);
    const cd = new THREE.Object3D();
    for (let cIdx = 0; cIdx < 8; cIdx++) {
      const row = cIdx < 4 ? 0 : 1;
      const col = cIdx % 4;
      cd.position.set(-0.02 + col * 0.013, 0.004 - row * 0.004, 0.044 + row * 0.014);
      cd.rotation.set(cIdx * 0.4, cIdx * 0.7, 0);
      cd.scale.set(1.1, 0.85, 1.0);
      cd.updateMatrix();
      carpalMesh.setMatrixAt(cIdx, cd.matrix);
    }
    carpalMesh.instanceMatrix.needsUpdate = true;
    carpalMesh.computeBoundingSphere();
    wrist.add(carpalMesh);

    // 5 internal metacarpal bone shafts + 5 dynamic extensor tendon cords flexing visibly on dorsal skin
    const metaXs = [-0.024, -0.008, 0.008, 0.024, -s * 0.032];
    for (let m = 0; m < 5; m++) {
      const isThumbM = m === 4;
      const mx = metaXs[m];
      const metaBone = new THREE.Mesh(
        new THREE.CapsuleGeometry(isThumbM ? 0.0044 : 0.0038, isThumbM ? 0.034 : 0.056, 5, 8),
        this.boneMat
      );
      metaBone.rotation.x = Math.PI / 2;
      if (isThumbM) metaBone.rotation.z = s * 0.45;
      metaBone.position.set(mx, 0.003, isThumbM ? 0.024 : 0.008);
      wrist.add(metaBone);

      // Visible dynamic dorsal extensor tendon cord seated along back of hand/knuckle seam
      if (!isThumbM) {
        const extTendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.068, 4, 8), this.tendonMat);
        extTendon.rotation.x = Math.PI / 2;
        const baseY = 0.0245;
        extTendon.position.set(mx * 0.96, baseY, 0.012);
        wrist.add(extTendon);
        this.handTendons.push({ mesh: extTendon, baseY, fingerIdx: m, isRight });
      }
    }

    // Ribbed crimson/accent elastic wrist cuff matching fingerless glove photo + Velcro strap & buckle
    const wristJointBall = new THREE.Mesh(new THREE.SphereGeometry(0.0385, 18, 12), this.gloveMat);
    wristJointBall.position.set(0, -0.004, 0.068);
    arm.add(wristJointBall);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.0445, 0.072, 28, 1, false), this.gloveCuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.004, 0.092);
    arm.add(cuff);
    const cuffRimFront = new THREE.Mesh(new THREE.TorusGeometry(0.0428, 0.0035, 8, 24), this.gloveMat);
    cuffRimFront.position.set(0, -0.004, 0.058);
    arm.add(cuffRimFront);
    const cuffRimBack = new THREE.Mesh(new THREE.TorusGeometry(0.0442, 0.0042, 8, 24), this.gloveMat);
    cuffRimBack.position.set(0, -0.004, 0.126);
    arm.add(cuffRimBack);
    // Low-profile Velcro closure strap + steel buckle + crimson pull tab
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.0448, 0.0048, 8, 24), this.gloveMat);
    strap.position.set(0, -0.004, 0.076);
    arm.add(strap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.0075, 0.013), this.steelMat);
    buckle.position.set(s * 0.039, 0.017, 0.076);
    buckle.rotation.z = s * -0.5;
    arm.add(buckle);
    const pullTab = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0018, 6, 12), this.opAccentMat);
    pullTab.position.set(0, -0.045, 0.124);
    pullTab.rotation.x = Math.PI / 2;
    arm.add(pullTab);
    // Operator-reactive subtle wrist collar ring (rare+ / mythic operators)
    const wristCollar = new THREE.Mesh(new THREE.TorusGeometry(0.0462, 0.0024, 8, 24), this.opVisorMat);
    wristCollar.position.set(0, -0.004, 0.068);
    arm.add(wristCollar);
    this.handPulseParts.push(wristCollar);

    // Left wrist tactical military chronograph watch — seated flush on BARE WRIST SKIN (z = 0.158, zero cuff clipping!)
    if (!isRight) {
      const wz = 0.158;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.0405, 0.0046, 10, 28), this.secondaryMat);
      band.position.set(0, -0.005, wz);
      arm.add(band);
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0195, 0.0095, 24), this.steelMat);
      bezel.position.set(0, 0.040, wz);
      arm.add(bezel);
      const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0022, 8, 24), this.secondaryMat);
      bezelRing.rotation.x = Math.PI / 2;
      bezelRing.position.set(0, 0.045, wz);
      arm.add(bezelRing);
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.015, 24),
        new THREE.MeshBasicMaterial({ color: 0x09161e })
      );
      dial.rotation.x = -Math.PI / 2;
      dial.position.set(0, 0.0462, wz);
      arm.add(dial);
      const tickMat = this.opWatchTickMat;
      const tickGeo = new THREE.BoxGeometry(0.0012, 0.0008, 0.0028);
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        const t = new THREE.Mesh(tickGeo, tickMat);
        t.position.set(Math.sin(a) * 0.0122, 0.0466, wz - Math.cos(a) * 0.0122);
        t.rotation.y = -a;
        if (h % 3 === 0) t.scale.set(1.4, 1, 1.45);
        arm.add(t);
      }
      for (const cz of [-0.006, 0, 0.006]) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0055, 8), this.steelMat);
        crown.rotation.z = Math.PI / 2;
        crown.position.set(0.02, 0.041, wz + cz);
        arm.add(crown);
      }
      const bzTeeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0014, 0.0035, 0.0014), this.opAccentMat, 36);
      const bzd = new THREE.Object3D();
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        bzd.position.set(Math.sin(a) * 0.019, 0.0415, wz - Math.cos(a) * 0.019);
        bzd.rotation.set(0, -a, 0);
        bzd.updateMatrix();
        bzTeeth.setMatrixAt(k, bzd.matrix);
      }
      bzTeeth.instanceMatrix.needsUpdate = true;
      bzTeeth.computeBoundingSphere();
      arm.add(bzTeeth);
      for (const lz of [wz - 0.008, wz + 0.008]) {
        const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.003, 0.004), this.secondaryMat);
        keeper.position.set(0, -0.044, lz);
        arm.add(keeper);
      }
      const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0016, 0.0105), tickMat);
      hand1.position.set(0.0028, 0.047, wz - 0.003);
      hand1.rotation.y = -0.6;
      arm.add(hand1);
      const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0014, 0.008), this.opAccentMat);
      hand2.position.set(-0.0022, 0.0472, wz + 0.001);
      hand2.rotation.y = 1.1;
      arm.add(hand2);
      const centerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.0018, 8), this.steelMat);
      centerPin.position.set(0, 0.0476, wz);
      arm.add(centerPin);
    }

    // Bare tanned muscular wrist, styloid joint bumps & seamless wrist-to-forearm bridge sphere (zero gap on sharp bends!)
    const wristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.0415, 0.0395, 0.088, 28), this.skinMat);
    wristSkin.rotation.x = Math.PI / 2;
    wristSkin.position.set(0, -0.005, 0.156);
    arm.add(wristSkin);
    const wristBridge = new THREE.Mesh(new THREE.SphereGeometry(0.0422, 22, 16), this.skinMat);
    wristBridge.position.set(0, -0.005, 0.168);
    arm.add(wristBridge);
    // Anatomical ulnar & radial wrist bone joint bumps + flex crease rings
    for (const bs of [-1, 1]) {
      const styloid = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), this.skinMat);
      styloid.scale.set(0.75, 0.9, 1.35);
      styloid.position.set(bs * 0.039, 0.002, 0.138);
      arm.add(styloid);
    }
    for (const cz of [0.132, 0.141]) {
      const wCrease = new THREE.Mesh(new THREE.TorusGeometry(0.0405, 0.00095, 6, 24), this.skinCreaseMat);
      wCrease.position.set(0, -0.005, cz);
      arm.add(wCrease);
    }

    // Instanced metallic micro-studs along the ribbed cuff rear hem (1 draw call!)
    const cuffStuds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0016, 6, 6), this.steelMat, 12);
    const csd = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      csd.position.set(Math.cos(a) * 0.0446, -0.004 + Math.sin(a) * 0.0446, 0.122);
      csd.updateMatrix();
      cuffStuds.setMatrixAt(i, csd.matrix);
    }
    cuffStuds.instanceMatrix.needsUpdate = true;
    cuffStuds.computeBoundingSphere();
    arm.add(cuffStuds);

    // Sculpted anatomical bare forearm (LatheGeometry with tapered wrist, pronator fullness & muscular brachioradialis curve)
    // Anchored at wrist (0, -0.005, 0.158) and angled cleanly toward bottom-screen shoulder pockets like Standoff 2!
    const forearmPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0385, 0.0),
      new THREE.Vector2(0.0398, 0.04),
      new THREE.Vector2(0.0432, 0.095),
      new THREE.Vector2(0.0495, 0.16),
      new THREE.Vector2(0.0568, 0.235),
      new THREE.Vector2(0.0638, 0.32),
      new THREE.Vector2(0.0672, 0.40),
      new THREE.Vector2(0.0702, 0.50),
      new THREE.Vector2(0.0725, 0.62),
    ];
    const forearmGeo = new THREE.LatheGeometry(forearmPts, 36);
    forearmGeo.rotateX(Math.PI / 2);
    const forearm = new THREE.Mesh(forearmGeo, this.skinMat);
    forearm.scale.set(0.94, 1.04, 1.0);
    forearm.position.set(0, -0.005, 0.158);
    forearm.rotation.set(isRight ? -0.26 : -0.18, isRight ? 0.26 : -0.1, 0);
    arm.add(forearm);

    // Internal articulating Radius & Ulna forearm bones with wrist styloid heads (rotate subtly on pronation/recoil)
    const ruGroup = new THREE.Group();
    const radiusBone = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.46, 6, 10), this.boneMat);
    radiusBone.rotation.x = Math.PI / 2;
    radiusBone.position.set(-s * 0.016, 0.0, 0.27);
    ruGroup.add(radiusBone);
    const ulnaBone = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.48, 6, 10), this.boneMat);
    ulnaBone.rotation.x = Math.PI / 2;
    ulnaBone.position.set(s * 0.017, -0.004, 0.28);
    ruGroup.add(ulnaBone);
    const ulnaHead = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), this.boneMat);
    ulnaHead.position.set(s * 0.017, -0.004, 0.035);
    ruGroup.add(ulnaHead);
    forearm.add(ruGroup);
    this.radiusUlnaPivots.push({ group: ruGroup, isRight });

    // Subtle brachioradialis muscular ridge blending smoothly into the sculpted forearm profile
    const muscleContour = new THREE.Mesh(new THREE.SphereGeometry(0.039, 20, 14), this.skinMat);
    muscleContour.scale.set(0.8, 0.64, 3.8);
    muscleContour.position.set(s * 0.011, 0.013, 0.25);
    forearm.add(muscleContour);

    // Subtle dorsal tendon ridge leading down from wrist
    const tendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.145, 6, 10), this.skinMat);
    tendon.rotation.x = Math.PI / 2;
    tendon.position.set(s * 0.007, 0.035, 0.095);
    forearm.add(tendon);

    // Rolled-up dark-navy tactical combat shirt sleeve pushed cleanly back to z = 0.42 so sunlit bare forearm frames the weapon!
    const rolledCuff1 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 10, 24), this.sleeveMat);
    rolledCuff1.position.set(0, 0, 0.42);
    const rolledCuff2 = new THREE.Mesh(new THREE.TorusGeometry(0.073, 0.016, 10, 24), this.sleeveMat);
    rolledCuff2.position.set(0, 0, 0.452);
    const shirtSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.072, 0.28, 26),
      this.sleeveMat
    );
    shirtSleeve.rotation.x = Math.PI / 2;
    shirtSleeve.position.set(0, 0, 0.59);
    forearm.add(rolledCuff1, rolledCuff2, shirtSleeve);

    // Compact tactical forearm tech rail seated FLUSH on outer forearm surface (mythic/heavy operators)
    const exoRail = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.014, 0.20), this.opArmorPlateMat);
    exoRail.position.set(s * 0.049, 0.016, 0.17);
    forearm.add(exoRail);
    const exoGlow = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.0035, 0.15), this.opVisorMat);
    exoGlow.position.set(s * 0.050, 0.023, 0.17);
    forearm.add(exoGlow);
    this.handExoParts.push(exoRail);
    this.handPulseParts.push(exoGlow);

    // Photorealistic skin veins, 780 micro-hairs (mounted flush on sculpted forearm!), cuff & backhand stitches, rivets, paracord bracelet & watch dome
    addHandMicroDetail(arm, wrist, isRight, this.steelMat, this.secondaryMat, this.skinMat, forearm);

    // Evolvable articulated joint hardware (Tier 1..4: hinges, telescoping servo pistons, exo plates, cyber conduits)
    const evoRig = buildHandEvolutionRig(arm, wrist, fingers, thumb, isRight, this.steelMat);
    applyHandEvolutionTier(evoRig, this.handTier);
    this.evoRigs.push({ rig: evoRig, isRight });

    return { arm, wrist, fingers, thumb };
  }

  /** Machined Picatinny rail teeth rendered in 1 draw call via InstancedMesh */
  private addPicatinnyRail(
    parent: THREE.Object3D,
    x: number,
    y: number,
    zStart: number,
    zEnd: number,
    teeth: number,
    width = 0.032,
    rotZ = 0
  ): void {
    const geo = new THREE.BoxGeometry(width, 0.0065, 0.0068);
    const mesh = new THREE.InstancedMesh(geo, this.secondaryMat, teeth);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < teeth; i++) {
      const t = teeth <= 1 ? 0.5 : i / (teeth - 1);
      dummy.position.set(x, y, THREE.MathUtils.lerp(zStart, zEnd, t));
      dummy.rotation.set(0, 0, rotZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }

  /** Instanced hex receiver fasteners & bolts (1 draw call) */
  private addMicroScrews(parent: THREE.Object3D, coords: [number, number, number, 'x' | 'y' | 'z'][]): void {
    if (!coords.length) return;
    const geo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.004, 6);
    const mesh = new THREE.InstancedMesh(geo, this.steelMat, coords.length);
    const d = new THREE.Object3D();
    coords.forEach(([x, y, z, axis], i) => {
      d.position.set(x, y, z);
      d.rotation.set(axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }

  private addTierAccentStrips(root: THREE.Group, y: number, z: number, len: number, width: number): THREE.Object3D[] {
    const strips: THREE.Object3D[] = [];
    for (const sx of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, len), this.accentMat);
      st.position.set(sx * width, y, z);
      root.add(st);
      strips.push(st);
    }
    return strips;
  }

  private buildHoloSight(): THREE.Group {
    const s = new THREE.Group();
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.072), this.secondaryMat);
    s.add(mount);
    const hoodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.036, 0.064), this.secondaryMat);
    hoodLeft.position.set(-0.021, 0.024, 0);
    s.add(hoodLeft);
    const hoodRight = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.036, 0.064), this.secondaryMat);
    hoodRight.position.set(0.021, 0.024, 0);
    s.add(hoodRight);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.0475, 0.0055, 0.064), this.secondaryMat);
    hoodTop.position.set(0, 0.0415, 0);
    s.add(hoodTop);
    // Thin machined accent trims & windage/elevation turrets instead of flat boxy yellow block
    for (const sx of [-0.0242, 0.0242]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.004, 0.05), this.accentMat);
      strip.position.set(sx, 0.028, 0);
      s.add(strip);
    }
    const qdLever = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.022), this.steelMat);
    qdLever.position.set(-0.025, 0.004, 0.006);
    s.add(qdLever);
    const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 10), this.steelMat);
    elevTurret.position.set(0, 0.045, 0.018);
    s.add(elevTurret);
    const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 10), this.steelMat);
    windTurret.rotation.z = Math.PI / 2;
    windTurret.position.set(0.025, 0.016, 0.012);
    s.add(windTurret);
    this.addMicroScrews(s, [
      [-0.024, 0.004, -0.022, 'x'],
      [-0.024, 0.004, 0.022, 'x'],
      [0.024, 0.004, -0.022, 'x'],
      [0.024, 0.004, 0.022, 'x'],
      [-0.022, 0.038, -0.028, 'x'],
      [0.022, 0.038, -0.028, 'x'],
    ]);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.03), this.opticGlassMat);
    lens.position.set(0, 0.024, -0.032);
    s.add(lens);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.0055, 0.0068, 16),
      new THREE.MeshBasicMaterial({ color: 0xe52d3c, side: THREE.DoubleSide })
    );
    ring.position.set(0, 0.024, -0.01);
    s.add(ring);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0018, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff5a67 })
    );
    dot.position.set(0, 0.024, -0.01);
    s.add(dot);
    return s;
  }

  private buildVx9(): WeaponRig {
    const root = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.078, 0.34), this.primaryMat);
    rec.position.set(0, 0, -0.08);
    root.add(rec);

    // Flared magwell & ejection port recess
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.08), this.primaryMat);
    magwell.position.set(0, -0.042, -0.13);
    root.add(magwell);
    const eject = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.075), this.steelMat);
    eject.position.set(0.028, 0.016, -0.08);
    root.add(eject);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.24), this.secondaryMat);
    rail.position.set(0, 0.044, -0.31);
    root.add(rail);
    this.addPicatinnyRail(root, 0, 0.052, -0.19, -0.46, 16, 0.028);
    this.addPicatinnyRail(root, -0.028, 0.004, -0.25, -0.45, 11, 0.018, Math.PI / 2);

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.044, 0.235), this.woodMat);
    handguard.position.set(0, -0.008, -0.355);
    root.add(handguard);
    this.vx9WoodParts.push(handguard);
    // Contoured upper laminated walnut gas-tube handguard & metal retaining collar
    const upperWood = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.023, 0.195, 14), this.woodMat);
    upperWood.rotation.x = Math.PI / 2;
    upperWood.scale.set(1.06, 0.82, 1.0);
    upperWood.position.set(0, 0.024, -0.34);
    root.add(upperWood);
    this.vx9WoodParts.push(upperWood);
    const hgCap = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.054, 0.018), this.secondaryMat);
    hgCap.position.set(0, 0.002, -0.472);
    root.add(hgCap);
    // Vented lower handguard side grooves
    for (let i = 0; i < 4; i++) {
      for (const sx of [-0.026, 0.026]) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.022), this.secondaryMat);
        slot.position.set(sx, -0.004, -0.28 - i * 0.042);
        root.add(slot);
      }
    }

    // Curved ribbed stamped gunmetal dust cover (matches hero rifle foreground in reference photo!)
    const dustCoverGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.26, 16, 1, false, -Math.PI * 0.5, Math.PI);
    dustCoverGeo.rotateX(-Math.PI / 2);
    const dustCover = new THREE.Mesh(dustCoverGeo, this.primaryMat);
    dustCover.position.set(0, 0.032, -0.05);
    root.add(dustCover);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.0284, 0.0022, 6, 14, Math.PI),
        this.primaryMat
      );
      rib.position.set(0, 0.032, 0.045 - i * 0.036);
      root.add(rib);
    }
    // Rear dust-cover release latch button & riveted receiver trunnion plates
    const coverLatch = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.016), this.steelMat);
    coverLatch.position.set(0, 0.012, 0.095);
    root.add(coverLatch);

    // Forward assist, brass deflector & ambidextrous selector
    const forwardAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.022, 10), this.steelMat);
    forwardAssist.rotation.x = Math.PI / 2;
    forwardAssist.position.set(0.031, 0.012, -0.01);
    root.add(forwardAssist);
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.018), this.secondaryMat);
    deflector.position.set(0.03, 0.016, -0.032);
    root.add(deflector);
    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.007, 0.02), this.steelMat);
    selector.position.set(0, -0.008, 0.02);
    root.add(selector);
    // Micro hex receiver screws along upper/lower rail seams (1 draw call!)
    this.addMicroScrews(root, [
      [-0.029, 0.028, 0.02, 'x'], [-0.029, 0.028, -0.05, 'x'], [-0.029, 0.028, -0.14, 'x'],
      [0.029, 0.028, 0.02, 'x'], [0.029, 0.028, -0.14, 'x'], [-0.029, -0.022, -0.09, 'x'],
      [-0.027, 0.024, -0.26, 'x'], [-0.027, 0.024, -0.35, 'x'], [-0.027, 0.024, -0.44, 'x'],
      [0.027, 0.024, -0.26, 'x'], [0.027, 0.024, -0.35, 'x'], [0.027, 0.024, -0.44, 'x'],
    ]);

    // Side PEQ laser box with dark smoked IR glass lens (no neon cartoon glow)
    const peq = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.075), this.secondaryMat);
    peq.position.set(0.036, 0.012, -0.39);
    root.add(peq);
    const peqLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.0055, 10),
      new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.14, metalness: 0.85 })
    );
    peqLens.position.set(0.036, 0.012, -0.4285);
    root.add(peqLens);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.22, 14), this.secondaryMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.008, -0.5);
    root.add(barrel);

    // Classic hooded twin-ear front sight post framing the barrel silhouette
    const fsBase = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.044, 0.024), this.secondaryMat);
    fsBase.position.set(0, 0.03, -0.53);
    root.add(fsBase);
    for (const sx of [-0.0085, 0.0085]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.0036, 0.034, 0.018), this.secondaryMat);
      ear.position.set(sx, 0.056, -0.53);
      ear.rotation.z = sx > 0 ? 0.14 : -0.14;
      root.add(ear);
    }
    const fsPin = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0016, 0.024, 8), this.steelMat);
    fsPin.position.set(0, 0.056, -0.53);
    root.add(fsPin);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.085, 16), this.secondaryMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.008, -0.615);
    root.add(suppressor);
    for (let i = 0; i < 4; i++) {
      const flute = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0018, 6, 16), this.steelMat);
      flute.position.set(0, 0.008, -0.585 - i * 0.02);
      root.add(flute);
    }

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.105, 0.046), this.secondaryMat);
    grip.position.set(0, -0.08, 0.02);
    grip.rotation.x = 0.26;
    root.add(grip);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.128, 0.06), this.secondaryMat);
    mag.position.set(0, -0.086, -0.135);
    mag.rotation.x = 0.14;
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, 0.062), this.accentMat);
      rib.position.y = -0.035 + i * 0.028;
      mag.add(rib);
    }
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.068), this.steelMat);
    basePlate.position.y = -0.066;
    mag.add(basePlate);
    root.add(mag);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.018, 0.048), this.accentMat);
    bolt.position.set(0.018, 0.026, -0.06);
    root.add(bolt);

    // Compact rear tangent sight block in front of ribbed dust cover
    const rearBlock = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.048), this.secondaryMat);
    rearBlock.position.set(0, 0.044, -0.205);
    root.add(rearBlock);

    const holo = this.buildHoloSight();
    holo.scale.setScalar(0.86);
    holo.position.set(0, 0.055, -0.22);
    root.add(holo);

    const tierStrips = this.addTierAccentStrips(root, 0.008, -0.22, 0.42, 0.03);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.008, -0.665);
    root.add(muzzle);

    return {
      root, mag, bolt, muzzle, tierStrips,
      magRestPos: mag.position.clone(),
      boltRestZ: bolt.position.z,
      hipPos: new THREE.Vector3(0.172, -0.146, -0.208),
      adsPos: new THREE.Vector3(0, -0.076, -0.235),
      hipRot: new THREE.Euler(0.016, 0.044, -0.028),
      rightHandRestPos: new THREE.Vector3(0.039, -0.076, 0.046),
      rightHandRestRot: new THREE.Euler(0.22, -0.12, -1.26),
      leftHandRestPos: new THREE.Vector3(-0.046, -0.028, -0.266),
      leftHandRestRot: new THREE.Euler(0.16, -0.24, 1.06),
    };
  }

  private buildBreaker12(): WeaponRig {
    const root = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.078, 0.31), this.primaryMat);
    rec.position.set(0, 0, -0.06);
    root.add(rec);

    // Side saddle shell rack (4 red 12-gauge shells with brass rim caps)
    const brassRimMat = new THREE.MeshStandardMaterial({ color: 0xc8a448, roughness: 0.3, metalness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.042, 12),
        new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.4, metalness: 0.25 })
      );
      sh.position.set(-0.034, 0.0, -0.02 - i * 0.024);
      root.add(sh);
      const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.01, 12), brassRimMat);
      brass.position.set(-0.034, -0.021, -0.02 - i * 0.024);
      root.add(brass);
    }
    // Receiver cross-pins + Picatinny top rail teeth
    for (const pz of [-0.01, -0.11]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.064, 8), this.steelMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, -0.012, pz);
      root.add(pin);
    }
    this.addPicatinnyRail(root, 0, 0.043, 0.06, -0.18, 12, 0.03);

    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.36), this.primaryMat);
    heatShield.position.set(0, 0.036, -0.34);
    root.add(heatShield);
    // Perforated cooling vent slots along heat shield
    for (let i = 0; i < 9; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.014), this.secondaryMat);
      vent.position.set(0, 0.042, -0.19 - i * 0.036);
      root.add(vent);
    }

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.02, 0.47, 16), this.steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.365);
    root.add(barrel);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.39, 14), this.secondaryMat);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.022, -0.335);
    root.add(magTube);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.054, 0.175), this.accentMat);
    bolt.position.set(0, -0.028, -0.3);
    for (let i = 0; i < 6; i++) {
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.057, 0.007), this.secondaryMat);
      groove.position.z = -0.062 + i * 0.025;
      bolt.add(groove);
    }
    root.add(bolt);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.04), new THREE.MeshBasicMaterial({ color: 0xe52d3c }));
    mag.position.set(0.02, -0.02, -0.08);
    mag.visible = false;
    root.add(mag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.048), this.secondaryMat);
    grip.position.set(0, -0.072, 0.05);
    grip.rotation.x = 0.34;
    root.add(grip);

    const rearRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 12), this.accentMat);
    rearRing.position.set(0, 0.052, 0.02);
    root.add(rearRing);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    bead.position.set(0, 0.052, -0.56);
    root.add(bead);

    const tierStrips = this.addTierAccentStrips(root, 0.016, -0.14, 0.28, 0.032);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.018, -0.625);
    root.add(muzzle);

    return {
      root, mag, bolt, muzzle, tierStrips,
      magRestPos: mag.position.clone(),
      boltRestZ: bolt.position.z,
      hipPos: new THREE.Vector3(0.178, -0.154, -0.208),
      adsPos: new THREE.Vector3(0, -0.054, -0.235),
      hipRot: new THREE.Euler(0.014, 0.046, -0.026),
      rightHandRestPos: new THREE.Vector3(0.042, -0.074, 0.072),
      rightHandRestRot: new THREE.Euler(0.28, -0.12, -1.26),
      leftHandRestPos: new THREE.Vector3(-0.048, -0.044, -0.262),
      leftHandRestRot: new THREE.Euler(0.14, -0.22, 1.18),
      isShotgun: true,
    };
  }

  private buildSparrow(): WeaponRig {
    const root = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.092, 0.29), this.primaryMat);
    rec.position.set(0, 0, -0.06);
    root.add(rec);

    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.14), this.secondaryMat);
    shroud.position.set(0, 0.008, -0.25);
    root.add(shroud);
    this.addPicatinnyRail(root, 0, 0.049, 0.06, -0.28, 16, 0.028);
    // Cooling gills & angled tactical foregrip
    for (let i = 0; i < 4; i++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.012), this.steelMat);
      gill.position.set(0, 0.01, -0.2 - i * 0.026);
      root.add(gill);
    }
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.062, 0.032), this.secondaryMat);
    foregrip.position.set(0, -0.052, -0.24);
    foregrip.rotation.x = -0.35;
    root.add(foregrip);
    const slingLoop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 12), this.steelMat);
    slingLoop.position.set(-0.03, 0.012, 0.06);
    root.add(slingLoop);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.12, 14), this.steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.35);
    root.add(barrel);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.125, 0.046), this.secondaryMat);
    mag.position.set(0, -0.085, 0.08);
    const magWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.052, 0.016),
      new THREE.MeshStandardMaterial({ color: 0xc8a448, roughness: 0.35, metalness: 0.85 })
    );
    magWindow.position.y = -0.01;
    mag.add(magWindow);
    root.add(mag);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.016, 0.036), this.accentMat);
    bolt.position.set(0.012, 0.032, -0.14);
    root.add(bolt);

    const holo = this.buildHoloSight();
    holo.scale.setScalar(0.84);
    holo.position.set(0, 0.048, -0.08);
    root.add(holo);

    const tierStrips = this.addTierAccentStrips(root, 0.012, -0.12, 0.26, 0.029);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.012, -0.43);
    root.add(muzzle);

    return {
      root, mag, bolt, muzzle, tierStrips,
      magRestPos: mag.position.clone(),
      boltRestZ: bolt.position.z,
      hipPos: new THREE.Vector3(0.158, -0.142, -0.198),
      adsPos: new THREE.Vector3(0, -0.068, -0.215),
      hipRot: new THREE.Euler(0.018, 0.048, -0.028),
      rightHandRestPos: new THREE.Vector3(0.036, -0.07, 0.03),
      rightHandRestRot: new THREE.Euler(0.2, -0.14, -1.28),
      leftHandRestPos: new THREE.Vector3(-0.04, -0.04, -0.206),
      leftHandRestRot: new THREE.Euler(0.18, -0.28, 1.08),
    };
  }

  private buildLongbow(): WeaponRig {
    const root = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.078, 0.37), this.primaryMat);
    rec.position.set(0, 0, -0.1);
    root.add(rec);

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.29), this.primaryMat);
    handguard.position.set(0, 0.004, -0.4);
    root.add(handguard);

    this.addPicatinnyRail(root, 0, 0.042, 0.06, -0.52, 26, 0.032);

    // Folded bipod legs with swivel springs & rubber feet
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 10), this.secondaryMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(sx * 0.026, -0.028, -0.47);
      root.add(leg);
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0018, 6, 10), this.steelMat);
      spring.position.set(sx * 0.026, -0.028, -0.41);
      root.add(spring);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 10), this.glovePadMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(sx * 0.026, -0.028, -0.55);
      root.add(foot);
    }

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.42, 16), this.steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.68);
    root.add(barrel);
    // Fluted barrel cooling rings
    for (let i = 0; i < 6; i++) {
      const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0018, 6, 16), this.secondaryMat);
      bRing.position.set(0, 0.01, -0.52 - i * 0.048);
      root.add(bRing);
    }

    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.064), this.accentMat);
    brake.position.set(0, 0.01, -0.9);
    root.add(brake);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.095, 0.058), this.secondaryMat);
    mag.position.set(0, -0.074, -0.16);
    root.add(mag);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.052), this.steelMat);
    bolt.position.set(0.02, 0.022, -0.06);
    root.add(bolt);

    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 0.078, -0.09);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.21, 20), this.secondaryMat);
    tube.rotation.x = Math.PI / 2;
    scopeGroup.add(tube);
    const sunshade = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.022, 0.07, 20), this.accentMat);
    sunshade.rotation.x = Math.PI / 2;
    sunshade.position.z = -0.12;
    scopeGroup.add(sunshade);
    const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.048, 20), this.accentMat);
    eyepiece.rotation.x = Math.PI / 2;
    eyepiece.position.z = 0.11;
    scopeGroup.add(eyepiece);
    const turTop = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 16), this.steelMat);
    turTop.position.set(0, 0.028, 0);
    scopeGroup.add(turTop);
    const turSide = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 16), this.steelMat);
    turSide.rotation.z = Math.PI / 2;
    turSide.position.set(0.028, 0, 0);
    scopeGroup.add(turSide);
    const throwLever = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.022, 0.005), this.steelMat);
    throwLever.position.set(-0.022, 0.022, 0.068);
    throwLever.rotation.z = 0.55;
    scopeGroup.add(throwLever);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), this.opticGlassMat);
    lens.position.z = -0.156;
    scopeGroup.add(lens);
    root.add(scopeGroup);

    const tierStrips = this.addTierAccentStrips(root, 0.01, -0.25, 0.52, 0.029);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.01, -0.94);
    root.add(muzzle);

    return {
      root, mag, bolt, muzzle, tierStrips,
      magRestPos: mag.position.clone(),
      boltRestZ: bolt.position.z,
      hipPos: new THREE.Vector3(0.172, -0.15, -0.208),
      adsPos: new THREE.Vector3(0, -0.078, -0.16),
      hipRot: new THREE.Euler(0.014, 0.04, -0.024),
      rightHandRestPos: new THREE.Vector3(0.039, -0.074, 0.056),
      rightHandRestRot: new THREE.Euler(0.24, -0.12, -1.26),
      leftHandRestPos: new THREE.Vector3(-0.046, -0.028, -0.292),
      leftHandRestRot: new THREE.Euler(0.16, -0.24, 1.08),
      hideOnFullAds: true,
    };
  }

  private buildSkylance(): WeaponRig {
    const root = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.86, 20), this.primaryMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, -0.26);
    root.add(tube);
    // Ribbed launch tube reinforcement collars
    for (let i = 0; i < 6; i++) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0615, 0.005, 8, 20), this.secondaryMat);
      collar.position.set(0, 0.02, -0.02 - i * 0.12);
      root.add(collar);
    }
    // Flared rear venturi exhaust ring
    const venturi = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.075, 20), this.secondaryMat);
    venturi.rotation.x = Math.PI / 2;
    venturi.position.set(0, 0.02, 0.19);
    root.add(venturi);
    // Flip-up carry handle bar
    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.22), this.steelMat);
    handleBar.position.set(0, 0.105, -0.28);
    root.add(handleBar);
    for (const hz of [-0.18, -0.38]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.016), this.secondaryMat);
      post.position.set(0, 0.088, hz);
      root.add(post);
    }

    const ringFront = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.08, 20), this.secondaryMat);
    ringFront.rotation.x = Math.PI / 2;
    ringFront.position.set(0, 0.02, -0.66);
    root.add(ringFront);

    const opticPod = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.084, 0.17), this.secondaryMat);
    opticPod.position.set(-0.068, 0.062, -0.22);
    root.add(opticPod);
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0038, 8, 20), this.steelMat);
    lensRing.position.set(-0.068, 0.068, -0.308);
    root.add(lensRing);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), this.opticGlassMat);
    lens.position.set(-0.068, 0.068, -0.308);
    root.add(lens);

    const mag = new THREE.Mesh(
      new THREE.ConeGeometry(0.044, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0xe52d3c, roughness: 0.35, metalness: 0.45 })
    );
    mag.rotation.x = -Math.PI / 2;
    mag.position.set(0, 0.02, -0.71);
    root.add(mag);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), this.secondaryMat);
    bolt.visible = false;
    root.add(bolt);

    const tierStrips = this.addTierAccentStrips(root, 0.025, -0.3, 0.56, 0.061);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.02, -0.76);
    root.add(muzzle);

    return {
      root, mag, bolt, muzzle, tierStrips,
      magRestPos: mag.position.clone(),
      boltRestZ: 0,
      hipPos: new THREE.Vector3(0.204, -0.148, -0.21),
      adsPos: new THREE.Vector3(0.068, -0.068, -0.18),
      hipRot: new THREE.Euler(0.012, 0.038, -0.02),
      rightHandRestPos: new THREE.Vector3(0.052, -0.062, -0.036),
      rightHandRestRot: new THREE.Euler(0.18, -0.14, -1.2),
      leftHandRestPos: new THREE.Vector3(-0.068, -0.036, -0.325),
      leftHandRestRot: new THREE.Euler(0.16, -0.22, 1.06),
      hideOnFullAds: true,
    };
  }

  public setCosmetics(finish: WeaponFinishId, glove: GloveStyleId, operatorId?: OperatorId): void {
    const f = WEAPON_FINISHES[finish] || WEAPON_FINISHES.standard;
    const bundle = getSkinTextureBundle(finish);

    this.primaryMat.color.setHex(0xffffff);
    this.primaryMat.map = bundle.map;
    this.primaryMat.bumpMap = bundle.bumpMap;
    this.primaryMat.bumpScale = 0.014;
    this.primaryMat.roughnessMap = bundle.roughnessMap;
    this.primaryMat.metalness = bundle.metalness;
    this.primaryMat.roughness = bundle.roughness;
    this.primaryMat.emissiveMap = bundle.emissiveMap ?? null;
    this.primaryMat.emissive.setHex(bundle.emissive);
    this.primaryMat.emissiveIntensity = bundle.emissiveIntensity;
    this.primaryMat.clearcoat = bundle.clearcoat;
    this.primaryMat.clearcoatRoughness = bundle.clearcoatRoughness;
    this.primaryMat.needsUpdate = true;

    this.secondaryMat.color.setHex(f.secondary);
    this.accentMat.color.setHex(f.accent);
    if (f.emissive !== undefined) {
      this.accentMat.emissive.setHex(f.emissive);
      this.accentMat.emissiveIntensity = f.emissiveIntensity ?? 1.0;
    } else {
      this.accentMat.emissive.setHex(0x000000);
      this.accentMat.emissiveIntensity = 0;
    }

    // Show laminated walnut hardwood furniture on default Service Steel finish; apply custom skin on others
    const foreMat = finish === 'standard' ? this.woodMat : this.primaryMat;
    for (const part of this.vx9WoodParts) part.material = foreMat;

    // Show glowing tier side strips prominently on rare/epic/legendary/mythic skins
    const showStrips = f.tier !== 'common';
    const stripScaleY = f.tier === 'mythic' ? 1.55 : f.tier === 'legendary' ? 1.25 : 1;
    for (const id of Object.keys(this.weapons) as WeaponId[]) {
      for (const st of this.weapons[id].tierStrips) {
        st.visible = showStrips;
        st.scale.set(1, stripScaleY, 1);
      }
    }

    if (operatorId && OPERATORS[operatorId]) {
      const op = OPERATORS[operatorId];
      const isMythic = op.tier === 'mythic';
      const isHighTier = op.tier === 'epic' || op.tier === 'legendary' || isMythic;
      const isRefDefault = operatorId === 'vex';
      const accentHex = isRefDefault
        ? '#b81d2a'
        : `#${(op.emissive ?? op.visorColor ?? op.accentColor).toString(16).padStart(6, '0')}`;
      const plateHex = isRefDefault || !isMythic ? '#d5d8dc' : '#cdd4dc';

      const fMaps = isRefDefault ? getTacticalCharcoalGloveMaps() : getFingerlessGloveMaps(accentHex, plateHex);
      const cMaps = isRefDefault ? getTacticalCharcoalCuffMaps() : getGloveCuffMaps(accentHex);
      const crestTex = getGloveCrestTexture(accentHex, plateHex);

      this.fingerlessMat.map = fMaps.map;
      this.fingerlessMat.bumpMap = fMaps.bumpMap;
      this.fingerlessMat.roughnessMap = fMaps.roughnessMap;
      this.fingerlessMat.roughness = isRefDefault ? 0.68 : 0.68;
      this.fingerlessMat.metalness = isRefDefault ? 0.08 : 0.16;
      this.fingerlessMat.bumpScale = isRefDefault ? 0.022 : 0.016;
      this.fingerlessMat.needsUpdate = true;

      this.gloveCuffMat.map = cMaps.map;
      this.gloveCuffMat.bumpMap = cMaps.bumpMap;
      this.gloveCuffMat.roughnessMap = cMaps.roughnessMap;
      this.gloveCuffMat.roughness = 0.78;
      this.gloveCuffMat.metalness = isRefDefault ? 0.06 : 0.05;
      this.gloveCuffMat.needsUpdate = true;

      this.gloveCrestMat.map = crestTex;
      this.gloveCrestMat.needsUpdate = true;

      this.sleeveMat.map = this.navyShirtMaps.map;
      this.sleeveMat.bumpMap = this.navyShirtMaps.bumpMap;
      this.sleeveMat.roughnessMap = this.navyShirtMaps.roughnessMap;
      this.sleeveMat.color.setHex(isRefDefault ? 0xffffff : op.sleeve);
      this.sleeveMat.needsUpdate = true;
      this.sleeveDarkMat.color.setHex(op.sleeve).multiplyScalar(0.58);
      this.gloveMat.color.setHex(isRefDefault ? 0x1e2126 : op.glove);
      this.gloveMat.metalness = isMythic ? 0.42 : isRefDefault ? 0.1 : 0.16;
      this.gloveMat.roughness = isMythic ? 0.4 : isRefDefault ? 0.72 : 0.72;
      this.glovePadMat.color.setHex(isRefDefault ? 0x2c3138 : op.glove);
      if (!isRefDefault) this.glovePadMat.color.offsetHSL(0, 0, 0.08);
      this.glovePadMat.roughness = isRefDefault ? 0.66 : 0.8;
      this.knuckleMat.color.setHex(isRefDefault ? 0xffffff : op.knuckle);
      this.knuckleMat.metalness = isMythic ? 0.9 : isRefDefault ? 0.32 : 0.65;
      this.knuckleMat.roughness = isMythic ? 0.2 : isRefDefault ? 0.38 : 0.34;
      this.opAccentMat.color.setHex(isRefDefault ? 0xf4b400 : op.accentColor);
      this.opArmorPlateMat.color.setHex(op.armourColor).offsetHSL(0, 0, 0.06);
      this.opVisorMat.color.setHex(isRefDefault ? 0x22d3ee : op.visorColor);
      this.opVisorMat.emissive.setHex(isRefDefault ? 0x22d3ee : (op.emissive ?? op.visorColor));
      this.opVisorMat.emissiveIntensity = isMythic ? 1.6 : isHighTier ? 1.05 : 0.4;
      this.opWatchTickMat.color.setHex(isRefDefault ? 0x22d3ee : op.visorColor);

      // Show high-detail Standoff 2 fingerless pebbled-leather gloves with exposed skin fingers & fingernails!
      this.skinMat.color.setHex(operatorId === 'eternity' || operatorId === 'nemesis' ? 0xe0d2ca : 0xffffff);
      this.skinMat.roughness = 0.52;
      this.skinMat.metalness = 0.02;
      this.setFullFingerMode(false);

      if (!isRefDefault && op.emissive !== undefined && isMythic) {
        this.knuckleMat.emissive.setHex(op.emissive);
        this.knuckleMat.emissiveIntensity = 0.6;
      } else {
        this.knuckleMat.emissive.setHex(0x000000);
        this.knuckleMat.emissiveIntensity = 0;
      }

      // Show sleek forearm tech rail on mythic/heavy armor operators; keep clean bare forearms on tactical ops
      const showExo = isMythic || op.helmetStyle === 'heavy';
      for (const part of this.handExoParts) part.visible = showExo;
      for (const part of this.handPulseParts) part.visible = isHighTier;
      for (const part of this.handCrestParts) part.visible = !isRefDefault;
      const glowHex = isRefDefault ? 0x22d3ee : (op.emissive ?? op.visorColor);
      for (const entry of this.evoRigs) {
        entry.rig.jointGlowMat.color.setHex(glowHex);
        entry.rig.jointGlowMat.emissive.setHex(glowHex);
      }
      return;
    }

    const g = GLOVE_STYLES[glove] || GLOVE_STYLES.charcoal;
    const isCharcoal = !GLOVE_STYLES[glove] || glove === 'charcoal';
    const fMaps = isCharcoal ? getTacticalCharcoalGloveMaps() : getFingerlessGloveMaps('#b81d2a', '#d5d8dc');
    const cMaps = isCharcoal ? getTacticalCharcoalCuffMaps() : getGloveCuffMaps('#b81d2a');
    this.fingerlessMat.map = fMaps.map;
    this.fingerlessMat.bumpMap = fMaps.bumpMap;
    this.fingerlessMat.roughnessMap = fMaps.roughnessMap;
    this.fingerlessMat.roughness = isCharcoal ? 0.76 : 0.68;
    this.fingerlessMat.metalness = isCharcoal ? 0.08 : 0.16;
    this.fingerlessMat.needsUpdate = true;
    this.gloveCuffMat.map = cMaps.map;
    this.gloveCuffMat.bumpMap = cMaps.bumpMap;
    this.gloveCuffMat.roughnessMap = cMaps.roughnessMap;
    this.gloveCuffMat.roughness = 0.84;
    this.gloveCuffMat.metalness = isCharcoal ? 0.06 : 0.05;
    this.gloveCuffMat.needsUpdate = true;
    this.gloveCrestMat.map = getGloveCrestTexture('#b81d2a', '#d5d8dc');
    this.gloveCrestMat.needsUpdate = true;

    this.sleeveMat.map = this.navyShirtMaps.map;
    this.sleeveMat.bumpMap = this.navyShirtMaps.bumpMap;
    this.sleeveMat.roughnessMap = this.navyShirtMaps.roughnessMap;
    this.sleeveMat.color.setHex(isCharcoal ? 0xffffff : g.sleeve);
    this.sleeveMat.needsUpdate = true;
    this.sleeveDarkMat.color.setHex(g.sleeve).multiplyScalar(0.65);
    this.gloveMat.color.setHex(isCharcoal ? 0x1e2126 : 0x17181c);
    this.gloveMat.roughness = isCharcoal ? 0.72 : 0.72;
    this.gloveMat.metalness = isCharcoal ? 0.1 : 0.14;
    this.glovePadMat.color.setHex(isCharcoal ? 0x2c3138 : 0x26282e);
    this.glovePadMat.roughness = isCharcoal ? 0.66 : 0.8;
    this.knuckleMat.color.setHex(isCharcoal ? 0xffffff : 0x2d3138);
    this.knuckleMat.roughness = isCharcoal ? 0.38 : 0.34;
    this.knuckleMat.metalness = isCharcoal ? 0.32 : 0.65;
    this.knuckleMat.emissive.setHex(0x000000);
    this.knuckleMat.emissiveIntensity = 0;
    this.opAccentMat.color.setHex(isCharcoal ? 0xf4b400 : 0xe52d3c);
    this.opVisorMat.color.setHex(0x22d3ee);
    this.opVisorMat.emissive.setHex(0x22d3ee);
    this.opVisorMat.emissiveIntensity = 0.4;
    this.opWatchTickMat.color.setHex(0x22d3ee);
    this.skinMat.color.setHex(0xffffff);
    this.skinMat.roughness = 0.52;
    this.skinMat.metalness = 0.02;
    this.setFullFingerMode(false);
    for (const part of this.handExoParts) part.visible = false;
    for (const part of this.handPulseParts) part.visible = false;
    for (const part of this.handCrestParts) part.visible = !isCharcoal;
  }

  public setWeapon(id: WeaponId): void {
    if (this.activeId === id && this.switchPhase === 'none') return;
    if (this.pendingWeaponId === id) return;
    this.reloadActive = false;
    this.heldMag.visible = false;
    this.pendingWeaponId = id;
    this.switchPhase = 'holster';
    this.switchT = 0;
  }

  public triggerFire(kickPitch: number, kickZ: number, moveRatio = 0): void {
    const moveBoost = 1 + moveRatio * 0.65;
    this.recoilPitch = Math.min(0.2, this.recoilPitch + kickPitch * moveBoost);
    this.recoilZ = Math.min(0.14, this.recoilZ + kickZ * (1 + moveRatio * 0.4));
    this.recoilRoll = THREE.MathUtils.clamp(
      this.recoilRoll + (Math.random() - 0.5) * (0.045 + moveRatio * 0.09),
      -0.14,
      0.14
    );
    this.boltKick = 1.0;
    this.triggerPull = 1.0; // crisp 2-stage articulated index trigger squeeze!
    this.shotPulse = Math.min(1.35, this.shotPulse + 0.85);
    this.flashTimer = 0.045;
    if (this.weapons[this.activeId].isShotgun) {
      this.pumpT = 1.0;
    }
    const rig = this.weapons[this.activeId];
    this.muzzleFlash.position.copy(rig.muzzle.position);
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    const s = this.activeId === 'breaker12' ? 1.55 : this.activeId === 'skylance' ? 1.85 : 1.0;
    this.muzzleFlash.scale.set(s, s, s * 1.45);
    this.muzzleFlash.visible = true;
    this.muzzleLight.position.copy(rig.muzzle.position);
    this.muzzleLight.intensity = this.activeId === 'skylance' ? 4.2 : this.activeId === 'breaker12' ? 3.5 : 2.6;
    this.barrelHeat = Math.min(1.0, this.barrelHeat + (this.activeId === 'vx9' ? 0.12 : 0.22));
    this.barrelHeatUniform.value = this.barrelHeat;

    // Eject spinning brass shell casing from right receiver port (skip rocket launcher)
    if (this.activeId !== 'skylance' && this.shellPool.length > 0) {
      const sh = this.shellPool[this.shellCursor % this.shellPool.length];
      this.shellCursor++;
      sh.active = true;
      sh.life = 0.55;
      sh.mesh.position.set(0.028, 0.018, rig.boltRestZ - 0.02);
      sh.mesh.rotation.set(Math.random(), Math.random(), Math.random());
      sh.vx = 1.05 + Math.random() * 0.45;
      sh.vy = 0.85 + Math.random() * 0.45;
      sh.vz = 0.15 + (Math.random() - 0.5) * 0.25;
      sh.rx = 16 + Math.random() * 14;
      sh.ry = 12 + Math.random() * 12;
      sh.rz = 18 + Math.random() * 14;
      sh.mesh.visible = true;
    }
  }

  public startReload(empty: boolean, shellByShell: boolean): void {
    this.reloadActive = true;
    this.reloadEmpty = empty;
    this.reloadShell = shellByShell;
    this.magReleaseT = 1.0;
  }

  public stopReload(): void {
    this.reloadActive = false;
    this.heldMag.visible = false;
    this.heldMag.rotation.set(0, 0, 0);
    this.heldShell.visible = false;
    this.heldShell.rotation.set(0, 0, 0);
    const rig = this.weapons[this.activeId];
    rig.mag.visible = true;
    rig.mag.position.copy(rig.magRestPos);
    rig.mag.rotation.set(0, 0, 0);
  }

  public triggerGrenadeThrow(): void {
    this.grenadeT = 1.0;
    this.handFlexT = 0;
  }

  public setHandTier(tier: HandTier): void {
    this.handTier = tier;
    for (const entry of this.evoRigs) {
      applyHandEvolutionTier(entry.rig, tier);
    }
  }

  public cycleHandTier(): HandTier {
    const next = ((this.handTier % 4) + 1) as HandTier;
    this.setHandTier(next);
    this.triggerHandFlex();
    return next;
  }

  public triggerHandFlex(): void {
    if (this.reloadActive || this.grenadeT > 0) return;
    this.handFlexT = 1.0;
  }

  public isHandFlexing(): boolean {
    return this.handFlexT > 0.01;
  }

  public triggerLandDip(strength = 0.06): void {
    this.landDip = Math.min(0.14, this.landDip + strength);
  }

  public addLookSway(dx: number, dy: number): void {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.45, -0.045, 0.045);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.45, -0.04, 0.04);
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const rig = this.weapons[this.activeId];
    rig.muzzle.getWorldPosition(out);
    return out;
  }

  private applyWeaponLayout(): void {
    const rig = this.weapons[this.activeId];
    this.rightHand.arm.position.copy(rig.rightHandRestPos);
    this.rightHand.arm.rotation.copy(rig.rightHandRestRot);
    this.leftHand.arm.position.copy(rig.leftHandRestPos);
    this.leftHand.arm.rotation.copy(rig.leftHandRestRot);
  }

  public update(
    dt: number,
    opts: {
      isAds: boolean;
      isSprinting: boolean;
      moveSpeedRatio: number;
      grounded: boolean;
      reloadProgress: number;
      reduceMotion: boolean;
      strafeRatio?: number;
      fwdRatio?: number;
      isCrouching?: boolean;
      isSliding?: boolean;
      verticalVel?: number;
    }
  ): void {
    this.idleTime += dt;
    let switchDrop = 0;
    let switchCant = 0;
    if (this.switchPhase === 'holster') {
      this.switchT += dt * 5.8;
      const k = Math.min(1, this.switchT);
      switchDrop = k * k * 0.34;
      switchCant = k * 0.55;
      if (this.switchT >= 1 && this.pendingWeaponId) {
        this.weapons[this.activeId].root.visible = false;
        this.activeId = this.pendingWeaponId;
        this.weapons[this.activeId].root.visible = true;
        this.pendingWeaponId = null;
        this.applyWeaponLayout();
        this.switchPhase = 'draw';
        this.switchT = 0;
      }
    } else if (this.switchPhase === 'draw') {
      this.switchT += dt * 4.4;
      const k = Math.min(1, this.switchT);
      const inv = 1 - k;
      switchDrop = inv * inv * 0.34 - Math.sin(k * Math.PI) * 0.015;
      switchCant = inv * 0.5;
      if (this.switchT >= 1) this.switchPhase = 'none';
    }

    const rig = this.weapons[this.activeId];

    const adsTarget = opts.isAds && !this.reloadActive && this.switchPhase === 'none' ? 1 : 0;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, adsTarget, 15, dt);
    const spTarget = opts.isSprinting && !opts.isAds && !this.reloadActive ? 1 : 0;
    this.sprintBlend = THREE.MathUtils.damp(this.sprintBlend, spTarget, 10, dt);
    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, opts.isCrouching ? 1 : 0, 12, dt);
    this.slideBlend = THREE.MathUtils.damp(this.slideBlend, opts.isSliding ? 1 : 0, 14, dt);

    const hideForScope = !!rig.hideOnFullAds && this.adsBlend > 0.88;
    this.swayPivot.visible = !hideForScope;

    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 14, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12.5, dt);
    this.recoilRoll = THREE.MathUtils.damp(this.recoilRoll, 0, 11.5, dt);
    this.boltKick = THREE.MathUtils.damp(this.boltKick, 0, 22, dt);
    this.triggerPull = THREE.MathUtils.damp(this.triggerPull, 0, 18, dt);
    this.shotPulse = THREE.MathUtils.damp(this.shotPulse, 0, 9.5, dt);
    this.magReleaseT = THREE.MathUtils.damp(this.magReleaseT, 0, 4.2, dt);
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 11, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 11, dt);
    // Second-order silky sway smoothing so fast mouse flicks & touch drags feel weighty like Standoff 2
    this.smoothSwayX = THREE.MathUtils.damp(this.smoothSwayX, this.swayX, 16, dt);
    this.smoothSwayY = THREE.MathUtils.damp(this.smoothSwayY, this.swayY, 16, dt);
    this.swayRoll = THREE.MathUtils.damp(this.swayRoll, this.smoothSwayX * 1.45, 14, dt);
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 10, dt);

    const strafe = opts.strafeRatio ?? 0;
    const fwd = opts.fwdRatio ?? 0;
    const vVel = opts.verticalVel ?? 0;
    const motionDamp = opts.reduceMotion ? 0.15 : 1;
    this.strafeRoll = THREE.MathUtils.damp(this.strafeRoll, -strafe * 0.075 * (1 - this.adsBlend * 0.68) * motionDamp, 10, dt);
    this.strafeShiftX = THREE.MathUtils.damp(this.strafeShiftX, -strafe * 0.02 * (1 - this.adsBlend * 0.74) * motionDamp, 10, dt);
    this.airLagY = THREE.MathUtils.damp(this.airLagY, THREE.MathUtils.clamp(-vVel * 0.0055, -0.04, 0.04) * motionDamp, 9, dt);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 62);
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
    if (this.barrelHeat > 0) {
      this.barrelHeat = Math.max(0, this.barrelHeat - dt * 0.22);
      this.barrelHeatUniform.value = this.barrelHeat;
    }
    for (let i = 0; i < this.shellPool.length; i++) {
      const sh = this.shellPool[i];
      if (!sh.active) continue;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.active = false;
        sh.mesh.visible = false;
        continue;
      }
      sh.vy -= 9.8 * dt;
      sh.mesh.position.x += sh.vx * dt;
      sh.mesh.position.y += sh.vy * dt;
      sh.mesh.position.z += sh.vz * dt;
      sh.mesh.rotation.x += sh.rx * dt;
      sh.mesh.rotation.y += sh.ry * dt;
      sh.mesh.rotation.z += sh.rz * dt;
    }

    const bobScale = (opts.reduceMotion ? 0.15 : 1 - this.adsBlend * 0.76) * (1 - this.crouchBlend * 0.25);
    if (opts.grounded && opts.moveSpeedRatio > 0.08 && !opts.isSliding) {
      this.bobPhase += dt * (opts.isSprinting ? 12.0 : opts.isCrouching ? 5.6 : 8.2) * opts.moveSpeedRatio;
    }
    const breathX = Math.sin(this.idleTime * 1.1) * 0.0024 * (1 - this.adsBlend * 0.65) * motionDamp;
    const breathY = Math.cos(this.idleTime * 2.2) * 0.002 * (1 - this.adsBlend * 0.65) * motionDamp;
    const bobX = Math.sin(this.bobPhase) * 0.0115 * bobScale * opts.moveSpeedRatio;
    const bobY = Math.abs(Math.cos(this.bobPhase)) * 0.013 * bobScale * opts.moveSpeedRatio;
    const bobRoll = Math.cos(this.bobPhase) * 0.022 * bobScale * opts.moveSpeedRatio;

    this._tmpPos.copy(rig.hipPos).lerp(rig.adsPos, this.adsBlend);
    this._tmpPos.x += this.smoothSwayX * (1 - this.adsBlend * 0.74) + bobX + this.strafeShiftX + breathX + this.slideBlend * -0.024;
    this._tmpPos.y +=
      this.smoothSwayY * (1 - this.adsBlend * 0.74) -
      bobY +
      breathY +
      this.airLagY -
      this.landDip -
      switchDrop -
      this.sprintBlend * 0.056 -
      this.slideBlend * 0.03;
    this._tmpPos.z += this.recoilZ + fwd * 0.01 * (1 - this.adsBlend * 0.5) * motionDamp;
    this.swayPivot.position.copy(this._tmpPos);

    const hipScale = 1 - this.adsBlend;
    const hipPitch = (rig.hipRot?.x ?? 0) * hipScale;
    const hipYaw = (rig.hipRot?.y ?? 0) * hipScale;
    const hipRoll = (rig.hipRot?.z ?? 0) * hipScale;
    this.recoilPivot.rotation.set(
      hipPitch + this.recoilPitch - this.sprintBlend * 0.28 - switchCant * 0.75 + bobY * 0.8 - this.smoothSwayY * 0.55 * hipScale,
      hipYaw + this.sprintBlend * 0.34 - this.strafeShiftX * 1.35 + this.smoothSwayX * 0.85 * hipScale,
      hipRoll +
        this.recoilRoll +
        this.strafeRoll +
        this.swayRoll * hipScale +
        bobRoll +
        this.slideBlend * -0.32 * (1 - this.adsBlend * 0.75) +
        this.sprintBlend * -0.14 -
        switchCant * 0.42
    );

    let pumpOffset = 0;
    if (this.pumpT > 0 && rig.isShotgun) {
      this.pumpT = Math.max(0, this.pumpT - dt * 3.1);
      pumpOffset = Math.sin(this.pumpT * Math.PI) * 0.11;
    }
    rig.bolt.position.z = rig.boltRestZ + this.boltKick * 0.045 + pumpOffset;

    // Right arm + articulated wrist recoil flexion + live inertia + breathing finger motion!
    const breathWave = Math.sin(this.idleTime * 2.15) * 0.045 * (1 - this.adsBlend * 0.7);
    const flexActive = this.handFlexT > 0 && !this.reloadActive && this.grenadeT <= 0 && !opts.isAds;
    if (flexActive) {
      this.handFlexT = Math.max(0, this.handFlexT - dt * 0.36); // ~2.75s silky biomech showcase
    }

    this.rightHand.arm.position.copy(rig.rightHandRestPos);
    this.rightHand.arm.rotation.copy(rig.rightHandRestRot);
    // Realistic recoil torque & magazine-release snap absorbed across right wrist & forearm joints
    let rWristX =
      this.recoilPitch * 1.15 -
      switchCant * 0.28 +
      this.smoothSwayY * 2.1 +
      this.sprintBlend * -0.16 -
      this.magReleaseT * 0.06;
    let rWristY = -this.smoothSwayX * 1.5 - strafe * 0.08 + this.shotPulse * 0.04;
    let rWristZ =
      (this.reloadActive ? 0.14 : 0) +
      this.strafeRoll * 0.7 +
      this.recoilRoll * 0.9 +
      this.smoothSwayX * 1.05 +
      this.magReleaseT * 0.08;

    if (flexActive) {
      const ft = 1 - this.handFlexT;
      const raise = ft < 0.18 ? ft / 0.18 : ft > 0.82 ? (1 - ft) / 0.18 : 1;
      const easeR = raise * raise * (3 - 2 * raise);
      // Drop weapon slightly during showcase so articulated joints command full unobstructed center view
      this.recoilPivot.rotation.x -= easeR * 0.28;
      this._tmpPos.y -= easeR * 0.08;
      this.swayPivot.position.copy(this._tmpPos);

      // Right hand lifts & rotates gracefully to display every knuckle, tendon & wrist hinge!
      this.rightHand.arm.position.set(
        THREE.MathUtils.lerp(rig.rightHandRestPos.x, 0.08, easeR),
        THREE.MathUtils.lerp(rig.rightHandRestPos.y, 0.055, easeR),
        THREE.MathUtils.lerp(rig.rightHandRestPos.z, -0.11, easeR)
      );
      this.rightHand.arm.rotation.set(
        THREE.MathUtils.lerp(rig.rightHandRestRot.x, 0.42, easeR),
        THREE.MathUtils.lerp(rig.rightHandRestRot.y, -0.46 + Math.sin(ft * Math.PI * 2) * 0.26, easeR),
        THREE.MathUtils.lerp(rig.rightHandRestRot.z, -0.18, easeR)
      );
      rWristX = Math.sin(ft * Math.PI * 4) * 0.28;
      rWristY = Math.sin(ft * Math.PI * 2) * 0.36;
      rWristZ = Math.cos(ft * Math.PI * 2) * 0.32;

      // 4-stage biomechanical wave flex across all 4 fingers + opposable thumb!
      const fist = ft > 0.56 && ft < 0.82 ? Math.sin(((ft - 0.56) / 0.26) * Math.PI) : 0;
      const openWide = ft > 0.1 && ft < 0.45 ? Math.sin(((ft - 0.1) / 0.35) * Math.PI) : 0;
      for (let i = 0; i < 4; i++) {
        const wavePhase = ft * 2.8 - i * 0.18;
        const wave = ft > 0.22 && ft < 0.62 ? Math.max(0, Math.sin(wavePhase * Math.PI * 2)) : 0;
        const c1 = THREE.MathUtils.lerp(0.55 * openWide, -0.92, Math.max(wave, fist));
        const c2 = THREE.MathUtils.lerp(0.2 * openWide, -1.25, Math.max(wave, fist));
        const c3 = THREE.MathUtils.lerp(0.1 * openWide, -0.82, Math.max(wave, fist));
        const splay = (i - 1.5) * (0.14 * openWide - 0.04 * fist);
        this.dampFinger(this.rightHand.fingers[i], c1, c2, c3, 18, dt, splay, 0);
      }
      const thumbCurl = Math.max(fist, openWide * 0.15);
      this.dampFinger(
        this.rightHand.thumb,
        THREE.MathUtils.lerp(0.42 * openWide, -0.78, thumbCurl),
        THREE.MathUtils.lerp(0.18 * openWide, -0.88, thumbCurl),
        -0.38 * thumbCurl,
        18,
        dt,
        0.18 * openWide - 0.12 * fist,
        0.56 - 0.4 * thumbCurl
      );
    } else {
      // Realistic 2-stage index trigger squeeze (stays natural & straight when idle/reloading, curls sharply on fire!)
      const relRelax = this.reloadActive ? 0.08 : 0;
      const pull2 = this.triggerPull;
      this.dampFinger(
        this.rightHand.fingers[0],
        -0.06 + relRelax - pull2 * 0.34 + breathWave * 0.35,
        -0.22 + relRelax * 0.6 - pull2 * 0.78 + breathWave * 0.28,
        -0.14 - pull2 * 0.46,
        38,
        dt,
        -0.02 * (1 - pull2),
        0
      );
      // Middle, ring & pinky firmly wrap pistol grip and pulse staggered with recoil kick!
      for (let i = 1; i < 4; i++) {
        const tight =
          this.shotPulse * (0.14 + i * 0.025) +
          this.triggerPull * 0.14 +
          (this.switchPhase !== 'none' ? 0.18 : 0) +
          this.adsBlend * 0.06;
        const alive = Math.sin(this.idleTime * 2.15 + i * 0.7) * 0.028;
        this.dampFinger(
          this.rightHand.fingers[i],
          -0.74 - (i - 1) * 0.03 - tight + alive,
          -1.04 - tight * 0.75 + alive * 0.7,
          -0.62 - tight * 0.55,
          26,
          dt,
          (i - 2) * 0.02,
          0
        );
      }
      // Thumb braces firmly over grip backstrap — presses downward to click mag release at start of reload!
      const magClick = this.reloadActive && !this.reloadShell ? Math.sin(Math.min(1, opts.reloadProgress / 0.18) * Math.PI) : 0;
      this.dampFinger(
        this.rightHand.thumb,
        -0.44 - this.shotPulse * 0.14 - magClick * 0.32 + breathWave * 0.25,
        -0.56 - this.shotPulse * 0.1 - magClick * 0.24,
        -0.28 - magClick * 0.16,
        24,
        dt,
        -magClick * 0.18,
        0.56 + this.adsBlend * 0.1 - magClick * 0.28
      );
    }
    this.rightHand.wrist.rotation.x = THREE.MathUtils.damp(this.rightHand.wrist.rotation.x, rWristX, 22, dt);
    this.rightHand.wrist.rotation.y = THREE.MathUtils.damp(this.rightHand.wrist.rotation.y, rWristY, 20, dt);
    this.rightHand.wrist.rotation.z = THREE.MathUtils.damp(this.rightHand.wrist.rotation.z, rWristZ, 18, dt);

    // Default left hand pose (authentic tactical C-clamp / pump cradle grip — fingers curl INWARD, negative X!)
    this.leftHand.arm.position.copy(rig.leftHandRestPos);
    this.leftHand.arm.position.z += pumpOffset;
    this.leftHand.arm.rotation.copy(rig.leftHandRestRot);
    this.heldMag.visible = false;
    this.heldMag.rotation.set(0, 0, 0);
    this.heldShell.visible = false;
    this.heldShell.rotation.set(0, 0, 0);
    this.grenadeMesh.visible = false;
    rig.mag.visible = true;
    rig.mag.position.copy(rig.magRestPos);
    rig.mag.rotation.set(0, 0, 0);

    // Left wrist braces down slightly against muzzle climb on every shot!
    let lWristX = this.smoothSwayY * 1.9 + this.sprintBlend * -0.16 - this.shotPulse * 0.08;
    let lWristY = -this.smoothSwayX * 1.35;
    let lWristZ = this.strafeRoll * 0.55 + this.sprintBlend * 0.12;
    const lClamp = this.shotPulse * 0.16 + this.adsBlend * 0.06;
    let lfC1 = (rig.isShotgun ? -0.62 : -0.52) - lClamp + breathWave * 0.4;
    let lfC2 = (rig.isShotgun ? -0.76 : -0.68) - lClamp * 0.8 + breathWave * 0.35;
    let lfC3 = (rig.isShotgun ? -0.45 : -0.42) - lClamp * 0.5;
    let lfSplayScale = 0.022;
    let ltC1 = -0.08 - this.shotPulse * 0.1 + breathWave * 0.25;
    let ltC2 = -0.14 - this.shotPulse * 0.08;
    let ltYaw = -0.34;

    if (flexActive) {
      const ft = 1 - this.handFlexT;
      const raise = ft < 0.18 ? ft / 0.18 : ft > 0.82 ? (1 - ft) / 0.18 : 1;
      const easeR = raise * raise * (3 - 2 * raise);
      // Left hand lifts opposite right hand in palm-forward joint rotation showcase!
      this.leftHand.arm.position.set(
        THREE.MathUtils.lerp(rig.leftHandRestPos.x, -0.15, easeR),
        THREE.MathUtils.lerp(rig.leftHandRestPos.y, 0.055, easeR),
        THREE.MathUtils.lerp(rig.leftHandRestPos.z, -0.11, easeR)
      );
      this.leftHand.arm.rotation.set(
        THREE.MathUtils.lerp(rig.leftHandRestRot.x, 0.44, easeR),
        THREE.MathUtils.lerp(rig.leftHandRestRot.y, 0.46 - Math.sin(ft * Math.PI * 2) * 0.28, easeR),
        THREE.MathUtils.lerp(rig.leftHandRestRot.z, 0.2, easeR)
      );
      lWristX = Math.sin(ft * Math.PI * 4) * 0.32;
      lWristY = -Math.sin(ft * Math.PI * 2) * 0.38;
      lWristZ = -Math.cos(ft * Math.PI * 2) * 0.34;
      const fist = ft > 0.56 && ft < 0.82 ? Math.sin(((ft - 0.56) / 0.26) * Math.PI) : 0;
      const openWide = ft > 0.1 && ft < 0.45 ? Math.sin(((ft - 0.1) / 0.35) * Math.PI) : 0;
      lfC1 = THREE.MathUtils.lerp(0.62 * openWide, -0.94, fist);
      lfC2 = THREE.MathUtils.lerp(0.24 * openWide, -1.26, fist);
      lfC3 = THREE.MathUtils.lerp(0.14 * openWide, -0.82, fist);
      lfSplayScale = 0.15 * openWide - 0.04 * fist;
      ltC1 = THREE.MathUtils.lerp(0.45 * openWide, -0.78, fist);
      ltC2 = THREE.MathUtils.lerp(0.2 * openWide, -0.86, fist);
      ltYaw = -0.65 + 0.42 * fist;
    }

    let lfStagger = 0;
    let lFingerCascade: number[] | null = null;

    if (this.grenadeT > 0) {
      // Cinematic 5-stage realistic grenade throw: Raise -> Pin Pull -> Spoon Flick -> Staggered Whip Release -> Re-Grip
      this.grenadeT = Math.max(0, this.grenadeT - dt * 1.44);
      const gt = 1 - this.grenadeT;
      const spoon = this.grenadeMesh.userData.spoon as THREE.Object3D | undefined;
      const pin = this.grenadeMesh.userData.pin as THREE.Object3D | undefined;
      const spark = this.grenadeMesh.userData.spark as THREE.Object3D | undefined;
      this.grenadeMesh.visible = gt < 0.72;

      // Weapon banks slightly right during throw so grenade sequence commands full center focus
      const bank = Math.sin(Math.min(1, gt * 1.15) * Math.PI);
      this.recoilPivot.rotation.z -= bank * 0.26;
      this.recoilPivot.rotation.x -= bank * 0.09;

      // Target upright palm-forward grip so frag grenade sits squarely in curled palm facing camera
      if (gt < 0.24) {
        // Stage 1: Raise grenade tightly into center-left view, fingers clamping body, thumb holding lever
        const k = gt / 0.24;
        const ease = k * k * (3 - 2 * k);
        this.leftHand.arm.position.set(
          THREE.MathUtils.lerp(rig.leftHandRestPos.x, -0.068, ease),
          THREE.MathUtils.lerp(rig.leftHandRestPos.y, 0.028, ease),
          THREE.MathUtils.lerp(rig.leftHandRestPos.z, -0.32, ease)
        );
        this.leftHand.arm.rotation.set(
          THREE.MathUtils.lerp(rig.leftHandRestRot.x, 0.24, ease),
          THREE.MathUtils.lerp(rig.leftHandRestRot.y, -0.34, ease),
          THREE.MathUtils.lerp(rig.leftHandRestRot.z, 2.02, ease)
        );
        lWristZ = -0.18 * ease;
        lfC1 = THREE.MathUtils.lerp(-0.52, -0.82, ease);
        lfC2 = THREE.MathUtils.lerp(-0.68, -1.06, ease);
        lfC3 = THREE.MathUtils.lerp(-0.42, -0.62, ease);
        ltC1 = -0.44;
        ltC2 = -0.52;
        if (spoon) { spoon.position.set(0, 0, 0); spoon.rotation.set(0, 0, 0); }
        if (pin) { pin.position.set(0, 0, 0); pin.rotation.set(0, 0, 0); pin.visible = true; }
        if (spark) spark.visible = false;
      } else if (gt < 0.44) {
        // Stage 2: Twist wrist & flick safety pin + pull ring out — striker sparks!
        const k = (gt - 0.24) / 0.2;
        this.leftHand.arm.position.set(-0.068, 0.028 + Math.sin(k * Math.PI) * 0.024, -0.32);
        this.leftHand.arm.rotation.set(0.24 - k * 0.06, -0.34 + Math.sin(k * Math.PI) * 0.14, 2.02 - Math.sin(k * Math.PI) * 0.22);
        lWristZ = -0.18 + Math.sin(k * Math.PI) * 0.22;
        lWristX = -0.28;
        lfC1 = -0.84;
        lfC2 = -1.08;
        lfC3 = -0.64;
        ltC1 = -0.58 + k * 0.56;
        ltC2 = -0.48 + k * 0.35;
        if (pin) {
          pin.position.set(k * 0.19, -k * 0.07, k * 0.09);
          pin.rotation.set(k * 4.5, k * 6.5, k * 2.8);
          pin.visible = k < 0.9;
        }
        if (spoon) { spoon.position.set(0, 0, 0); spoon.rotation.set(0, 0, 0); }
        if (spark) spark.visible = k > 0.65;
      } else if (gt < 0.62) {
        // Stage 3: Kinetic wind-up cockback + wrist cocked back + spoon flips spinning off into air!
        const k = (gt - 0.44) / 0.18;
        const ease = k * k * (3 - 2 * k);
        this.leftHand.arm.position.set(
          THREE.MathUtils.lerp(-0.068, -0.155, ease),
          THREE.MathUtils.lerp(0.028, 0.125, ease),
          THREE.MathUtils.lerp(-0.32, -0.19, ease)
        );
        this.leftHand.arm.rotation.set(
          THREE.MathUtils.lerp(0.18, 0.46, ease),
          THREE.MathUtils.lerp(-0.34, -0.32, ease),
          THREE.MathUtils.lerp(2.02, 1.72, ease)
        );
        lWristX = -0.48 * ease;
        lWristZ = -0.22;
        lfC1 = -0.86;
        lfC2 = -1.1;
        lfC3 = -0.66;
        ltC1 = 0.16;
        ltC2 = -0.12;
        if (pin) pin.visible = false;
        if (spoon) {
          spoon.position.set(k * 0.18, k * 0.26, k * 0.06);
          spoon.rotation.set(k * 9, k * 6, k * 10);
        }
        if (spark) spark.visible = true;
      } else if (gt < 0.78) {
        // Stage 4: Explosive forward whip release — fingers pop WIDE open in staggered human cascade!
        const k = (gt - 0.62) / 0.16;
        const ease = 1 - Math.pow(1 - k, 3);
        this.leftHand.arm.position.set(
          THREE.MathUtils.lerp(-0.155, 0.015, ease),
          THREE.MathUtils.lerp(0.125, 0.045, ease),
          THREE.MathUtils.lerp(-0.19, -0.55, ease)
        );
        this.leftHand.arm.rotation.set(
          THREE.MathUtils.lerp(0.46, 0.12, ease),
          THREE.MathUtils.lerp(-0.32, -0.36, ease),
          THREE.MathUtils.lerp(1.72, 0.95, ease)
        );
        lWristX = THREE.MathUtils.lerp(-0.48, 0.56, ease);
        lfSplayScale = THREE.MathUtils.lerp(0.02, 0.16, ease);
        lFingerCascade = [0, 1, 2, 3].map((i) => {
          const fk = THREE.MathUtils.clamp((k - i * 0.09) / 0.68, 0, 1);
          return 1 - Math.pow(1 - fk, 2);
        });
        lfC1 = 0.42;
        lfC2 = 0.16;
        lfC3 = 0.08;
        ltC1 = THREE.MathUtils.lerp(0.16, 0.46, ease);
        ltC2 = 0.1;
        if (spark) spark.visible = false;
      } else {
        // Stage 5: Smooth follow-through recovery curling cleanly back onto C-clamp handguard
        const k = (gt - 0.78) / 0.22;
        const ease = 1 - Math.pow(1 - k, 2);
        this.leftHand.arm.position.set(
          THREE.MathUtils.lerp(0.015, rig.leftHandRestPos.x, ease),
          THREE.MathUtils.lerp(0.045, rig.leftHandRestPos.y, ease),
          THREE.MathUtils.lerp(-0.55, rig.leftHandRestPos.z, ease)
        );
        this.leftHand.arm.rotation.set(
          THREE.MathUtils.lerp(0.12, rig.leftHandRestRot.x, ease),
          THREE.MathUtils.lerp(-0.36, rig.leftHandRestRot.y, ease),
          THREE.MathUtils.lerp(0.95, rig.leftHandRestRot.z, ease)
        );
        lWristX = THREE.MathUtils.lerp(0.56, 0, ease);
        lfSplayScale = THREE.MathUtils.lerp(0.16, 0.022, ease);
        lfC1 = THREE.MathUtils.lerp(0.42, -0.52, ease);
        lfC2 = THREE.MathUtils.lerp(0.16, -0.68, ease);
        lfC3 = THREE.MathUtils.lerp(0.08, -0.42, ease);
        ltC1 = THREE.MathUtils.lerp(0.46, -0.24, ease);
        ltC2 = THREE.MathUtils.lerp(0.1, -0.32, ease);
        if (spoon) { spoon.position.set(0, 0, 0); spoon.rotation.set(0, 0, 0); }
        if (pin) { pin.position.set(0, 0, 0); pin.rotation.set(0, 0, 0); pin.visible = true; }
      }
    } else if (this.reloadActive) {
      const p = THREE.MathUtils.clamp(opts.reloadProgress, 0, 1);
      if (this.reloadShell) {
        // Shotgun shell-by-shell loading with visible red brass-rimmed 12-ga shell & thumb push!
        const roll = Math.sin(Math.min(1, p * 1.15) * Math.PI);
        const push = Math.sin(p * Math.PI);
        this.recoilPivot.rotation.z += 0.38 * roll;
        this.recoilPivot.rotation.x += 0.14 * roll;
        this.heldShell.visible = p > 0.08 && p < 0.78;
        this.heldShell.position.set(0.008, -0.028 + push * 0.012, -0.044 - push * 0.012);
        this.leftHand.arm.position.set(
          THREE.MathUtils.lerp(rig.leftHandRestPos.x, -0.018, push),
          THREE.MathUtils.lerp(rig.leftHandRestPos.y - 0.055, -0.046, push),
          THREE.MathUtils.lerp(rig.leftHandRestPos.z + 0.03, -0.078, push)
        );
        this.leftHand.arm.rotation.set(
          THREE.MathUtils.lerp(rig.leftHandRestRot.x, 0.22, push),
          THREE.MathUtils.lerp(rig.leftHandRestRot.y, -0.34, push),
          THREE.MathUtils.lerp(rig.leftHandRestRot.z, 2.32, push)
        );
        lWristZ = -0.35 * push;
        lWristX = 0.32 * push;
        lfC1 = -0.68;
        lfC2 = -0.88;
        lfC3 = -0.52;
        ltC1 = THREE.MathUtils.lerp(-0.24, -0.62, push);
        ltC2 = THREE.MathUtils.lerp(-0.32, -0.18, push);
      } else {
        const cantIn = p < 0.18 ? p / 0.18 : p > 0.86 ? (1 - p) / 0.14 : 1;
        const cantEase = cantIn * cantIn * (3 - 2 * cantIn);
        this.recoilPivot.rotation.z += 0.34 * cantEase;
        this.recoilPivot.rotation.x += 0.16 * cantEase;
        this.recoilPivot.rotation.y -= 0.1 * cantEase;

        // Crisp weapon bump on magazine lock / baseplate slap!
        if (p > 0.59 && p < 0.72) {
          const bump = Math.sin(((p - 0.59) / 0.13) * Math.PI);
          this._tmpPos.y += bump * 0.022;
          this.swayPivot.position.copy(this._tmpPos);
          this.recoilPivot.rotation.x -= bump * 0.065;
        }

        if (p < 0.22) {
          // Stage 1: Release C-clamp (staggered open wave), sweep palm-in toward magazine well
          const k = p / 0.22;
          const ease = k * k * (3 - 2 * k);
          this._vA.set(rig.magRestPos.x - 0.036, rig.magRestPos.y - 0.048, rig.magRestPos.z + 0.018);
          this.leftHand.arm.position.lerpVectors(rig.leftHandRestPos, this._vA, ease);
          this.leftHand.arm.rotation.set(
            THREE.MathUtils.lerp(rig.leftHandRestRot.x, 0.2, ease),
            THREE.MathUtils.lerp(rig.leftHandRestRot.y, -0.24, ease),
            THREE.MathUtils.lerp(rig.leftHandRestRot.z, 1.48, ease)
          );
          lWristY = 0.28 * ease;
          lfStagger = 0.045;
          lfSplayScale = THREE.MathUtils.lerp(0.022, 0.09, ease);
          lfC1 = THREE.MathUtils.lerp(-0.52, 0.18, ease);
          lfC2 = THREE.MathUtils.lerp(-0.68, 0.08, ease);
          lfC3 = THREE.MathUtils.lerp(-0.42, 0.04, ease);
          ltC1 = THREE.MathUtils.lerp(-0.24, 0.12, ease);
        } else if (p < 0.42) {
          // Stage 2: Fingers CLAMP firmly around magazine & strip/drop it out!
          const k = (p - 0.22) / 0.2;
          const ease = k * k;
          rig.mag.visible = false;
          this.heldMag.visible = true;
          this.leftHand.arm.position.set(
            rig.magRestPos.x - 0.036 - ease * 0.09,
            rig.magRestPos.y - 0.048 - ease * 0.34,
            rig.magRestPos.z + 0.018 + ease * 0.06
          );
          this.leftHand.arm.rotation.set(0.2 + ease * 0.16, -0.24 + ease * 0.02, 1.48 + ease * 0.14);
          this.heldMag.rotation.set(ease * 0.38, 0, ease * 0.35);
          lWristY = 0.28;
          lWristX = -0.34 * ease;
          lfC1 = -0.84;
          lfC2 = -1.08;
          lfC3 = -0.62;
          ltC1 = -0.52;
          ltC2 = -0.56;
        } else if (p < 0.66) {
          // Stage 3: Fresh magazine arcs up, seats squarely, then gets a crisp palm-heel SLAP!
          const k = (p - 0.42) / 0.24;
          const ease = 1 - Math.pow(1 - k, 3);
          rig.mag.visible = false;
          this.heldMag.visible = true;
          const arcX = Math.sin(k * Math.PI) * -0.055;
          this.leftHand.arm.position.set(
            rig.magRestPos.x - 0.034 + arcX,
            THREE.MathUtils.lerp(rig.magRestPos.y - 0.38, rig.magRestPos.y - 0.028, ease),
            rig.magRestPos.z + 0.016
          );
          this.leftHand.arm.rotation.set(
            THREE.MathUtils.lerp(0.36, 0.18, ease),
            THREE.MathUtils.lerp(-0.22, -0.22, ease),
            THREE.MathUtils.lerp(1.62, 1.54, ease)
          );
          this.heldMag.rotation.set((1 - ease) * -0.3, 0, (1 - ease) * -0.18);
          lWristY = 0.24;
          const slapping = k > 0.78;
          lWristX = slapping ? Math.sin(((k - 0.78) / 0.22) * Math.PI) * 0.42 : 0;
          lfC1 = slapping ? 0.14 : -0.82;
          lfC2 = slapping ? 0.08 : -1.04;
          lfC3 = slapping ? 0.04 : -0.58;
          ltC1 = slapping ? 0.08 : -0.48;
          ltC2 = slapping ? 0.04 : -0.5;
          if (k > 0.82) {
            const tap = Math.sin(((k - 0.82) / 0.18) * Math.PI);
            this.leftHand.arm.position.y += tap * 0.024;
          }
          if (k > 0.92) {
            rig.mag.visible = true;
            this.heldMag.visible = false;
          }
        } else if (this.reloadEmpty && p < 0.88) {
          // Stage 4: Fingers curl into tactical hook-claw to yank charging handle all the way back!
          const k = (p - 0.66) / 0.22;
          const reach = Math.min(1, k / 0.32);
          const pull = k > 0.32 ? Math.sin(((k - 0.32) / 0.68) * Math.PI) : 0;
          const easeReach = reach * reach * (3 - 2 * reach);
          this._vA.set(rig.magRestPos.x - 0.034, rig.magRestPos.y - 0.028, rig.magRestPos.z + 0.016);
          this._vB.set(-0.028, 0.034, rig.boltRestZ + 0.05 + pull * 0.09);
          this.leftHand.arm.position.lerpVectors(this._vA, this._vB, easeReach);
          this.leftHand.arm.rotation.set(
            THREE.MathUtils.lerp(0.18, 0.16, easeReach),
            THREE.MathUtils.lerp(-0.22, -0.34, easeReach),
            THREE.MathUtils.lerp(1.54, 2.05, easeReach)
          );
          rig.bolt.position.z = rig.boltRestZ + pull * 0.072;
          this.recoilPivot.rotation.x -= pull * 0.068;
          this.recoilPivot.rotation.z -= pull * 0.09;
          lWristZ = -0.36;
          lWristX = -0.32 * pull;
          // Hook claw: index/middle strongly hooked, ring/pinky tucked tight
          lfC1 = -0.68 - pull * 0.26;
          lfC2 = -1.12 - pull * 0.18;
          lfC3 = -0.78;
          ltC1 = 0.18;
          ltC2 = 0.08;
        } else {
          // Stage 5: Fingers relax slightly & wrap cleanly back into C-clamp on handguard
          const start = this.reloadEmpty ? 0.88 : 0.66;
          const k = Math.min(1, (p - start) / Math.max(0.01, 1 - start));
          const ease = 1 - Math.pow(1 - k, 2);
          this._vA.set(
            this.reloadEmpty ? -0.028 : rig.magRestPos.x - 0.034,
            this.reloadEmpty ? 0.034 : rig.magRestPos.y - 0.028,
            this.reloadEmpty ? rig.boltRestZ + 0.05 : rig.magRestPos.z + 0.016
          );
          this.leftHand.arm.position.lerpVectors(this._vA, rig.leftHandRestPos, ease);
          this.leftHand.arm.rotation.set(
            THREE.MathUtils.lerp(this.reloadEmpty ? 0.16 : 0.2, rig.leftHandRestRot.x, ease),
            THREE.MathUtils.lerp(this.reloadEmpty ? -0.34 : 0.14, rig.leftHandRestRot.y, ease),
            THREE.MathUtils.lerp(this.reloadEmpty ? 2.05 : 1.56, rig.leftHandRestRot.z, ease)
          );
          lfC1 = THREE.MathUtils.lerp(-0.18, -0.52, ease);
          lfC2 = THREE.MathUtils.lerp(-0.24, -0.68, ease);
          lfC3 = THREE.MathUtils.lerp(-0.15, -0.42, ease);
          ltC1 = THREE.MathUtils.lerp(0.1, -0.24, ease);
          ltC2 = THREE.MathUtils.lerp(0.05, -0.32, ease);
        }
      }
    } else if (this.pumpT > 0 && rig.isShotgun) {
      // Tighten left grip hard on ribbed shotgun pump while racking shell!
      const pSin = Math.sin(this.pumpT * Math.PI);
      lfC1 = -0.78 - pSin * 0.22;
      lfC2 = -1.04 - pSin * 0.18;
      lfC3 = -0.64;
      lWristX = -0.22 * pSin;
    }

    // Apply silky damped left wrist & articulated 3-phalanx finger joint targets
    this.leftHand.wrist.rotation.x = THREE.MathUtils.damp(this.leftHand.wrist.rotation.x, lWristX, 22, dt);
    this.leftHand.wrist.rotation.y = THREE.MathUtils.damp(this.leftHand.wrist.rotation.y, lWristY, 22, dt);
    this.leftHand.wrist.rotation.z = THREE.MathUtils.damp(this.leftHand.wrist.rotation.z, lWristZ, 22, dt);
    for (let i = 0; i < 4; i++) {
      let c1 = lfC1;
      let c2 = lfC2;
      let c3 = lfC3;
      if (lFingerCascade) {
        const ck = lFingerCascade[i];
        c1 = THREE.MathUtils.lerp(-0.86, 0.42, ck);
        c2 = THREE.MathUtils.lerp(-1.1, 0.16, ck);
        c3 = THREE.MathUtils.lerp(-0.66, 0.08, ck);
      } else if (flexActive) {
        const ft = 1 - this.handFlexT;
        if (ft > 0.22 && ft < 0.62) {
          const wave = Math.max(0, Math.sin((ft * 2.8 - i * 0.18) * Math.PI * 2));
          c1 = THREE.MathUtils.lerp(c1, -0.94, wave);
          c2 = THREE.MathUtils.lerp(c2, -1.24, wave);
          c3 = THREE.MathUtils.lerp(c3, -0.82, wave);
        }
      } else {
        // Subtle organic anatomical curl asymmetry across index -> middle -> ring -> pinky (never robotic!)
        const asym = i === 0 ? -0.06 : i === 1 ? -0.02 : i === 2 ? 0.03 : 0.08;
        c1 += asym + Math.sin(this.idleTime * 2.1 + i * 0.72) * 0.022 + i * lfStagger;
        c2 += asym * 0.65;
      }
      this.dampFinger(this.leftHand.fingers[i], c1, c2, c3, 24, dt, (i - 1.5) * lfSplayScale, 0);
    }
    this.dampFinger(this.leftHand.thumb, ltC1, ltC2, ltC2 * 0.6, 24, dt, 0, ltYaw);

    // Dynamically flex dorsal extensor tendons & pronate radius/ulna bones with live finger grip curl
    let rActivity = 0;
    let lActivity = 0;
    for (let i = 0; i < this.handTendons.length; i++) {
      const td = this.handTendons[i];
      const hand = td.isRight ? this.rightHand : this.leftHand;
      const f = hand.fingers[td.fingerIdx];
      const curl = Math.abs(f.mcp.rotation.x) + Math.abs(f.pip.rotation.x) * 0.55;
      if (td.isRight) rActivity += curl;
      else lActivity += curl;
      td.mesh.position.y = td.baseY + Math.min(0.0042, curl * 0.003);
      td.mesh.scale.set(1 + curl * 0.14, 1 + curl * 0.2, 1);
    }
    for (let i = 0; i < this.radiusUlnaPivots.length; i++) {
      const ru = this.radiusUlnaPivots[i];
      const hand = ru.isRight ? this.rightHand : this.leftHand;
      ru.group.rotation.z = hand.wrist.rotation.z * 0.58;
      ru.group.rotation.x = hand.wrist.rotation.x * 0.28;
    }
    // Update telescoping wrist servo pistons & glowing joint nodes on evolved hand tiers (Mk.II -> Mk.IV)
    for (let i = 0; i < this.evoRigs.length; i++) {
      const entry = this.evoRigs[i];
      const hand = entry.isRight ? this.rightHand : this.leftHand;
      const act = (entry.isRight ? rActivity : lActivity) * 0.25;
      updateHandEvolutionMotion(
        entry.rig,
        hand.wrist.rotation.x,
        hand.wrist.rotation.z,
        act,
        this.idleTime,
        this.handTier
      );
    }
  }
}
