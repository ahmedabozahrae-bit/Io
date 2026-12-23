import * as THREE from 'three';

export type WeatherKind = 'clear' | 'breeze' | 'overcast' | 'drizzle' | 'storm';

export interface WeatherTargets {
  cloudCover: number;
  cloudSpeed: number;
  stormDark: number;
  rainIntensity: number;
  windStrength: number;
  dustBoost: number;
  fogBoost: number;
}

export const WEATHER_PROFILES: Record<WeatherKind, WeatherTargets> = {
  clear: {
    cloudCover: 0.42,
    cloudSpeed: 0.018,
    stormDark: 0.0,
    rainIntensity: 0.0,
    windStrength: 0.22,
    dustBoost: 1.0,
    fogBoost: 0.0,
  },
  breeze: {
    cloudCover: 0.6,
    cloudSpeed: 0.044,
    stormDark: 0.14,
    rainIntensity: 0.0,
    windStrength: 0.56,
    dustBoost: 1.45,
    fogBoost: 0.0012,
  },
  overcast: {
    cloudCover: 0.82,
    cloudSpeed: 0.056,
    stormDark: 0.42,
    rainIntensity: 0.06,
    windStrength: 0.48,
    dustBoost: 0.85,
    fogBoost: 0.0032,
  },
  drizzle: {
    cloudCover: 0.88,
    cloudSpeed: 0.072,
    stormDark: 0.58,
    rainIntensity: 0.46,
    windStrength: 0.58,
    dustBoost: 0.22,
    fogBoost: 0.0052,
  },
  storm: {
    cloudCover: 0.97,
    cloudSpeed: 0.115,
    stormDark: 0.88,
    rainIntensity: 1.0,
    windStrength: 1.0,
    dustBoost: 0.12,
    fogBoost: 0.0085,
  },
};

// Automatic natural weather progression cycle
const WEATHER_CYCLE: { kind: WeatherKind; minSec: number; maxSec: number }[] = [
  { kind: 'clear', minSec: 22, maxSec: 32 },
  { kind: 'breeze', minSec: 18, maxSec: 26 },
  { kind: 'overcast', minSec: 16, maxSec: 22 },
  { kind: 'drizzle', minSec: 18, maxSec: 26 },
  { kind: 'storm', minSec: 22, maxSec: 34 },
  { kind: 'drizzle', minSec: 12, maxSec: 18 },
];

export interface GroundWetnessMaterials {
  sand: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
}

export interface WeatherAudioCallbacks {
  onThunder?: (distanceNorm: number, closeStrike: boolean) => void;
  onWindGust?: (strength: number) => void;
  onMetalDrip?: () => void;
}

interface SplashDrop {
  x: number;
  z: number;
  age: number;
  life: number;
  maxScale: number;
}

const RAIN_COUNT_FAR = 2200;
const RAIN_COUNT_NEAR = 680;
const SPLASH_COUNT = 240;
const MIST_COUNT = 160;
const BOX_XZ_FAR = 46;
const BOX_Y_FAR = 24;
const BOX_XZ_NEAR = 15;
const BOX_Y_NEAR = 12;

export class WeatherSystem {
  public currentWeather: WeatherKind = 'clear';
  public cloudCover = WEATHER_PROFILES.clear.cloudCover;
  public cloudSpeed = WEATHER_PROFILES.clear.cloudSpeed;
  public stormDark = WEATHER_PROFILES.clear.stormDark;
  public rainIntensity = 0;
  public windStrength = WEATHER_PROFILES.clear.windStrength;
  public dustBoost = 1;
  public fogBoost = 0;
  public wetness = 0;
  public lightningFlash = 0;

  // Dynamic wind direction in XZ plane
  public windDirX = 0.86;
  public windDirZ = 0.51;
  private windAngle = 0.54;

  // Auto cycle state
  private cycleIdx = 0;
  private phaseTimer = 26;
  private manualOverrideTimer = 0;

  // Rain streaks (far ambient curtain + dense foreground parallax curtain)
  private rainFarMesh: THREE.LineSegments;
  private rainFarMat: THREE.LineBasicMaterial;
  private rainFarPos: Float32Array;
  private rainFarSeeds: Float32Array; // [ox, y, oz, speed]

  private rainNearMesh: THREE.LineSegments;
  private rainNearMat: THREE.LineBasicMaterial;
  private rainNearPos: Float32Array;
  private rainNearSeeds: Float32Array;

  // Expanding ground puddle splash rings
  private splashMesh: THREE.InstancedMesh;
  private splashGeo: THREE.RingGeometry;
  private splashMat: THREE.MeshBasicMaterial;
  private splashes: SplashDrop[] = [];
  private _dummy = new THREE.Object3D();

  // Rising low ground rain mist / spray sprites
  private mistPoints: THREE.Points;
  private mistGeo: THREE.BufferGeometry;
  private mistMat: THREE.PointsMaterial;
  private mistPos: Float32Array;
  private mistTex: THREE.CanvasTexture;

  // 3D jagged lightning bolt
  private boltMesh: THREE.LineSegments;
  private boltGeo: THREE.BufferGeometry;
  private boltMat: THREE.LineBasicMaterial;
  private boltPos: Float32Array;
  private boltMaxVerts = 128;
  private boltTimer = 0;
  private boltDuration = 0.28;
  private nextLightningTimer = 4.5;
  private pendingThunder: { delay: number; distNorm: number; close: boolean }[] = [];

  // Ambient foley timers
  private nextGustTimer = 5.5;
  private nextDripTimer = 1.6;

  // Optional ground material references for live wet darkening/gloss
  private groundMats: GroundWetnessMaterials | null = null;
  private baseSandColor = new THREE.Color(0xffffff);
  private baseAsphaltColor = new THREE.Color(0xffffff);
  private baseConcreteColor = new THREE.Color(0xffffff);
  private callbacks: WeatherAudioCallbacks;

  constructor(
    scene: THREE.Scene,
    groundMats?: GroundWetnessMaterials,
    callbacks: WeatherAudioCallbacks = {}
  ) {
    this.callbacks = callbacks;
    if (groundMats) {
      this.groundMats = groundMats;
      this.baseSandColor.copy(groundMats.sand.color);
      this.baseAsphaltColor.copy(groundMats.asphalt.color);
      this.baseConcreteColor.copy(groundMats.concrete.color);
    }

    // 1. Far high-density rain curtain (2,200 streaks)
    this.rainFarPos = new Float32Array(RAIN_COUNT_FAR * 2 * 3);
    this.rainFarSeeds = new Float32Array(RAIN_COUNT_FAR * 4);
    for (let i = 0; i < RAIN_COUNT_FAR; i++) {
      this.rainFarSeeds[i * 4] = (Math.random() - 0.5) * BOX_XZ_FAR;
      this.rainFarSeeds[i * 4 + 1] = Math.random() * BOX_Y_FAR;
      this.rainFarSeeds[i * 4 + 2] = (Math.random() - 0.5) * BOX_XZ_FAR;
      this.rainFarSeeds[i * 4 + 3] = 17 + Math.random() * 11;
    }
    const farGeo = new THREE.BufferGeometry();
    farGeo.setAttribute('position', new THREE.BufferAttribute(this.rainFarPos, 3));
    this.rainFarMat = new THREE.LineBasicMaterial({
      color: 0xcbe2f7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainFarMesh = new THREE.LineSegments(farGeo, this.rainFarMat);
    this.rainFarMesh.frustumCulled = false;
    this.rainFarMesh.visible = false;
    scene.add(this.rainFarMesh);

    // 2. Foreground crisp parallax rain streaks (680 drops)
    this.rainNearPos = new Float32Array(RAIN_COUNT_NEAR * 2 * 3);
    this.rainNearSeeds = new Float32Array(RAIN_COUNT_NEAR * 4);
    for (let i = 0; i < RAIN_COUNT_NEAR; i++) {
      this.rainNearSeeds[i * 4] = (Math.random() - 0.5) * BOX_XZ_NEAR;
      this.rainNearSeeds[i * 4 + 1] = Math.random() * BOX_Y_NEAR;
      this.rainNearSeeds[i * 4 + 2] = (Math.random() - 0.5) * BOX_XZ_NEAR;
      this.rainNearSeeds[i * 4 + 3] = 20 + Math.random() * 12;
    }
    const nearGeo = new THREE.BufferGeometry();
    nearGeo.setAttribute('position', new THREE.BufferAttribute(this.rainNearPos, 3));
    this.rainNearMat = new THREE.LineBasicMaterial({
      color: 0xe6f3ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainNearMesh = new THREE.LineSegments(nearGeo, this.rainNearMat);
    this.rainNearMesh.frustumCulled = false;
    this.rainNearMesh.visible = false;
    scene.add(this.rainNearMesh);

    // 3. Expanding puddle splash ripple rings (240 instances)
    this.splashGeo = new THREE.RingGeometry(0.68, 1.0, 14);
    this.splashGeo.rotateX(-Math.PI / 2);
    this.splashMat = new THREE.MeshBasicMaterial({
      color: 0xd9ecff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.splashMesh = new THREE.InstancedMesh(this.splashGeo, this.splashMat, SPLASH_COUNT);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.visible = false;
    for (let i = 0; i < SPLASH_COUNT; i++) {
      this.splashes.push({
        x: (Math.random() - 0.5) * 34,
        z: (Math.random() - 0.5) * 34,
        age: Math.random() * 0.45,
        life: 0.28 + Math.random() * 0.28,
        maxScale: 0.16 + Math.random() * 0.24,
      });
    }
    scene.add(this.splashMesh);

    // 4. Low drifting rain spray & storm mist
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 96;
    mistCanvas.height = 96;
    const mctx = mistCanvas.getContext('2d')!;
    const mgrad = mctx.createRadialGradient(48, 48, 2, 48, 48, 46);
    mgrad.addColorStop(0, 'rgba(205, 224, 240, 0.55)');
    mgrad.addColorStop(0.5, 'rgba(170, 195, 215, 0.22)');
    mgrad.addColorStop(1, 'rgba(170, 195, 215, 0)');
    mctx.fillStyle = mgrad;
    mctx.fillRect(0, 0, 96, 96);
    this.mistTex = new THREE.CanvasTexture(mistCanvas);

    this.mistPos = new Float32Array(MIST_COUNT * 3);
    for (let i = 0; i < MIST_COUNT; i++) {
      this.mistPos[i * 3] = (Math.random() - 0.5) * 68;
      this.mistPos[i * 3 + 1] = 0.25 + Math.random() * 4.5;
      this.mistPos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    this.mistGeo = new THREE.BufferGeometry();
    this.mistGeo.setAttribute('position', new THREE.BufferAttribute(this.mistPos, 3));
    this.mistMat = new THREE.PointsMaterial({
      map: this.mistTex,
      color: 0xd0e3f2,
      size: 3.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(this.mistGeo, this.mistMat);
    this.mistPoints.frustumCulled = false;
    this.mistPoints.visible = false;
    scene.add(this.mistPoints);

    // 5. 3D Forked Lightning Bolt Geometry
    this.boltPos = new Float32Array(this.boltMaxVerts * 2 * 3);
    this.boltGeo = new THREE.BufferGeometry();
    this.boltGeo.setAttribute('position', new THREE.BufferAttribute(this.boltPos, 3));
    this.boltGeo.setDrawRange(0, 0);
    this.boltMat = new THREE.LineBasicMaterial({
      color: 0xe6f2ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.boltMesh = new THREE.LineSegments(this.boltGeo, this.boltMat);
    this.boltMesh.frustumCulled = false;
    this.boltMesh.visible = false;
    scene.add(this.boltMesh);

    // Start in 'breeze' -> 'overcast' -> 'drizzle' -> 'storm' fairly briskly so players enjoy moving clouds & dynamic rain right away
    this.phaseTimer = 16;
  }

  public setWeather(kind: WeatherKind, holdSeconds = 0): void {
    this.currentWeather = kind;
    const idx = WEATHER_CYCLE.findIndex((c) => c.kind === kind);
    if (idx >= 0) this.cycleIdx = idx;
    this.phaseTimer = 22;
    this.manualOverrideTimer = holdSeconds;
  }

  private triggerLightningBolt(camX: number, camZ: number): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 58 + Math.random() * 82;
    const distNorm = THREE.MathUtils.clamp((dist - 50) / 95, 0, 1);
    const startX = camX + Math.cos(angle) * dist;
    const startZ = camZ + Math.sin(angle) * dist;
    const startY = 98 + Math.random() * 18;
    const endY = 2.0;

    let writeIdx = 0;
    const pushSeg = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
      if (writeIdx >= this.boltMaxVerts) return;
      const o = writeIdx * 6;
      this.boltPos[o] = x1;
      this.boltPos[o + 1] = y1;
      this.boltPos[o + 2] = z1;
      this.boltPos[o + 3] = x2;
      this.boltPos[o + 4] = y2;
      this.boltPos[o + 5] = z2;
      writeIdx++;
    };

    const steps = 16;
    let cx = startX;
    let cy = startY;
    let cz = startZ;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const jitter = (1 - f * 0.45) * 6.5;
      const nx = startX + (Math.random() - 0.5) * jitter * 2;
      const nz = startZ + (Math.random() - 0.5) * jitter * 2;
      const ny = THREE.MathUtils.lerp(startY, endY, f);
      pushSeg(cx, cy, cz, nx, ny, nz);

      // Forked side branches off main trunk
      if (i > 2 && i < steps - 2 && Math.random() < 0.46) {
        let bx = nx;
        let by = ny;
        let bz = nz;
        const bDirX = (Math.random() - 0.5) * 10;
        const bDirZ = (Math.random() - 0.5) * 10;
        const bSteps = 4 + Math.floor(Math.random() * 4);
        for (let b = 1; b <= bSteps; b++) {
          const bnx = bx + bDirX * 0.45 + (Math.random() - 0.5) * 4.5;
          const bnz = bz + bDirZ * 0.45 + (Math.random() - 0.5) * 4.5;
          const bny = by - (4 + Math.random() * 5.5);
          pushSeg(bx, by, bz, bnx, bny, bnz);
          bx = bnx;
          by = bny;
          bz = bnz;
        }
      }

      cx = nx;
      cy = ny;
      cz = nz;
    }

    this.boltGeo.attributes.position.needsUpdate = true;
    this.boltGeo.setDrawRange(0, writeIdx * 2);
    this.boltTimer = this.boltDuration;
    this.boltMesh.visible = true;
    this.lightningFlash = 1.0;

    // Physically realistic thunder delay based on bolt distance
    this.pendingThunder.push({
      delay: 0.25 + distNorm * 1.45,
      distNorm,
      close: distNorm < 0.34,
    });
  }

  public update(dt: number, elapsed: number, camX: number, camZ: number): void {
    // 1. Automatic dynamic weather cycle
    if (this.manualOverrideTimer > 0) {
      this.manualOverrideTimer = Math.max(0, this.manualOverrideTimer - dt);
    } else {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.cycleIdx = (this.cycleIdx + 1) % WEATHER_CYCLE.length;
        const entry = WEATHER_CYCLE[this.cycleIdx];
        this.currentWeather = entry.kind;
        this.phaseTimer = entry.minSec + Math.random() * (entry.maxSec - entry.minSec);
      }
    }

    // Smooth atmospheric crossfades (never snap abruptly)
    const target = WEATHER_PROFILES[this.currentWeather];
    const rate = 0.24; // ~10s organic transition
    this.cloudCover = THREE.MathUtils.damp(this.cloudCover, target.cloudCover, rate, dt);
    this.cloudSpeed = THREE.MathUtils.damp(this.cloudSpeed, target.cloudSpeed, rate * 1.1, dt);
    this.stormDark = THREE.MathUtils.damp(this.stormDark, target.stormDark, rate, dt);
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, target.rainIntensity, rate * 1.35, dt);
    this.windStrength = THREE.MathUtils.damp(this.windStrength, target.windStrength, rate * 1.2, dt);
    this.dustBoost = THREE.MathUtils.damp(this.dustBoost, target.dustBoost, rate, dt);
    this.fogBoost = THREE.MathUtils.damp(this.fogBoost, target.fogBoost, rate, dt);

    // Subtle shifting wind direction
    this.windAngle += Math.sin(elapsed * 0.08) * 0.03 * dt;
    this.windDirX = Math.cos(this.windAngle);
    this.windDirZ = Math.sin(this.windAngle);

    // 2. Ground wetness accumulation & slow evaporation
    if (this.rainIntensity > 0.12) {
      this.wetness = Math.min(1, this.wetness + this.rainIntensity * 0.095 * dt);
    } else {
      this.wetness = Math.max(0, this.wetness - 0.035 * dt);
    }

    if (this.groundMats) {
      const w = this.wetness;
      // Wet asphalt & concrete become dramatically darker and shinier
      this.groundMats.asphalt.roughness = THREE.MathUtils.lerp(0.88, 0.2, w);
      this.groundMats.asphalt.metalness = THREE.MathUtils.lerp(0.04, 0.26, w);
      this.groundMats.asphalt.color
        .copy(this.baseAsphaltColor)
        .multiplyScalar(THREE.MathUtils.lerp(1.0, 0.56, w));

      this.groundMats.concrete.roughness = THREE.MathUtils.lerp(0.86, 0.24, w);
      this.groundMats.concrete.metalness = THREE.MathUtils.lerp(0.05, 0.22, w);
      this.groundMats.concrete.color
        .copy(this.baseConcreteColor)
        .multiplyScalar(THREE.MathUtils.lerp(1.0, 0.62, w));

      this.groundMats.sand.roughness = THREE.MathUtils.lerp(0.96, 0.52, w);
      this.groundMats.sand.color
        .copy(this.baseSandColor)
        .multiplyScalar(THREE.MathUtils.lerp(1.0, 0.72, w));
    }

    // 3. Lightning bolts & delayed thunder queue
    if (this.rainIntensity > 0.62) {
      this.nextLightningTimer -= dt;
      if (this.nextLightningTimer <= 0) {
        this.triggerLightningBolt(camX, camZ);
        const stormTight = THREE.MathUtils.lerp(1.4, 0.65, this.rainIntensity);
        this.nextLightningTimer = (3.8 + Math.random() * 7.2) * stormTight;
      }
    }

    if (this.boltTimer > 0) {
      this.boltTimer = Math.max(0, this.boltTimer - dt);
      const tNorm = this.boltTimer / this.boltDuration;
      // Realistic double-pulse flicker
      const flicker =
        tNorm > 0.72 ? 1.0 : tNorm > 0.5 ? 0.22 : tNorm > 0.28 ? 0.92 : tNorm / 0.28;
      this.boltMat.opacity = flicker;
      this.lightningFlash = flicker * 0.95;
      if (this.boltTimer <= 0) {
        this.boltMesh.visible = false;
        this.lightningFlash = 0;
      }
    } else {
      this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 12, dt);
    }

    for (let i = this.pendingThunder.length - 1; i >= 0; i--) {
      const p = this.pendingThunder[i];
      p.delay -= dt;
      if (p.delay <= 0) {
        this.callbacks.onThunder?.(p.distNorm, p.close);
        this.pendingThunder.splice(i, 1);
      }
    }

    // 4. Periodic wind gusts & roof/metal drip foley
    if (this.windStrength > 0.42) {
      this.nextGustTimer -= dt;
      if (this.nextGustTimer <= 0) {
        this.callbacks.onWindGust?.(this.windStrength);
        this.nextGustTimer = 5.5 + Math.random() * 8.5;
      }
    }
    if (this.rainIntensity > 0.14) {
      this.nextDripTimer -= dt;
      if (this.nextDripTimer <= 0) {
        this.callbacks.onMetalDrip?.();
        this.nextDripTimer = THREE.MathUtils.lerp(2.2, 0.45, this.rainIntensity) + Math.random() * 0.9;
      }
    }

    // 5. Animate far + near angled rain streaks wrapped around the player camera
    const raining = this.rainIntensity > 0.02;
    this.rainFarMesh.visible = raining;
    this.rainNearMesh.visible = raining;
    this.splashMesh.visible = raining;
    this.mistPoints.visible = raining;

    if (!raining) return;

    const gustOsc = 1 + Math.sin(elapsed * 0.95) * 0.22;
    const wvx = this.windDirX * (2.5 + this.windStrength * 9.5) * gustOsc;
    const wvz = this.windDirZ * (2.5 + this.windStrength * 9.5) * gustOsc;
    const activeFar = Math.floor(RAIN_COUNT_FAR * Math.min(1, 0.12 + this.rainIntensity * 0.88));
    const activeNear = Math.floor(RAIN_COUNT_NEAR * Math.min(1, 0.1 + this.rainIntensity * 0.9));

    const flashBright = 1 + this.lightningFlash * 0.85;
    this.rainFarMat.opacity = Math.min(0.62, (0.14 + this.rainIntensity * 0.34) * flashBright);
    this.rainNearMat.opacity = Math.min(0.76, (0.18 + this.rainIntensity * 0.42) * flashBright);

    const streakLenFar = 0.042 + this.rainIntensity * 0.028;
    for (let i = 0; i < activeFar; i++) {
      const si = i * 4;
      let ox = this.rainFarSeeds[si] + wvx * dt;
      let oy = this.rainFarSeeds[si + 1] - this.rainFarSeeds[si + 3] * dt;
      let oz = this.rainFarSeeds[si + 2] + wvz * dt;

      if (oy < 0) oy += BOX_Y_FAR;
      if (ox > BOX_XZ_FAR * 0.5) ox -= BOX_XZ_FAR;
      else if (ox < -BOX_XZ_FAR * 0.5) ox += BOX_XZ_FAR;
      if (oz > BOX_XZ_FAR * 0.5) oz -= BOX_XZ_FAR;
      else if (oz < -BOX_XZ_FAR * 0.5) oz += BOX_XZ_FAR;

      this.rainFarSeeds[si] = ox;
      this.rainFarSeeds[si + 1] = oy;
      this.rainFarSeeds[si + 2] = oz;

      const x = camX + ox;
      const z = camZ + oz;
      const spd = this.rainFarSeeds[si + 3];
      const pi = i * 6;
      this.rainFarPos[pi] = x;
      this.rainFarPos[pi + 1] = oy;
      this.rainFarPos[pi + 2] = z;
      this.rainFarPos[pi + 3] = x - wvx * streakLenFar;
      this.rainFarPos[pi + 4] = oy + spd * streakLenFar;
      this.rainFarPos[pi + 5] = z - wvz * streakLenFar;
    }
    this.rainFarMesh.geometry.attributes.position.needsUpdate = true;
    this.rainFarMesh.geometry.setDrawRange(0, activeFar * 2);

    const streakLenNear = 0.036 + this.rainIntensity * 0.025;
    for (let i = 0; i < activeNear; i++) {
      const si = i * 4;
      let ox = this.rainNearSeeds[si] + wvx * dt;
      let oy = this.rainNearSeeds[si + 1] - this.rainNearSeeds[si + 3] * dt;
      let oz = this.rainNearSeeds[si + 2] + wvz * dt;

      if (oy < 0) oy += BOX_Y_NEAR;
      if (ox > BOX_XZ_NEAR * 0.5) ox -= BOX_XZ_NEAR;
      else if (ox < -BOX_XZ_NEAR * 0.5) ox += BOX_XZ_NEAR;
      if (oz > BOX_XZ_NEAR * 0.5) oz -= BOX_XZ_NEAR;
      else if (oz < -BOX_XZ_NEAR * 0.5) oz += BOX_XZ_NEAR;

      this.rainNearSeeds[si] = ox;
      this.rainNearSeeds[si + 1] = oy;
      this.rainNearSeeds[si + 2] = oz;

      const x = camX + ox;
      const z = camZ + oz;
      const spd = this.rainNearSeeds[si + 3];
      const pi = i * 6;
      this.rainNearPos[pi] = x;
      this.rainNearPos[pi + 1] = oy;
      this.rainNearPos[pi + 2] = z;
      this.rainNearPos[pi + 3] = x - wvx * streakLenNear;
      this.rainNearPos[pi + 4] = oy + spd * streakLenNear;
      this.rainNearPos[pi + 5] = z - wvz * streakLenNear;
    }
    this.rainNearMesh.geometry.attributes.position.needsUpdate = true;
    this.rainNearMesh.geometry.setDrawRange(0, activeNear * 2);

    // 6. Animate ground splash ripple rings
    const activeSplashes = Math.floor(SPLASH_COUNT * Math.min(1, this.rainIntensity * 1.15));
    this.splashMat.opacity = Math.min(0.45, 0.14 + this.rainIntensity * 0.28 + this.lightningFlash * 0.15);
    this.splashMesh.count = activeSplashes;
    for (let i = 0; i < activeSplashes; i++) {
      const s = this.splashes[i];
      s.age += dt;
      if (s.age >= s.life) {
        s.age = 0;
        s.life = 0.24 + Math.random() * 0.3;
        s.maxScale = 0.18 + Math.random() * 0.28;
        s.x = camX + (Math.random() - 0.5) * 32;
        s.z = camZ + (Math.random() - 0.5) * 32;
      }
      const p = s.age / s.life;
      const sc = 0.04 + (1 - Math.pow(1 - p, 2)) * s.maxScale;
      this._dummy.position.set(s.x, 0.06, s.z);
      this._dummy.scale.set(sc, 1, sc);
      this._dummy.updateMatrix();
      this.splashMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;

    // 7. Animate low wet mist / storm spray
    this.mistMat.opacity = Math.min(0.24, this.rainIntensity * 0.18 + this.lightningFlash * 0.06);
    for (let i = 0; i < MIST_COUNT; i++) {
      const mi = i * 3;
      this.mistPos[mi] += wvx * 0.45 * dt;
      this.mistPos[mi + 2] += wvz * 0.45 * dt;
      if (this.mistPos[mi] - camX > 34) this.mistPos[mi] -= 68;
      else if (this.mistPos[mi] - camX < -34) this.mistPos[mi] += 68;
      if (this.mistPos[mi + 2] - camZ > 34) this.mistPos[mi + 2] -= 68;
      else if (this.mistPos[mi + 2] - camZ < -34) this.mistPos[mi + 2] += 68;
    }
    this.mistGeo.attributes.position.needsUpdate = true;
  }

  public dispose(): void {
    this.rainFarMesh.geometry.dispose();
    this.rainFarMat.dispose();
    this.rainNearMesh.geometry.dispose();
    this.rainNearMat.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.mistGeo.dispose();
    this.mistMat.dispose();
    this.mistTex.dispose();
    this.boltGeo.dispose();
    this.boltMat.dispose();
  }
}
