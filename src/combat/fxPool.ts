import * as THREE from 'three';
import { SalvageType } from '../core/types';
import { buildRealisticGrenadeMesh } from './viewModel';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
  active: boolean;
}

interface Tracer {
  line: THREE.Line;
  pos: Float32Array;
  life: number;
  active: boolean;
}

interface ExplosionRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
  active: boolean;
}

export interface TelegraphCircle {
  id: number;
  x: number;
  z: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
  mesh: THREE.Mesh;
  inner: THREE.Mesh;
  active: boolean;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind: 'grenade' | 'rocket' | 'enemy_rocket' | 'enemy_bolt';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  blastRadius: number;
  targetEnemyId: number;
  hp: number;
  mesh: THREE.Object3D;
  active: boolean;
}

export interface SalvageDrop {
  id: number;
  type: SalvageType;
  x: number;
  y: number;
  z: number;
  vy: number;
  life: number;
  mesh: THREE.Group;
  active: boolean;
}

export class FxPool {
  private particles: Particle[] = [];
  private tracers: Tracer[] = [];
  private rings: ExplosionRing[] = [];
  public telegraphs: TelegraphCircle[] = [];
  public projectiles: Projectile[] = [];
  public salvage: SalvageDrop[] = [];
  private nextId = 1;
  private scene: THREE.Scene;

  private pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private sparkMat = new THREE.MeshBasicMaterial({ color: 0xffefc2 });
  private dustMat = new THREE.MeshBasicMaterial({ color: 0xc2a884 });
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0x1d2228, transparent: true, opacity: 0.72 });
  private armourMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.6 });
  private fireMat = new THREE.MeshBasicMaterial({ color: 0xe52d3c });
  private scorchDecals: { group: THREE.Group; emberMat: THREE.MeshBasicMaterial; age: number }[] = [];
  private scorchGeo = new THREE.PlaneGeometry(2.2, 2.2);
  private scorchRimGeo = new THREE.TorusGeometry(0.62, 0.11, 8, 20);
  private scorchChunkGeo = new THREE.DodecahedronGeometry(0.11, 0);
  private scorchCoreGeo = new THREE.CircleGeometry(0.42, 16);
  private scorchMat: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  private scorchRimMat = new THREE.MeshStandardMaterial({
    color: 0x3b352c,
    roughness: 0.96,
    metalness: 0.04,
  });
  private scorchChunkMat = new THREE.MeshStandardMaterial({
    color: 0x26231f,
    roughness: 0.95,
    metalness: 0.08,
  });
  private bulletDecals: THREE.Group[] = [];
  private bulletDecalMats: THREE.Mesh[] = [];
  private bulletDecalRims: THREE.Mesh[] = [];
  private bulletDecalChips: THREE.Mesh[][] = [];
  private bulletDecalCursor = 0;
  private bulletDecalGeo = new THREE.PlaneGeometry(0.28, 0.28);
  private bulletRimGeo = new THREE.TorusGeometry(0.044, 0.017, 10, 18);
  private bulletInnerRingGeo = new THREE.TorusGeometry(0.025, 0.0085, 8, 16);
  private bulletCoreGeo = new THREE.CylinderGeometry(0.024, 0.021, 0.016, 12);
  private bulletChipGeo = new THREE.DodecahedronGeometry(0.016, 0);
  private concreteDecalMat: THREE.MeshBasicMaterial;
  private metalDecalMat: THREE.MeshBasicMaterial;
  private concreteRimMat = new THREE.MeshStandardMaterial({ color: 0xbcb09e, roughness: 0.94, metalness: 0.04 });
  private metalRimMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.26, metalness: 0.92 });
  private craterCoreMat = new THREE.MeshBasicMaterial({ color: 0x050607 });
  private emberMat = new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  private embers: { mesh: THREE.Mesh; life: number; maxLife: number; active: boolean }[] = [];
  private emberGeo = new THREE.SphereGeometry(0.044, 8, 6);
  private _decNormal = new THREE.Vector3();
  private _decZ = new THREE.Vector3(0, 0, 1);
  private playerTracerMat = new THREE.LineBasicMaterial({ color: 0xfff3d0, transparent: true, opacity: 0.85 });
  private enemyTracerMat = new THREE.LineBasicMaterial({ color: 0xff3040, transparent: true, opacity: 0.9 });
  private ringGeo = new THREE.SphereGeometry(1, 14, 10);
  private ringMat = new THREE.MeshBasicMaterial({
    color: 0xff7050,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  private healthMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.7 });
  private healthCbMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.7 });
  private armourDropMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.75 });
  private ammoDropMat = new THREE.MeshStandardMaterial({ color: 0xeef4f8, emissive: 0x93a3b5, emissiveIntensity: 0.35 });

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Pre-allocate particles (zero GC in loop)
    for (let i = 0; i < 240; i++) {
      const m = new THREE.Mesh(this.pGeo, this.sparkMat);
      m.visible = false;
      scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, gravity: 14, scale0: 1, active: false });
    }

    // Tracers
    for (let i = 0; i < 36; i++) {
      const pos = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const line = new THREE.Line(geo, this.playerTracerMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracers.push({ line, pos, life: 0, active: false });
    }

    // Explosion spheres
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.ringGeo, this.ringMat.clone());
      m.visible = false;
      scene.add(m);
      this.rings.push({ mesh: m, life: 0, maxLife: 0.35, maxRadius: 5, active: false });
    }

    // High-detail 512x512 procedural ground blast crater & soot ray decal texture
    this.scorchMat.map = this.createGroundCraterTexture();
    this.scorchMat.needsUpdate = true;

    // Procedural 256x256 bullet-hole crater textures (deep cavity, raised spall rim, radial cracks & scorch)
    this.concreteDecalMat = new THREE.MeshBasicMaterial({
      map: this.createBulletDecalTexture(false),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.metalDecalMat = new THREE.MeshBasicMaterial({
      map: this.createBulletDecalTexture(true),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    // FIFO ring pool of 200 persistent thick 3D bullet impact craters (decal + outer spall rim + inner collar + deep core + 4 physical spall chips!)
    for (let i = 0; i < 200; i++) {
      const grp = new THREE.Group();
      const d = new THREE.Mesh(this.bulletDecalGeo, this.concreteDecalMat);
      d.renderOrder = 2;
      const rim = new THREE.Mesh(this.bulletRimGeo, this.concreteRimMat);
      rim.position.z = 0.014;
      rim.scale.set(1.0, 1.0, 1.85);
      const innerCollar = new THREE.Mesh(this.bulletInnerRingGeo, this.concreteRimMat);
      innerCollar.position.z = 0.008;
      innerCollar.scale.set(1.0, 1.0, 1.35);
      const core = new THREE.Mesh(this.bulletCoreGeo, this.craterCoreMat);
      core.rotation.x = Math.PI / 2;
      core.position.z = 0.006;
      grp.add(d, rim, innerCollar, core);
      const chips: THREE.Mesh[] = [];
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2 + (i % 3) * 0.28;
        const ch = new THREE.Mesh(this.bulletChipGeo, this.concreteRimMat);
        ch.position.set(Math.cos(ca) * 0.062, Math.sin(ca) * 0.062, 0.016);
        ch.scale.set(1.1, 0.85, 0.72);
        ch.rotation.set(ca, c * 1.1, c * 0.7);
        grp.add(ch);
        chips.push(ch);
      }
      grp.visible = false;
      scene.add(grp);
      this.bulletDecals.push(grp);
      this.bulletDecalMats.push(d);
      this.bulletDecalRims.push(rim);
      this.bulletDecalChips.push(chips);
    }

    // Fresh molten ember core flashes for crisp tactile wall impact feedback
    for (let i = 0; i < 24; i++) {
      const em = new THREE.Mesh(this.emberGeo, this.emberMat.clone());
      em.visible = false;
      scene.add(em);
      this.embers.push({ mesh: em, life: 0, maxLife: 0.16, active: false });
    }
  }

  private createGroundCraterTexture(): THREE.CanvasTexture {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    const cx = s / 2;
    const cy = s / 2;
    ctx.clearRect(0, 0, s, s);

    // Outer displaced sand/ash dust halo
    const halo = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.49);
    halo.addColorStop(0, 'rgba(10,8,6,0.98)');
    halo.addColorStop(0.28, 'rgba(22,18,14,0.92)');
    halo.addColorStop(0.55, 'rgba(48,38,28,0.68)');
    halo.addColorStop(0.8, 'rgba(72,58,44,0.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, s, s);

    // Radial soot blast rays & debris streaks
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + Math.sin(i * 17) * 0.08;
      const r0 = s * 0.12;
      const r1 = s * (0.28 + ((i * 37) % 100) / 480);
      const w = 6 + (i % 5) * 4;
      const g = ctx.createLinearGradient(
        cx + Math.cos(a) * r0,
        cy + Math.sin(a) * r0,
        cx + Math.cos(a) * r1,
        cy + Math.sin(a) * r1
      );
      g.addColorStop(0, 'rgba(12,10,8,0.85)');
      g.addColorStop(0.55, 'rgba(28,22,16,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Jagged radial fracture cracks extending through tarmac/concrete
    ctx.strokeStyle = 'rgba(6,5,4,0.92)';
    for (let i = 0; i < 16; i++) {
      let a = (i / 16) * Math.PI * 2 + Math.sin(i * 9) * 0.14;
      let px = cx + Math.cos(a) * 28;
      let py = cy + Math.sin(a) * 28;
      ctx.lineWidth = i % 2 === 0 ? 4.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let st = 0; st < 6; st++) {
        a += Math.sin(i * 31 + st * 13) * 0.25;
        px += Math.cos(a) * (18 + ((i + st) % 3) * 10);
        py += Math.sin(a) * (18 + ((i + st) % 3) * 10);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Deep dark blast cavity center
    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 68);
    core.addColorStop(0, 'rgba(4,4,4,1)');
    core.addColorStop(0.65, 'rgba(18,12,10,0.95)');
    core.addColorStop(1, 'rgba(30,22,16,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm ash/ember cracks inside blast pit
    ctx.strokeStyle = 'rgba(255,120,28,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
      ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private createBulletDecalTexture(isMetal: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    if (isMetal) {
      // Heavy soot & scorch blast halo
      const halo = ctx.createRadialGradient(cx, cy, 14, cx, cy, 108);
      halo.addColorStop(0, 'rgba(6,8,12,0.96)');
      halo.addColorStop(0.38, 'rgba(22,26,32,0.72)');
      halo.addColorStop(0.7, 'rgba(42,46,52,0.28)');
      halo.addColorStop(1, 'rgba(10,12,16,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
      ctx.fill();
      // Heat-blued steel oxidation ring
      ctx.strokeStyle = 'rgba(120,165,215,0.42)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.stroke();
      // Jagged peeled metallic burr petals catching bright light
      ctx.strokeStyle = 'rgba(232,242,252,0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = 34 + Math.sin(i * 4.3) * 9 + (i % 2) * 6;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      // Deep black entry cavity
      ctx.fillStyle = '#050608';
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Wide dusty spall & pulverized concrete apron
      const dust = ctx.createRadialGradient(cx, cy, 20, cx, cy, 118);
      dust.addColorStop(0, 'rgba(228,220,206,0.82)');
      dust.addColorStop(0.45, 'rgba(176,162,142,0.52)');
      dust.addColorStop(0.78, 'rgba(120,108,92,0.22)');
      dust.addColorStop(1, 'rgba(110,98,84,0)');
      ctx.fillStyle = dust;
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.fill();
      // Branching deep concrete fissures & micro-cracks
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.22;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(22,18,14,0.88)' : 'rgba(42,36,30,0.68)';
        ctx.lineWidth = i % 2 === 0 ? 3.8 : 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
        const m1 = 54 + (i % 3) * 11;
        ctx.lineTo(cx + Math.cos(a + 0.14) * m1, cy + Math.sin(a + 0.14) * m1);
        ctx.lineTo(cx + Math.cos(a - 0.1) * (m1 + 28), cy + Math.sin(a - 0.1) * (m1 + 28));
        ctx.stroke();
      }
      // Chipped bevel lip shadow + bright edge highlight for strong 3D depth illusion
      ctx.strokeStyle = 'rgba(244,238,226,0.58)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 36, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
      // Ragged dark crater core
      ctx.fillStyle = '#24201c';
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const r = 32 + ((i * 7) % 6) * 3.8;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#090706';
      ctx.beginPath();
      ctx.arc(cx, cy, 19, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public spawnBulletDecal(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    surface: 'concrete' | 'metal' | 'sand' | 'asphalt'
  ): void {
    const lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq < 0.0001) return;
    this._decNormal.set(nx, ny, nz).normalize();
    const idx = this.bulletDecalCursor;
    this.bulletDecalCursor = (this.bulletDecalCursor + 1) % this.bulletDecals.length;

    const grp = this.bulletDecals[idx];
    const d = this.bulletDecalMats[idx];
    const rim = this.bulletDecalRims[idx];
    const chips = this.bulletDecalChips[idx];
    const isMetal = surface === 'metal';

    d.material = isMetal ? this.metalDecalMat : this.concreteDecalMat;
    rim.material = isMetal ? this.metalRimMat : this.concreteRimMat;
    rim.scale.set(isMetal ? 0.96 : 1.18, isMetal ? 0.96 : 1.18, isMetal ? 2.15 : 1.85);
    const chipMat = isMetal ? this.metalRimMat : this.concreteRimMat;
    for (let c = 0; c < chips.length; c++) {
      chips[c].material = chipMat;
      chips[c].visible = !isMetal || c < 2;
    }

    grp.position.set(
      x + this._decNormal.x * 0.018,
      y + this._decNormal.y * 0.018,
      z + this._decNormal.z * 0.018
    );
    grp.quaternion.setFromUnitVectors(this._decZ, this._decNormal);
    grp.rotateZ(Math.random() * Math.PI * 2);
    const sc = (isMetal ? 0.9 : 1.12) + Math.random() * 0.45;
    grp.scale.setScalar(sc);
    grp.visible = true;

    // Fresh hot ember flash right at the crater cavity
    for (let i = 0; i < this.embers.length; i++) {
      const em = this.embers[i];
      if (em.active) continue;
      em.active = true;
      em.life = 0;
      em.maxLife = isMetal ? 0.2 : 0.11;
      em.mesh.position.set(
        x + this._decNormal.x * 0.025,
        y + this._decNormal.y * 0.025,
        z + this._decNormal.z * 0.025
      );
      em.mesh.scale.setScalar(isMetal ? 1.25 : 0.8);
      (em.mesh.material as THREE.MeshBasicMaterial).color.setHex(isMetal ? 0xffd166 : 0xff7b3b);
      (em.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      em.mesh.visible = true;
      break;
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    kind: 'spark' | 'dust' | 'armour' | 'fire' | 'smoke',
    speed = 8
  ): void {
    const mat =
      kind === 'spark'
        ? this.sparkMat
        : kind === 'dust'
          ? this.dustMat
          : kind === 'smoke'
            ? this.smokeMat
            : kind === 'armour'
              ? this.armourMat
              : this.fireMat;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.mesh.material = mat;
      p.mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      p.vx = Math.cos(a) * spd;
      p.vy = (0.25 + Math.random() * 0.9) * speed * 0.7;
      p.vz = Math.sin(a) * spd;
      p.life = 0;
      p.maxLife = kind === 'smoke' ? 1.1 + Math.random() * 0.45 : kind === 'dust' ? 0.55 + Math.random() * 0.3 : 0.25 + Math.random() * 0.25;
      p.gravity = kind === 'smoke' ? -2.4 : kind === 'dust' ? 2 : kind === 'fire' ? -3 : 16;
      p.scale0 = kind === 'smoke' ? 2.6 : kind === 'dust' ? 1.8 : kind === 'armour' ? 1.35 : 0.75;
      p.mesh.scale.setScalar(p.scale0);
      p.mesh.visible = true;
      spawned++;
    }
  }

  public spawnTracer(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    isEnemy = false
  ): void {
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.active) continue;
      t.active = true;
      t.life = isEnemy ? 0.11 : 0.065;
      t.line.material = isEnemy ? this.enemyTracerMat : this.playerTracerMat;
      t.pos[0] = ax; t.pos[1] = ay; t.pos[2] = az;
      t.pos[3] = bx; t.pos[4] = by; t.pos[5] = bz;
      t.line.geometry.attributes.position.needsUpdate = true;
      t.line.visible = true;
      return;
    }
  }

  public spawnExplosionVisual(x: number, y: number, z: number, radius: number): void {
    this.spawnBurst(x, y + 0.5, z, 24, 'fire', 12);
    this.spawnBurst(x, y + 0.5, z, 22, 'spark', 19);
    this.spawnBurst(x, y + 0.25, z, 20, 'dust', 9.0);
    this.spawnBurst(x, y + 0.7, z, 16, 'smoke', 5.2);
    this.spawnBurst(x, y + 0.45, z, 14, 'armour', 13);
    // Persistent multi-layered 3D ground blast crater (soot decal + rocky raised rim + rubble + glowing cooling embers)
    if (y < 4.0) {
      const scale = Math.min(2.8, Math.max(0.85, radius * 0.32));
      const cg = new THREE.Group();
      cg.position.set(x, 0.055, z);
      cg.rotation.y = Math.random() * Math.PI * 2;
      cg.scale.setScalar(scale);

      const decal = new THREE.Mesh(this.scorchGeo, this.scorchMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.y = 0.02;
      cg.add(decal);

      const rim = new THREE.Mesh(this.scorchRimGeo, this.scorchRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1.0 + Math.random() * 0.14, 1.0 + Math.random() * 0.14, 0.38);
      rim.position.y = 0.025;
      cg.add(rim);

      const emberMat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Mesh(this.scorchCoreGeo, emberMat);
      core.rotation.x = -Math.PI / 2;
      core.position.y = 0.035;
      cg.add(core);

      for (let c = 0; c < 7; c++) {
        const ang = (c / 7) * Math.PI * 2 + Math.random() * 0.6;
        const dist = 0.58 + Math.random() * 0.48;
        const chunk = new THREE.Mesh(this.scorchChunkGeo, this.scorchChunkMat);
        chunk.position.set(Math.cos(ang) * dist, 0.05, Math.sin(ang) * dist);
        chunk.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        const cs = 0.6 + Math.random() * 0.85;
        chunk.scale.set(cs * 1.2, cs * 0.62, cs);
        cg.add(chunk);
      }

      this.scene.add(cg);
      this.scorchDecals.push({ group: cg, emberMat, age: 0 });
      if (this.scorchDecals.length > 32) {
        const old = this.scorchDecals.shift()!;
        this.scene.remove(old.group);
        old.emberMat.dispose();
      }
    }
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.active) continue;
      r.active = true;
      r.life = 0;
      r.maxLife = 0.4;
      r.maxRadius = radius * 0.96;
      r.mesh.position.set(x, y + 0.4, z);
      r.mesh.scale.setScalar(0.4);
      r.mesh.visible = true;
      return;
    }
  }

  public spawnTelegraph(x: number, z: number, radius: number, duration: number, damage: number): void {
    const outerGeo = new THREE.RingGeometry(radius * 0.84, radius, 28);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xe52d3c,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(outerGeo, outerMat);
    mesh.position.set(x, 0.14, z);

    const innerGeo = new THREE.CircleGeometry(radius, 28);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xe52d3c,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.scale.setScalar(0.05);
    mesh.add(inner);
    this.scene.add(mesh);

    this.telegraphs.push({
      id: this.nextId++,
      x,
      z,
      radius,
      timer: duration,
      duration,
      damage,
      mesh,
      inner,
      active: true,
    });
  }

  public spawnProjectile(
    kind: Projectile['kind'],
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    blastRadius: number,
    life: number,
    targetEnemyId = -1
  ): Projectile {
    let mesh: THREE.Object3D;
    if (kind === 'grenade') {
      const gm = buildRealisticGrenadeMesh();
      gm.scale.setScalar(1.95); // crisp readable size in 3D arena
      mesh = gm;
    } else if (kind === 'rocket' || kind === 'enemy_rocket') {
      const rg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.65, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.4, metalness: 0.7 })
      );
      body.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.24, 8),
        new THREE.MeshBasicMaterial({ color: kind === 'rocket' ? 0x22d3ee : 0xe52d3c })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.44;
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: kind === 'rocket' ? 0x22d3ee : 0xff5a67 })
      );
      glow.position.z = -0.35;
      rg.add(body, tip, glow);
      mesh = rg;
    } else {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xff5a67 })
      );
    }
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    const p: Projectile = {
      id: this.nextId++,
      fromPlayer,
      kind,
      x, y, z, vx, vy, vz,
      life,
      damage,
      blastRadius,
      targetEnemyId,
      hp: kind === 'enemy_rocket' ? 18 : 1,
      mesh,
      active: true,
    };
    this.projectiles.push(p);
    return p;
  }

  public spawnSalvage(type: SalvageType, x: number, y: number, z: number, colorBlind: boolean): void {
    const g = new THREE.Group();
    const mat =
      type === 'health'
        ? colorBlind ? this.healthCbMat : this.healthMat
        : type === 'armour'
          ? this.armourDropMat
          : this.ammoDropMat;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.34), mat);
    g.add(base);
    if (type === 'health') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.36), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      g.add(bar);
    } else if (type === 'armour') {
      const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
      plate.position.y = 0.08;
      g.add(plate);
    }
    g.position.set(x, Math.max(0.35, y), z);
    this.scene.add(g);
    this.salvage.push({
      id: this.nextId++,
      type,
      x,
      y: Math.max(0.35, y),
      z,
      vy: 3.8,
      life: 18,
      mesh: g,
      active: true,
    });
  }

  public clearDynamic(): void {
    for (const t of this.telegraphs) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.inner.geometry.dispose();
    }
    this.telegraphs.length = 0;
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles.length = 0;
    for (const d of this.scorchDecals) {
      this.scene.remove(d.group);
      d.emberMat.dispose();
    }
    this.scorchDecals.length = 0;
    for (const d of this.bulletDecals) {
      d.visible = false;
    }
    this.bulletDecalCursor = 0;
    for (const s of this.salvage) {
      this.scene.remove(s.mesh);
    }
    this.salvage.length = 0;
  }

  public update(dt: number, elapsed: number): void {
    // Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const frac = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * frac);
    }

    // Tracers
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.line.visible = false;
      }
    }

    // Explosion spheres
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const f = r.life / r.maxLife;
      r.mesh.scale.setScalar(0.35 + f * r.maxRadius);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.6;
    }

    // Impact crater hot embers
    for (let i = 0; i < this.embers.length; i++) {
      const em = this.embers[i];
      if (!em.active) continue;
      em.life += dt;
      if (em.life >= em.maxLife) {
        em.active = false;
        em.mesh.visible = false;
        continue;
      }
      const f = 1 - em.life / em.maxLife;
      em.mesh.scale.setScalar(0.6 + (1 - f) * 0.8);
      (em.mesh.material as THREE.MeshBasicMaterial).opacity = f * 0.95;
    }

    // Cool down fresh ground explosion crater ember cores naturally
    for (let i = 0; i < this.scorchDecals.length; i++) {
      const d = this.scorchDecals[i];
      if (d.age < 9.5) {
        d.age += dt;
        const cool = Math.max(0, 1 - d.age / 9.5);
        d.emberMat.opacity = cool * (0.72 + Math.sin(elapsed * 8 + i * 2) * 0.14);
      }
    }

    // Salvage bob & spin
    for (let i = this.salvage.length - 1; i >= 0; i--) {
      const s = this.salvage[i];
      s.life -= dt;
      if (s.life <= 0 || !s.active) {
        this.scene.remove(s.mesh);
        this.salvage.splice(i, 1);
        continue;
      }
      s.vy -= 12 * dt;
      s.y = Math.max(0.45, s.y + s.vy * dt);
      if (s.y <= 0.45) s.vy = 0;
      s.mesh.position.set(s.x, s.y + Math.sin(elapsed * 4 + s.id) * 0.1, s.z);
      s.mesh.rotation.y += dt * 2.1;
    }
  }
}
