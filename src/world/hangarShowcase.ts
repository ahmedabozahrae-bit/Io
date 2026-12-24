import * as THREE from 'three';
import { CCDIKSolver, IK } from 'three/examples/jsm/animation/CCDIKSolver.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cloneNormalizedModel, EnvAssetPack, GameAssetLoader } from '../core/assetLoader';
import { getSkinTextureBundle } from '../core/skinTextures';
import {
  GLOVE_STYLES,
  GloveStyleId,
  OperatorId,
  OPERATORS,
  QualityTier,
  SquadSlotMember,
  WEAPON_FINISHES,
  WeaponFinishId,
  WeaponId,
} from '../core/types';
import {
  ensureGodotMocapLibrary,
  ResolvedSkeletonRig,
  resolveSkeletonRig,
  retargetGodotClipToTarget,
  setBoneWorldDeltaEuler,
} from './retargetGodotAnims';
import {
  DEFAULT_WEAPON_CONFIGS,
  getResolvedSocketOffset,
  loadSavedSocketOverrides,
  SavedSocketOverrides,
  saveSocketOverrides,
  SocketTransformOverride,
  WaitStanceId,
  WeaponSocketKind,
} from './weaponSocketConfig';

export const HANGAR_STAGE_ORIGIN = new THREE.Vector3(0, 0, -220);

export type CameraDebugView = 'lobby' | 'front' | 'side' | 'back' | 'face' | 'hands';
export type RandomMicroAction = 'none' | 'look_around' | 'adjust_helmet' | 'check_mag' | 'tighten_belt';

type IdleClipKey = 'idle' | 'crouch_idle' | 'sit_idle' | 'talk_idle' | 'pistol_idle' | 'walk';

interface CachedGlbTemplate {
  url: string;
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  baseScale: number;
  isMixamo: boolean;
}

interface RiggedCharacterActor {
  id: string;
  container: THREE.Group;
  modelRoot: THREE.Object3D;
  modelUrl: string;
  isHero: boolean;
  rig: ResolvedSkeletonRig;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<IdleClipKey, THREE.AnimationAction>>;
  activeClipKey: IdleClipKey;

  stance: WaitStanceId;
  aiming: boolean;
  weaponId: WeaponId;
  skinId: WeaponFinishId;
  activeSocket: WeaponSocketKind;
  switchAnim: { active: boolean; t: number; duration: number; nextWeapon: WeaponId; swapped: boolean } | null;

  // Sockets
  socketRightHand: THREE.Group;
  socketBackPrimary: THREE.Group;
  socketBackSecondary: THREE.Group;
  socketThighHolster: THREE.Group;
  primaryWeaponGroup: THREE.Group;
  holsteredSidearmGroup: THREE.Group;
  foregripWorldRef: THREE.Object3D;

  // IK solvers & visual helpers
  ikSolver: CCDIKSolver | null;
  ikTargetLeftHand: THREE.Bone | null;
  elbowPoleHint: THREE.Vector3;
  skeletonHelper: THREE.SkeletonHelper;
  ikGizmoGroup: THREE.Group;
  leftHandGizmo: THREE.Mesh;
  leftFootGizmo: THREE.Mesh;
  rightFootGizmo: THREE.Mesh;

  // Stance micro-actions & desync timers
  phaseOffset: number;
  weightShiftTimer: number;
  weightSide: 1 | -1;
  microAction: RandomMicroAction;
  microActionTimer: number;
  nextMicroTimer: number;
  seatPropSurfaceY: number | null;
  lodAccum: number;
  lastFootContactY: number;

  tintMeshes: { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; role: 'body' | 'visor' | 'hand' }[];
  dispose: () => void;
}

export interface HangarDebugSnapshot {
  activeModelUrl: string;
  hasIk: boolean;
  activeClip: string;
  stance: WaitStanceId;
  aiming: boolean;
  activeSocket: WeaponSocketKind;
  microAction: RandomMicroAction;
  footContactY: number;
  crewCount: number;
  cameraView: CameraDebugView;
  showSkeleton: boolean;
  showIkGizmos: boolean;
  loadedWeaponGlbs: Record<'assault_rifle' | 'sniper_rifle' | 'pistol', boolean>;
  currentOffset: SocketTransformOverride;
}

export const OPERATOR_MODEL_URLS: Record<OperatorId, string> = {
  vex: '/assets/models/npc/soldier_base.glb',
  shadow: '/assets/models/npc/swat_m.glb',
  ironwall: '/assets/models/npc/soldier_base.glb',
  striker: '/assets/models/npc/swat_m.glb',
  aegis: '/assets/models/npc/worker_m.glb',
  apex0: '/assets/models/npc/soldier_base.glb',
  valkyrie: '/assets/models/npc/soldier_f.glb',
  titan: '/assets/models/npc/soldier_base.glb',
  omega: '/assets/models/npc/swat_m.glb',
  seraph: '/assets/models/npc/soldier_f.glb',
  wraith_x: '/assets/models/npc/punk_m.glb',
  chronos: '/assets/models/npc/soldier_base.glb',
  archon: '/assets/models/npc/adventurer_m.glb',
  nemesis: '/assets/models/npc/punk_m.glb',
  eternity: '/assets/models/npc/soldier_f.glb',
  valour_prime: '/assets/models/npc/swat_m.glb',
  obsidian_god: '/assets/models/npc/soldier_base.glb',
  solaris_zero: '/assets/models/npc/soldier_f.glb',
};

interface HangarCrewPlacement {
  id: string;
  operator: OperatorId;
  weapon: WeaponId;
  skin: WeaponFinishId;
  stance: WaitStanceId;
  pos: [number, number, number];
  rotY: number;
  seatSurfaceY?: number;
}

// Meaningful waiting-area groups (2-4 per cluster, >= 1.2m apart, facing each other or tactical focus)
const BACKGROUND_CREW_PLACEMENTS: HangarCrewPlacement[] = [
  // Group A (Right side crates): Chatting + Relaxed pair facing each other cleanly
  { id: 'crew_chat_a', operator: 'shadow', weapon: 'vx9', skin: 'slate', stance: 'chatting', pos: [2.75, 0, -2.35], rotY: -0.78 },
  { id: 'crew_chat_b', operator: 'valkyrie', weapon: 'sparrow', skin: 'cyan_ops', stance: 'relaxed', pos: [4.15, 0, -3.15], rotY: 2.15 },
  // Group B (Seated on left military crate + Leaning against concrete barrier, >= 1.4m apart)
  { id: 'crew_sit_a', operator: 'ironwall', weapon: 'vx9', skin: 'dune_viper', stance: 'sitting', pos: [-3.9, 0, -1.6], rotY: 0.42, seatSurfaceY: 0.56 },
  { id: 'crew_lean_b', operator: 'striker', weapon: 'longbow', skin: 'crimson', stance: 'leaning', pos: [-5.15, 0, -3.85], rotY: 0.34 },
  // Group C (Back-left perimeter pair checking gear, >= 1.5m apart)
  { id: 'crew_patrol_a', operator: 'archon', weapon: 'longbow', skin: 'standard', stance: 'slung', pos: [-3.1, 0, -6.4], rotY: 0.65 },
  { id: 'crew_patrol_b', operator: 'omega', weapon: 'vx9', skin: 'phoenix_ember', stance: 'low_ready', pos: [-1.55, 0, -6.95], rotY: -0.45 },
];

function makeSoftParticleTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeFloorStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d2229';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#d98a1e';
  for (let x = -64; x < 320; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 20, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 28, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Normalizes a weapon Group (loaded from GLB or existing fallback) so:
 * - Grip base sits near (0, 0, 0)
 * - Barrel points along +Z
 * - Overall Z length matches realLengthMeters (0.9m rifle, 1.1m sniper, 0.2m pistol)
 */
function normalizeWeaponRealScale(
  group: THREE.Group,
  realLengthMeters: number
): { foregripLocal: THREE.Vector3; muzzleLocal: THREE.Vector3 } {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);
  const rawLen = Math.max(0.05, size.z);
  const scaleFactor = realLengthMeters / rawLen;
  group.scale.multiplyScalar(scaleFactor);
  group.updateMatrixWorld(true);

  const foregripLocal = new THREE.Vector3(0, -0.025, realLengthMeters * 0.42);
  const muzzleLocal = new THREE.Vector3(0, 0.04, realLengthMeters * 0.78);
  return { foregripLocal, muzzleLocal };
}

/**
 * Existing fallback weapon mesh scaled cleanly to real weapon dimensions (0.9m / 1.1m / 0.2m)
 * used ONLY when `/public/assets/models/weapons/*.glb` is not yet placed on disk.
 */
function buildExistingFallbackWeaponMesh(
  weaponId: WeaponId,
  skinId: WeaponFinishId,
  primaryMat: THREE.MeshPhysicalMaterial,
  secondaryMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  opticMat: THREE.MeshStandardMaterial
): { group: THREE.Group; foregripLocal: THREE.Vector3 } {
  const group = new THREE.Group();
  const bundle = getSkinTextureBundle(skinId);
  const skin = WEAPON_FINISHES[skinId] || WEAPON_FINISHES.standard;
  const spec = DEFAULT_WEAPON_CONFIGS[weaponId] || DEFAULT_WEAPON_CONFIGS.vx9;

  primaryMat.color.setHex(0xffffff);
  primaryMat.map = bundle.map;
  primaryMat.bumpMap = bundle.bumpMap;
  primaryMat.bumpScale = 0.014;
  primaryMat.roughnessMap = bundle.roughnessMap;
  primaryMat.metalness = bundle.metalness;
  primaryMat.roughness = bundle.roughness;
  primaryMat.emissiveMap = bundle.emissiveMap ?? null;
  primaryMat.emissive.setHex(bundle.emissive);
  primaryMat.emissiveIntensity = bundle.emissiveIntensity;
  primaryMat.clearcoat = bundle.clearcoat;
  primaryMat.clearcoatRoughness = bundle.clearcoatRoughness;
  primaryMat.needsUpdate = true;

  secondaryMat.color.setHex(skin.secondary);
  accentMat.color.setHex(skin.accent);
  accentMat.emissive.setHex(skin.emissive ?? 0x000000);
  accentMat.emissiveIntensity = skin.emissive !== undefined ? skin.emissiveIntensity ?? 1.0 : 0;

  const isPistol = spec.category === 'pistol';
  const totalLen = spec.realLengthMeters;
  const bodyH = weaponId === 'skylance' ? 0.13 : isPistol ? 0.042 : 0.085;
  const bodyW = weaponId === 'skylance' ? 0.105 : isPistol ? 0.028 : 0.058;

  const receiver = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, bodyH, isPistol ? totalLen * 0.92 : totalLen * 0.44),
    primaryMat
  );
  receiver.position.set(0, isPistol ? 0.045 : 0.04, isPistol ? totalLen * 0.35 : totalLen * 0.14);
  receiver.castShadow = true;

  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(isPistol ? 0.028 : 0.04, isPistol ? 0.105 : 0.12, isPistol ? 0.044 : 0.05),
    secondaryMat
  );
  grip.position.set(0, -0.028, 0.0);
  grip.rotation.x = 0.24;
  group.add(receiver, grip);

  if (!isPistol) {
    const barrelRadius = weaponId === 'skylance' ? 0.048 : 0.013;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius, barrelRadius, totalLen * 0.42, 12),
      steelMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, totalLen * 0.54);
    barrel.castShadow = true;

    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 1.4, barrelRadius * 1.3, 0.06, 12),
      secondaryMat
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.05, totalLen * 0.77);

    const shroud = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.88, bodyH * 0.78, totalLen * 0.34), secondaryMat);
    shroud.position.set(0, 0.045, totalLen * 0.40);

    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, weaponId === 'longbow' ? 0.13 : 0.19, 0.068),
      skin.tier === 'legendary' || skin.tier === 'mythic' ? primaryMat : secondaryMat
    );
    mag.position.set(0, -0.068, totalLen * 0.22);
    mag.rotation.x = 0.18;

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.09, 0.22), secondaryMat);
    stock.position.set(0, 0.025, -0.16);
    group.add(barrel, muzzle, shroud, mag, stock);

    if (weaponId === 'longbow') {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.26, 12), secondaryMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.115, totalLen * 0.15);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 12), opticMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.115, totalLen * 0.15 + 0.13);
      group.add(scope, lens);
    } else if (weaponId === 'vx9') {
      const holo = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.064), accentMat);
      holo.position.set(0, 0.105, totalLen * 0.12);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.01), opticMat);
      lens.position.set(0, 0.108, totalLen * 0.12 + 0.03);
      group.add(holo, lens);
    }
  } else {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.026), opticMat);
    lens.position.set(0, 0.072, totalLen * 0.18);
    group.add(lens);
  }

  const foregripLocal = new THREE.Vector3(0, -0.02, totalLen * 0.40);
  return { group, foregripLocal };
}

/**
 * Full-scale 3D Military Hangar Waiting Area powered by GLTFLoader,
 * SkinnedMesh, AnimationMixer, CCDIKSolver, retargeted Godot mocap animations,
 * Dual-Foot Raycast Grounding + IK, 6 Stances, Multi-Socket Weapons & Debug Tools.
 */
export class HangarShowcase {
  public root = new THREE.Group();
  private hangarGroup = new THREE.Group();
  private heroGroup = new THREE.Group();
  private squadGroup = new THREE.Group();
  private propsGroup = new THREE.Group();
  private crewGroup = new THREE.Group();
  private groundColliders: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  private sceneRef: THREE.Scene;
  private loader: GameAssetLoader | null = null;
  private envAssets: EnvAssetPack | null = null;

  private glbCache = new Map<string, CachedGlbTemplate>();
  private glbInflight = new Map<string, Promise<CachedGlbTemplate | null>>();
  private weaponGlbTemplates = new Map<string, THREE.Object3D>();
  private weaponGlbStatus: Record<'assault_rifle' | 'sniper_rifle' | 'pistol', boolean> = {
    assault_rifle: false,
    sniper_rifle: false,
    pistol: false,
  };

  private heroActor: RiggedCharacterActor | null = null;
  private squadActors: RiggedCharacterActor[] = [];
  private crewActors: RiggedCharacterActor[] = [];

  private currentOp: OperatorId = 'vex';
  private currentWeapon: WeaponId = 'vx9';
  private currentSkin: WeaponFinishId = 'standard';
  private currentGlove: GloveStyleId = 'ranger';
  private heroStance: WaitStanceId = 'low_ready';
  private heroAiming = false;
  private cameraView: CameraDebugView = 'lobby';
  private showSkeleton = false;
  private showIkGizmos = false;
  private socketOverrides: SavedSocketOverrides = loadSavedSocketOverrides();

  private squadSignature = '';
  private squadList: SquadSlotMember[] = [];
  private crewInitialized = false;

  private userYawOffset = 0;
  private targetYawOffset = 0;
  private basePosX = 0;
  private shopFocus: 'lobby' | 'operator' | 'skin' = 'lobby';
  private loadSeq = 0;

  // Shared PBR weapon & showcase materials
  private weapPrimaryMat: THREE.MeshPhysicalMaterial;
  private weapSecondaryMat: THREE.MeshStandardMaterial;
  private weapAccentMat: THREE.MeshStandardMaterial;
  private weapSteelMat: THREE.MeshStandardMaterial;
  private opticMat: THREE.MeshStandardMaterial;
  private pedestalRingMat: THREE.MeshBasicMaterial;
  private rimLight!: THREE.SpotLight;
  private keyLight!: THREE.SpotLight;
  private fillLight!: THREE.PointLight;
  private hangarHemi!: THREE.HemisphereLight;
  private beaconLight!: THREE.PointLight;

  private dustPoints!: THREE.Points;
  private dustVel!: Float32Array;
  private smokeSprites: { sprite: THREE.Sprite; baseX: number; baseZ: number; speed: number; phase: number }[] = [];
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];

  constructor(scene: THREE.Scene, loader: GameAssetLoader | null, envAssets: EnvAssetPack | null) {
    this.sceneRef = scene;
    this.loader = loader;
    this.envAssets = envAssets;

    this.root.name = 'military_hangar_stage';
    this.root.position.copy(HANGAR_STAGE_ORIGIN);
    this.sceneRef.add(this.root);

    this.weapPrimaryMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.3 });
    this.weapSecondaryMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.55, roughness: 0.45 });
    this.weapAccentMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.7, roughness: 0.25 });
    this.weapSteelMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.9, roughness: 0.22 });
    this.opticMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      metalness: 0.9,
      roughness: 0.1,
    });
    this.pedestalRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.7 });

    this.root.add(this.hangarGroup, this.propsGroup, this.crewGroup, this.squadGroup, this.heroGroup);

    this.buildMilitaryHangar();
    this.buildHangarLighting();
    this.buildAtmosphere();
    this.placeHangarEnvProps();
    void this.probeWeaponGlbs();
    void this.spawnWaitingAreaCrew();
  }

  private async probeWeaponGlbs(): Promise<void> {
    if (!this.loader) return;
    const checks: Array<{ cat: 'assault_rifle' | 'sniper_rifle' | 'pistol'; url: string }> = [
      { cat: 'assault_rifle', url: DEFAULT_WEAPON_CONFIGS.vx9.glbUrl },
      { cat: 'sniper_rifle', url: DEFAULT_WEAPON_CONFIGS.longbow.glbUrl },
      { cat: 'pistol', url: DEFAULT_WEAPON_CONFIGS.sparrow.glbUrl },
    ];
    for (const item of checks) {
      try {
        const res = await fetch(item.url, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) {
          const gltf = await this.loader.loadGltfRaw(item.url);
          this.weaponGlbTemplates.set(item.cat, gltf.scene);
          this.weaponGlbStatus[item.cat] = true;
          if (this.heroActor) {
            this.rebuildActorWeapons(this.heroActor);
          }
        }
      } catch {
        // File not yet placed on disk; keep clean fallback status without console noise
      }
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildMilitaryHangar(): void {
    const floorTex = this.envAssets?.textures.stone_floor || this.envAssets?.textures.square_cobblestone;
    const concreteFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b535e,
        map: floorTex?.map || null,
        normalMap: floorTex?.normalMap || null,
        roughnessMap: floorTex?.armMap || null,
        aoMap: floorTex?.armMap || null,
        roughness: 0.62,
        metalness: 0.18,
      })
    );
    if (floorTex?.map) {
      floorTex.map.repeat.set(9, 10);
      floorTex.normalMap.repeat.set(9, 10);
      floorTex.armMap.repeat.set(9, 10);
    }

    const wallSteelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e252e, metalness: 0.58, roughness: 0.52 })
    );
    const trussSteelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x141920, metalness: 0.74, roughness: 0.42 })
    );
    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.68, roughness: 0.34 })
    );
    const stripeTex = makeFloorStripeTexture();
    this.disposableTex.push(stripeTex);
    const hazardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.55, metalness: 0.15 })
    );

    const floor = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(34, 38)), concreteFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.hangarGroup.add(floor);
    this.groundColliders.push(floor);

    const plinth = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.08, 1.24, 0.07, 48)), deckMat);
    plinth.position.set(0, 0.035, 0);
    plinth.receiveShadow = true;
    const innerRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.96, 1.03, 56)), this.pedestalRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(0, 0.073, 0);
    this.heroGroup.add(plinth, innerRing);
    this.groundColliders.push(plinth);

    const frontStrip = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(8.5, 0.24)), hazardMat);
    frontStrip.rotation.x = -Math.PI / 2;
    frontStrip.position.set(0, 0.008, 1.85);
    frontStrip.receiveShadow = true;
    this.hangarGroup.add(frontStrip);

    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 11, 36)), wallSteelMat);
      wall.position.set(sx * 11.5, 5.5, -3);
      wall.receiveShadow = true;
      this.hangarGroup.add(wall);

      for (let z = -14; z <= 8; z += 4.4) {
        const rib = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.7, 10.8, 0.45)), trussSteelMat);
        rib.position.set(sx * 11.0, 5.4, z);
        rib.castShadow = true;
        rib.receiveShadow = true;
        this.hangarGroup.add(rib);

        const girder = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22.6, 0.42, 0.38)), trussSteelMat);
        girder.position.set(0, 10.2, z);
        this.hangarGroup.add(girder);
      }
    }

    const leftDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.8, 9.6, 0.65)), wallSteelMat);
    leftDoor.position.set(-7.1, 4.8, -14.5);
    const rightDoor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.8, 9.6, 0.65)), wallSteelMat);
    rightDoor.position.set(7.1, 4.8, -14.5);
    const header = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(23.5, 2.8, 0.7)), trussSteelMat);
    header.position.set(0, 9.6, -14.5);
    this.hangarGroup.add(leftDoor, rightDoor, header);

    const backdropMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b4858 }));
    const horizonGlow = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(24, 12)), backdropMat);
    horizonGlow.position.set(0, 5.2, -19.5);
    this.hangarGroup.add(horizonGlow);

    const fixtureMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe6ba }));
    for (const x of [-4.2, 0, 4.2]) {
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.08, 12)), fixtureMat);
      strip.position.set(x, 9.9, -4);
      this.hangarGroup.add(strip);
    }

    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd7a1,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    for (const [bx, bz] of [
      [-3.8, -3.5],
      [0, -0.4],
      [3.9, -3.8],
    ]) {
      const cone = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(3.4, 9.8, 24, 1, true)), beamMat);
      cone.position.set(bx, 5.0, bz);
      this.hangarGroup.add(cone);
    }
  }

  private buildHangarLighting(): void {
    this.hangarHemi = new THREE.HemisphereLight(0x88b4dc, 0x1e2228, 0.88);
    this.hangarHemi.position.set(0, 10, 0);
    this.hangarGroup.add(this.hangarHemi);

    this.keyLight = new THREE.SpotLight(0xfff1dc, 46, 28, Math.PI / 5.2, 0.55, 1.45);
    this.keyLight.position.set(2.8, 5.8, 4.6);
    this.keyLight.target.position.set(0, 1.0, 0);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.radius = 3;
    this.hangarGroup.add(this.keyLight, this.keyLight.target);

    this.fillLight = new THREE.PointLight(0x52b6ec, 14, 16, 1.5);
    this.fillLight.position.set(-3.4, 2.5, 3.0);
    this.hangarGroup.add(this.fillLight);

    this.rimLight = new THREE.SpotLight(0xffa952, 34, 22, Math.PI / 4.2, 0.6, 1.4);
    this.rimLight.position.set(-1.6, 3.8, -5.8);
    this.rimLight.target.position.set(0, 1.15, 0);
    this.hangarGroup.add(this.rimLight, this.rimLight.target);

    this.beaconLight = new THREE.PointLight(0xf59e0b, 4.5, 9, 1.8);
    this.beaconLight.position.set(6.2, 4.4, -7.2);
    this.hangarGroup.add(this.beaconLight);
  }

  private buildAtmosphere(): void {
    const dustCount = 160;
    const positions = new Float32Array(dustCount * 3);
    this.dustVel = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = 0.25 + Math.random() * 5.2;
      positions[i * 3 + 2] = -10 + Math.random() * 14;
      this.dustVel[i * 3] = (Math.random() - 0.5) * 0.14;
      this.dustVel[i * 3 + 1] = 0.03 + Math.random() * 0.08;
      this.dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    }
    const dustGeo = this.trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustTex = makeSoftParticleTexture('rgba(255,235,205,0.85)', 'rgba(255,220,170,0.2)');
    this.disposableTex.push(dustTex);
    const dustMat = this.trackMat(
      new THREE.PointsMaterial({
        size: 0.065,
        map: dustTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.hangarGroup.add(this.dustPoints);

    const smokeTex = makeSoftParticleTexture('rgba(155,175,196,0.26)', 'rgba(110,130,150,0.08)');
    this.disposableTex.push(smokeTex);
    const smokeMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const smokeCoords: [number, number, number][] = [
      [-4.2, -5.5, 4.8],
      [-1.8, -6.8, 5.4],
      [1.9, -6.2, 5.2],
      [4.5, -5.0, 4.6],
      [-2.8, -2.2, 3.6],
      [3.1, -2.5, 3.8],
    ];
    for (let i = 0; i < smokeCoords.length; i++) {
      const [sx, sz, scale] = smokeCoords[i];
      const sp = new THREE.Sprite(smokeMat);
      sp.position.set(sx, 0.9 + (i % 2) * 0.45, sz);
      sp.scale.set(scale, scale * 0.55, 1);
      this.hangarGroup.add(sp);
      this.smokeSprites.push({
        sprite: sp,
        baseX: sx,
        baseZ: sz,
        speed: 0.16 + (i % 3) * 0.07,
        phase: i * 1.17,
      });
    }
  }

  private placeHangarEnvProps(): void {
    if (!this.envAssets) return;
    const { models } = this.envAssets;

    const place = (
      key: keyof typeof models,
      x: number,
      z: number,
      rotY: number,
      scale = 1,
      walkable = false
    ) => {
      const asset = models[key];
      if (!asset) return;
      const obj = cloneNormalizedModel(asset);
      obj.position.set(x, 0, z);
      obj.rotation.y = rotY;
      obj.scale.setScalar(scale);
      this.propsGroup.add(obj);
      if (walkable) this.groundColliders.push(obj);
    };

    place('concrete_road_barrier_02', -5.6, -4.4, 0.32, 1.05);
    place('concrete_road_barrier_02', 5.8, -4.8, -0.34, 1.05);
    place('old_military_crate_closed', -3.9, -1.6, 0.42, 1.05, true);
    place('ammo_box', -3.35, -0.9, -0.25, 1.25);
    place('metal_jerrycan_green', -4.25, -0.75, 0.65, 1.2);
    place('barrel_03', 4.2, -1.75, 0.2, 1.12);
    place('barrel_03', 4.95, -2.35, 1.1, 1.12);
    place('wooden_crate_01', 3.6, -0.8, -0.38, 1.0);
    place('ammo_box', 3.55, -0.8, 0.25, 1.15);
  }

  private ensureTemplate(url: string): Promise<CachedGlbTemplate | null> {
    const existing = this.glbCache.get(url);
    if (existing) return Promise.resolve(existing);
    const inflight = this.glbInflight.get(url);
    if (inflight) return inflight;
    if (!this.loader) return Promise.resolve(null);

    const job = (async (): Promise<CachedGlbTemplate | null> => {
      try {
        const gltf = await this.loader!.loadGltfRaw(url);
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const size = new THREE.Vector3();
        box.getSize(size);
        // Standardized 1.80m real soldier height
        const baseScale = 1.80 / Math.max(0.3, size.y);

        let isMixamo = false;
        scene.traverse((obj) => {
          if (obj instanceof THREE.Bone && obj.name.startsWith('mixamorig:')) {
            isMixamo = true;
          }
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        const tpl: CachedGlbTemplate = {
          url,
          scene,
          clips: gltf.animations || [],
          baseScale,
          isMixamo,
        };
        this.glbCache.set(url, tpl);
        return tpl;
      } catch (err) {
        console.warn(`[HangarShowcase] Failed to load GLB ${url}:`, err);
        return null;
      } finally {
        this.glbInflight.delete(url);
      }
    })();

    this.glbInflight.set(url, job);
    return job;
  }

  private buildWeaponGroup(weaponId: WeaponId, skinId: WeaponFinishId): { group: THREE.Group; foregripLocal: THREE.Vector3 } {
    const spec = DEFAULT_WEAPON_CONFIGS[weaponId] || DEFAULT_WEAPON_CONFIGS.vx9;
    const loadedGlb = this.weaponGlbTemplates.get(spec.category);
    if (loadedGlb) {
      const cloned = loadedGlb.clone(true);
      const wrap = new THREE.Group();
      wrap.add(cloned);
      const { foregripLocal } = normalizeWeaponRealScale(wrap, spec.realLengthMeters);
      return { group: wrap, foregripLocal };
    }
    return buildExistingFallbackWeaponMesh(
      weaponId,
      skinId,
      this.weapPrimaryMat,
      this.weapSecondaryMat,
      this.weapAccentMat,
      this.weapSteelMat,
      this.opticMat
    );
  }

  private buildActorFromTemplate(
    id: string,
    tpl: CachedGlbTemplate,
    opId: OperatorId,
    weaponId: WeaponId,
    skinId: WeaponFinishId,
    gloveId: GloveStyleId,
    stance: WaitStanceId,
    isHero: boolean,
    seatSurfaceY: number | null = null
  ): RiggedCharacterActor {
    const cloned = SkeletonUtils.clone(tpl.scene);
    cloned.scale.setScalar(tpl.baseScale);
    cloned.updateMatrixWorld(true);

    // Measure exact bottom bound after scaling so feet rest flush on y=0 in model space
    const scaledBox = new THREE.Box3().setFromObject(cloned);
    if (Number.isFinite(scaledBox.min.y)) {
      cloned.position.y -= scaledBox.min.y;
    }
    cloned.updateMatrixWorld(true);

    const container = new THREE.Group();
    container.name = `actor_${id}`;
    container.add(cloned);

    const rig = resolveSkeletonRig(cloned);

    let primarySkinned: THREE.SkinnedMesh | null = null;
    const tintMeshes: RiggedCharacterActor['tintMeshes'] = [];
    const createdActorMats: THREE.Material[] = [];

    cloned.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh) {
        if (!primarySkinned || obj.geometry.attributes.position.count > primarySkinned.geometry.attributes.position.count) {
          primarySkinned = obj;
        }
      }
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const srcMat = (Array.isArray(obj.material) ? obj.material[0] : obj.material) as THREE.MeshStandardMaterial | undefined;
        const mName = (srcMat?.name || obj.name || '').toLowerCase();
        const isVisor = mName.includes('visor') || mName.includes('goggle') || mName.includes('optic');
        const isHand = mName.includes('glove') || mName.includes('hand') || mName.includes('cuff');
        const isSkin = mName === 'skin' || mName.includes('hair');

        const phys = new THREE.MeshPhysicalMaterial({
          color: srcMat?.color ? srcMat.color.clone() : new THREE.Color(0xcccccc),
          map: srcMat?.map || null,
          normalMap: srcMat?.normalMap || null,
          roughnessMap: srcMat?.roughnessMap || null,
          metalnessMap: srcMat?.metalnessMap || null,
          roughness: isVisor ? 0.14 : isSkin ? 0.56 : 0.48,
          metalness: isVisor ? 0.85 : isSkin ? 0.04 : 0.34,
          sheen: isSkin || isVisor ? 0 : 0.35,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color(0x9fb0c4),
          clearcoat: isVisor ? 0.75 : 0.08,
        });
        if (phys.map) phys.map.colorSpace = THREE.SRGBColorSpace;
        obj.material = phys;
        createdActorMats.push(phys);

        if (isVisor) {
          tintMeshes.push({ mesh: obj, mat: phys, role: 'visor' });
        } else if (isHand) {
          tintMeshes.push({ mesh: obj, mat: phys, role: 'hand' });
        } else if (!isSkin) {
          tintMeshes.push({ mesh: obj, mat: phys, role: 'body' });
        }
      }
    });

    const mixer = new THREE.AnimationMixer(cloned);
    const actions: Partial<Record<IdleClipKey, THREE.AnimationAction>> = {};
    const embeddedIdle = tpl.clips.find((c) => /idle/i.test(c.name)) || tpl.clips[0];
    if (embeddedIdle) {
      const act = mixer.clipAction(embeddedIdle);
      act.enabled = true;
      actions.idle = act;
    }

    // Create dedicated sockets on the skeleton: RightHand, BackPrimary, BackSecondary, ThighHolster
    const socketRightHand = new THREE.Group();
    socketRightHand.name = 'socket_rightHand';
    (rig.roles.handR || cloned).add(socketRightHand);

    const socketBackPrimary = new THREE.Group();
    socketBackPrimary.name = 'socket_backPrimary';
    (rig.roles.spine2 || rig.roles.spine1 || cloned).add(socketBackPrimary);

    const socketBackSecondary = new THREE.Group();
    socketBackSecondary.name = 'socket_backSecondary';
    (rig.roles.spine2 || rig.roles.spine1 || cloned).add(socketBackSecondary);

    const socketThighHolster = new THREE.Group();
    socketThighHolster.name = 'socket_thighHolster';
    (rig.roles.thighR || rig.roles.hips || cloned).add(socketThighHolster);

    const primaryWeaponGroup = new THREE.Group();
    const holsteredSidearmGroup = new THREE.Group();
    const foregripWorldRef = new THREE.Object3D();

    // CCDIKSolver for Left Hand -> Rifle Handguard
    let ikSolver: CCDIKSolver | null = null;
    let ikTargetLeftHand: THREE.Bone | null = null;
    const leftHandBone = rig.roles.handL;
    const leftForeBone = rig.roles.foreArmL;
    const leftUpperBone = rig.roles.upperArmL;

    if (
      primarySkinned &&
      (primarySkinned as THREE.SkinnedMesh).skeleton &&
      leftHandBone &&
      leftForeBone &&
      leftUpperBone &&
      leftHandBone.parent === leftForeBone &&
      leftForeBone.parent === leftUpperBone
    ) {
      const skel = (primarySkinned as THREE.SkinnedMesh).skeleton;
      const effIdx = skel.bones.indexOf(leftHandBone);
      const fIdx = skel.bones.indexOf(leftForeBone);
      const uIdx = skel.bones.indexOf(leftUpperBone);
      if (effIdx >= 0 && fIdx >= 0 && uIdx >= 0) {
        ikTargetLeftHand = new THREE.Bone();
        ikTargetLeftHand.name = 'IKTargetLeftForegrip';
        cloned.add(ikTargetLeftHand);
        cloned.updateMatrixWorld(true);
        leftHandBone.getWorldPosition(ikTargetLeftHand.position);
        cloned.worldToLocal(ikTargetLeftHand.position);
        ikTargetLeftHand.updateMatrixWorld(true);
        skel.bones.push(ikTargetLeftHand);
        skel.boneInverses.push(new THREE.Matrix4().copy(ikTargetLeftHand.matrixWorld).invert());

        const iks: IK[] = [
          {
            target: skel.bones.indexOf(ikTargetLeftHand),
            effector: effIdx,
            iteration: 4,
            minAngle: 0,
            maxAngle: 0.42,
            links: [
              {
                index: fIdx,
                rotationMin: new THREE.Vector3(-1.75, -0.35, -0.35),
                rotationMax: new THREE.Vector3(0.1, 0.35, 0.35),
              },
              {
                index: uIdx,
                rotationMin: new THREE.Vector3(-1.3, -1.15, -1.15),
                rotationMax: new THREE.Vector3(1.3, 1.15, 1.15),
              },
            ],
          },
        ];
        try {
          ikSolver = new CCDIKSolver(primarySkinned, iks);
        } catch {
          ikSolver = null;
        }
      }
    }

    // Skeleton + IK Target Debug Gizmos
    const skeletonHelper = new THREE.SkeletonHelper(cloned);
    skeletonHelper.visible = this.showSkeleton && isHero;
    container.add(skeletonHelper);

    const ikGizmoGroup = new THREE.Group();
    const gizmoGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const leftHandGizmo = new THREE.Mesh(
      gizmoGeo,
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, depthTest: false })
    );
    const leftFootGizmo = new THREE.Mesh(
      gizmoGeo,
      new THREE.MeshBasicMaterial({ color: 0x22c55e, depthTest: false })
    );
    const rightFootGizmo = new THREE.Mesh(
      gizmoGeo,
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, depthTest: false })
    );
    leftHandGizmo.renderOrder = 999;
    leftFootGizmo.renderOrder = 999;
    rightFootGizmo.renderOrder = 999;
    ikGizmoGroup.add(leftHandGizmo, leftFootGizmo, rightFootGizmo);
    ikGizmoGroup.visible = this.showIkGizmos && isHero;
    container.add(ikGizmoGroup);

    const actor: RiggedCharacterActor = {
      id,
      container,
      modelRoot: cloned,
      modelUrl: tpl.url,
      isHero,
      rig,
      mixer,
      actions,
      activeClipKey: 'idle',
      stance,
      aiming: false,
      weaponId,
      skinId,
      activeSocket: 'rightHand',
      switchAnim: null,
      socketRightHand,
      socketBackPrimary,
      socketBackSecondary,
      socketThighHolster,
      primaryWeaponGroup,
      holsteredSidearmGroup,
      foregripWorldRef,
      ikSolver,
      ikTargetLeftHand,
      elbowPoleHint: new THREE.Vector3(-0.32, 1.12, 0.14),
      skeletonHelper,
      ikGizmoGroup,
      leftHandGizmo,
      leftFootGizmo,
      rightFootGizmo,
      phaseOffset: isHero ? 0 : Math.random() * 14.0, // Desynchronized waiting-area clocks
      weightShiftTimer: 3 + Math.random() * 6,
      weightSide: Math.random() > 0.5 ? 1 : -1,
      microAction: 'none',
      microActionTimer: 0,
      nextMicroTimer: 4 + Math.random() * 7,
      seatPropSurfaceY: seatSurfaceY,
      lodAccum: 0,
      lastFootContactY: 0,
      tintMeshes,
      dispose: () => {
        mixer.stopAllAction();
        container.parent?.remove(container);
        createdActorMats.forEach((m) => m.dispose());
        gizmoGeo.dispose();
        (leftHandGizmo.material as THREE.Material).dispose();
        (leftFootGizmo.material as THREE.Material).dispose();
        (rightFootGizmo.material as THREE.Material).dispose();
      },
    };

    this.applyActorCosmetics(actor, opId, weaponId, skinId, gloveId);
    void this.attachGodotClipsToActor(actor);
    return actor;
  }

  private async attachGodotClipsToActor(actor: RiggedCharacterActor): Promise<void> {
    const src = await ensureGodotMocapLibrary(this.loader);
    if (!src) return;

    const map: Array<{ key: IdleClipKey; srcName: string }> = [
      { key: 'crouch_idle', srcName: 'Crouch_Idle_Loop' },
      { key: 'sit_idle', srcName: 'Sitting_Idle_Loop' },
      { key: 'talk_idle', srcName: 'Idle_Talking_Loop' },
      { key: 'pistol_idle', srcName: 'Pistol_Idle_Loop' },
    ];
    if (!actor.actions.idle) {
      map.unshift({ key: 'idle', srcName: 'Idle_Loop' });
    }

    for (const entry of map) {
      const clip = retargetGodotClipToTarget(src, entry.srcName, actor.modelRoot, actor.rig, 20);
      if (clip) {
        const act = actor.mixer.clipAction(clip);
        act.enabled = true;
        act.setLoop(THREE.LoopRepeat, Infinity);
        actor.actions[entry.key] = act;
      }
    }

    this.syncActorStanceClip(actor);
  }

  private syncActorStanceClip(actor: RiggedCharacterActor): void {
    const desired: IdleClipKey =
      actor.stance === 'sitting'
        ? actor.actions.sit_idle
          ? 'sit_idle'
          : 'idle'
        : actor.stance === 'chatting'
          ? actor.actions.talk_idle
            ? 'talk_idle'
            : 'idle'
          : DEFAULT_WEAPON_CONFIGS[actor.weaponId]?.category === 'pistol' && actor.actions.pistol_idle
            ? 'pistol_idle'
            : 'idle';

    const nextAct = actor.actions[desired] || actor.actions.idle;
    const prevAct = actor.actions[actor.activeClipKey];
    if (nextAct && nextAct !== prevAct) {
      nextAct.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
      if (prevAct) prevAct.crossFadeTo(nextAct, 0.35, true);
      actor.activeClipKey = desired;
    } else if (nextAct && !nextAct.isRunning()) {
      nextAct.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
    }
  }

  private rebuildActorWeapons(actor: RiggedCharacterActor): void {
    actor.primaryWeaponGroup.clear();
    actor.holsteredSidearmGroup.clear();

    const { group, foregripLocal } = this.buildWeaponGroup(actor.weaponId, actor.skinId);
    actor.primaryWeaponGroup.add(group);
    actor.foregripWorldRef = new THREE.Object3D();
    actor.foregripWorldRef.position.copy(foregripLocal);
    actor.primaryWeaponGroup.add(actor.foregripWorldRef);

    // Sidearm on thigh holster when carrying rifle/sniper so player carries full kit cleanly
    if (DEFAULT_WEAPON_CONFIGS[actor.weaponId]?.category !== 'pistol') {
      const sidearm = this.buildWeaponGroup('sparrow', actor.skinId);
      actor.holsteredSidearmGroup.add(sidearm.group);
      const holsterOff = getResolvedSocketOffset('sparrow', 'slung', this.socketOverrides);
      actor.holsteredSidearmGroup.position.set(holsterOff.pos.x, holsterOff.pos.y, holsterOff.pos.z);
      const d2r = Math.PI / 180;
      actor.holsteredSidearmGroup.rotation.set(
        holsterOff.rotDeg.x * d2r,
        holsterOff.rotDeg.y * d2r,
        holsterOff.rotDeg.z * d2r
      );
      actor.socketThighHolster.add(actor.holsteredSidearmGroup);
    }

    this.applyWeaponSocketTransform(actor);
  }

  private applyWeaponSocketTransform(actor: RiggedCharacterActor): void {
    const poseKey = actor.aiming ? 'aim' : actor.stance;
    const off = getResolvedSocketOffset(actor.weaponId, poseKey, this.socketOverrides);
    const spec = DEFAULT_WEAPON_CONFIGS[actor.weaponId] || DEFAULT_WEAPON_CONFIGS.vx9;

    const slungStance =
      !actor.aiming && (actor.stance === 'slung' || actor.stance === 'leaning' || actor.stance === 'chatting');
    const desiredSocket: WeaponSocketKind = slungStance ? spec.holsterSocket : 'rightHand';
    actor.activeSocket = desiredSocket;

    const parentSocket =
      desiredSocket === 'backPrimary'
        ? actor.socketBackPrimary
        : desiredSocket === 'backSecondary'
          ? actor.socketBackSecondary
          : desiredSocket === 'thighHolster'
            ? actor.socketThighHolster
            : actor.socketRightHand;

    if (actor.primaryWeaponGroup.parent !== parentSocket) {
      parentSocket.add(actor.primaryWeaponGroup);
    }

    const d2r = Math.PI / 180;
    actor.primaryWeaponGroup.position.set(off.pos.x, off.pos.y, off.pos.z);
    actor.primaryWeaponGroup.rotation.set(off.rotDeg.x * d2r, off.rotDeg.y * d2r, off.rotDeg.z * d2r);
    actor.foregripWorldRef.position.set(off.foregripOffset.x, off.foregripOffset.y, off.foregripOffset.z);
    actor.elbowPoleHint.set(off.elbowPole.x, off.elbowPole.y, off.elbowPole.z);
  }

  private applyActorCosmetics(
    actor: RiggedCharacterActor,
    opId: OperatorId,
    weaponId: WeaponId,
    skinId: WeaponFinishId,
    gloveId: GloveStyleId
  ): void {
    const op = OPERATORS[opId] || OPERATORS.vex;
    const glove = GLOVE_STYLES[gloveId] || GLOVE_STYLES.ranger;
    actor.weaponId = weaponId;
    actor.skinId = skinId;

    for (const tm of actor.tintMeshes) {
      if (tm.role === 'visor') {
        tm.mat.color.setHex(op.visorColor);
        tm.mat.emissive.setHex(op.emissive ?? op.visorColor);
        tm.mat.emissiveIntensity = op.tier === 'mythic' ? 1.6 : 0.95;
      } else if (tm.role === 'hand') {
        tm.mat.color.setHex(glove.sleeve).lerp(new THREE.Color(0xffffff), 0.25);
      } else {
        const baseTint =
          op.tier === 'common'
            ? new THREE.Color(0xffffff)
            : new THREE.Color(op.suitColor).lerp(new THREE.Color(0xffffff), 0.42);
        tm.mat.color.copy(baseTint);
      }
    }

    this.rebuildActorWeapons(actor);
    this.syncActorStanceClip(actor);
  }

  /**
   * Restores bind pose (for static procedural overrides) or modulates live mocap clip
   * with natural shoulder-width stance, weight shift, spine S-curve, finger grip, and Foot IK!
   */
  private applyStanceAndFootIk(actor: RiggedCharacterActor, dt: number, elapsed: number): void {
    const rig = actor.rig;
    const hasActiveAction = Object.values(actor.actions).some((a) => a && a.isRunning() && a.getEffectiveWeight() > 0.2);

    // If no animation clip is currently driving bones, start from true bind-pose quats
    if (!hasActiveAction) {
      for (const r of rig.orderedRoles) {
        const b = rig.roles[r];
        const rq = b && rig.restLocalQuat.get(b);
        if (b && rq) b.quaternion.copy(rq);
      }
      actor.modelRoot.updateMatrixWorld(true);
    }

    const tLocal = elapsed + actor.phaseOffset;
    actor.weightShiftTimer -= dt;
    if (actor.weightShiftTimer <= 0) {
      actor.weightShiftTimer = 5.2 + Math.random() * 4.6; // Weight shift every 5-10s
      actor.weightSide = actor.weightSide === 1 ? -1 : 1;
    }

    // Randomize waiting-area micro actions
    if (actor.microAction !== 'none') {
      actor.microActionTimer -= dt;
      if (actor.microActionTimer <= 0) actor.microAction = 'none';
    } else {
      actor.nextMicroTimer -= dt;
      if (actor.nextMicroTimer <= 0) {
        actor.nextMicroTimer = 4.5 + Math.random() * 6.5;
        const pool: RandomMicroAction[] = ['look_around', 'adjust_helmet', 'check_mag', 'tighten_belt'];
        actor.microAction = pool[Math.floor(Math.random() * pool.length)];
        actor.microActionTimer = 2.4;
      }
    }

    const shiftSmooth = Math.sin(tLocal * 0.45) * 0.5 + actor.weightSide * 0.5;
    const breath = Math.sin(tLocal * 1.85);
    const blend = hasActiveAction ? 0.42 : 1.0;

    // 1. Natural Stance Posture (Feet shoulder width, toes out 8-12 deg, hip tilt, counter-tilted shoulders, soft knees)
    if (actor.stance !== 'sitting') {
      const leanPitch = actor.stance === 'leaning' ? -6 : actor.stance === 'low_ready' ? 4 : 1.5;
      const hipTiltZ = shiftSmooth * 2.8;
      const shoulderCounterZ = -hipTiltZ * 0.85;

      setBoneWorldDeltaEuler(rig, 'hips', 0, shiftSmooth * 2.5, hipTiltZ, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'spine', leanPitch + breath * 1.1, 0, -hipTiltZ * 0.4, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'spine2', 1.2 + breath * 1.3, 0, shoulderCounterZ, actor.modelRoot, blend);

      // Legs: shoulder-width stance with toes out 9 deg & knees slightly unlocked (5-8 deg)
      const stride = actor.stance === 'low_ready' || actor.aiming ? 7 : 2.5;
      setBoneWorldDeltaEuler(rig, 'thighL', -stride, 9, 4.5, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'shinL', stride + 5, 0, 0, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'footL', -4, 8, 0, actor.modelRoot, blend);

      setBoneWorldDeltaEuler(rig, 'thighR', stride * 0.7, -9, -4.5, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'shinR', 4, 0, 0, actor.modelRoot, blend);
      setBoneWorldDeltaEuler(rig, 'footR', -4, -9, 0, actor.modelRoot, blend);
    }

    // 2. Arms: Never inside vest/torso; elbows slightly bent cleanly outside torso
    if (actor.aiming) {
      // Aim posture: shoulder pocket, rifle aligned to sight line, head cheek-weld
      setBoneWorldDeltaEuler(rig, 'head', 6, -12, -4, actor.modelRoot, 0.85);
      setBoneWorldDeltaEuler(rig, 'upperArmR', -58, -18, 12, actor.modelRoot, 0.9);
      setBoneWorldDeltaEuler(rig, 'foreArmR', -46, 8, 0, actor.modelRoot, 0.9);
      setBoneWorldDeltaEuler(rig, 'upperArmL', -44, 24, -12, actor.modelRoot, 0.85);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -42, 0, 0, actor.modelRoot, 0.85);
    } else if (actor.stance === 'low_ready') {
      setBoneWorldDeltaEuler(rig, 'upperArmR', -26, -16, 16, actor.modelRoot, 0.85);
      setBoneWorldDeltaEuler(rig, 'foreArmR', -44, 14, 0, actor.modelRoot, 0.85);
      setBoneWorldDeltaEuler(rig, 'upperArmL', -24, 22, -16, actor.modelRoot, 0.8);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -48, -10, 0, actor.modelRoot, 0.8);
    } else if (actor.stance === 'slung' || actor.stance === 'leaning' || actor.stance === 'chatting') {
      const talkAmp = actor.stance === 'chatting' ? Math.sin(tLocal * 3.1) * 9 : 0;
      setBoneWorldDeltaEuler(rig, 'upperArmR', 6, 0, 14, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'foreArmR', -18 - Math.abs(talkAmp), 0, 0, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'upperArmL', 6, 0, -14, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -22 + talkAmp, 0, 0, actor.modelRoot, 0.82);
    } else {
      // Relaxed: muzzle angled down-right safely, elbows out cleanly 14-18 deg
      setBoneWorldDeltaEuler(rig, 'upperArmR', -10, -8, 16, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'foreArmR', -26, 8, 0, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'upperArmL', 6, 4, -15, actor.modelRoot, 0.82);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -16, 0, 0, actor.modelRoot, 0.82);
    }

    // 3. Apply random micro-actions (look around, adjust helmet, check mag, tighten belt)
    let headYaw = Math.sin(tLocal * 0.55) * 4;
    if (actor.microAction === 'look_around') {
      headYaw = Math.sin((actor.microActionTimer / 2.4) * Math.PI * 2) * 24;
    } else if (actor.microAction === 'adjust_helmet') {
      setBoneWorldDeltaEuler(rig, 'upperArmL', -95, 18, -14, actor.modelRoot, 0.9);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -68, 0, 0, actor.modelRoot, 0.9);
    } else if (actor.microAction === 'check_mag') {
      setBoneWorldDeltaEuler(rig, 'upperArmL', -34, 20, -10, actor.modelRoot, 0.9);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -55, 0, 0, actor.modelRoot, 0.9);
      headYaw = -10;
    } else if (actor.microAction === 'tighten_belt') {
      setBoneWorldDeltaEuler(rig, 'upperArmL', -16, 22, -8, actor.modelRoot, 0.9);
      setBoneWorldDeltaEuler(rig, 'foreArmL', -40, 0, 0, actor.modelRoot, 0.9);
    }
    if (!actor.aiming) {
      setBoneWorldDeltaEuler(rig, 'head', breath * 0.9, headYaw, 0, actor.modelRoot, 0.65);
    }

    // 4. All 5 Fingers Pose: grip wrap + straight trigger-discipline Index when idle, curl on trigger when Aiming
    const holdingWeapon = actor.activeSocket === 'rightHand';
    const fingerCurl = holdingWeapon ? 48 : 16;
    const indexCurl = holdingWeapon ? (actor.aiming ? 46 : 7) : 14;
    const rFingerPairs: Array<[keyof ResolvedSkeletonRig['roles'], number]> = [
      ['thumb1R', holdingWeapon ? 24 : 10],
      ['thumb2R', holdingWeapon ? 28 : 12],
      ['index1R', indexCurl],
      ['index2R', indexCurl * 0.7],
      ['index3R', indexCurl * 0.45],
      ['middle1R', fingerCurl],
      ['middle2R', fingerCurl * 1.15],
      ['middle3R', fingerCurl * 0.75],
      ['ring1R', fingerCurl * 1.05],
      ['ring2R', fingerCurl * 1.15],
      ['ring3R', fingerCurl * 0.75],
      ['pinky1R', fingerCurl * 1.1],
      ['pinky2R', fingerCurl * 1.15],
      ['pinky3R', fingerCurl * 0.75],
    ];
    for (const [roleKey, deg] of rFingerPairs) {
      setBoneWorldDeltaEuler(rig, roleKey, deg, 0, 0, actor.modelRoot, 0.85);
    }

    const leftCurl = actor.stance === 'low_ready' || actor.aiming ? 44 : 16;
    for (const roleKey of ['index1L', 'index2L', 'middle1L', 'middle2L', 'ring1L', 'ring2L', 'pinky1L', 'pinky2L'] as const) {
      setBoneWorldDeltaEuler(rig, roleKey, leftCurl, 0, 0, actor.modelRoot, 0.85);
    }

    // 5. Left Hand CCDIK onto rifle handguard when holding rifle/low-ready/aiming
    const useLeftHandIk =
      holdingWeapon &&
      (actor.stance === 'low_ready' || actor.aiming || actor.stance === 'sitting') &&
      actor.microAction === 'none' &&
      DEFAULT_WEAPON_CONFIGS[actor.weaponId]?.category !== 'pistol';

    if (useLeftHandIk && actor.ikSolver && actor.ikTargetLeftHand) {
      actor.modelRoot.updateMatrixWorld(true);
      const wp = new THREE.Vector3();
      actor.foregripWorldRef.getWorldPosition(wp);
      actor.modelRoot.worldToLocal(wp);
      actor.ikTargetLeftHand.position.lerp(wp, 0.9);
      actor.ikTargetLeftHand.updateMatrixWorld(true);
      actor.ikSolver.update();
    }

    // 6. Dual-Foot Ground Raycast + Pelvis Height Adjustment so feet touch ground everywhere
    this.solveDualFootGroundContact(actor);

    // Update Debug Gizmos if enabled
    if (actor.ikGizmoGroup.visible) {
      actor.modelRoot.updateMatrixWorld(true);
      const pTmp = new THREE.Vector3();
      if (actor.rig.roles.handL) {
        actor.rig.roles.handL.getWorldPosition(pTmp);
        actor.container.worldToLocal(pTmp);
        actor.leftHandGizmo.position.copy(pTmp);
      }
      if (actor.rig.roles.footL) {
        actor.rig.roles.footL.getWorldPosition(pTmp);
        actor.container.worldToLocal(pTmp);
        actor.leftFootGizmo.position.copy(pTmp);
      }
      if (actor.rig.roles.footR) {
        actor.rig.roles.footR.getWorldPosition(pTmp);
        actor.container.worldToLocal(pTmp);
        actor.rightFootGizmo.position.copy(pTmp);
      }
    }
  }

  private solveDualFootGroundContact(actor: RiggedCharacterActor): void {
    const footL = actor.rig.roles.footL;
    const footR = actor.rig.roles.footR;
    if (!footL || !footR || this.groundColliders.length === 0) return;

    actor.container.updateMatrixWorld(true);
    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();

    const sampleFootGroundY = (foot: THREE.Bone): { footY: number; groundY: number } => {
      const fWorld = new THREE.Vector3();
      foot.getWorldPosition(fWorld);
      origin.set(fWorld.x, fWorld.y + 1.2, fWorld.z);
      this.raycaster.set(origin, down);
      const hits = this.raycaster.intersectObjects(this.groundColliders, true);
      const hitY = hits.length > 0 ? hits[0].point.y : HANGAR_STAGE_ORIGIN.y;
      return { footY: fWorld.y, groundY: hitY };
    };

    const lSample = sampleFootGroundY(footL);
    const rSample = sampleFootGroundY(footR);

    if (actor.stance === 'sitting' && actor.seatPropSurfaceY !== null) {
      const targetSeatY = HANGAR_STAGE_ORIGIN.y + actor.seatPropSurfaceY;
      const hips = actor.rig.roles.hips;
      if (hips) {
        const hw = new THREE.Vector3();
        hips.getWorldPosition(hw);
        const deltaSeat = targetSeatY - (hw.y - 0.14);
        actor.modelRoot.position.y += THREE.MathUtils.clamp(deltaSeat, -0.45, 0.45);
      }
      actor.lastFootContactY = Math.min(lSample.groundY, rSample.groundY) - HANGAR_STAGE_ORIGIN.y;
      return;
    }

    // Standard sole thickness (~0.065m from ankle bone to boot sole)
    const soleOffset = 0.065;
    const lDiff = lSample.groundY + soleOffset - lSample.footY;
    const rDiff = rSample.groundY + soleOffset - rSample.footY;
    const lowestCorrection = Math.min(lDiff, rDiff);
    actor.modelRoot.position.y += THREE.MathUtils.clamp(lowestCorrection, -0.35, 0.35);
    actor.lastFootContactY = Math.min(lSample.groundY, rSample.groundY) - HANGAR_STAGE_ORIGIN.y;
  }

  public applyLoadout(
    opId: OperatorId,
    weaponId: WeaponId,
    skinId: WeaponFinishId,
    gloveId: GloveStyleId = this.currentGlove
  ): void {
    const weaponChanged = weaponId !== this.currentWeapon;
    this.currentOp = opId;
    this.currentWeapon = weaponId;
    this.currentSkin = skinId;
    this.currentGlove = gloveId;

    const op = OPERATORS[opId] || OPERATORS.vex;
    this.pedestalRingMat.color.setHex(op.accentColor);
    if (this.rimLight) {
      this.rimLight.color.setHex(op.tier === 'common' ? 0xffa952 : op.accentColor);
    }

    const desiredUrl = OPERATOR_MODEL_URLS[opId] || '/assets/models/npc/soldier_base.glb';
    if (this.heroActor && this.heroActor.modelUrl === desiredUrl) {
      if (weaponChanged && this.heroActor.stance !== 'slung') {
        this.heroActor.switchAnim = { active: true, t: 0, duration: 0.45, nextWeapon: weaponId, swapped: false };
      } else {
        this.applyActorCosmetics(this.heroActor, opId, weaponId, skinId, gloveId);
      }
      return;
    }

    const seq = ++this.loadSeq;
    void this.ensureTemplate(desiredUrl).then((tpl) => {
      if (!tpl || seq !== this.loadSeq) return;
      if (this.heroActor) {
        this.heroActor.dispose();
        this.heroActor = null;
      }
      this.heroActor = this.buildActorFromTemplate('hero', tpl, opId, weaponId, skinId, gloveId, this.heroStance, true);
      this.heroActor.aiming = this.heroAiming;
      this.heroActor.container.position.set(0, 0.07, 0);
      this.heroGroup.add(this.heroActor.container);
    });
  }

  private async spawnWaitingAreaCrew(): Promise<void> {
    if (this.crewInitialized) return;
    this.crewInitialized = true;

    for (const placement of BACKGROUND_CREW_PLACEMENTS) {
      const url = OPERATOR_MODEL_URLS[placement.operator] || '/assets/models/npc/soldier_base.glb';
      const tpl = await this.ensureTemplate(url);
      if (!tpl) continue;
      const actor = this.buildActorFromTemplate(
        placement.id,
        tpl,
        placement.operator,
        placement.weapon,
        placement.skin,
        'ranger',
        placement.stance,
        false,
        placement.seatSurfaceY ?? null
      );
      actor.container.position.set(placement.pos[0], placement.pos[1], placement.pos[2]);
      actor.container.rotation.y = placement.rotY;
      this.crewGroup.add(actor.container);
      this.crewActors.push(actor);
    }
  }

  public setSquadMembers(members: SquadSlotMember[]): void {
    const clamped = members.slice(0, 3);
    const sig = clamped.map((m) => `${m.id}:${m.operator}:${m.weapon}:${m.skin}`).join('|');
    if (sig === this.squadSignature) return;
    this.squadSignature = sig;
    this.squadList = clamped;

    void this.rebuildSquadActors();
  }

  private async rebuildSquadActors(): Promise<void> {
    for (const a of this.squadActors) a.dispose();
    this.squadActors = [];

    // Minimum >= 1.3m spacing between squadmates so nobody overlaps
    const padOffsets: [number, number, number, WaitStanceId][] = [
      [-1.45, -0.82, 0.24, 'relaxed'],
      [1.45, -0.82, -0.24, 'slung'],
      [-2.55, -1.55, 0.36, 'low_ready'],
    ];

    for (let i = 0; i < this.squadList.length; i++) {
      const m = this.squadList[i];
      const url = OPERATOR_MODEL_URLS[m.operator] || '/assets/models/npc/soldier_base.glb';
      const tpl = await this.ensureTemplate(url);
      if (!tpl || !this.squadList[i] || this.squadList[i].id !== m.id) continue;

      const [px, pz, rotY, stance] = padOffsets[i];
      const actor = this.buildActorFromTemplate(m.id, tpl, m.operator, m.weapon, m.skin, 'ranger', stance, false);
      actor.container.position.set(px, 0.01, pz);
      actor.container.rotation.y = rotY;
      this.squadGroup.add(actor.container);
      this.squadActors.push(actor);
    }
  }

  public setHeroStance(stance: WaitStanceId): void {
    this.heroStance = stance;
    if (this.heroActor) {
      this.heroActor.stance = stance;
      this.syncActorStanceClip(this.heroActor);
      this.applyWeaponSocketTransform(this.heroActor);
    }
  }

  public setHeroAiming(aim: boolean): void {
    this.heroAiming = aim;
    if (this.heroActor) {
      this.heroActor.aiming = aim;
      this.applyWeaponSocketTransform(this.heroActor);
    }
  }

  public triggerHeroMicroAction(action: RandomMicroAction): void {
    if (!this.heroActor) return;
    this.heroActor.microAction = action;
    this.heroActor.microActionTimer = action === 'none' ? 0 : 2.6;
  }

  public setCameraDebugView(view: CameraDebugView): void {
    this.cameraView = view;
  }

  public setDebugVisuals(showSkeleton: boolean, showIkGizmos: boolean): void {
    this.showSkeleton = showSkeleton;
    this.showIkGizmos = showIkGizmos;
    if (this.heroActor) {
      this.heroActor.skeletonHelper.visible = showSkeleton;
      this.heroActor.ikGizmoGroup.visible = showIkGizmos;
    }
  }

  public updateActiveSocketOverride(partial: Partial<SocketTransformOverride>, persist: boolean): void {
    const poseKey = this.heroAiming ? 'aim' : this.heroStance;
    const cur = getResolvedSocketOffset(this.currentWeapon, poseKey, this.socketOverrides);
    const updated: SocketTransformOverride = {
      pos: { ...cur.pos, ...(partial.pos || {}) },
      rotDeg: { ...cur.rotDeg, ...(partial.rotDeg || {}) },
      elbowPole: { ...cur.elbowPole, ...(partial.elbowPole || {}) },
      foregripOffset: { ...cur.foregripOffset, ...(partial.foregripOffset || {}) },
    };
    this.socketOverrides = {
      ...this.socketOverrides,
      [this.currentWeapon]: {
        ...(this.socketOverrides[this.currentWeapon] || {}),
        [poseKey]: updated,
      },
    };
    if (persist) {
      saveSocketOverrides(this.socketOverrides);
    }
    if (this.heroActor) {
      this.applyWeaponSocketTransform(this.heroActor);
    }
  }

  public resetSocketOverrides(): void {
    this.socketOverrides = {};
    saveSocketOverrides({});
    if (this.heroActor) {
      this.applyWeaponSocketTransform(this.heroActor);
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
    return this.squadList.length;
  }

  public getCameraView(): CameraDebugView {
    return this.cameraView;
  }

  public getDebugInfo(): HangarDebugSnapshot {
    const poseKey = this.heroAiming ? 'aim' : this.heroStance;
    return {
      activeModelUrl: this.heroActor?.modelUrl || OPERATOR_MODEL_URLS[this.currentOp],
      hasIk: Boolean(this.heroActor?.ikSolver),
      activeClip: this.heroActor?.activeClipKey || 'idle',
      stance: this.heroStance,
      aiming: this.heroAiming,
      activeSocket: this.heroActor?.activeSocket || 'rightHand',
      microAction: this.heroActor?.microAction || 'none',
      footContactY: Number((this.heroActor?.lastFootContactY || 0).toFixed(3)),
      crewCount: this.crewActors.length + this.squadActors.length + (this.heroActor ? 1 : 0),
      cameraView: this.cameraView,
      showSkeleton: this.showSkeleton,
      showIkGizmos: this.showIkGizmos,
      loadedWeaponGlbs: { ...this.weaponGlbStatus },
      currentOffset: getResolvedSocketOffset(this.currentWeapon, poseKey, this.socketOverrides),
    };
  }

  public applyQualityTier(tier: QualityTier): void {
    const shadows = tier !== 'low';
    if (this.keyLight) {
      this.keyLight.castShadow = shadows;
    }
    if (this.dustPoints) {
      this.dustPoints.visible = tier !== 'low';
    }
    this.crewGroup.visible = tier !== 'low';
  }

  private updateActor(actor: RiggedCharacterActor, dt: number, elapsed: number, lodStep: number): void {
    actor.lodAccum += dt;
    if (actor.lodAccum < lodStep) return;
    const stepDt = actor.lodAccum;
    actor.lodAccum = 0;

    // Animated weapon switching with contact-frame reparenting
    if (actor.switchAnim?.active) {
      actor.switchAnim.t += stepDt / actor.switchAnim.duration;
      if (actor.switchAnim.t >= 0.45 && !actor.switchAnim.swapped) {
        actor.switchAnim.swapped = true;
        this.applyActorCosmetics(actor, this.currentOp, actor.switchAnim.nextWeapon, this.currentSkin, this.currentGlove);
      }
      const reachDeg = Math.sin(Math.min(1, actor.switchAnim.t) * Math.PI) * 78;
      setBoneWorldDeltaEuler(actor.rig, 'upperArmR', -reachDeg, -22, 10, actor.modelRoot, 0.9);
      if (actor.switchAnim.t >= 1) actor.switchAnim = null;
    }

    actor.mixer.update(stepDt);
    this.applyStanceAndFootIk(actor, stepDt, elapsed);
  }

  public update(dt: number, elapsed: number, visible: boolean, screenMode: string, showSquad: boolean): void {
    this.root.visible = visible;
    if (!visible) return;

    this.userYawOffset = THREE.MathUtils.damp(this.userYawOffset, this.targetYawOffset, 8.5, dt);
    const focusOffsetX = screenMode === 'shop' || screenMode === 'armoury' ? 0.52 : 0.0;
    this.basePosX = THREE.MathUtils.damp(this.basePosX, focusOffsetX, 6.0, dt);
    this.heroGroup.position.x = this.basePosX;

    if (this.heroActor) {
      const baseFacing = this.shopFocus === 'skin' && (screenMode === 'shop' || screenMode === 'armoury') ? -0.35 : 0.14;
      this.heroActor.container.rotation.y = baseFacing + this.userYawOffset;
      this.updateActor(this.heroActor, dt, elapsed, 0);
    }

    this.squadGroup.visible = showSquad && this.squadActors.length > 0;
    if (this.squadGroup.visible) {
      for (const mate of this.squadActors) {
        this.updateActor(mate, dt, elapsed, 0.016);
      }
    }

    if (this.crewGroup.visible) {
      for (const npc of this.crewActors) {
        // Distance-throttled animation LOD (30Hz/20Hz in background) -> keeps 60 FPS for large waiting areas
        this.updateActor(npc, dt, elapsed, 0.035);
      }
    }

    if (this.beaconLight) {
      this.beaconLight.intensity = 2.2 + Math.max(0, Math.sin(elapsed * 3.4)) * 3.8;
    }

    if (this.dustPoints && this.dustPoints.visible) {
      const posAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += this.dustVel[i] * dt;
        arr[i + 1] += this.dustVel[i + 1] * dt;
        arr[i + 2] += this.dustVel[i + 2] * dt;
        if (arr[i + 1] > 5.5) arr[i + 1] = 0.25;
        if (arr[i] > 7) arr[i] = -7;
        else if (arr[i] < -7) arr[i] = 7;
      }
      posAttr.needsUpdate = true;
    }

    for (const s of this.smokeSprites) {
      s.sprite.position.x = s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.65;
      s.sprite.position.z = s.baseZ + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.45;
      s.sprite.material.rotation = Math.sin(elapsed * 0.1 + s.phase) * 0.15;
    }
  }

  public dispose(): void {
    this.heroActor?.dispose();
    this.heroActor = null;
    for (const a of this.squadActors) a.dispose();
    this.squadActors = [];
    for (const a of this.crewActors) a.dispose();
    this.crewActors = [];
    this.root.parent?.remove(this.root);
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
    this.weapPrimaryMat.dispose();
    this.weapSecondaryMat.dispose();
    this.weapAccentMat.dispose();
    this.weapSteelMat.dispose();
    this.opticMat.dispose();
    this.pedestalRingMat.dispose();
  }
}
