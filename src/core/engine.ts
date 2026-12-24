import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CinematicGradeShader } from './postProcessing';
import { AudioEngine } from '../audio/audioEngine';
import { FxPool } from '../combat/fxPool';
import { DEFAULT_FP_DEBUG_SNAPSHOT, FpArmsController } from '../combat/fpArmsController';
import type { FpClipId } from '../combat/fpHandClips';
import { ViewModelRig } from '../combat/viewModel';
import { EnemyManager } from '../enemies/enemyManager';
import { GameDirector } from '../director/gameDirector';
import { InputFrame, InputLayer } from '../input/inputLayer';
import { EnvAssetPack, GameAssetLoader } from './assetLoader';
import { createEnemyPalette, EnemyPalette } from './materials';
import { PhysicsWorld, RayHitResult, raySphereIntersect } from './physics';
import {
  buildDailyMissions,
  DEFAULT_TOUCH_LAYOUT,
  levelFromXp,
  loadProgression,
  loadSettings,
  loadTouchLayout,
  recordRun,
  saveProgression,
  saveSettings,
  saveTouchLayout,
} from './storage';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BR_MAPS,
  DamageArc,
  DIFFICULTIES,
  Difficulty,
  EnemyType,
  GameMode,
  GloveStyleId,
  HudSnapshot,
  LightingState,
  LobbyQueueMode,
  LobbyTabId,
  MapId,
  MatchmakingPhase,
  MockFriendDef,
  OffscreenThreat,
  ProgressionData,
  ScreenId,
  SettingsData,
  SquadSlotMember,
  STRINGS,
  TouchButtonLayout,
  WeaponFinishId,
  WeaponId,
  WEAPONS,
} from './types';
import { AirbaseData, buildAirbaseKestrel } from '../world/airbase';
import { LightingRig } from '../world/lighting';
import { WeatherKind, WeatherSystem } from '../world/weather';
import { NavGrid } from '../world/navigation';
import { MultiplayerClient } from '../net/multiplayer';
import { RemotePlayerManager } from '../net/remotePlayers';
import {
  CameraDebugView,
  HANGAR_STAGE_ORIGIN,
  HangarShowcase,
  RandomMicroAction,
} from '../world/hangarShowcase';
import {
  DEFAULT_WEAPON_CONFIGS,
  SocketTransformOverride,
  WaitStanceId,
} from '../world/weaponSocketConfig';
import { AdaptiveResolution, detectGraphicsProfile, GraphicsProfile } from './graphics';
import { setSkinTextureAnisotropy } from './skinTextures';
import type { KillFeedEvent, OperatorId, RoomSnapshot, TeamId } from './types';
import { OPERATORS, WEAPON_FINISHES } from './types';

interface WeaponSlotState {
  id: WeaponId;
  inMag: number;
  reserve: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private gradePass: ShaderPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private gfxProfile!: GraphicsProfile;
  private adaptiveRes = new AdaptiveResolution();
  private _camTargetPos = new THREE.Vector3(0.15, 1.52, 18.2);
  private _camLookPos = new THREE.Vector3(0.7, 1.18, 14);
  private _curLookPos = new THREE.Vector3(0.7, 1.18, 14);

  private textures!: ProceduralTextureSet;
  private assetLoader: GameAssetLoader | null = null;
  private envAssets: EnvAssetPack | null = null;
  private enemyPal!: EnemyPalette;
  private physics = new PhysicsWorld();
  private nav!: NavGrid;
  private airbase!: AirbaseData;
  private lighting!: LightingRig;
  private weather!: WeatherSystem;
  private showcase!: HangarShowcase;
  private viewModel!: ViewModelRig;
  private fpArms!: FpArmsController;
  private fx!: FxPool;
  private enemies!: EnemyManager;
  private director = new GameDirector();
  public input = new InputLayer();
  public audio = new AudioEngine();

  public settings: SettingsData = loadSettings();
  public progression: ProgressionData = loadProgression();
  public touchLayout: TouchButtonLayout[] = loadTouchLayout();
  public screen: ScreenId = 'loading';
  private returnScreen: ScreenId = 'title';

  // Player state
  private px = 0;
  private py = 0;
  private pz = 22;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0;
  private pitch = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isCrouching = false;
  private isSprinting = false;
  private isSliding = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = -1;
  private eyeHeight = 1.65;
  private headBobPhase = 0;
  private camShake = 0;
  private lastGrounded = true;

  private health = 100;
  private maxHealth = 100;
  private armour = 100;
  private maxArmour = 100;
  private timeSinceDamage = 10;
  private damageFlash = 0;
  private damageArcs: DamageArc[] = [];
  private nextArcId = 1;

  // Combat / weapons
  private slots: WeaponSlotState[] = [];
  private activeSlotIdx = 0;
  private fireCooldown = 0;
  private bloom = 0;
  private recoilRecoverPitch = 0;
  private strafeBank = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.5;
  private reloadSoundStage = 0;
  private grenades = 2;
  private maxGrenades = 2;
  private lastWeaponSwapTimer = 0;
  private hitstopTimer = 0;
  private hitMarker: 'none' | 'normal' | 'crit' | 'kill' = 'none';
  private hitMarkerTimer = 0;

  // Anti-air lock-on state
  private lockTargetId = -1;
  private lockProgress = 0;
  private lockScreenX = 0.5;
  private lockScreenY = 0.5;
  private lockBeepTimer = 0;

  // Loop & performance tracking
  private frameId = 0;
  private destroyed = false;
  private lastFrameTime = 0;
  private accumulator = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private contextLost = false;
  private debugMode = false;
  private xpGained = 0;
  private newLevel = 1;
  private lastRunSaved = false;
  private loadProgress = 0;
  private loadLabel = 'Initializing ASHFALL: ZERO...';
  private titleOrbitAngle = 0.4;
  private showcaseFocus: 'lobby' | 'operator' | 'skin' = 'lobby';
  private lobbyTab: LobbyTabId = 'lobby';
  private matchmakingPhase: MatchmakingPhase = 'idle';
  private matchmakingElapsed = 0;
  private deployProgress = 0;
  private deployTip = '';

  // Online 4v4 multiplayer state
  private net!: MultiplayerClient;
  private remotePlayers!: RemotePlayerManager;
  public onlineMode = false;
  private onlineConnected = false;
  private onlineError = '';
  private onlineRoom: RoomSnapshot | null = null;
  private localPlayerId = '';
  private localTeam: TeamId = 'blue';
  private killFeed: KillFeedEvent[] = [];
  private nextKillId = 1;
  private respawning = false;
  private netStateTimer = 0;
  private pendingInviteCode = '';

  // Reusable zero-GC math scratch objects
  private _input: InputFrame = {
    moveX: 0, moveY: 0, lookDX: 0, lookDY: 0,
    fire: false, fireJustPressed: false, ads: false, sprint: false, crouch: false,
    jumpJustPressed: false, slideJustPressed: false, reloadJustPressed: false,
    grenadeJustPressed: false, furyJustPressed: false, swapJustPressed: false,
    weaponSlotJustPressed: 0, pauseJustPressed: false, handFlexJustPressed: false, handTierJustPressed: false, fpRigToggleJustPressed: false,
    activeDevice: 'desktop',
  };
  private _rayOut: RayHitResult = {
    hit: false, dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: 'sand',
  };
  private _dirVec = new THREE.Vector3();
  private _muzzleVec = new THREE.Vector3();
  private _projVec = new THREE.Vector3();

  private onHudUpdate: (snap: HudSnapshot) => void;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    this.debugMode = params?.get('debug') === '1';
    const roomCode = params?.get('room');
    if (roomCode) {
      this.pendingInviteCode = roomCode.toUpperCase().trim().slice(0, 6);
    }

    this.initAsync();
  }

  private async initAsync(): Promise<void> {
    this.setLoad(0.15, 'Profiling device GPU...');
    this.gfxProfile = detectGraphicsProfile();
    this.isSoftwareGl = this.gfxProfile.isSoftwareGl;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.gfxProfile.antialias && this.settings.qualityTier !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.gfxProfile.exposure;
    this.adaptiveRes.configure(this.gfxProfile.maxDpr, this.isSoftwareGl);
    this.applyQualityPixelRatio();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.qualityTier !== 'low' && this.gfxProfile.shadowSize > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.setLoad(0.22, 'Preparing 3D asset & PBR texture loaders...');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight),
      0.04,
      260
    );
    this.scene.add(this.camera);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    setSkinTextureAnisotropy(maxAniso);
    const texSize = this.settings.qualityTier === 'low' ? 256 : this.gfxProfile.texSize;
    this.textures = createProceduralTextures(maxAniso, texSize);
    this.enemyPal = createEnemyPalette();

    this.assetLoader = new GameAssetLoader(this.renderer);
    this.envAssets = await this.assetLoader.loadEnvAssetPack((fraction, label) => {
      this.setLoad(0.24 + fraction * 0.42, label);
    });
    if (this.destroyed) return;

    this.setLoad(0.68, 'Constructing Medina City environment...');
    this.airbase = buildAirbaseKestrel(this.scene, this.physics, this.textures, this.envAssets);
    this.nav = new NavGrid(this.physics);

    this.setLoad(0.76, 'Setting up sky & searchlights...');
    const shadowSize = this.isSoftwareGl
      ? 0
      : this.settings.qualityTier === 'ultra'
        ? Math.min(4096, Math.max(2048, this.gfxProfile.shadowSize))
        : this.settings.qualityTier === 'high'
          ? Math.min(2048, Math.max(1024, this.gfxProfile.shadowSize))
          : this.settings.qualityTier === 'medium'
            ? Math.min(1024, this.gfxProfile.shadowSize || 1024)
            : 0;
    this.lighting = new LightingRig(this.scene, this.renderer, this.isSoftwareGl, shadowSize);
    if (!this.isSoftwareGl) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.24,
        0.35,
        0.92
      );
      this.composer.addPass(this.bloomPass);
      this.smaaPass = new SMAAPass();
      this.smaaPass.enabled = this.settings.qualityTier === 'ultra';
      this.composer.addPass(this.smaaPass);
      this.gradePass = new ShaderPass(CinematicGradeShader);
      this.gradePass.uniforms.uTexelSize.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
      this.composer.addPass(this.gradePass);
      this.composer.addPass(new OutputPass());
    }
    this.weather = new WeatherSystem(this.scene, this.airbase.groundMaterials, {
      onThunder: (distNorm, closeStrike) => this.audio.playThunder(distNorm, closeStrike),
      onWindGust: (strength) => this.audio.playWindGust(strength),
      onMetalDrip: () => this.audio.playMetalDrip(),
    });

    this.setLoad(0.9, 'Equipping operator arms & ordnance...');
    this.viewModel = new ViewModelRig(this.camera);
    this.viewModel.setCosmetics(
      this.progression.selectedFinish,
      this.progression.selectedGlove,
      this.progression.selectedOperator
    );
    this.viewModel.root.visible = false;

    this.fpArms = new FpArmsController(this.camera);
    if (this.assetLoader) {
      await this.fpArms.preload(this.assetLoader);
    }

    this.showcase = new HangarShowcase(this.scene, this.assetLoader, this.envAssets);
    this.showcase.applyQualityTier(this.settings.qualityTier);
    this.showcase.applyLoadout(
      this.progression.selectedOperator,
      this.progression.selectedPrimary,
      this.progression.selectedFinish,
      this.progression.selectedGlove
    );
    this.syncSquadShowcase();

    this.fx = new FxPool(this.scene);
    this.enemies = new EnemyManager(
      this.scene,
      this.enemyPal,
      this.airbase,
      this.physics,
      this.nav,
      this.fx,
      this.audio
    );
    this.enemies.onPlayerDamage = (dmg, sx, sz) => this.applyPlayerDamage(dmg, sx, sz);
    this.enemies.onEnemyKilled = (e, crit, explosive) => this.handleEnemyKilled(e, crit, explosive);
    this.enemies.onExplosionRequest = (x, y, z, r, d, fp) => this.triggerExplosion(x, y, z, r, d, fp);
    void this.enemies.preloadRiggedNpcs();

    this.remotePlayers = new RemotePlayerManager(this.scene);
    this.net = new MultiplayerClient({
      onJoined: (playerId, room) => {
        this.localPlayerId = playerId;
        this.onlineRoom = room;
        this.onlineError = '';
        const me = room.players.find((p) => p.id === playerId);
        if (me) this.localTeam = me.team;
        this.remotePlayers.syncRoster(room.players, playerId);
        this.syncSquadShowcase();
        this.emitHud();
      },
      onRoomUpdate: (room) => {
        this.onlineRoom = room;
        const me = room.players.find((p) => p.id === this.localPlayerId);
        if (me) this.localTeam = me.team;
        this.remotePlayers.syncRoster(room.players, this.localPlayerId);
        this.syncSquadShowcase();
        if (room.status === 'ended' && this.onlineMode) {
          this.onlineMode = false;
          this.input.exitPointerLock();
          this.screen = 'results';
        } else if (room.status === 'lobby' && this.screen === 'results') {
          this.onlineMode = false;
          this.screen = 'online_lobby';
        }
        this.emitHud();
      },
      onMatchStarted: (room) => {
        this.onlineRoom = room;
        this.onlineError = '';
        this.syncSquadShowcase();
        this.startOnlineMatchLocal(room);
      },
      onPlayerState: (msg) => {
        this.remotePlayers.applyState(msg);
      },
      onPlayerShoot: (msg) => {
        this.fx.spawnTracer(msg.ox, msg.oy, msg.oz, msg.tx, msg.ty, msg.tz, msg.team !== this.localTeam);
        const dist = Math.hypot(msg.ox - this.px, msg.oz - this.pz);
        this.audio.playEnemyShot(dist);
      },
      onPlayerGrenade: (msg) => {
        this.fx.spawnProjectile('grenade', false, msg.x, msg.y, msg.z, msg.vx, msg.vy, msg.vz, 130, 6.2, 1.7);
        this.audio.playReloadClick('out');
      },
      onPlayerLeft: (id) => {
        this.remotePlayers.remove(id);
      },
      onDamaged: (msg) => {
        this.health = msg.hp;
        this.armour = msg.armour;
        this.timeSinceDamage = 0;
        this.damageFlash = Math.min(1, this.damageFlash + 0.55);
        this.audio.playPlayerHurt();
        const worldAngle = Math.atan2(msg.sx - this.px, -(msg.sz - this.pz));
        const rel = worldAngle - (-this.yaw);
        this.damageArcs.push({ id: this.nextArcId++, angle: rel, life: 0.75 });
        if (this.damageArcs.length > 4) this.damageArcs.shift();
        this.emitHud();
      },
      onRespawn: (msg) => {
        this.respawning = false;
        this.px = msg.x;
        this.py = msg.y;
        this.pz = msg.z;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.yaw = msg.yaw;
        this.pitch = 0;
        this.health = 100;
        this.armour = 100;
        this.grenades = this.maxGrenades;
        this.resetWeapons();
        this.emitHud();
      },
      onKillEvent: (msg) => {
        this.killFeed.unshift({
          id: this.nextKillId++,
          killerName: msg.killerName,
          killerTeam: msg.killerTeam,
          victimName: msg.victimName,
          victimTeam: msg.victimTeam,
          isCrit: msg.isCrit,
        });
        if (this.killFeed.length > 4) this.killFeed.pop();
        if (msg.victimId === this.localPlayerId) {
          this.respawning = true;
          this.health = 0;
        }
        if (msg.killerId === this.localPlayerId) {
          this.hitMarker = 'kill';
          this.hitMarkerTimer = 0.25;
          this.audio.playHit('kill');
          this.progression = { ...this.progression, coins: (this.progression.coins || 0) + 8 };
          saveProgression(this.progression);
        }
        this.emitHud();
      },
      onError: (message) => {
        this.onlineError = message;
        this.emitHud();
      },
      onStatusChange: (connected) => {
        this.onlineConnected = connected;
        this.emitHud();
      },
    });

    this.resetWeapons();
    this.syncInputSettings();
    this.audio.setVolumes(this.settings.masterVolume, this.settings.sfxVolume, this.settings.musicVolume, this.settings.muted);
    this.input.onFirstGesture = () => this.audio.unlock();
    this.input.attach(canvas);

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibility);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (this.debugMode) {
      this.installDebugHook();
    }

    this.setLoad(1, 'Ready');
    this.camera.position.set(0.2, 1.5, HANGAR_STAGE_ORIGIN.z + 3.6);
    this._curLookPos.set(0, 1.05, HANGAR_STAGE_ORIGIN.z);
    this.camera.lookAt(this._curLookPos);
    this.lighting.setIndoorMode(true);
    this.airbase.group.visible = false;
    this.screen = this.pendingInviteCode ? 'online_lobby' : 'title';
    this.emitHud();

    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private setLoad(p: number, label: string): void {
    this.loadProgress = p;
    this.loadLabel = label;
    this.emitHud();
  }

  private applyQualityPixelRatio(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr =
      this.settings.qualityTier === 'ultra'
        ? Math.max(this.gfxProfile?.maxDpr ?? 2.0, 2.0)
        : this.settings.qualityTier === 'high'
          ? Math.min(this.gfxProfile?.maxDpr ?? 1.75, 1.75)
          : this.settings.qualityTier === 'medium'
            ? Math.min(this.gfxProfile?.maxDpr ?? 1.4, 1.4)
            : 1.0;
    const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.renderer.setPixelRatio(nextDpr);
    if (this.composer) {
      this.composer.setPixelRatio(nextDpr);
    }
  }

  private freezeInputAndMotion(): void {
    this.input.exitPointerLock();
    this.input.clearAll();
    this._input.moveX = 0;
    this._input.moveY = 0;
    this._input.lookDX = 0;
    this._input.lookDY = 0;
    this._input.fire = false;
    this._input.fireJustPressed = false;
    this._input.ads = false;
    this._input.sprint = false;
    this._input.crouch = false;
    this._input.jumpJustPressed = false;
    this._input.slideJustPressed = false;
    this._input.reloadJustPressed = false;
    this._input.grenadeJustPressed = false;
    this._input.furyJustPressed = false;
    this._input.swapJustPressed = false;
    this._input.weaponSlotJustPressed = 0;
    this._input.pauseJustPressed = false;
    this._input.fpRigToggleJustPressed = false;
    this.vx = 0;
    this.vz = 0;
    this.isSliding = false;
    this.isSprinting = false;
    this.isCrouching = false;
  }

  private syncInputSettings(): void {
    this.input.mouseSens = this.settings.mouseSensitivity;
    this.input.touchSens = this.settings.touchSensitivity;
    this.input.gamepadSens = this.settings.gamepadSensitivity;
    this.input.lookSmoothing = this.settings.lookSmoothing ?? 0.25;
    this.input.gyroEnabled = this.settings.gyroEnabled;
    this.input.gyroSens = this.settings.gyroSensitivity;
    this.input.gyroAdsOnly = this.settings.gyroAdsOnly;
    if (this.settings.gyroEnabled) {
      this.input.bindGyro();
    }
    this.input.adsMult = this.settings.adsSensitivityMult;
    this.input.invertY = this.settings.invertY;
  }

  private getLoadoutBonuses() {
    const op = OPERATORS[this.progression.selectedOperator] || OPERATORS.vex;
    const sk = WEAPON_FINISHES[this.progression.selectedFinish] || WEAPON_FINISHES.standard;
    return { op, sk };
  }

  private refreshShowcase(): void {
    if (this.showcase) {
      this.showcase.applyLoadout(
        this.progression.selectedOperator,
        this.progression.selectedPrimary,
        this.progression.selectedFinish,
        this.progression.selectedGlove
      );
    }
    if (this.viewModel) {
      this.viewModel.setCosmetics(
        this.progression.selectedFinish,
        this.progression.selectedGlove,
        this.progression.selectedOperator
      );
    }
    if (this.onlineRoom) {
      this.net.updateLoadout(
        this.progression.selectedPrimary,
        this.progression.selectedOperator,
        this.progression.selectedFinish
      );
    }
  }

  private syncSquadShowcase(): void {
    if (!this.showcase) return;
    if (this.onlineRoom) {
      const members: SquadSlotMember[] = this.onlineRoom.players
        .filter((p) => p.id !== this.localPlayerId)
        .slice(0, 3)
        .map((p) => {
          const op: OperatorId =
            p.operator && Object.prototype.hasOwnProperty.call(OPERATORS, p.operator)
              ? (p.operator as OperatorId)
              : 'vex';
          const wep: WeaponId =
            p.weapon && Object.prototype.hasOwnProperty.call(WEAPONS, p.weapon)
              ? (p.weapon as WeaponId)
              : 'vx9';
          const skin: WeaponFinishId =
            p.skin && Object.prototype.hasOwnProperty.call(WEAPON_FINISHES, p.skin)
              ? (p.skin as WeaponFinishId)
              : 'standard';
          return {
            id: p.id,
            callsign: p.name,
            level: 1,
            operator: op,
            weapon: wep,
            skin,
            ready: p.ready,
            isMock: true,
          };
        });
      this.showcase.setSquadMembers(members);
      return;
    }

    const qMode = this.progression.selectedQueueMode || 'squad';
    const maxMates = qMode === 'solo' ? 0 : qMode === 'duo' ? 1 : 3;
    const localSquad = (this.progression.squadSlots || []).slice(0, maxMates);
    this.showcase.setSquadMembers(localSquad);
  }

  public setLobbyTab(tab: LobbyTabId): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.lobbyTab = tab;
    if (tab === 'inventory' || tab === 'shop') {
      this.showcaseFocus = 'operator';
      this.showcase?.setShopFocus('operator');
    } else {
      this.showcaseFocus = 'lobby';
      this.showcase?.setShopFocus('lobby');
      this.showcase?.resetRotation();
      this.refreshShowcase();
    }
    this.emitHud();
  }

  public setQueueMode(mode: LobbyQueueMode): void {
    this.audio.playUiClick();
    this.progression = { ...this.progression, selectedQueueMode: mode };
    saveProgression(this.progression);
    this.syncSquadShowcase();
    this.emitHud();
  }

  public setSelectedMap(mapId: MapId): void {
    this.audio.playUiClick();
    this.progression = { ...this.progression, selectedMap: mapId };
    saveProgression(this.progression);
    this.emitHud();
  }

  public inviteMockFriend(friend: MockFriendDef): { ok: boolean; reason?: string } {
    const existing = this.progression.squadSlots || [];
    if (existing.some((m) => m.id === friend.id)) {
      return { ok: false, reason: 'Already in squad' };
    }
    if (existing.length >= 3) {
      return { ok: false, reason: 'Squad full (4/4)' };
    }
    const nextSlots: SquadSlotMember[] = [
      ...existing,
      {
        id: friend.id,
        callsign: friend.callsign,
        level: friend.level,
        operator: friend.operator,
        weapon: friend.weapon,
        skin: friend.skin,
        ready: true,
        isMock: true,
      },
    ];
    let nextQueue = this.progression.selectedQueueMode;
    if (nextQueue === 'solo') nextQueue = 'duo';
    if (nextSlots.length > 1) nextQueue = 'squad';

    this.progression = {
      ...this.progression,
      squadSlots: nextSlots,
      selectedQueueMode: nextQueue,
    };
    saveProgression(this.progression);
    this.syncSquadShowcase();
    this.audio.playPickup('armour');
    this.emitHud();
    return { ok: true };
  }

  public removeSquadMember(id: string): void {
    const nextSlots = (this.progression.squadSlots || []).filter((m) => m.id !== id);
    this.progression = { ...this.progression, squadSlots: nextSlots };
    saveProgression(this.progression);
    this.syncSquadShowcase();
    this.audio.playUiClick();
    this.emitHud();
  }

  public toggleSquadMemberReady(id: string): void {
    const nextSlots = (this.progression.squadSlots || []).map((m) =>
      m.id === id ? { ...m, ready: !m.ready } : m
    );
    this.progression = { ...this.progression, squadSlots: nextSlots };
    saveProgression(this.progression);
    this.audio.playUiClick();
    this.emitHud();
  }

  private markLoadoutMissionComplete(): void {
    const nextMissions = (this.progression.missions || buildDailyMissions()).map((m) =>
      m.id === 'm_loadout' ? { ...m, progress: Math.max(m.progress, m.target) } : m
    );
    this.progression = { ...this.progression, missions: nextMissions };
  }

  public equipOperator(id: OperatorId): void {
    if (!this.progression.ownedOperators.includes(id)) return;
    this.progression = { ...this.progression, selectedOperator: id };
    this.markLoadoutMissionComplete();
    saveProgression(this.progression);
    this.refreshShowcase();
    this.audio.playPickup('armour');
    this.emitHud();
  }

  public equipWeapon(id: WeaponId): void {
    this.progression = { ...this.progression, selectedPrimary: id };
    this.markLoadoutMissionComplete();
    saveProgression(this.progression);
    this.refreshShowcase();
    if (this.slots.length > 0 && this.screen !== 'playing') {
      this.resetWeapons();
    }
    this.audio.playReloadClick('in');
    this.emitHud();
  }

  public equipFinish(id: WeaponFinishId): void {
    if (!this.progression.ownedSkins.includes(id)) return;
    this.progression = { ...this.progression, selectedFinish: id };
    this.markLoadoutMissionComplete();
    saveProgression(this.progression);
    this.refreshShowcase();
    this.audio.playPickup('ammo');
    this.emitHud();
  }

  public claimMission(id: string): { ok: boolean } {
    const target = (this.progression.missions || []).find((m) => m.id === id);
    if (!target || target.claimed || target.progress < target.target) {
      return { ok: false };
    }
    const nextXp = this.progression.xp + target.rewardXp;
    const nextLevel = levelFromXp(nextXp);
    const nextMissions = this.progression.missions.map((m) =>
      m.id === id ? { ...m, claimed: true } : m
    );
    this.progression = {
      ...this.progression,
      xp: nextXp,
      level: nextLevel,
      coins: (this.progression.coins || 0) + target.rewardCoins,
      missions: nextMissions,
    };
    saveProgression(this.progression);
    this.audio.playHeatUp();
    this.emitHud();
    return { ok: true };
  }

  public resetDailyMissions(): void {
    this.progression = {
      ...this.progression,
      missions: buildDailyMissions(),
      missionsDate: new Date().toISOString().slice(0, 10),
    };
    saveProgression(this.progression);
    this.audio.playUiClick();
    this.emitHud();
  }

  public simulateMissionStep(): void {
    const nextMissions = (this.progression.missions || buildDailyMissions()).map((m) =>
      m.claimed ? m : { ...m, progress: m.target }
    );
    this.progression = { ...this.progression, missions: nextMissions };
    saveProgression(this.progression);
    this.audio.playPickup('ammo');
    this.emitHud();
  }

  public startMatchmaking(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    const mapDef = BR_MAPS[this.progression.selectedMap] || BR_MAPS.iron_bastion;
    this.matchmakingPhase = 'searching';
    this.matchmakingElapsed = 0;
    this.deployProgress = 0;
    this.deployTip =
      this.settings.language === 'ar'
        ? `نقطة الإنزال: ${mapDef.nameAr} — استخدم القنابل والتصويب الدقيق لتعزيز النقاط.`
        : `Drop Zone: ${mapDef.nameEn} — Use cover, ADS, and weak-point hits to build HEAT.`;
    this.emitHud();
  }

  public cancelMatchmaking(): void {
    this.audio.playUiClick();
    this.matchmakingPhase = 'idle';
    this.matchmakingElapsed = 0;
    this.deployProgress = 0;
    this.emitHud();
  }

  public skipMatchmakingToDeploy(): void {
    if (this.matchmakingPhase === 'searching') {
      this.matchmakingPhase = 'loading';
      this.deployProgress = 0.05;
      this.emitHud();
    }
  }

  /**
   * Preview any operator, weapon, or skin on the live 3D showcase WITHOUT
   * mutating owned progression or the in-match first-person viewmodel.
   */
  public setShowcasePreview(
    opId?: OperatorId,
    weaponId?: WeaponId,
    skinId?: WeaponFinishId,
    focus: 'lobby' | 'operator' | 'skin' = 'operator'
  ): void {
    if (!this.showcase) return;
    this.showcaseFocus = focus;
    this.showcase.setShopFocus(focus);
    this.showcase.applyLoadout(
      opId || this.progression.selectedOperator,
      weaponId || this.progression.selectedPrimary,
      skinId || this.progression.selectedFinish,
      this.progression.selectedGlove
    );
  }

  public clearShowcasePreview(): void {
    this.showcaseFocus = 'lobby';
    if (this.showcase) {
      this.showcase.setShopFocus('lobby');
      this.showcase.resetRotation();
    }
    this.refreshShowcase();
  }

  public rotateShowcase(deltaRad: number): void {
    this.showcase?.rotateBy(deltaRad);
  }

  public setShowcaseStance(stance: WaitStanceId): void {
    this.showcase?.setHeroStance(stance);
    this.emitHud();
  }

  public setShowcaseAiming(aim: boolean): void {
    this.showcase?.setHeroAiming(aim);
    this.emitHud();
  }

  public triggerShowcaseAction(action: RandomMicroAction): void {
    this.showcase?.triggerHeroMicroAction(action);
    this.emitHud();
  }

  public setShowcaseCameraView(view: CameraDebugView): void {
    this.showcase?.setCameraDebugView(view);
    this.emitHud();
  }

  public setShowcaseDebugVisuals(showSkeleton: boolean, showIkGizmos: boolean): void {
    this.showcase?.setDebugVisuals(showSkeleton, showIkGizmos);
    this.emitHud();
  }

  public updateShowcaseOffset(partial: Partial<SocketTransformOverride>, persist: boolean): void {
    this.showcase?.updateActiveSocketOverride(partial, persist);
    this.emitHud();
  }

  public resetShowcaseOffsets(): void {
    this.showcase?.resetSocketOverrides();
    this.emitHud();
  }

  public buyOrEquipOperator(id: OperatorId): { ok: boolean; reason?: string } {
    const op = OPERATORS[id];
    if (!op) return { ok: false, reason: 'Invalid operator' };
    const owned = this.progression.ownedOperators.includes(id);
    if (!owned) {
      if (this.progression.coins < op.price) {
        return { ok: false, reason: STRINGS[this.settings.language].notEnoughCoins };
      }
      this.progression = {
        ...this.progression,
        coins: this.progression.coins - op.price,
        ownedOperators: [...this.progression.ownedOperators, id],
        selectedOperator: id,
      };
    } else {
      this.progression = { ...this.progression, selectedOperator: id };
    }
    saveProgression(this.progression);
    this.refreshShowcase();
    this.audio.playPickup('armour');
    this.emitHud();
    return { ok: true };
  }

  public buyOrEquipSkin(id: WeaponFinishId): { ok: boolean; reason?: string } {
    const sk = WEAPON_FINISHES[id];
    if (!sk) return { ok: false, reason: 'Invalid skin' };
    const owned = this.progression.ownedSkins.includes(id);
    if (!owned) {
      if (this.progression.coins < sk.price) {
        return { ok: false, reason: STRINGS[this.settings.language].notEnoughCoins };
      }
      this.progression = {
        ...this.progression,
        coins: this.progression.coins - sk.price,
        ownedSkins: [...this.progression.ownedSkins, id],
        selectedFinish: id,
      };
    } else {
      this.progression = { ...this.progression, selectedFinish: id };
    }
    saveProgression(this.progression);
    this.refreshShowcase();
    this.audio.playPickup('ammo');
    this.emitHud();
    return { ok: true };
  }

  public redeemCode(rawCode: string): { ok: boolean; message: string } {
    const code = rawCode.trim();
    const s = STRINGS[this.settings.language];
    if (code === 'Asdf24680') {
      const allOps = Object.keys(OPERATORS) as OperatorId[];
      const allSkins = Object.keys(WEAPON_FINISHES) as WeaponFinishId[];
      const redeemed = this.progression.redeemedCodes.includes(code)
        ? this.progression.redeemedCodes
        : [...this.progression.redeemedCodes, code];
      this.progression = {
        ...this.progression,
        ownedOperators: allOps,
        ownedSkins: allSkins,
        redeemedCodes: redeemed,
      };
      saveProgression(this.progression);
      this.audio.playHeatUp();
      this.emitHud();
      return { ok: true, message: s.redeemOk };
    }
    return { ok: false, message: s.redeemInvalid };
  }

  public async toggleGyro(): Promise<boolean> {
    if (this.settings.gyroEnabled) {
      this.updateSettings({ gyroEnabled: false });
      return false;
    }
    const granted = await this.input.requestGyroPermission();
    if (granted) {
      this.input.resetGyroBaseline();
      this.updateSettings({ gyroEnabled: true });
      return true;
    }
    return false;
  }

  public getPendingInviteCode(): string {
    return this.pendingInviteCode;
  }

  public clearPendingInviteCode(): void {
    this.pendingInviteCode = '';
  }

  public async createOnlineRoom(): Promise<void> {
    this.onlineError = '';
    this.emitHud();
    await this.net.createRoom(
      this.settings.playerName || 'OPERATOR',
      this.progression.selectedPrimary,
      this.progression.selectedOperator,
      this.progression.selectedFinish
    );
  }

  public async joinOnlineRoom(code: string): Promise<void> {
    this.onlineError = '';
    this.emitHud();
    await this.net.joinRoom(
      code,
      this.settings.playerName || 'OPERATOR',
      this.progression.selectedPrimary,
      this.progression.selectedOperator,
      this.progression.selectedFinish
    );
  }

  public async ensureOnlineRoomCode(): Promise<string> {
    if (this.onlineRoom?.code) return this.onlineRoom.code;
    await this.createOnlineRoom();
    const deadline = Date.now() + 5000;
    while (!this.onlineRoom?.code && Date.now() < deadline) {
      await new Promise((r) => window.setTimeout(r, 80));
    }
    return this.onlineRoom?.code || '';
  }

  public switchOnlineTeam(team: TeamId): void {
    this.net.switchTeam(team);
  }

  public startOnlineMatch(): void {
    this.onlineError = '';
    this.net.startMatch();
  }

  public returnOnlineLobby(): void {
    this.onlineMode = false;
    this.net.returnToLobby();
    this.screen = 'online_lobby';
    this.input.exitPointerLock();
    if (this.viewModel) this.viewModel.root.visible = false;
    this.emitHud();
  }

  public leaveOnlineRoom(): void {
    this.onlineMode = false;
    this.net.leaveRoom();
    this.onlineRoom = null;
    this.localPlayerId = '';
    this.killFeed = [];
    this.respawning = false;
    this.onlineError = '';
    this.remotePlayers?.clearAll();
    this.syncSquadShowcase();
    this.setScreen('title');
  }

  private startOnlineMatchLocal(room: RoomSnapshot): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.onlineMode = true;
    this.respawning = false;
    this.killFeed = [];
    this.director.reset('online', 'veteran', false);
    this.enemies.clearAll();
    this.fx.clearDynamic();
    for (const ex of this.airbase.explosives) {
      ex.exploded = false;
      ex.hp = 30;
      ex.mesh.visible = true;
      if (ex.collider) ex.collider.active = true;
    }
    const me = room.players.find((p) => p.id === this.localPlayerId);
    if (me) {
      this.localTeam = me.team;
      this.px = me.x;
      this.py = me.y;
      this.pz = me.z;
      this.yaw = me.yaw;
    } else {
      this.px = 0;
      this.py = 0;
      this.pz = this.localTeam === 'blue' ? 28 : -28;
      this.yaw = this.localTeam === 'blue' ? 0 : Math.PI;
    }
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.pitch = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.armour = 100;
    this.maxArmour = 100;
    this.timeSinceDamage = 10;
    this.damageFlash = 0;
    this.damageArcs = [];
    this.grenades = 2;
    this.maxGrenades = 2;
    this.resetWeapons();
    this.remotePlayers.syncRoster(room.players, this.localPlayerId);
    this.lighting.setLightingState('afternoon', 0.5);
    this.audio.setMusicIntensity('combat');
    this.screen = 'playing';
    this.syncFirstPersonVisibility();
    this.requestFullscreenOnMobile();
    this.input.requestPointerLock();
    this.emitHud();
  }

  public updateSettings(partial: Partial<SettingsData>): void {
    this.settings = { ...this.settings, ...partial };
    saveSettings(this.settings);
    this.syncInputSettings();
    this.applyQualityPixelRatio();
    this.showcase?.applyQualityTier(this.settings.qualityTier);
    if (this.smaaPass) {
      this.smaaPass.enabled = this.settings.qualityTier === 'ultra';
    }
    this.audio.setVolumes(this.settings.masterVolume, this.settings.sfxVolume, this.settings.musicVolume, this.settings.muted);
    this.emitHud();
  }

  public updateCosmetics(primary: WeaponId, finish: WeaponFinishId, glove: GloveStyleId): void {
    this.progression = {
      ...this.progression,
      selectedPrimary: primary,
      selectedFinish: finish,
      selectedGlove: glove,
    };
    saveProgression(this.progression);
    this.refreshShowcase();
    if (this.slots.length > 0 && this.screen !== 'playing') {
      this.resetWeapons();
    }
    this.emitHud();
  }

  public saveTouchLayout(layout: TouchButtonLayout[]): void {
    this.touchLayout = layout;
    saveTouchLayout(layout);
    this.emitHud();
  }

  public resetTouchLayout(): void {
    this.touchLayout = DEFAULT_TOUCH_LAYOUT.map((b) => ({ ...b }));
    saveTouchLayout(this.touchLayout);
    this.emitHud();
  }

  public setScreen(screen: ScreenId): void {
    this.audio.unlock();
    this.audio.playUiClick();
    const prevScreen = this.screen;
    if (screen === 'settings' || screen === 'controls' || screen === 'armoury' || screen === 'shop' || screen === 'touch_editor') {
      if (this.screen === 'title' || this.screen === 'paused') this.returnScreen = this.screen;
    }
    this.screen = screen;
    if ((prevScreen === 'shop' || prevScreen === 'armoury') && screen !== 'shop' && screen !== 'armoury') {
      this.clearShowcasePreview();
    }
    if (screen !== 'playing') {
      this.freezeInputAndMotion();
      if (this.viewModel) this.viewModel.root.visible = (screen === 'paused' || screen === 'upgrade') && !this.fpArms?.enabled;
      if (this.fpArms) this.fpArms.root.visible = false;
    } else {
      this.input.clearAll();
      this.syncFirstPersonVisibility();
      if (!this.fpArms?.enabled) {
        this.input.requestPointerLock();
      }
    }
    this.emitHud();
  }

  public goBackFromSubmenu(): void {
    this.setScreen(this.returnScreen || 'title');
  }

  public startRun(mode: GameMode, difficulty: Difficulty): void {
    this.onlineMode = false;
    this.respawning = false;
    this.remotePlayers?.clearAll();
    this.audio.unlock();
    this.audio.playUiClick();
    this.director.reset(mode, difficulty, !this.progression.onboardingDone);
    this.enemies.clearAll();
    this.fx.clearDynamic();
    for (const ex of this.airbase.explosives) {
      ex.exploded = false;
      ex.hp = 30;
      ex.mesh.visible = true;
      if (ex.collider) ex.collider.active = true;
    }

    // Reset player at south-center facing the runway & hangars
    this.px = 0;
    this.py = 0;
    this.pz = 22;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 0;
    this.pitch = 0;
    const { op } = this.getLoadoutBonuses();
    this.health = 100 + op.bonusHp;
    this.maxHealth = 100 + op.bonusHp;
    this.armour = 100 + op.bonusArmour;
    this.maxArmour = 100 + op.bonusArmour;
    this.timeSinceDamage = 10;
    this.damageFlash = 0;
    this.damageArcs = [];
    this.grenades = 2 + op.bonusGrenades;
    this.maxGrenades = 2 + op.bonusGrenades;
    this.lastRunSaved = false;
    this.xpGained = 0;
    this.newLevel = this.progression.level;

    this.resetWeapons();
    this.refreshShowcase();
    this.airbase.group.visible = true;
    this.lighting.setIndoorMode(false);
    this.startWave(1);
    const mapCfg = BR_MAPS[this.progression.selectedMap] || BR_MAPS.iron_bastion;
    this.lighting.setLightingState(mapCfg.lighting, 0.5);
    this.weather?.setWeather(mapCfg.weather, 90);
    this.screen = 'playing';
    this.lobbyTab = 'lobby';
    this.matchmakingPhase = 'idle';
    this.syncFirstPersonVisibility();
    this.requestFullscreenOnMobile();
    this.input.requestPointerLock();
    this.emitHud();
  }

  public requestFullscreenOnMobile(): void {
    if (!this.input.isTouchDevice) return;
    try {
      const el = document.documentElement as HTMLElement & {
        requestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().then(() => {
          const ori = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
          ori?.lock?.('landscape').catch(() => {});
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  private resetWeapons(): void {
    const primary = this.progression.selectedPrimary;
    const secondary: WeaponId = primary === 'breaker12' ? 'vx9' : 'breaker12';
    this.slots = [
      { id: primary, inMag: WEAPONS[primary].magSize, reserve: WEAPONS[primary].reserveStart },
      { id: secondary, inMag: WEAPONS[secondary].magSize, reserve: WEAPONS[secondary].reserveStart },
      { id: 'skylance', inMag: WEAPONS.skylance.magSize, reserve: WEAPONS.skylance.reserveStart },
    ];
    this.activeSlotIdx = 0;
    this.reloading = false;
    this.viewModel?.setWeapon(primary);
  }

  private startWave(waveNum: number): void {
    this.director.wave = waveNum;
    this.director.waveState = 'fighting';
    this.director.waveTimer = 0;
    this.director.spawnQueue = this.director.buildWaveQueue(waveNum);
    this.director.spawnTimer = 0.6;
    const light = this.director.getLightingForWave(waveNum);
    this.lighting.setLightingState(light, waveNum === 1 ? 0.5 : 3.5);
    if (waveNum % 10 === 0) {
      this.audio.playBossHorn();
      this.audio.setMusicIntensity('boss');
    } else {
      this.audio.setMusicIntensity('combat');
    }
  }

  public pickUpgrade(id: string): void {
    this.audio.playUiClick();
    this.director.applyUpgrade(id);
    this.maxHealth = 100 + this.director.maxHealthBonus;
    this.maxArmour = 100 + this.director.maxArmourBonus;
    this.maxGrenades = 2 + this.director.maxGrenadeBonus;
    if (id === 'field_medkit') {
      this.health = Math.min(this.maxHealth, this.health + 50);
    }
    if (id === 'ceramic_plates') {
      this.armour = Math.min(this.maxArmour, this.armour + 35);
    }
    if (id === 'deep_satchel') {
      this.grenades = this.maxGrenades;
    }
    if (id === 'extended_mags') {
      for (const s of this.slots) {
        const cap = Math.round(WEAPONS[s.id].magSize * this.director.magMult);
        s.inMag = Math.min(cap, s.inMag + Math.ceil(WEAPONS[s.id].magSize * 0.25));
      }
    }
    // Automatically evolve articulated hand joints/hardware as player installs field upgrades (Tier 1..4)
    const evolvedTier = Math.min(4, 1 + this.director.activeUpgrades.length) as 1 | 2 | 3 | 4;
    if (evolvedTier > this.viewModel.handTier) {
      this.viewModel.setHandTier(evolvedTier);
      this.viewModel.triggerHandFlex();
    }
    this.freezeInputAndMotion();
    this.fireCooldown = 0.25;
    this.startWave(this.director.wave + 1);
    this.screen = 'playing';
    this.syncFirstPersonVisibility();
    this.input.requestPointerLock();
    this.emitHud();
  }

  private syncFirstPersonVisibility(): void {
    const skelActive = !!this.fpArms?.enabled;
    if (this.viewModel) {
      this.viewModel.root.visible = !skelActive;
    }
    if (this.fpArms) {
      this.fpArms.setEnabled(skelActive);
    }
  }

  public toggleFpRigDebug(): void {
    if (!this.fpArms) return;
    this.audio.playUiClick();
    const next = !this.fpArms.enabled;
    this.fpArms.setEnabled(next);
    if (this.viewModel) {
      this.viewModel.root.visible = !next && (this.screen === 'playing' || this.screen === 'paused' || this.screen === 'upgrade');
    }
    if (next) {
      this.input.exitPointerLock();
    }
    this.emitHud();
  }

  public setFpRigClip(clipId: FpClipId): void {
    this.fpArms?.playClip(clipId, false);
    this.emitHud();
  }

  public setFpRigTimeScale(scale: number): void {
    this.fpArms?.setTimeScale(scale);
    this.emitHud();
  }

  public setFpRigPaused(paused: boolean): void {
    this.fpArms?.setPaused(paused);
    this.emitHud();
  }

  public stepFpRigFrame(): void {
    this.fpArms?.stepFrame(1 / 60);
    this.emitHud();
  }

  public setFpRigShowSkeleton(show: boolean): void {
    this.fpArms?.setShowSkeleton(show);
    this.emitHud();
  }

  public setFpRigIkBlend(blend: number): void {
    this.fpArms?.setIkBlend(blend);
    this.emitHud();
  }

  public triggerHandFlex(): void {
    this.audio.playUiClick();
    this.viewModel?.triggerHandFlex();
  }

  public cycleHandTier(): void {
    this.audio.playUiClick();
    this.viewModel?.cycleHandTier();
    this.emitHud();
  }

  public spawnDebugEnemies(type: EnemyType, count = 1, gateIdx = 0): void {
    const diff = DIFFICULTIES[this.director.difficulty];
    for (let i = 0; i < count; i++) {
      this.enemies.spawn(type, diff.enemyHpMult, diff.enemyDmgMult, gateIdx);
    }
  }

  private getCurrentSlot(): WeaponSlotState {
    return this.slots[this.activeSlotIdx];
  }

  private switchSlot(idx: number): void {
    if (idx < 0 || idx >= this.slots.length) return;
    if (idx === 2 && this.director.wave < 4 && !this.debugMode && !this.onlineMode) return; // Skylance unlocks Wave 4 in solo
    if (idx === this.activeSlotIdx) return;
    this.activeSlotIdx = idx;
    this.reloading = false;
    this.reloadTimer = 0;
    this.lastWeaponSwapTimer = 3.0;
    this.lockTargetId = -1;
    this.lockProgress = 0;
    this.viewModel.stopReload();
    this.viewModel.setWeapon(this.slots[idx].id);
    this.audio.playReloadClick('out');
  }

  private handleResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      this.gradePass?.uniforms.uTexelSize.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
    }
    this.emitHud();
  };

  private handleVisibility = (): void => {
    if (document.hidden && this.screen === 'playing') {
      this.setScreen('paused');
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.emitHud();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.emitHud();
  };

  private loop = (now: number): void => {
    if (this.destroyed) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
    this.lastFrameTime = now;

    // Battery saver 30 fps cap
    if (this.settings.batterySaver && !this.isSoftwareGl && rawDt < 0.029) {
      // Allow skip only on real GPU devices
    }

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Smooth adaptive DPR tuning when running on high/ultra quality
    if ((this.settings.qualityTier === 'high' || this.settings.qualityTier === 'ultra') && !this.settings.batterySaver) {
      const nextDpr = this.adaptiveRes.update(rawDt, this.currentFps, this.isSoftwareGl);
      if (nextDpr !== null && this.renderer) {
        this.renderer.setPixelRatio(nextDpr);
        this.composer?.setPixelRatio(nextDpr);
      }
    }

    this.elapsed += rawDt;

    // Matchmaking -> Loading -> Gameplay progression timer
    if (this.screen === 'title' && this.matchmakingPhase === 'searching') {
      this.matchmakingElapsed += rawDt;
      if (this.matchmakingElapsed >= 3.0) {
        this.matchmakingPhase = 'loading';
        this.deployProgress = 0.04;
      }
    } else if (this.screen === 'title' && this.matchmakingPhase === 'loading') {
      this.deployProgress = Math.min(1, this.deployProgress + rawDt / 1.7);
      if (this.deployProgress >= 1) {
        this.matchmakingPhase = 'idle';
        this.startRun('assault', 'veteran');
      }
    }

    const isLobby =
      this.screen === 'title' ||
      this.screen === 'mode' ||
      this.screen === 'online_lobby' ||
      this.screen === 'shop' ||
      this.screen === 'armoury' ||
      this.screen === 'settings' ||
      this.screen === 'controls';

    this.airbase.group.visible = !isLobby;
    this.lighting.setIndoorMode(isLobby);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
    } else if (this.screen === 'playing') {
      this.accumulator += rawDt;
      const fixed = 1 / 60;
      while (this.accumulator >= fixed) {
        this.stepSimulation(fixed);
        this.accumulator -= fixed;
      }
    } else if (isLobby) {
      // Smooth damped camera choreography inside the 3D Military Hangar
      this.titleOrbitAngle += rawDt * 0.22;
      const motionMult = this.settings.reduceCameraMotion ? 0 : 1;
      const sway = Math.sin(this.titleOrbitAngle) * 0.26 * motionMult;
      const ox = HANGAR_STAGE_ORIGIN.x;
      const oz = HANGAR_STAGE_ORIGIN.z;
      const inspecting = this.screen === 'shop' || this.screen === 'armoury' || this.lobbyTab === 'inventory' || this.lobbyTab === 'shop';

      const camView = this.showcase?.getCameraView() || 'lobby';
      if (camView === 'front') {
        this._camTargetPos.set(ox, 1.32, oz + 2.65);
        this._camLookPos.set(ox, 1.02, oz);
      } else if (camView === 'side') {
        this._camTargetPos.set(ox + 2.35, 1.26, oz + 0.12);
        this._camLookPos.set(ox, 1.02, oz);
      } else if (camView === 'back') {
        this._camTargetPos.set(ox, 1.36, oz - 2.45);
        this._camLookPos.set(ox, 1.05, oz);
      } else if (camView === 'face') {
        this._camTargetPos.set(ox + 0.14, 1.66, oz + 0.92);
        this._camLookPos.set(ox, 1.62, oz + 0.04);
      } else if (camView === 'hands') {
        this._camTargetPos.set(ox + 0.34, 1.18, oz + 0.88);
        this._camLookPos.set(ox + 0.06, 1.10, oz + 0.14);
      } else if (inspecting) {
        if (this.showcaseFocus === 'skin') {
          this._camTargetPos.set(ox + 0.28 + sway * 0.25, 1.36, oz + 2.45);
          this._camLookPos.set(ox + 0.42, 1.18, oz);
        } else {
          this._camTargetPos.set(ox + 0.16 + sway * 0.3, 1.44, oz + 2.95);
          this._camLookPos.set(ox + 0.34, 1.04, oz);
        }
      } else {
        const squadCount = this.showcase?.getSquadCount() || 0;
        const targetZ = squadCount >= 2 ? 4.35 : squadCount === 1 ? 3.85 : 3.45;
        this._camTargetPos.set(
          ox + sway * 0.45,
          squadCount >= 1 ? 1.54 : 1.46,
          oz + targetZ + Math.cos(this.titleOrbitAngle * 0.65) * 0.12 * motionMult
        );
        this._camLookPos.set(ox, 1.04, oz - 0.1);
      }

      const camDamp = camView === 'lobby' ? 4.5 : 8.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._camTargetPos.x, camDamp, rawDt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._camTargetPos.y, camDamp, rawDt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._camTargetPos.z, camDamp, rawDt);
      this._curLookPos.x = THREE.MathUtils.damp(this._curLookPos.x, this._camLookPos.x, camDamp, rawDt);
      this._curLookPos.y = THREE.MathUtils.damp(this._curLookPos.y, this._camLookPos.y, camDamp, rawDt);
      this._curLookPos.z = THREE.MathUtils.damp(this._curLookPos.z, this._camLookPos.z, camDamp, rawDt);
      this.camera.lookAt(this._curLookPos);
    }

    const showSquad =
      isLobby &&
      this.lobbyTab === 'lobby' &&
      this.screen !== 'shop' &&
      this.screen !== 'armoury';
    const showcaseMode =
      this.lobbyTab === 'inventory' || this.lobbyTab === 'shop' ? 'shop' : this.screen;
    this.showcase?.update(rawDt, this.elapsed, isLobby, showcaseMode, showSquad);

    if (!isLobby) {
      this.airbase.radarDish.rotation.y += rawDt * 0.85;
      this.weather?.update(rawDt, this.elapsed, this.camera.position.x, this.camera.position.z);
      this.airbase?.updateDetail(
        rawDt,
        this.elapsed,
        this.weather?.rainIntensity || 0,
        this.weather?.windStrength || 0.2
      );
    }
    this.lighting.update(
      rawDt,
      this.elapsed,
      this.renderer,
      this.weather,
      this.camera.position.x,
      this.camera.position.z
    );
    if (!isLobby && this.weather) {
      this.audio.setWeatherAmbience(this.weather.windStrength, this.weather.rainIntensity);
    } else {
      this.audio.setWeatherAmbience(0.08, 0);
    }
    this.fx.update(rawDt, this.elapsed);
    this.audio.tick(rawDt, this.screen === 'playing');

    if (!this.contextLost) {
      if (this.composer && !this.isSoftwareGl && (this.settings.qualityTier === 'high' || this.settings.qualityTier === 'ultra')) {
        if (this.gradePass) {
          const isUltra = this.settings.qualityTier === 'ultra';
          this.gradePass.uniforms.uTime.value = this.elapsed;
          this.gradePass.uniforms.uSharpen.value = isUltra ? 0.34 : 0.24;
          this.gradePass.uniforms.uGrain.value = isUltra ? 0.018 : 0.012;
          this.gradePass.uniforms.uChromatic.value = 0.001 + this.damageFlash * 0.0045;
        }
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private scheduleAfterDraw(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(() => this.loop(performance.now()), 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    const slot = this.getCurrentSlot();
    const wDef = WEAPONS[slot.id];
    const inp = this.input.sample(dt, this._input.ads, this._input);

    if (inp.pauseJustPressed) {
      this.setScreen('paused');
      return;
    }

    if (this.onlineMode && this.respawning) {
      this.remotePlayers.update(dt, this.elapsed);
      this.updateProjectiles(dt);
      return;
    }

    // Look + Aim Assist (touch & gamepad ONLY, never snaps)
    let yawD = inp.lookDX;
    let pitchD = inp.lookDY;
    if ((inp.activeDevice === 'touch' || inp.activeDevice === 'gamepad') && this.settings.aimAssistStrength > 0.05) {
      const aa = this.computeAimAssist(inp.activeDevice === 'touch' || inp.moveX !== 0 || inp.moveY !== 0);
      if (aa.nearTarget) {
        yawD *= 1 - 0.35 * this.settings.aimAssistStrength;
        pitchD *= 1 - 0.35 * this.settings.aimAssistStrength;
        yawD += aa.pullYaw * dt * this.settings.aimAssistStrength;
        pitchD += aa.pullPitch * dt * this.settings.aimAssistStrength;
      }
    }

    this.yaw -= yawD;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitchD, -1.35, 1.35);
    this.viewModel.addLookSway(yawD, pitchD);

    // Onboarding progression
    if (this.director.onboardingActive) {
      if (this.director.onboardingStep === 0 && (Math.abs(inp.moveX) > 0.2 || Math.abs(inp.moveY) > 0.2)) {
        this.director.onboardingStep = 1;
      } else if (this.director.onboardingStep === 1 && (Math.abs(yawD) > 0.015 || Math.abs(pitchD) > 0.015)) {
        this.director.onboardingStep = 2;
      } else if (this.director.onboardingStep === 2 && inp.fire) {
        this.director.onboardingStep = 3;
      } else if (this.director.onboardingStep === 3 && this.isSliding) {
        this.director.onboardingStep = 4;
      } else if (this.director.onboardingStep === 4 && this.director.headshots >= 1) {
        this.director.onboardingStep = 5;
      } else if (this.director.onboardingStep === 5 && this.director.kills >= 4) {
        this.director.onboardingActive = false;
        this.director.onboardingStep = -1;
        this.progression = { ...this.progression, onboardingDone: true };
        saveProgression(this.progression);
      }
    }

    // Weapon switching
    if (inp.weaponSlotJustPressed > 0) this.switchSlot(inp.weaponSlotJustPressed - 1);
    if (inp.swapJustPressed) {
      const next = (this.activeSlotIdx + 1) % (this.director.wave >= 4 || this.onlineMode ? 3 : 2);
      this.switchSlot(next);
    }

    // Movement + Slide + Crouch + Jump (coyote + buffer)
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (inp.jumpJustPressed) this.jumpBufferTimer = 0.13;
    else if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (this.grounded) this.coyoteTimer = 0.12;
    else if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    const moveMag = Math.sqrt(inp.moveX * inp.moveX + inp.moveY * inp.moveY);
    this.isSprinting = inp.sprint && inp.moveY > 0.25 && !inp.ads && !this.isCrouching && !this.isSliding;

    // Trigger slide burst if moving forward/sprinting
    if (inp.slideJustPressed && this.grounded && !this.isSliding && this.slideCooldown <= 0 && moveMag > 0.3) {
      this.isSliding = true;
      this.slideTimer = 0.48;
      this.slideCooldown = 1.0;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      this.slideDirX = fwdX * inp.moveY + rightX * inp.moveX;
      this.slideDirZ = fwdZ * inp.moveY + rightZ * inp.moveX;
      const sl = Math.sqrt(this.slideDirX * this.slideDirX + this.slideDirZ * this.slideDirZ) || 1;
      this.slideDirX /= sl;
      this.slideDirZ /= sl;
      this.audio.playSlide();
    }

    this.isCrouching = (inp.crouch && !this.isSliding) || this.physics.hasCeilingAbove(this.px, this.py, this.pz, 0.4, 1.72);

    const { op } = this.getLoadoutBonuses();
    let speed = (this.isSprinting ? 7.5 : this.isCrouching ? 2.8 : 5.0) * this.director.speedMult * op.speedMult;
    if (inp.ads) speed *= 0.68;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    if (this.isSliding) {
      this.slideTimer -= dt;
      const burst = THREE.MathUtils.lerp(4.0, 11.2, Math.max(0, this.slideTimer / 0.48)) * this.director.speedMult * op.speedMult;
      this.vx = this.slideDirX * burst;
      this.vz = this.slideDirZ * burst;
      if (this.slideTimer <= 0) this.isSliding = false;
    } else {
      const wishX = (fwdX * inp.moveY + rightX * inp.moveX) * speed;
      const wishZ = (fwdZ * inp.moveY + rightZ * inp.moveX) * speed;
      const accel = this.grounded ? 14 : 5;
      this.vx = THREE.MathUtils.damp(this.vx, wishX, accel, dt);
      this.vz = THREE.MathUtils.damp(this.vz, wishZ, accel, dt);
    }

    // Jump
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = 6.9;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.isSliding = false;
    }

    // Gravity
    this.vy -= 18.5 * dt;
    const nextX = this.px + this.vx * dt;
    const nextZ = this.pz + this.vz * dt;
    const resolved = this.physics.resolveHorizontal(
      nextX,
      this.py,
      nextZ,
      0.42,
      this.isCrouching || this.isSliding ? 1.05 : 1.72,
      0.36
    );
    this.px = resolved.x;
    this.pz = resolved.z;

    // Solid actor-vs-actor separation so player cannot pass through enemies or online players
    let pushedActor = false;
    const pRad = 0.44;
    if (!this.onlineMode) {
      for (let i = 0; i < this.enemies.enemies.length; i++) {
        const e = this.enemies.enemies[i];
        if (!e.alive || e.visual.isAir) continue;
        // Skip if player jumped clearly above enemy head
        if (this.py > e.y + 1.95) continue;
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const minDist = pRad + Math.max(0.45, e.visual.bodyRadius * 0.78);
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.001;
          const push = minDist - d;
          this.px += (dx / d) * push;
          this.pz += (dz / d) * push;
          pushedActor = true;
        }
      }
      // Keep living ground enemies separated from each other so they never stack inside one point
      const list = this.enemies.enemies;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.alive || a.visual.isAir) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (!b.alive || b.visual.isAir) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const minD = (a.visual.bodyRadius + b.visual.bodyRadius) * 0.72;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            const half = (minD - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            a.x -= nx * half;
            a.z -= nz * half;
            b.x += nx * half;
            b.z += nz * half;
          }
        }
      }
    } else {
      for (const a of this.remotePlayers.getActors()) {
        if (!a.alive || Math.abs(this.py - a.y) > 1.7) continue;
        const dx = this.px - a.x;
        const dz = this.pz - a.z;
        const minDist = pRad + 0.44;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.001;
          const push = minDist - d;
          this.px += (dx / d) * push;
          this.pz += (dz / d) * push;
          pushedActor = true;
        }
      }
    }
    if (pushedActor) {
      const clamped = this.physics.resolveHorizontal(
        this.px,
        this.py,
        this.pz,
        0.42,
        this.isCrouching || this.isSliding ? 1.05 : 1.72,
        0.36
      );
      this.px = clamped.x;
      this.pz = clamped.z;
    }

    this.py += this.vy * dt;

    const floorY = this.physics.getGroundHeight(this.px, this.pz, 0.42, this.py, 0.42);
    if (this.py <= floorY) {
      if (!this.lastGrounded && this.vy < -3.5) {
        this.viewModel.triggerLandDip(Math.min(0.11, Math.abs(this.vy) * 0.01));
      }
      this.py = floorY;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
    this.lastGrounded = this.grounded;

    // Camera eye height, bob & FOV
    const targetEye = this.isSliding ? 0.92 : this.isCrouching ? 1.08 : 1.65;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 12, dt);
    const hSpeed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
    const strafeVel = this.vx * rightX + this.vz * rightZ;
    const fwdVel = this.vx * fwdX + this.vz * fwdZ;
    const strafeRatio = THREE.MathUtils.clamp(strafeVel / 5.5, -1.2, 1.2);
    const fwdRatio = THREE.MathUtils.clamp(fwdVel / 6.0, -1.2, 1.2);
    if (this.grounded && hSpeed > 0.6 && !this.isSliding) {
      this.headBobPhase += dt * (this.isSprinting ? 12.2 : this.isCrouching ? 5.6 : 8.5);
    }
    const bobScale = this.settings.reduceCameraMotion ? 0 : 1;
    const bobY = Math.sin(this.headBobPhase * 2) * 0.032 * bobScale * Math.min(1, hSpeed / 5);
    const bobX = Math.cos(this.headBobPhase) * 0.014 * bobScale * Math.min(1, hSpeed / 5);
    this.strafeBank = THREE.MathUtils.damp(this.strafeBank, -strafeRatio * 0.022 * bobScale, 10, dt);
    this.camShake = THREE.MathUtils.damp(this.camShake, 0, 12, dt);
    const shakeAmt = this.settings.reduceCameraMotion ? 0 : this.camShake;

    // Natural recoil recovery spring once player stops firing
    if (this.fireCooldown <= 0.01 && this.recoilRecoverPitch > 0.0001) {
      const pullDown = Math.min(this.recoilRecoverPitch, dt * 0.14);
      this.pitch = Math.max(-1.35, this.pitch - pullDown);
      this.recoilRecoverPitch -= pullDown;
    }

    this.camera.position.set(
      this.px + rightX * bobX + (Math.random() - 0.5) * shakeAmt,
      this.py + this.eyeHeight + bobY + (Math.random() - 0.5) * shakeAmt,
      this.pz + rightZ * bobX
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = this.strafeBank + (this.isSliding ? 0.068 * bobScale : 0);

    const targetFov = inp.ads ? wDef.adsFov : this.settings.fov + (this.isSprinting ? 5 : 0) + (this.isSliding ? 4 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Armour regeneration (4 s default + operator passive)
    const { op: armOp } = this.getLoadoutBonuses();
    this.timeSinceDamage += dt;
    const effRegenDelay = Math.max(1.4, this.director.armourRegenDelay + armOp.regenDelayDelta);
    if (this.timeSinceDamage >= effRegenDelay && this.armour < this.maxArmour) {
      this.armour = Math.min(this.maxArmour, this.armour + 18 * dt);
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    for (let i = this.damageArcs.length - 1; i >= 0; i--) {
      this.damageArcs[i].life -= dt;
      if (this.damageArcs[i].life <= 0) this.damageArcs.splice(i, 1);
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.lastWeaponSwapTimer > 0) this.lastWeaponSwapTimer -= dt;

    // FURY activation
    if (inp.furyJustPressed && this.director.activateFury()) {
      this.audio.playFuryActivate();
      this.audio.setMusicIntensity('fury');
      this.camShake = 0.09;
    }

    // Hand joint flex/rotate showcase (V), evolution tier cycle (U), & Stage 1 Rigged Skeleton Debug (F9)
    if (inp.handFlexJustPressed) {
      this.viewModel.triggerHandFlex();
    }
    if (inp.handTierJustPressed) {
      this.audio.playUiClick();
      this.viewModel.cycleHandTier();
    }
    if (inp.fpRigToggleJustPressed) {
      this.toggleFpRigDebug();
    }

    // Grenade throw (safe wall-offset raycast so throwing close to walls never spawns behind them!)
    if (inp.grenadeJustPressed && this.grenades > 0) {
      this.grenades--;
      this.viewModel.triggerGrenadeThrow();
      this.camera.getWorldDirection(this._dirVec);
      const ex = this.px;
      const ey = this.py + this.eyeHeight - 0.1;
      const ez = this.pz;
      const clearDist = 0.85;
      const blocked = this.physics.raycast(
        ex,
        ey,
        ez,
        this._dirVec.x,
        this._dirVec.y,
        this._dirVec.z,
        clearDist,
        this._rayOut,
        false
      );
      const spawnDist = blocked ? Math.max(0.18, this._rayOut.dist - 0.24) : 0.72;
      const gx = ex + this._dirVec.x * spawnDist;
      const gy = Math.max(0.26, ey + this._dirVec.y * spawnDist);
      const gz = ez + this._dirVec.z * spawnDist;
      const gvx = this._dirVec.x * 19.5;
      const gvy = this._dirVec.y * 16.5 + 5.4;
      const gvz = this._dirVec.z * 19.5;
      this.fx.spawnProjectile(
        'grenade',
        true,
        gx, gy, gz, gvx, gvy, gvz,
        185 * this.director.dmgMult,
        6.4 * this.director.blastMult,
        1.85
      );
      if (this.onlineMode) {
        this.net.sendGrenade(gx, gy, gz, gvx, gvy, gvz);
      }
      this.audio.playReloadClick('out');
    }

    // Reloading with synchronized realistic multi-stage mechanical audio
    const { sk: rSkin } = this.getLoadoutBonuses();
    const effMag = Math.round(wDef.magSize * this.director.magMult * rSkin.magMult);
    if (inp.reloadJustPressed && !this.reloading && slot.inMag < effMag && slot.reserve > 0 && !this.director.furyActive) {
      this.startReload(slot);
    }
    if (this.reloading) {
      this.reloadTimer += dt;
      const rp = this.reloadTimer / Math.max(0.01, this.reloadDuration);
      if (!wDef.shellByShell) {
        if (this.reloadSoundStage < 1 && rp >= 0.62) {
          this.reloadSoundStage = 1;
          this.audio.playReloadClick('in');
        } else if (this.reloadSoundStage < 2 && slot.inMag === 0 && rp >= 0.78) {
          this.reloadSoundStage = 2;
          this.audio.playReloadClick('bolt');
        }
      }
      if (this.reloadTimer >= this.reloadDuration) {
        if (wDef.shellByShell) {
          slot.inMag++;
          slot.reserve--;
          this.audio.playReloadClick('shell');
          if (slot.inMag < effMag && slot.reserve > 0) {
            this.reloadTimer = 0;
          } else {
            this.reloading = false;
            this.viewModel.stopReload();
          }
        } else {
          const take = Math.min(effMag - slot.inMag, slot.reserve);
          slot.inMag += take;
          slot.reserve -= take;
          this.reloading = false;
          this.reloadSoundStage = 0;
          this.audio.playReloadClick('bolt');
          this.viewModel.stopReload();
        }
      }
    }

    // Skylance lock-on tracking
    this.updateLockOn(dt, !!wDef.isLauncher);

    // Firing (auto-fire on target setting supported for touch/accessibility)
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    this.bloom = THREE.MathUtils.damp(this.bloom, 0, 8, dt);

    const wantsAutoFire = this.settings.autoFireOnTarget && this.isCrosshairOnEnemy();
    const trigger = wDef.automatic
      ? inp.fire || wantsAutoFire
      : inp.fireJustPressed || (wantsAutoFire && this.fireCooldown <= 0);

    if (trigger && this.fireCooldown <= 0) {
      if (wDef.shellByShell && this.reloading && slot.inMag > 0) {
        this.reloading = false;
        this.viewModel.stopReload();
      }
      if (!this.reloading) {
        if (slot.inMag > 0 || this.director.furyActive) {
          this.fireWeapon(slot, inp.ads, hSpeed);
        } else if (slot.reserve > 0) {
          this.startReload(slot);
        }
      }
    }

    // Update ViewModel rig with realistic strafe/slide/crouch/airborne physics
    if (this.fpArms?.enabled) {
      this.fpArms.update(dt, this.elapsed);
    } else {
      this.viewModel.update(dt, {
        isAds: inp.ads,
        isSprinting: this.isSprinting,
        moveSpeedRatio: Math.min(1.25, hSpeed / 5.2),
        grounded: this.grounded,
        reloadProgress: this.reloading ? this.reloadTimer / Math.max(0.01, this.reloadDuration) : 0,
        reduceMotion: this.settings.reduceCameraMotion,
        strafeRatio,
        fwdRatio,
        isCrouching: this.isCrouching,
        isSliding: this.isSliding,
        verticalVel: this.vy,
      });
    }

    // Update radar prop
    this.airbase.radarDish.rotation.y += dt * 0.9;

    // Update enemies/remote players, projectiles, telegraphs, salvage
    if (this.onlineMode) {
      this.remotePlayers.update(dt, this.elapsed);
      this.netStateTimer -= dt;
      if (this.netStateTimer <= 0) {
        this.netStateTimer = 0.05; // 20 Hz state sync
        this.net.sendState({
          x: this.px,
          y: this.py,
          z: this.pz,
          yaw: this.yaw,
          pitch: this.pitch,
          weapon: slot.id,
          operator: this.progression.selectedOperator,
          skin: this.progression.selectedFinish,
          crouching: this.isCrouching,
          sliding: this.isSliding,
        });
      }
    } else {
      this.director.tick(dt);
      this.updateWaveSpawning(dt);
      this.enemies.update(dt, this.elapsed, this.px, this.py, this.pz, this.director.furyActive);
    }
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    if (!this.onlineMode) {
      this.updateSalvage(dt);
    }
  }

  private startReload(slot: WeaponSlotState): void {
    const wDef = WEAPONS[slot.id];
    const empty = slot.inMag === 0;
    const { op, sk } = this.getLoadoutBonuses();
    this.reloading = true;
    this.reloadTimer = 0;
    this.reloadSoundStage = 0;
    this.reloadDuration = wDef.reloadTime / (this.director.reloadMult * op.reloadMult * sk.reloadMult);
    this.viewModel.startReload(empty, !!wDef.shellByShell);
    this.audio.playReloadClick('out');
  }

  private fireWeapon(slot: WeaponSlotState, isAds: boolean, moveSpeed: number): void {
    const wDef = WEAPONS[slot.id];
    const { op, sk } = this.getLoadoutBonuses();
    const rateMult = this.director.fireRateMult * op.fireRateMult * sk.fireRateMult * (this.director.furyActive ? 1.5 : 1.0);
    this.fireCooldown = 60 / (wDef.rpm * rateMult);
    if (!this.director.furyActive) {
      slot.inMag--;
    }
    this.director.shotsFired++;
    this.audio.playWeaponShot(slot.id, this.director.furyActive);
    const moveRatio = Math.min(1.3, moveSpeed / 5.2);
    const stanceMult = !this.grounded ? 1.38 : this.isSliding ? 1.22 : this.isCrouching ? 0.72 : 1.0;
    const kickScale = (isAds ? 0.56 : 1.0) * (1 + moveRatio * 0.42) * stanceMult;
    this.viewModel.triggerFire(wDef.recoilPitch * 2.2, wDef.id === 'breaker12' ? 0.088 : 0.048, moveRatio);

    // Realistic dynamic recoil climb & horizontal drift scaled by movement speed & stance
    if (!this.settings.reduceCameraMotion) {
      const pitchKick = wDef.recoilPitch * kickScale;
      this.pitch = Math.min(1.35, this.pitch + pitchKick);
      this.recoilRecoverPitch = Math.min(0.18, this.recoilRecoverPitch + pitchKick * 0.65);
      this.yaw += (Math.random() - 0.5) * wDef.recoilYaw * 2 * (1 + moveRatio * 0.75) * stanceMult;
      this.camShake = Math.min(0.09, this.camShake + (wDef.id === 'breaker12' ? 0.058 : 0.017) * (1 + moveRatio * 0.35));
    }

    this.camera.getWorldDirection(this._dirVec);
    this.viewModel.getMuzzleWorldPosition(this._muzzleVec);

    // Skylance homing rocket
    if (wDef.isLauncher) {
      this.fx.spawnProjectile(
        'rocket',
        true,
        this._muzzleVec.x, this._muzzleVec.y, this._muzzleVec.z,
        this._dirVec.x * 36, this._dirVec.y * 36, this._dirVec.z * 36,
        wDef.damage * this.director.dmgMult,
        7.5 * this.director.blastMult,
        4.5,
        this.lockProgress >= 1 ? this.lockTargetId : -1
      );
      if (slot.inMag === 0 && slot.reserve > 0 && !this.director.furyActive) this.startReload(slot);
      return;
    }

    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const movePenalty = moveRatio * wDef.spreadMoveAdd * (isAds ? 0.45 : 1.05);
    const airPenalty = !this.grounded ? wDef.spreadMoveAdd * 1.4 : this.isSliding ? wDef.spreadMoveAdd * 0.85 : 0;
    const crouchBonus = this.isCrouching && this.grounded ? 0.62 : 1.0;
    const baseSpread = ((isAds ? wDef.spreadAds : wDef.spreadHip) + this.bloom + movePenalty + airPenalty) * crouchBonus;
    this.bloom = Math.min(wDef.bloomMax * (1 + moveRatio * 0.35), this.bloom + wDef.bloomPerShot * (1 + moveRatio * 0.4));

    let anyHit = false;
    let bestMarker: 'none' | 'normal' | 'crit' | 'kill' = 'none';

    for (let p = 0; p < wDef.pellets; p++) {
      const rx = (Math.random() - 0.5) * baseSpread * 2;
      const ry = (Math.random() - 0.5) * baseSpread * 2;
      const dx = this._dirVec.x + rx;
      const dy = this._dirVec.y + ry;
      const dz = this._dirVec.z + rx * 0.4;
      const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const ndx = dx / dl;
      const ndy = dy / dl;
      const ndz = dz / dl;

      // World raycast first
      this.physics.raycast(ox, oy, oz, ndx, ndy, ndz, 160, this._rayOut, false);
      let maxD = this._rayOut.hit ? this._rayOut.dist : 160;
      let endX = this._rayOut.x;
      let endY = this._rayOut.y;
      let endZ = this._rayOut.z;

      // Check explosive barrels
      for (const ex of this.airbase.explosives) {
        if (ex.exploded) continue;
        const bt = raySphereIntersect(ox, oy, oz, ndx, ndy, ndz, ex.x, ex.y, ex.z, ex.radius, maxD);
        if (bt >= 0) {
          ex.hp -= wDef.damage;
          this.fx.spawnBurst(ox + ndx * bt, oy + ndy * bt, oz + ndz * bt, 5, 'spark', 7);
          maxD = bt;
          endX = ox + ndx * bt;
          endY = oy + ndy * bt;
          endZ = oz + ndz * bt;
          if (ex.hp <= 0) {
            ex.exploded = true;
            ex.mesh.visible = false;
            if (ex.collider) ex.collider.active = false;
            this.triggerExplosion(ex.x, ex.y, ex.z, ex.blastRadius, ex.damage, true);
          }
        }
      }

      // Check shootable enemy rockets
      for (const pr of this.fx.projectiles) {
        if (!pr.active || pr.fromPlayer || pr.kind !== 'enemy_rocket') continue;
        const rt = raySphereIntersect(ox, oy, oz, ndx, ndy, ndz, pr.x, pr.y, pr.z, 0.75, maxD);
        if (rt >= 0) {
          pr.active = false;
          this.fx.spawnExplosionVisual(pr.x, pr.y, pr.z, 2.2);
          anyHit = true;
        }
      }

      // Enemy hitscan (solo) or Remote opponent hitscan (online 4v4)
      if (this.onlineMode) {
        const rHit = this.remotePlayers.raycastOpponents(this.localTeam, ox, oy, oz, ndx, ndy, ndz, maxD);
        if (rHit) {
          anyHit = true;
          endX = rHit.hitX;
          endY = rHit.hitY;
          endZ = rHit.hitZ;
          let falloff = 1.0;
          if (rHit.dist > wDef.rangeFull) {
            const k = Math.min(1, (rHit.dist - wDef.rangeFull) / (wDef.rangeZero - wDef.rangeFull));
            falloff = THREE.MathUtils.lerp(1, wDef.falloffMinMult, k);
          }
          const dmg = Math.round(wDef.damage * falloff * (rHit.isCrit ? wDef.critMultiplier : 1.0));
          this.fx.spawnBurst(endX, endY, endZ, rHit.isCrit ? 6 : 3, rHit.isCrit ? 'spark' : 'armour', 8);
          this.net.sendHit(rHit.playerId, dmg, rHit.isCrit);
          if (rHit.isCrit) bestMarker = 'crit';
          else if (bestMarker === 'none') bestMarker = 'normal';
        } else if (this._rayOut.hit) {
          this.fx.spawnBulletDecal(endX, endY, endZ, this._rayOut.nx, this._rayOut.ny, this._rayOut.nz, this._rayOut.surface);
          this.fx.spawnBurst(endX, endY, endZ, 3, this._rayOut.surface === 'metal' ? 'spark' : 'dust', 5);
        }
        if (p === 0 || p % 3 === 0) {
          this.net.sendShoot(this._muzzleVec.x, this._muzzleVec.y, this._muzzleVec.z, endX, endY, endZ, slot.id);
        }
      } else {
        const eHit = this.enemies.raycastEnemies(ox, oy, oz, ndx, ndy, ndz, maxD);
        if (eHit) {
          anyHit = true;
          endX = eHit.hitX;
          endY = eHit.hitY;
          endZ = eHit.hitZ;
          if (eHit.blockedByShield) {
            this.fx.spawnBurst(endX, endY, endZ, 4, 'spark', 6);
            if (bestMarker === 'none') bestMarker = 'normal';
          } else {
            // Range falloff
            let falloff = 1.0;
            if (eHit.dist > wDef.rangeFull) {
              const k = Math.min(1, (eHit.dist - wDef.rangeFull) / (wDef.rangeZero - wDef.rangeFull));
              falloff = THREE.MathUtils.lerp(1, wDef.falloffMinMult, k);
            }
            const critMult = eHit.isCrit
              ? (eHit.enemy.type === 'bulwark' ? 3.0 : wDef.critMultiplier) * this.director.critMultBonus * op.critMult * sk.critMult
              : 1.0;
            const dmg = wDef.damage * falloff * critMult * this.director.dmgMult * op.dmgMult * sk.dmgMult;
            this.fx.spawnBurst(endX, endY, endZ, eHit.isCrit ? 6 : 3, eHit.isCrit ? 'spark' : 'armour', 8);
            const killed = this.enemies.damageEnemy(eHit.enemy, dmg, eHit.isCrit, false, this.director.antiArmourMult);
            if (killed) bestMarker = 'kill';
            else if (eHit.isCrit && bestMarker !== 'kill') bestMarker = 'crit';
            else if (bestMarker === 'none') bestMarker = 'normal';
          }
        } else if (this._rayOut.hit) {
          this.fx.spawnBulletDecal(endX, endY, endZ, this._rayOut.nx, this._rayOut.ny, this._rayOut.nz, this._rayOut.surface);
          this.fx.spawnBurst(endX, endY, endZ, 3, this._rayOut.surface === 'metal' ? 'spark' : 'dust', 5);
        }
      }

      if (p === 0 || p % 3 === 0) {
        this.fx.spawnTracer(this._muzzleVec.x, this._muzzleVec.y, this._muzzleVec.z, endX, endY, endZ, false);
      }
    }

    if (anyHit) this.director.shotsHit++;
    if (bestMarker !== 'none') {
      this.hitMarker = bestMarker;
      this.hitMarkerTimer = bestMarker === 'kill' ? 0.22 : 0.14;
      this.audio.playHit(bestMarker);
      if (bestMarker === 'kill') {
        this.hitstopTimer = 0.04;
        try { navigator.vibrate?.(18); } catch { /* ignore */ }
      }
    }

    // Auto-reload when empty
    if (slot.inMag === 0 && slot.reserve > 0 && !this.director.furyActive) {
      this.startReload(slot);
    }
  }

  private handleEnemyKilled(
    e: { type: EnemyType; x: number; y: number; z: number; visual: { isAir: boolean } },
    wasCrit: boolean,
    wasExplosive: boolean
  ): void {
    const dist = Math.hypot(e.x - this.px, e.z - this.pz);
    const { heatTierRaised } = this.director.registerKill(e.type, {
      isCrit: wasCrit,
      isAir: e.visual.isAir,
      isSliding: this.isSliding,
      isAirborne: !this.grounded,
      isLongRange: dist > 30,
      isSwapKill: this.lastWeaponSwapTimer > 0,
      isExplosive: wasExplosive,
    });
    if (heatTierRaised) this.audio.playHeatUp();

    // Award shop coins per kill (rebalanced harder economy)
    const coinReward = e.type === 'skybreaker' ? 85 : e.visual.isAir || e.type === 'bulwark' ? 7 : 2;
    this.progression = { ...this.progression, coins: (this.progression.coins || 0) + coinReward };
    saveProgression(this.progression);

    // Salvage drop biased toward player shortage
    const dropChance = e.type === 'skybreaker' ? 1 : e.visual.isAir || e.type === 'bulwark' ? 0.85 : 0.42;
    if (Math.random() < dropChance) {
      const slot = this.getCurrentSlot();
      const sType = this.enemies.getSalvageType(
        this.health / this.maxHealth,
        this.armour / this.maxArmour,
        slot.reserve / WEAPONS[slot.id].reserveMax
      );
      this.fx.spawnSalvage(sType, e.x, Math.max(0.6, e.y), e.z, this.settings.colorBlindSafe);
    }
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, damage: number, fromPlayer: boolean): void {
    this.fx.spawnExplosionVisual(x, y, z, radius);
    const pDist = Math.hypot(x - this.px, y - (this.py + 1.2), z - this.pz);
    this.audio.playExplosion(pDist);
    if (pDist < 22 && !this.settings.reduceCameraMotion) {
      this.camShake = Math.max(this.camShake, (1 - pDist / 22) * 0.14);
    }

    // Damage enemies in radius (solo) or opposing players (online) — respect solid walls!
    if (this.onlineMode && fromPlayer) {
      for (const a of this.remotePlayers.getActors()) {
        if (!a.alive || a.team === this.localTeam) continue;
        const d = Math.hypot(a.x - x, a.y + 0.9 - y, a.z - z);
        if (d <= radius + 0.6 && this.physics.hasLineOfSight(x, y + 0.2, z, a.x, a.y + 0.9, a.z, this._rayOut)) {
          const fall = Math.max(0.35, 1 - d / (radius + 0.8));
          this.net.sendHit(a.id, Math.round(damage * fall), false);
        }
      }
    } else if (!this.onlineMode) {
      for (const e of this.enemies.enemies) {
        if (!e.alive) continue;
        const ty = e.y + Math.max(0.75, e.visual.bodyOffset.y);
        const d = Math.hypot(e.x - x, ty - y, e.z - z);
        if (d <= radius + e.visual.bodyRadius) {
          const losClear =
            e.visual.isAir || this.physics.hasLineOfSight(x, y + 0.25, z, e.x, ty, e.z, this._rayOut);
          if (!losClear) continue;
          const fall = Math.max(0.3, 1 - d / (radius + e.visual.bodyRadius + 1));
          this.enemies.damageEnemy(e, damage * fall, false, true, this.director.antiArmourMult);
        }
      }
    }

    // Chain-detonate nearby explosive barrels (require line-of-sight unless point blank)
    for (const ex of this.airbase.explosives) {
      if (ex.exploded) continue;
      const d = Math.hypot(ex.x - x, ex.y - y, ex.z - z);
      if (d <= radius + 1.2 && (d < 1.8 || this.physics.hasLineOfSight(x, y + 0.25, z, ex.x, ex.y + 0.4, ex.z, this._rayOut))) {
        ex.exploded = true;
        ex.mesh.visible = false;
        if (ex.collider) ex.collider.active = false;
        this.triggerExplosion(ex.x, ex.y, ex.z, ex.blastRadius, ex.damage, true);
      }
    }

    // Damage player if inside radius and NOT protected behind solid cover walls
    if (!this.onlineMode) {
      const pLos = this.physics.hasLineOfSight(x, y + 0.22, z, this.px, this.py + 1.1, this.pz, this._rayOut);
      if (pLos && !fromPlayer && pDist <= radius) {
        this.applyPlayerDamage(damage * Math.max(0.35, 1 - pDist / radius), x, z);
      } else if (pLos && fromPlayer && pDist <= radius * 0.72) {
        this.applyPlayerDamage(Math.min(22, damage * 0.16), x, z);
      }
    }
  }

  private applyPlayerDamage(rawDmg: number, sx: number, sz: number): void {
    if (this.screen !== 'playing') return;
    const dmg = Math.max(1, Math.round(rawDmg));
    this.timeSinceDamage = 0;
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.director.onPlayerHit();
    this.audio.playPlayerHurt();
    try { navigator.vibrate?.(35); } catch { /* ignore */ }

    // Directional arc angle relative to player facing
    const worldAngle = Math.atan2(sx - this.px, -(sz - this.pz));
    const rel = worldAngle - (-this.yaw);
    this.damageArcs.push({ id: this.nextArcId++, angle: rel, life: 0.75 });
    if (this.damageArcs.length > 4) this.damageArcs.shift();

    let rem = dmg;
    if (this.armour > 0) {
      const absorb = Math.min(this.armour, rem);
      this.armour -= absorb;
      rem -= absorb;
    }
    if (rem > 0) {
      this.health = Math.max(0, this.health - rem);
    }

    if (this.health <= 0) {
      this.finishRun('defeat');
    }
  }

  private finishRun(outcome: 'victory' | 'defeat'): void {
    this.director.waveState = outcome;
    this.freezeInputAndMotion();
    if (!this.lastRunSaved) {
      const { updated, xpGained } = recordRun(
        this.progression,
        this.director.mode,
        this.director.difficulty,
        this.director.score,
        this.director.wave,
        this.director.kills,
        this.director.headshots,
        outcome === 'victory',
        this.director.shotsFired,
        this.director.shotsHit
      );
      this.progression = updated;
      this.xpGained = xpGained;
      this.newLevel = updated.level;
      this.lastRunSaved = true;
    }
    this.screen = 'results';
    this.emitHud();
  }

  private updateWaveSpawning(dt: number): void {
    if (this.director.waveState !== 'fighting') return;

    if (this.director.spawnQueue.length > 0) {
      this.director.spawnTimer -= dt;
      const alive = this.enemies.getAliveCount();
      const cap =
        this.settings.qualityTier === 'low'
          ? 6
          : this.settings.qualityTier === 'medium'
            ? 9
            : this.settings.qualityTier === 'high'
              ? 13
              : 16;
      if (this.director.spawnTimer <= 0 && alive < cap) {
        const nextType = this.director.spawnQueue.shift()!;
        const diff = DIFFICULTIES[this.director.difficulty];
        const waveHpScale = 1 + (this.director.wave - 1) * 0.08;
        this.enemies.spawn(nextType, diff.enemyHpMult * waveHpScale, diff.enemyDmgMult);
        this.director.spawnTimer = nextType === 'skybreaker' ? 2.5 : 1.15;
      }
    } else if (this.enemies.getAliveCount() === 0) {
      // Wave cleared!
      if (this.director.mode === 'assault' && this.director.wave >= 10) {
        this.finishRun('victory');
      } else {
        this.director.rollUpgradeChoices();
        this.audio.setMusicIntensity('calm');
        this.screen = 'upgrade';
        this.freezeInputAndMotion();
        this.emitHud();
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.fx.projectiles.length - 1; i >= 0; i--) {
      const p = this.fx.projectiles[i];
      if (!p.active) {
        this.scene.remove(p.mesh);
        if (p.mesh instanceof THREE.Mesh) {
          p.mesh.geometry.dispose();
        }
        this.fx.projectiles.splice(i, 1);
        continue;
      }
      p.life -= dt;

      if (p.kind === 'grenade') {
        const gRad = 0.2;
        p.vy -= 18.8 * dt;
        // Tumbling angular spin proportional to horizontal speed
        const hSpd = Math.hypot(p.vx, p.vz);
        p.mesh.rotation.x += dt * (2.5 + hSpd * 0.65);
        p.mesh.rotation.z += dt * (1.8 + hSpd * 0.42);
        p.mesh.rotation.y += dt * 3.1;
        // Crisp lit-fuse smoke wisp + occasional hot ember spark in flight
        if (p.life > 0.1) {
          if (Math.random() < 0.55) {
            this.fx.spawnBurst(p.x, p.y + 0.08, p.z, 1, 'smoke', 0.95);
          }
          if (Math.random() < 0.28) {
            this.fx.spawnBurst(p.x, p.y + 0.1, p.z, 1, 'spark', 2.6);
          }
        }

        // Swept collision sub-stepping against ALL walls, T-walls, bunkers, hangars, crates, floors & berms
        let remT = dt;
        for (let bounce = 0; bounce < 3 && remT > 0.0001; bounce++) {
          const stepX = p.vx * remT;
          const stepY = p.vy * remT;
          const stepZ = p.vz * remT;
          const stepLen = Math.hypot(stepX, stepY, stepZ);
          if (stepLen < 0.0005) break;
          const invLen = 1 / stepLen;
          const dx = stepX * invLen;
          const dy = stepY * invLen;
          const dz = stepZ * invLen;

          const hit = this.physics.raycast(p.x, p.y, p.z, dx, dy, dz, stepLen + gRad, this._rayOut, false);
          if (hit) {
            const moveDist = Math.max(0, this._rayOut.dist - gRad);
            p.x += dx * moveDist;
            p.y += dy * moveDist;
            p.z += dz * moveDist;
            const nx = this._rayOut.nx;
            const ny = this._rayOut.ny;
            const nz = this._rayOut.nz;
            const vDotN = p.vx * nx + p.vy * ny + p.vz * nz;
            if (vDotN < 0) {
              const impactSpd = -vDotN;
              const isFloor = ny > 0.7;
              const rest = isFloor ? 0.38 : 0.52;
              const fric = isFloor ? 0.72 : 0.84;
              p.vx = (p.vx - (1 + rest) * vDotN * nx) * (isFloor ? fric : 1);
              p.vy = (p.vy - (1 + rest) * vDotN * ny) * (isFloor ? 1 : 0.88);
              p.vz = (p.vz - (1 + rest) * vDotN * nz) * (isFloor ? fric : 1);
              if (!isFloor) {
                p.vx *= fric;
                p.vz *= fric;
              }
              if (impactSpd > 1.8) {
                this.fx.spawnBurst(
                  this._rayOut.x + nx * 0.06,
                  this._rayOut.y + ny * 0.06,
                  this._rayOut.z + nz * 0.06,
                  isFloor ? 4 : 5,
                  this._rayOut.surface === 'metal' || !isFloor ? 'spark' : 'dust',
                  isFloor ? 3.2 : 4.2
                );
                this.audio.playReloadClick('shell');
              }
            }
            const usedFrac = Math.min(1, moveDist / Math.max(0.0001, stepLen));
            remT *= Math.max(0, 1 - usedFrac - 0.02);
          } else {
            p.x += stepX;
            p.y += stepY;
            p.z += stepZ;
            remT = 0;
          }
        }

        // Fallback safety clamp inside airbase perimeter berms & above floor
        const limX = this.physics.halfW - gRad;
        const limZ = this.physics.halfD - gRad;
        if (p.x < -limX) { p.x = -limX; p.vx = Math.abs(p.vx) * 0.52; }
        else if (p.x > limX) { p.x = limX; p.vx = -Math.abs(p.vx) * 0.52; }
        if (p.z < -limZ) { p.z = -limZ; p.vz = Math.abs(p.vz) * 0.52; }
        else if (p.z > limZ) { p.z = limZ; p.vz = -Math.abs(p.vz) * 0.52; }
        if (p.y < gRad) { p.y = gRad; if (p.vy < 0) p.vy = -p.vy * 0.35; p.vx *= 0.72; p.vz *= 0.72; }

        // Push grenade out if somehow resting slightly inside any collider box
        const res = this.physics.resolveHorizontal(p.x, p.y - gRad * 0.5, p.z, gRad, gRad * 1.8, 0.08);
        if (Math.abs(res.x - p.x) > 0.001 || Math.abs(res.z - p.z) > 0.001) {
          p.x = res.x;
          p.z = res.z;
          p.vx *= -0.35;
          p.vz *= -0.35;
        }
        p.mesh.position.set(p.x, p.y, p.z);
      } else if (p.kind === 'rocket' && p.targetEnemyId > 0) {
        const target = this.enemies.enemies.find((e) => e.id === p.targetEnemyId && e.alive);
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y + target.visual.bodyOffset.y - p.y;
          const dz = target.z - p.z;
          const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          p.vx = THREE.MathUtils.damp(p.vx, (dx / l) * 40, 8, dt);
          p.vy = THREE.MathUtils.damp(p.vy, (dy / l) * 40, 8, dt);
          p.vz = THREE.MathUtils.damp(p.vz, (dz / l) * 40, 8, dt);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.mesh.position.set(p.x, p.y, p.z);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.mesh.position.set(p.x, p.y, p.z);
      }

      let detonate = p.life <= 0;
      if (!detonate && p.kind === 'rocket') {
        if (this.onlineMode) {
          for (const a of this.remotePlayers.getActors()) {
            if (a.alive && a.team !== this.localTeam && Math.hypot(a.x - p.x, a.y + 0.9 - p.y, a.z - p.z) < 1.1) {
              detonate = true;
              break;
            }
          }
          if (p.y < 0.15) detonate = true;
        } else {
          for (const e of this.enemies.enemies) {
            if (e.alive && Math.hypot(e.x - p.x, e.y + e.visual.bodyOffset.y - p.y, e.z - p.z) < e.visual.bodyRadius + 0.9) {
              detonate = true;
              break;
            }
          }
        }
        // Rockets also detonate cleanly on solid walls instead of passing through
        if (!detonate) {
          const rSpd = Math.hypot(p.vx, p.vy, p.vz) || 1;
          if (this.physics.raycast(p.x, p.y, p.z, p.vx / rSpd, p.vy / rSpd, p.vz / rSpd, Math.max(0.45, rSpd * dt + 0.25), this._rayOut, false)) {
            detonate = true;
          }
        }
      } else if (!detonate && p.kind === 'enemy_rocket') {
        const rSpd = Math.hypot(p.vx, p.vy, p.vz) || 1;
        if (
          Math.hypot(this.px - p.x, this.py + 1.1 - p.y, this.pz - p.z) < 1.3 ||
          p.y < 0.15 ||
          this.physics.raycast(p.x, p.y, p.z, p.vx / rSpd, p.vy / rSpd, p.vz / rSpd, Math.max(0.45, rSpd * dt + 0.25), this._rayOut, false)
        ) {
          detonate = true;
        }
      }

      if (detonate) {
        this.triggerExplosion(p.x, p.y, p.z, p.blastRadius, p.damage, p.fromPlayer);
        p.active = false;
      }
    }
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.fx.telegraphs.length - 1; i >= 0; i--) {
      const t = this.fx.telegraphs[i];
      t.timer -= dt;
      const frac = 1 - Math.max(0, t.timer / t.duration);
      t.inner.scale.setScalar(Math.max(0.05, frac));
      if (t.timer <= 0) {
        this.triggerExplosion(t.x, 0.2, t.z, t.radius, t.damage, false);
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.inner.geometry.dispose();
        this.fx.telegraphs.splice(i, 1);
      }
    }
  }

  private updateSalvage(dt: number): void {
    for (let i = this.fx.salvage.length - 1; i >= 0; i--) {
      const s = this.fx.salvage[i];
      if (!s.active) continue;
      const dx = this.px - s.x;
      const dz = this.pz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < this.director.magnetRange && d > 0.1) {
        s.x += (dx / d) * 11 * dt;
        s.z += (dz / d) * 11 * dt;
      }
      if (d < 1.4) {
        s.active = false;
        this.audio.playPickup(s.type);
        if (s.type === 'health') this.health = Math.min(this.maxHealth, this.health + 28);
        else if (s.type === 'armour') this.armour = Math.min(this.maxArmour, this.armour + 34);
        else {
          for (const sl of this.slots) {
            const def = WEAPONS[sl.id];
            sl.reserve = Math.min(def.reserveMax, sl.reserve + Math.ceil(def.magSize * 0.85));
          }
          if (this.grenades < this.maxGrenades && Math.random() < 0.35) this.grenades++;
        }
      }
    }
  }

  private updateLockOn(dt: number, isLauncher: boolean): void {
    if (!isLauncher) {
      this.lockTargetId = -1;
      this.lockProgress = 0;
      return;
    }
    this.camera.getWorldDirection(this._dirVec);
    let bestId = -1;
    let bestDot = 0.9;
    let bestSX = 0.5;
    let bestSY = 0.5;
    for (const e of this.enemies.enemies) {
      if (!e.alive || (!e.visual.isAir && e.type !== 'bulwark')) continue;
      const tx = e.x - this.camera.position.x;
      const ty = e.y + e.visual.bodyOffset.y - this.camera.position.y;
      const tz = e.z - this.camera.position.z;
      const dist = Math.hypot(tx, ty, tz) || 1;
      const dot = (tx * this._dirVec.x + ty * this._dirVec.y + tz * this._dirVec.z) / dist;
      if (dot > bestDot) {
        bestDot = dot;
        bestId = e.id;
        this._projVec.set(e.x, e.y + e.visual.bodyOffset.y, e.z).project(this.camera);
        bestSX = (this._projVec.x + 1) * 0.5;
        bestSY = (1 - this._projVec.y) * 0.5;
      }
    }
    if (bestId !== -1) {
      if (bestId === this.lockTargetId) {
        this.lockProgress = Math.min(1, this.lockProgress + dt * 1.1);
      } else {
        this.lockTargetId = bestId;
        this.lockProgress = 0.15;
      }
      this.lockScreenX = bestSX;
      this.lockScreenY = bestSY;
      this.lockBeepTimer -= dt;
      if (this.lockBeepTimer <= 0) {
        this.lockBeepTimer = this.lockProgress >= 1 ? 0.18 : 0.35;
        this.audio.playLockBeep(this.lockProgress >= 1);
      }
    } else {
      this.lockTargetId = -1;
      this.lockProgress = 0;
    }
  }

  private computeAimAssist(pullEnabled: boolean): { nearTarget: boolean; pullYaw: number; pullPitch: number } {
    this.camera.getWorldDirection(this._dirVec);
    let bestDot = 0.965;
    let pullYaw = 0;
    let pullPitch = 0;
    let nearTarget = false;
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      const tx = e.x - this.camera.position.x;
      const ty = e.y + e.visual.bodyOffset.y - this.camera.position.y;
      const tz = e.z - this.camera.position.z;
      const dist = Math.hypot(tx, ty, tz) || 1;
      if (dist > 65) continue;
      const dot = (tx * this._dirVec.x + ty * this._dirVec.y + tz * this._dirVec.z) / dist;
      if (dot > bestDot) {
        bestDot = dot;
        nearTarget = true;
        if (pullEnabled) {
          const desiredYaw = Math.atan2(-tx, -tz);
          let dyaw = desiredYaw - this.yaw;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          pullYaw = THREE.MathUtils.clamp(-dyaw * 1.4, -0.5, 0.5);
          const desiredPitch = Math.asin(THREE.MathUtils.clamp(ty / dist, -0.9, 0.9));
          pullPitch = THREE.MathUtils.clamp((desiredPitch - this.pitch) * 1.1, -0.4, 0.4);
        }
      }
    }
    return { nearTarget, pullYaw, pullPitch };
  }

  private isCrosshairOnEnemy(): boolean {
    this.camera.getWorldDirection(this._dirVec);
    const hit = this.enemies.raycastEnemies(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this._dirVec.x,
      this._dirVec.y,
      this._dirVec.z,
      90
    );
    return !!hit && !hit.blockedByShield;
  }

  private computeOffscreenThreats(): OffscreenThreat[] {
    const out: OffscreenThreat[] = [];
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      const tx = e.x - this.px;
      const tz = e.z - this.pz;
      const f = tx * fwdX + tz * fwdZ;
      const r = tx * rightX + tz * rightZ;
      const angle = Math.atan2(r, f);
      if (Math.abs(angle) > 0.72) {
        out.push({ id: e.id, angle, isAir: e.visual.isAir, urgent: e.type === 'pinwheel' || e.type === 'skybreaker' });
      }
      if (out.length >= 4) break;
    }
    return out;
  }

  private getOnboardingText(): string {
    const s = STRINGS[this.settings.language];
    const map = [s.onboardMove, s.onboardLook, s.onboardFire, s.onboardSlide, s.onboardCrit, s.onboardHeat];
    return map[this.director.onboardingStep] || '';
  }

  public emitHud(): void {
    const slot = this.slots[this.activeSlotIdx] || { id: 'vx9' as WeaponId, inMag: 30, reserve: 150 };
    const wDef = WEAPONS[slot.id];
    const { tier, progress } = this.director.getHeatTier();
    const boss = this.enemies?.getActiveBoss() || null;

    this.onHudUpdate({
      screen: this.screen,
      mode: this.director.mode,
      difficulty: this.director.difficulty,
      wave: this.director.wave,
      maxWaves: this.director.mode === 'assault' ? 10 : 999,
      waveLabel: this.director.getWaveLabel(this.director.wave),
      enemiesRemaining: (this.enemies?.getAliveCount() || 0) + this.director.spawnQueue.length,
      waveTimer: this.director.waveTimer,
      waveState: this.director.waveState,
      intermissionTimer: this.director.intermissionTimer,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armour: Math.round(this.armour),
      maxArmour: this.maxArmour,
      armourRegenDelay: this.director.armourRegenDelay,
      score: Math.round(this.director.score),
      kills: this.director.kills,
      headshots: this.director.headshots,
      accuracy: this.director.shotsFired > 0 ? Math.round((this.director.shotsHit / this.director.shotsFired) * 100) : 0,
      heatPoints: this.director.heatPoints,
      heatTier: tier,
      heatProgress: progress,
      furyCharge: this.director.furyCharge,
      furyActive: this.director.furyActive,
      furyTimeLeft: this.director.furyTimeLeft,
      bonusFeed: this.director.bonusFeed.slice(),
      activeWeapon: slot.id,
      activeWeaponName: wDef.name,
      ammoInMag: slot.inMag,
      magSize: Math.round(wDef.magSize * this.director.magMult),
      ammoReserve: slot.reserve,
      reloading: this.reloading,
      reloadProgress: this.reloading ? this.reloadTimer / Math.max(0.01, this.reloadDuration) : 0,
      skylanceUnlocked: this.director.wave >= 4 || this.debugMode || this.onlineMode,
      grenades: this.grenades,
      maxGrenades: this.maxGrenades,
      isAds: this._input.ads,
      isSprinting: this.isSprinting,
      isSliding: this.isSliding,
      isCrouching: this.isCrouching,
      slideCooldown: Math.max(0, this.slideCooldown),
      hitMarker: this.hitMarker,
      lockState: this.lockTargetId === -1 ? 'none' : this.lockProgress >= 1 ? 'locked' : 'locking',
      lockProgress: this.lockProgress,
      lockScreenX: this.lockScreenX,
      lockScreenY: this.lockScreenY,
      bossActive: !!boss,
      bossName: 'SKYBREAKER',
      bossPhase: boss?.phase || 1,
      bossHp: boss?.hp || 0,
      bossMaxHp: boss?.maxHp || 1,
      offscreenThreats: this.screen === 'playing' && !this.onlineMode ? this.computeOffscreenThreats() : [],
      damageArcs: this.damageArcs.slice(),
      activeUpgrades: this.director.activeUpgrades.slice(),
      upgradeChoices: this.director.upgradeChoices.slice(),
      onboardingStep: this.director.onboardingActive ? this.director.onboardingStep : -1,
      onboardingText: this.getOnboardingText(),
      pointerLocked: this.input.pointerLocked,
      isTouchDevice: this.input.isTouchDevice,
      isPortrait: window.innerHeight > window.innerWidth && window.innerWidth < 900,
      lowHealth: this.health < 35 && !this.respawning,
      damageFlash: this.damageFlash,
      grenadeWarning: this.fx?.telegraphs.some((t) => Math.hypot(t.x - this.px, t.z - this.pz) < t.radius + 1.5) || false,
      debugMode: this.debugMode,
      fps: this.currentFps,
      drawCalls: this.renderer?.info.render.calls || 0,
      triangles: this.renderer?.info.render.triangles || 0,
      lightingState: this.lighting?.currentState || 'afternoon',
      xpGained: this.xpGained,
      newLevel: this.newLevel,
      lastRunSaved: this.lastRunSaved,
      muted: this.settings.muted,
      progress: this.loadProgress,
      loadLabel: this.loadLabel,
      contextLost: this.contextLost,
      onlineConnected: this.onlineConnected,
      onlineError: this.onlineError,
      onlineRoom: this.onlineRoom,
      localPlayerId: this.localPlayerId,
      localTeam: this.localTeam,
      killFeed: this.killFeed.slice(),
      respawning: this.respawning,
      adsBlend: this.viewModel?.adsBlend || 0,
      gyroActive: this.settings.gyroEnabled,
      coins: this.progression.coins || 0,
      selectedOperator: this.progression.selectedOperator,
      selectedSkin: this.progression.selectedFinish,
      handTier: this.viewModel?.handTier || 1,
      fpRigDebug: this.fpArms ? this.fpArms.getDebugSnapshot() : DEFAULT_FP_DEBUG_SNAPSHOT,
      lobbyTab: this.lobbyTab,
      queueMode: this.progression.selectedQueueMode || 'squad',
      selectedMap: this.progression.selectedMap || 'iron_bastion',
      squadSlots: this.progression.squadSlots || [],
      matchmakingPhase: this.matchmakingPhase,
      matchmakingElapsed: this.matchmakingElapsed,
      deployProgress: this.deployProgress,
      deployTip: this.deployTip,
      hangarStats: this.showcase
        ? this.showcase.getDebugInfo()
        : {
            activeModelUrl: '/assets/models/npc/soldier_base.glb',
            hasIk: false,
            activeClip: 'idle',
            stance: 'low_ready',
            aiming: false,
            activeSocket: 'rightHand',
            microAction: 'none',
            footContactY: 0,
            crewCount: 1,
            cameraView: 'lobby',
            showSkeleton: false,
            showIkGizmos: false,
            loadedWeaponGlbs: { assault_rifle: false, sniper_rifle: false, pistol: false },
            currentOffset: DEFAULT_WEAPON_CONFIGS.vx9.poses.low_ready,
          },
    });
  }

  private installDebugHook(): void {
    (window as unknown as Record<string, unknown>).__gd = {
      getState: () => ({
        screen: this.screen,
        wave: this.director.wave,
        hp: this.health,
        armour: this.armour,
        pos: { x: this.px, y: this.py, z: this.pz },
        enemies: this.enemies.getAliveCount(),
        fps: this.currentFps,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        lighting: this.lighting.currentState,
        weather: this.weather?.currentWeather || 'clear',
        rain: this.weather?.rainIntensity || 0,
        hangar: this.showcase?.getDebugInfo() || null,
      }),
      press: (action: 'jump' | 'slide' | 'reload' | 'grenade' | 'fury' | 'swap' | 'pause' | 'fire') =>
        this.input.triggerAction(action),
      hold: (action: string, held: boolean) => this.input.setInjectedHold(action, held),
      look: (yawRad: number, pitchRad: number) => this.input.injectLook(yawRad, pitchRad),
      spawn: (type: EnemyType, count = 1, gate = 0) => this.spawnDebugEnemies(type, count, gate),
      setLighting: (state: LightingState, seconds = 1.2) => this.lighting.setLightingState(state, seconds),
      setWeather: (kind: WeatherKind, holdSeconds = 60) => this.weather?.setWeather(kind, holdSeconds),
      start: (mode: GameMode = 'assault', diff: Difficulty = 'veteran') => this.startRun(mode, diff),
      toggleFpRig: () => this.toggleFpRigDebug(),
      setFpClip: (clip: FpClipId) => this.setFpRigClip(clip),
      setFpSlowMo: (scale: number) => this.setFpRigTimeScale(scale),
      getFpRigReport: () => this.fpArms?.getDebugSnapshot() || null,
      setHangarStance: (s: WaitStanceId) => this.setShowcaseStance(s),
      setHangarCam: (v: CameraDebugView) => this.setShowcaseCameraView(v),
      setHangarDebug: (skel: boolean, ik: boolean) => this.setShowcaseDebugVisuals(skel, ik),
    };
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.input.detach();
    this.net?.dispose();
    this.remotePlayers?.clearAll();
    this.enemies?.dispose();
    this.fpArms?.dispose();
    this.showcase?.dispose();
    this.airbase?.dispose();
    this.envAssets?.dispose();
    this.assetLoader?.dispose();
    this.weather?.dispose();
    this.lighting?.dispose();
    this.textures?.dispose();
    this.enemyPal?.dispose();
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
      this.smaaPass = null;
      this.gradePass = null;
    }
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
