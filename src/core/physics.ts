export type SurfaceType = 'sand' | 'asphalt' | 'concrete' | 'metal';

export interface AabbCollider {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  surface: SurfaceType;
  blocksLos: boolean;
  active?: boolean;
}

export interface RayHitResult {
  hit: boolean;
  dist: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  surface: SurfaceType;
}

export class PhysicsWorld {
  public colliders: AabbCollider[] = [];
  public halfW = 60; // playable X in [-60, 60] (120 m)
  public halfD = 45; // playable Z in [-45, 45] (90 m)

  public clear(): void {
    this.colliders.length = 0;
  }

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    surface: SurfaceType = 'concrete',
    blocksLos = true
  ): AabbCollider {
    const col: AabbCollider = {
      minX: cx - sx * 0.5,
      minY: cy - sy * 0.5,
      minZ: cz - sz * 0.5,
      maxX: cx + sx * 0.5,
      maxY: cy + sy * 0.5,
      maxZ: cz + sz * 0.5,
      surface,
      blocksLos,
      active: true,
    };
    this.colliders.push(col);
    return col;
  }

  public getGroundHeight(x: number, z: number, radius: number, currentY: number, maxStep = 0.4): number {
    let best = 0;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.active === false) continue;
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        if (c.maxY <= currentY + maxStep && c.maxY > best) {
          best = c.maxY;
        }
      }
    }
    return best;
  }

  public resolveHorizontal(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    stepHeight = 0.36
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    // Clamp inside airbase perimeter berms
    const limX = this.halfW - radius;
    const limZ = this.halfD - radius;
    if (rx < -limX) rx = -limX;
    else if (rx > limX) rx = limX;
    if (rz < -limZ) rz = -limZ;
    else if (rz > limZ) rz = limZ;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (c.active === false) continue;
        // Ignore if player can step onto it or is strictly above/below it
        if (c.maxY <= y + stepHeight) continue;
        if (c.minY >= y + height) continue;

        const closestX = rx < c.minX ? c.minX : rx > c.maxX ? c.maxX : rx;
        const closestZ = rz < c.minZ ? c.minZ : rz > c.maxZ ? c.maxZ : rz;
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Inside box — push out nearest face
            const penL = Math.abs(rx - c.minX);
            const penR = Math.abs(c.maxX - rx);
            const penB = Math.abs(rz - c.minZ);
            const penF = Math.abs(c.maxZ - rz);
            const m = Math.min(penL, penR, penB, penF);
            if (m === penL) rx = c.minX - radius;
            else if (m === penR) rx = c.maxX + radius;
            else if (m === penB) rz = c.minZ - radius;
            else rz = c.maxZ + radius;
          }
        }
      }
    }
    return { x: rx, z: rz };
  }

  public hasCeilingAbove(x: number, y: number, z: number, radius: number, standHeight: number): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.active === false) continue;
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ &&
        c.minY > y + 0.5 &&
        c.minY < y + standHeight
      ) {
        return true;
      }
    }
    return false;
  }

  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    out: RayHitResult,
    losOnly = false
  ): boolean {
    let bestT = maxDist;
    let hitAny = false;
    let hnx = 0;
    let hny = 1;
    let hnz = 0;
    let hSurface: SurfaceType = 'sand';

    // Ground plane y = 0
    if (dy < -0.00001 && oy > 0) {
      const gt = -oy / dy;
      if (gt > 0 && gt < bestT) {
        bestT = gt;
        hitAny = true;
        hnx = 0;
        hny = 1;
        hnz = 0;
        hSurface = 'asphalt';
      }
    }

    const invX = dx !== 0 ? 1 / dx : 1e30;
    const invY = dy !== 0 ? 1 / dy : 1e30;
    const invZ = dz !== 0 ? 1 / dz : 1e30;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.active === false) continue;
      if (losOnly && !c.blocksLos) continue;

      const t1 = (c.minX - ox) * invX;
      const t2 = (c.maxX - ox) * invX;
      const t3 = (c.minY - oy) * invY;
      const t4 = (c.maxY - oy) * invY;
      const t5 = (c.minZ - oz) * invZ;
      const t6 = (c.maxZ - oz) * invZ;

      const tminX = t1 < t2 ? t1 : t2;
      const tmaxX = t1 > t2 ? t1 : t2;
      const tminY = t3 < t4 ? t3 : t4;
      const tmaxY = t3 > t4 ? t3 : t4;
      const tminZ = t5 < t6 ? t5 : t6;
      const tmaxZ = t5 > t6 ? t5 : t6;

      let tmin = tminX > tminY ? tminX : tminY;
      if (tminZ > tmin) tmin = tminZ;

      let tmax = tmaxX < tmaxY ? tmaxX : tmaxY;
      if (tmaxZ < tmax) tmax = tmaxZ;

      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < bestT) {
        bestT = tmin;
        hitAny = true;
        hSurface = c.surface;
        if (tmin === tminX) {
          hnx = dx > 0 ? -1 : 1;
          hny = 0;
          hnz = 0;
        } else if (tmin === tminY) {
          hnx = 0;
          hny = dy > 0 ? -1 : 1;
          hnz = 0;
        } else {
          hnx = 0;
          hny = 0;
          hnz = dz > 0 ? -1 : 1;
        }
      }
    }

    out.hit = hitAny;
    out.dist = bestT;
    out.x = ox + dx * bestT;
    out.y = oy + dy * bestT;
    out.z = oz + dz * bestT;
    out.nx = hnx;
    out.ny = hny;
    out.nz = hnz;
    out.surface = hSurface;
    return hitAny;
  }

  public hasLineOfSight(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    scratch: RayHitResult
  ): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.05) return true;
    const inv = 1 / dist;
    const blocked = this.raycast(ax, ay, az, dx * inv, dy * inv, dz * inv, dist - 0.1, scratch, true);
    return !blocked;
  }
}

export function raySphereIntersect(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  maxDist: number
): number {
  const lx = cx - ox;
  const ly = cy - oy;
  const lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = radius * radius;
  if (d2 > r2) return -1;
  const thc = Math.sqrt(r2 - d2);
  let t = tca - thc;
  if (t < 0) t = tca + thc;
  if (t < 0 || t > maxDist) return -1;
  return t;
}
