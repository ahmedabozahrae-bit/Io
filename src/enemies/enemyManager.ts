import * as THREE from 'three';
import { AudioEngine } from '../audio/audioEngine';
import { FxPool } from '../combat/fxPool';
import { EnemyPalette } from '../core/materials';
import { PhysicsWorld, RayHitResult, raySphereIntersect } from '../core/physics';
import { EnemyType, SalvageType } from '../core/types';
import { AirbaseData } from '../world/airbase';
import { NavGrid } from '../world/navigation';
import { buildEnemyVisual, EnemyVisual } from './enemyModels';
import { RiggedNpcPool } from './riggedNpcPool';

export type NpcAiState = 'advance' | 'engage' | 'flank' | 'take_cover';

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  visual: EnemyVisual;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  fadeTimer: number;
  fireCooldown: number;
  burstLeft: number;
  tellTimer: number;
  strafeDir: number;
  strafeTimer: number;
  hitFlash: number;
  flinchTimer: number;
  helmetHits: number;
  phase: number;
  spawnTime: number;
  dropDone: boolean;
  orbitAngle: number;
  dmgMult: number;
  aiState: NpcAiState;
  lastSeenX: number;
  lastSeenZ: number;
  memoryTimer: number;
  coverTargetX: number;
  coverTargetZ: number;
  hasCoverTarget: boolean;
}

export interface EnemyHitInfo {
  enemy: EnemyEntity;
  dist: number;
  isCrit: boolean;
  blockedByShield: boolean;
  hitX: number;
  hitY: number;
  hitZ: number;
}

const BASE_HP: Record<EnemyType, number> = {
  trooper: 80,
  rusher: 60,
  gunner: 350,
  pinwheel: 35,
  bulwark: 600,
  lobber: 180,
  gnat: 42,
  vulture: 240,
  javelin: 210,
  mule: 380,
  skybreaker: 2600,
};

export class EnemyManager {
  public enemies: EnemyEntity[] = [];
  private nextId = 1;
  private scene: THREE.Scene;
  private pal: EnemyPalette;
  private airbase: AirbaseData;
  private physics: PhysicsWorld;
  private nav: NavGrid;
  private fx: FxPool;
  private audio: AudioEngine;
  private _losScratch: RayHitResult = {
    hit: false, dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: 'sand',
  };
  private _tmpVec = new THREE.Vector3();
  private flowUpdateTimer = 0;
  public riggedPool = new RiggedNpcPool();

  public onPlayerDamage?: (amount: number, sourceX: number, sourceZ: number) => void;
  public onEnemyKilled?: (e: EnemyEntity, wasCrit: boolean, wasExplosive: boolean) => void;
  public onExplosionRequest?: (x: number, y: number, z: number, radius: number, damage: number, fromPlayer: boolean) => void;

  constructor(
    scene: THREE.Scene,
    pal: EnemyPalette,
    airbase: AirbaseData,
    physics: PhysicsWorld,
    nav: NavGrid,
    fx: FxPool,
    audio: AudioEngine
  ) {
    this.scene = scene;
    this.pal = pal;
    this.airbase = airbase;
    this.physics = physics;
    this.nav = nav;
    this.fx = fx;
    this.audio = audio;
  }

  public preloadRiggedNpcs(): Promise<void> {
    return this.riggedPool.preload();
  }

  public clearAll(): void {
    for (const e of this.enemies) {
      if (e.visual.rigged) {
        this.riggedPool.release(e.visual.rigged);
        e.visual.rigged = undefined;
      }
      this.scene.remove(e.visual.root);
    }
    this.enemies.length = 0;
  }

  public dispose(): void {
    this.clearAll();
    this.riggedPool.dispose();
  }

  public getAliveCount(): number {
    let n = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) n++;
    }
    return n;
  }

  public getActiveBoss(): EnemyEntity | null {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive && e.type === 'skybreaker') return e;
    }
    return null;
  }

  public spawn(
    type: EnemyType,
    hpMult = 1,
    dmgMult = 1,
    gateIdx?: number,
    overridePos?: { x: number; y: number; z: number }
  ): EnemyEntity {
    const visual = buildEnemyVisual(type, this.pal);
    const rigged = this.riggedPool.acquire(type);
    if (rigged) {
      visual.rigged = rigged;
      if (visual.proceduralBody) visual.proceduralBody.visible = false;
      visual.root.add(rigged.root);
    }
    let x = 0;
    let y = 0;
    let z = 0;

    if (overridePos) {
      x = overridePos.x;
      y = overridePos.y;
      z = overridePos.z;
    } else if (visual.isAir) {
      const lane = this.airbase.airLanes[(gateIdx ?? Math.floor(Math.random() * 4)) % this.airbase.airLanes.length];
      x = lane.start.x + (Math.random() - 0.5) * 14;
      y = type === 'skybreaker' ? 22 : type === 'gnat' ? 8 + Math.random() * 6 : 15 + Math.random() * 7;
      z = lane.start.z + (Math.random() - 0.5) * 14;
    } else {
      const gate = this.airbase.spawnGates[(gateIdx ?? Math.floor(Math.random() * 4)) % this.airbase.spawnGates.length];
      x = gate.x + (Math.random() - 0.5) * 5;
      y = 0;
      z = gate.z + (Math.random() - 0.5) * 5;
    }

    visual.root.position.set(x, y, z);
    this.scene.add(visual.root);

    const maxHp = Math.round(BASE_HP[type] * hpMult);
    const e: EnemyEntity = {
      id: this.nextId++,
      type,
      visual,
      x, y, z,
      vx: 0, vz: 0,
      yaw: 0,
      hp: maxHp,
      maxHp,
      alive: true,
      fadeTimer: 5.5,
      fireCooldown: 1.0 + Math.random() * 1.4,
      burstLeft: 0,
      tellTimer: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 2 + Math.random() * 2,
      hitFlash: 0,
      flinchTimer: 0,
      helmetHits: 0,
      phase: 1,
      spawnTime: performance.now() * 0.001,
      dropDone: false,
      orbitAngle: Math.random() * Math.PI * 2,
      dmgMult,
      aiState: 'advance',
      lastSeenX: 0,
      lastSeenZ: 0,
      memoryTimer: 0,
      coverTargetX: x,
      coverTargetZ: z,
      hasCoverTarget: false,
    };
    this.enemies.push(e);
    return e;
  }

  public raycastEnemies(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): EnemyHitInfo | null {
    let best: EnemyHitInfo | null = null;
    let bestD = maxDist;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;

      // Weak-point sphere first (world space)
      const wx = e.x + e.visual.weakOffset.x * Math.cos(e.yaw) + e.visual.weakOffset.z * Math.sin(e.yaw);
      const wy = e.y + e.visual.weakOffset.y;
      const wz = e.z - e.visual.weakOffset.x * Math.sin(e.yaw) + e.visual.weakOffset.z * Math.cos(e.yaw);

      const wt = raySphereIntersect(ox, oy, oz, dx, dy, dz, wx, wy, wz, e.visual.weakRadius, bestD);
      if (wt >= 0) {
        bestD = wt;
        best = {
          enemy: e,
          dist: wt,
          isCrit: true,
          blockedByShield: false,
          hitX: ox + dx * wt,
          hitY: oy + dy * wt,
          hitZ: oz + dz * wt,
        };
        continue;
      }

      // Body sphere
      const bx = e.x + e.visual.bodyOffset.x;
      const by = e.y + e.visual.bodyOffset.y;
      const bz = e.z + e.visual.bodyOffset.z;
      const bt = raySphereIntersect(ox, oy, oz, dx, dy, dz, bx, by, bz, e.visual.bodyRadius, bestD);
      if (bt >= 0) {
        // Check BULWARK frontal energy shield
        let blocked = false;
        if (e.type === 'bulwark') {
          const toRayX = ox - e.x;
          const toRayZ = oz - e.z;
          const fwdX = Math.sin(e.yaw);
          const fwdZ = Math.cos(e.yaw);
          const dot = toRayX * fwdX + toRayZ * fwdZ;
          if (dot > 0.3) blocked = true;
        }
        bestD = bt;
        best = {
          enemy: e,
          dist: bt,
          isCrit: false,
          blockedByShield: blocked,
          hitX: ox + dx * bt,
          hitY: oy + dy * bt,
          hitZ: oz + dz * bt,
        };
      }
    }
    return best;
  }

  public damageEnemy(
    e: EnemyEntity,
    dmg: number,
    isCrit: boolean,
    wasExplosive = false,
    antiArmourBonus = 1
  ): boolean {
    if (!e.alive) return false;
    let finalDmg = dmg;
    if (e.type === 'gunner' && isCrit && e.helmetHits < 3) {
      e.helmetHits++;
      if (e.helmetHits >= 3 && e.visual.helmetMesh) {
        e.visual.helmetMesh.visible = false;
        this.fx.spawnBurst(e.x, e.y + 1.85, e.z, 10, 'armour', 9);
      }
      finalDmg *= 0.8;
    }
    if (e.visual.isAir || e.type === 'bulwark' || e.type === 'lobber' || e.type === 'pinwheel') {
      finalDmg *= antiArmourBonus;
    }
    e.hp -= finalDmg;
    e.hitFlash = 0.09;
    e.flinchTimer = 0.22;

    // Boss phase transitions
    if (e.type === 'skybreaker') {
      const ratio = e.hp / e.maxHp;
      if (ratio < 0.66 && e.phase === 1) {
        e.phase = 2;
        e.visual.bossPods?.slice(0, 2).forEach((p) => (p.visible = false));
        this.fx.spawnExplosionVisual(e.x, e.y, e.z, 8);
      } else if (ratio < 0.33 && e.phase === 2) {
        e.phase = 3;
        e.visual.bossPods?.forEach((p) => (p.visible = false));
        if (e.visual.bossCore) e.visual.bossCore.visible = true;
        this.fx.spawnExplosionVisual(e.x, e.y, e.z, 9);
      }
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.alive = false;
      e.visual.laserLine && (e.visual.laserLine.visible = false);
      if (e.type === 'pinwheel') {
        this.onExplosionRequest?.(e.x, e.y + 0.5, e.z, 5.2, 120, true);
      } else if (e.visual.isAir || e.type === 'bulwark' || e.type === 'lobber') {
        this.fx.spawnExplosionVisual(e.x, e.y + 0.8, e.z, e.type === 'skybreaker' ? 14 : 4.2);
        this.audio.playExplosion(16);
      } else {
        this.fx.spawnBurst(e.x, e.y + 1.0, e.z, 10, 'armour', 8);
      }
      this.onEnemyKilled?.(e, isCrit, wasExplosive);
      return true;
    }
    return false;
  }

  public getSalvageType(hpFrac: number, armFrac: number, ammoFrac: number): SalvageType {
    if (hpFrac < 0.55) return 'health';
    if (armFrac < 0.55) return 'armour';
    if (ammoFrac < 0.45) return 'ammo';
    const r = Math.random();
    return r < 0.3 ? 'health' : r < 0.65 ? 'armour' : 'ammo';
  }

  public update(
    dtRaw: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    furySlowActive: boolean
  ): void {
    const dt = dtRaw * (furySlowActive ? 0.6 : 1.0);

    // Update BFS flow field periodically
    this.flowUpdateTimer -= dtRaw;
    if (this.flowUpdateTimer <= 0) {
      this.flowUpdateTimer = 0.45;
      this.nav.updateFlowField(playerX, playerZ);
    }

    // Attack token limit: max 3 enemies firing simultaneously
    let activeTokens = 3;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        e.fadeTimer -= dtRaw;
        if (e.visual.isAir || e.type === 'pinwheel' || e.type === 'bulwark' || e.type === 'lobber') {
          e.visual.root.visible = false;
        } else {
          // Tip infantry backwards
          e.visual.root.rotation.x = THREE.MathUtils.damp(e.visual.root.rotation.x, -Math.PI / 2, 7, dtRaw);
          e.visual.root.position.y = THREE.MathUtils.damp(e.visual.root.position.y, -0.35, 2, dtRaw);
        }
        if (e.fadeTimer <= 0) {
          if (e.visual.rigged) {
            this.riggedPool.release(e.visual.rigged);
            e.visual.rigged = undefined;
          }
          this.scene.remove(e.visual.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = playerX - e.x;
      const dz = playerZ - e.z;
      const dy = playerY + 1.15 - (e.y + e.visual.muzzleOffset.y);
      const distXZ = Math.sqrt(dx * dx + dz * dz) || 0.001;
      const targetYaw = Math.atan2(dx, dz);

      // Smooth yaw turn
      let diff = targetYaw - e.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.yaw += diff * Math.min(1, dt * (e.type === 'bulwark' ? 1.8 : 6.0));
      e.visual.root.rotation.y = e.yaw;

      // Rotors & wheel animations
      if (e.visual.rotors) {
        for (const r of e.visual.rotors) r.rotation.y += dt * 26;
      }
      if (e.visual.wheelMesh) {
        e.visual.wheelMesh.rotation.x += dt * 11;
      }
      if (e.visual.bossCore && e.visual.bossCore.visible) {
        e.visual.bossCore.rotation.y += dt * 2.5;
        e.visual.bossCore.rotation.x += dt * 1.4;
      }

      // Movement logic by archetype
      if (e.visual.isAir) {
        e.orbitAngle += dt * (e.type === 'gnat' ? 0.85 : e.type === 'javelin' ? 0.9 : 0.34);
        const orbitR =
          e.type === 'skybreaker' ? 28 : e.type === 'gnat' ? 16 : e.type === 'javelin' ? 38 : 26;
        const alt =
          e.type === 'skybreaker'
            ? 20 + Math.sin(elapsed * 0.7) * 2
            : e.type === 'gnat'
              ? 6 + Math.sin(elapsed * 2.6 + e.id) * 2.2
              : e.type === 'javelin'
                ? 17
                : 13 + Math.sin(elapsed * 1.1 + e.id) * 1.2;

        const tx = Math.cos(e.orbitAngle) * orbitR;
        const tz = Math.sin(e.orbitAngle) * (orbitR * 0.75);
        e.x = THREE.MathUtils.damp(e.x, tx, e.type === 'javelin' ? 2.4 : 1.4, dt);
        e.z = THREE.MathUtils.damp(e.z, tz, e.type === 'javelin' ? 2.4 : 1.4, dt);
        e.y = THREE.MathUtils.damp(e.y, alt, 2.0, dt);

        // Mule drops 2 troopers every 9 s
        e.fireCooldown -= dt;
        if (e.type === 'mule' && e.fireCooldown <= 0 && this.enemies.length < 18) {
          e.fireCooldown = 9.0;
          this.spawn('trooper', 1, e.dmgMult, undefined, { x: e.x, y: 0, z: e.z });
          this.fx.spawnBurst(e.x, 1, e.z, 8, 'dust', 6);
        } else if (e.type === 'javelin' && e.fireCooldown <= 0) {
          e.fireCooldown = 6.2;
          this.fx.spawnTelegraph(playerX, playerZ, 6.2, 1.35, 34 * e.dmgMult);
        } else if (e.type === 'skybreaker' && e.fireCooldown <= 0) {
          e.fireCooldown = e.phase === 3 ? 2.1 : 3.2;
          this.fx.spawnTelegraph(playerX, playerZ, 5.5, 1.25, 28 * e.dmgMult);
          if (e.phase >= 2) {
            this.fireEnemyRocket(e, playerX, playerY + 1.2, playerZ, 18 * e.dmgMult);
          }
        } else if ((e.type === 'gnat' || e.type === 'vulture') && e.fireCooldown <= 0 && activeTokens > 0) {
          activeTokens--;
          e.fireCooldown = e.type === 'gnat' ? 2.2 : 1.65;
          this.fireEnemyTracer(e, playerX, playerY + 1.1, playerZ, (e.type === 'gnat' ? 7 : 12) * e.dmgMult, distXZ);
        }
      } else {
        if (e.flinchTimer > 0) e.flinchTimer = Math.max(0, e.flinchTimer - dt);

        // Perception & Line-of-Sight check (drives memory + tactical state)
        const hasLos = this.physics.hasLineOfSight(
          e.x, e.y + 1.4, e.z, playerX, playerY + 1.2, playerZ, this._losScratch
        );
        if (hasLos) {
          e.lastSeenX = playerX;
          e.lastSeenZ = playerZ;
          e.memoryTimer = 4.5;
        } else if (e.memoryTimer > 0) {
          e.memoryTimer = Math.max(0, e.memoryTimer - dt);
        }

        // Utility AI state selection (advance / engage / flank / take_cover)
        const hpFrac = e.hp / Math.max(1, e.maxHp);
        const canUseCover =
          (e.type === 'trooper' || e.type === 'gunner') &&
          hpFrac < 0.45 &&
          this.airbase.coverPoints.length > 0;

        if (canUseCover && !e.hasCoverTarget) {
          let bestDist = 480;
          for (let c = 0; c < this.airbase.coverPoints.length; c++) {
            const cp = this.airbase.coverPoints[c];
            const d2 = (cp.x - e.x) * (cp.x - e.x) + (cp.z - e.z) * (cp.z - e.z);
            if (d2 < bestDist && d2 > 4) {
              bestDist = d2;
              e.coverTargetX = cp.x + cp.nx * 0.9;
              e.coverTargetZ = cp.z + cp.nz * 0.9;
              e.hasCoverTarget = true;
            }
          }
        }

        const flow = this.nav.sampleFlow(e.x, e.z);
        const speed =
          e.type === 'pinwheel'
            ? 8.8
            : e.type === 'rusher'
              ? 6.3
              : e.type === 'gunner'
                ? 2.6
                : e.type === 'bulwark'
                  ? 2.3
                  : e.type === 'lobber'
                    ? 2.2
                    : 4.1;
        const desiredDist =
          e.type === 'pinwheel'
            ? 1.5
            : e.type === 'rusher'
              ? 6.5
              : e.type === 'lobber'
                ? 28
                : e.type === 'bulwark'
                  ? 18
                  : 15;

        let mx = 0;
        let mz = 0;
        if (canUseCover && e.hasCoverTarget) {
          e.aiState = 'take_cover';
          const cdx = e.coverTargetX - e.x;
          const cdz = e.coverTargetZ - e.z;
          const cd = Math.hypot(cdx, cdz);
          if (cd > 0.75) {
            mx = cdx / cd;
            mz = cdz / cd;
          } else {
            e.aiState = 'engage';
          }
        } else if (distXZ > desiredDist) {
          e.aiState = 'advance';
          if (flow.x !== 0 || flow.z !== 0) {
            mx = flow.x;
            mz = flow.z;
          } else if (e.memoryTimer > 0) {
            const mdx = e.lastSeenX - e.x;
            const mdz = e.lastSeenZ - e.z;
            const md = Math.hypot(mdx, mdz) || 1;
            mx = mdx / md;
            mz = mdz / md;
          } else {
            mx = dx / distXZ;
            mz = dz / distXZ;
          }
        } else if (e.type !== 'pinwheel') {
          e.aiState = hasLos ? 'engage' : 'flank';
          e.strafeTimer -= dt;
          if (e.strafeTimer <= 0) {
            e.strafeTimer = 1.8 + Math.random() * 2;
            e.strafeDir = -e.strafeDir;
          }
          mx = (-dz / distXZ) * e.strafeDir * 0.7;
          mz = (dx / distXZ) * e.strafeDir * 0.7;
        }

        // Local boid separation so ground squads fan out naturally instead of stacking
        for (let j = 0; j < this.enemies.length; j++) {
          const other = this.enemies[j];
          if (other === e || !other.alive || other.visual.isAir) continue;
          const sx = e.x - other.x;
          const sz = e.z - other.z;
          const sd2 = sx * sx + sz * sz;
          if (sd2 > 0.001 && sd2 < 3.6) {
            const sd = Math.sqrt(sd2);
            const push = (1.9 - sd) / 1.9;
            mx += (sx / sd) * push * 0.85;
            mz += (sz / sd) * push * 0.85;
          }
        }

        // Rusher zig-zag weave
        if (e.type === 'rusher') {
          const zWave = Math.sin(elapsed * 5.2 + e.id) * 0.65;
          mx += (-dz / distXZ) * zWave;
          mz += (dx / distXZ) * zWave;
        }

        const moveLen = Math.hypot(mx, mz);
        if (moveLen > 1) {
          mx /= moveLen;
          mz /= moveLen;
        }

        const nx = e.x + mx * speed * dt;
        const nz = e.z + mz * speed * dt;
        const res = this.physics.resolveHorizontal(nx, e.y, nz, 0.55, 1.8, 0.45);
        e.x = res.x;
        e.z = res.z;
        e.y = e.type === 'bulwark' ? Math.sin(elapsed * 3.2 + e.id) * 0.14 : 0;

        // Rigged skeletal animation + distance LOD OR procedural walk fallback
        const actualSpeed = Math.min(speed, moveLen * speed);
        const distSq = dx * dx + dz * dz;
        const flinchAmt = e.flinchTimer > 0 ? Math.sin((e.flinchTimer / 0.22) * Math.PI) : 0;
        if (e.visual.rigged) {
          this.riggedPool.update(e.visual.rigged, dt, actualSpeed, distSq, flinchAmt);
        } else if (e.visual.leftLeg && e.visual.rightLeg) {
          const moving = Math.abs(mx) + Math.abs(mz) > 0.15;
          const swing = moving ? Math.sin(elapsed * speed * 2.4 + e.id) * 0.5 : 0;
          e.visual.leftLeg.rotation.x = swing;
          e.visual.rightLeg.rotation.x = -swing;
          if (e.visual.upperBody) {
            e.visual.upperBody.rotation.x = -flinchAmt * 0.28;
          }
        }

        // PINWHEEL detonation
        if (e.type === 'pinwheel' && distXZ < 2.9) {
          this.onExplosionRequest?.(e.x, e.y + 0.5, e.z, 4.4, 30 * e.dmgMult, false);
          e.alive = false;
          e.hp = 0;
          this.onEnemyKilled?.(e, false, true);
          continue;
        }

        // Combat attacks
        e.fireCooldown -= dt;

        if (e.type === 'gunner' && e.visual.laserLine) {
          e.visual.laserLine.visible = hasLos && e.fireCooldown < 0.75 && e.fireCooldown > 0;
        }

        if (e.type === 'lobber' && e.fireCooldown <= 0 && distXZ < 58) {
          e.fireCooldown = 4.6;
          this.fx.spawnTelegraph(playerX, playerZ, 4.6, 1.25, 28 * e.dmgMult);
        } else if (e.type === 'bulwark' && hasLos && e.fireCooldown <= 0) {
          e.fireCooldown = 3.2;
          this.fireEnemyRocket(e, playerX, playerY + 1.15, playerZ, 24 * e.dmgMult);
        } else if (
          (e.type === 'trooper' || e.type === 'rusher' || e.type === 'gunner') &&
          hasLos &&
          e.fireCooldown <= 0 &&
          activeTokens > 0
        ) {
          activeTokens--;
          if (e.type === 'trooper') {
            e.fireCooldown = 2.0 + Math.random() * 0.8;
            this.fireEnemyTracer(e, playerX, playerY + 1.2, playerZ, 9 * e.dmgMult, distXZ);
          } else if (e.type === 'rusher') {
            e.fireCooldown = 1.45;
            const dmg = distXZ < 9 ? 18 : 7;
            this.fireEnemyTracer(e, playerX, playerY + 1.1, playerZ, dmg * e.dmgMult, distXZ);
          } else if (e.type === 'gunner') {
            e.fireCooldown = 0.24;
            this.fireEnemyTracer(e, playerX, playerY + 1.2, playerZ, 7 * e.dmgMult, distXZ);
            e.burstLeft = (e.burstLeft || 6) - 1;
            if (e.burstLeft <= 0) {
              e.burstLeft = 6;
              e.fireCooldown = 2.6;
            }
          }
        }
      }

      e.visual.root.position.set(e.x, e.y, e.z);
    }
  }

  private fireEnemyTracer(
    e: EnemyEntity,
    px: number,
    py: number,
    pz: number,
    damage: number,
    dist: number
  ): void {
    this._tmpVec.copy(e.visual.muzzleOffset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, e.yaw);
    const sx = e.x + this._tmpVec.x;
    const sy = e.y + this._tmpVec.y;
    const sz = e.z + this._tmpVec.z;
    const spread = Math.min(2.6, 0.35 + dist * 0.045);
    const tx = px + (Math.random() - 0.5) * spread;
    const ty = py + (Math.random() - 0.5) * (spread * 0.45);
    const tz = pz + (Math.random() - 0.5) * spread;
    this.fx.spawnTracer(sx, sy, sz, tx, ty, tz, true);
    this.audio.playEnemyShot(dist);

    // Hit chance falls off with distance & spread
    const hitChance = Math.max(0.22, 0.62 - dist * 0.008);
    if (Math.random() < hitChance) {
      this.onPlayerDamage?.(damage, e.x, e.z);
    }
  }

  private fireEnemyRocket(e: EnemyEntity, px: number, py: number, pz: number, damage: number): void {
    const sx = e.x;
    const sy = e.y + e.visual.muzzleOffset.y;
    const sz = e.z;
    const dx = px - sx;
    const dy = py - sy;
    const dz = pz - sz;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const spd = 17;
    this.fx.spawnProjectile(
      'enemy_rocket',
      false,
      sx, sy, sz,
      (dx / len) * spd, (dy / len) * spd, (dz / len) * spd,
      damage,
      3.5,
      5.0
    );
    this.audio.playEnemyShot(len * 0.5);
  }
}
