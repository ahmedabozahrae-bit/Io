import { PhysicsWorld } from '../core/physics';

export class NavGrid {
  public readonly cellSize = 1.0; // 1 m cells baked from colliders (fast flow field & A* on mobile; 120x90 grid)
  public readonly halfW: number = 60;
  public readonly halfD: number = 45;
  public readonly cols: number;
  public readonly rows: number;
  public blocked: Uint8Array;
  public flowDist: Int16Array;
  public flowX: Float32Array;
  public flowZ: Float32Array;
  private queue: Int32Array;

  constructor(physics: PhysicsWorld) {
    this.halfW = physics.halfW;
    this.halfD = physics.halfD;
    this.cols = Math.ceil((this.halfW * 2) / this.cellSize);
    this.rows = Math.ceil((this.halfD * 2) / this.cellSize);
    const total = this.cols * this.rows;
    this.blocked = new Uint8Array(total);
    this.flowDist = new Int16Array(total);
    this.flowX = new Float32Array(total);
    this.flowZ = new Float32Array(total);
    this.queue = new Int32Array(total);
    this.bake(physics);
  }

  public bake(physics: PhysicsWorld): void {
    this.blocked.fill(0);
    const pad = 0.55;
    for (let r = 0; r < this.rows; r++) {
      const wz = -this.halfD + (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const wx = -this.halfW + (c + 0.5) * this.cellSize;
        for (let i = 0; i < physics.colliders.length; i++) {
          const col = physics.colliders[i];
          if (col.maxY <= 0.65 || col.minY >= 1.8) continue;
          if (
            wx + pad > col.minX &&
            wx - pad < col.maxX &&
            wz + pad > col.minZ &&
            wz - pad < col.maxZ
          ) {
            this.blocked[r * this.cols + c] = 1;
            break;
          }
        }
      }
    }
  }

  private worldToCell(x: number, z: number): { c: number; r: number } {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x + this.halfW) / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z + this.halfD) / this.cellSize)));
    return { c, r };
  }

  public updateFlowField(targetX: number, targetZ: number): void {
    const total = this.cols * this.rows;
    this.flowDist.fill(-1);
    const start = this.worldToCell(targetX, targetZ);
    let sc = start.c;
    let sr = start.r;
    if (this.blocked[sr * this.cols + sc]) {
      // Find nearest unblocked cell
      let found = false;
      for (let rad = 1; rad <= 5 && !found; rad++) {
        for (let dr = -rad; dr <= rad && !found; dr++) {
          for (let dc = -rad; dc <= rad && !found; dc++) {
            const nc = sc + dc;
            const nr = sr + dr;
            if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
              if (!this.blocked[nr * this.cols + nc]) {
                sc = nc;
                sr = nr;
                found = true;
              }
            }
          }
        }
      }
    }

    const startIdx = sr * this.cols + sc;
    this.flowDist[startIdx] = 0;
    let head = 0;
    let tail = 0;
    this.queue[tail++] = startIdx;

    while (head < tail) {
      const idx = this.queue[head++];
      const d = this.flowDist[idx];
      const r = (idx / this.cols) | 0;
      const c = idx - r * this.cols;

      // 4-connected BFS
      if (c > 0) {
        const n = idx - 1;
        if (!this.blocked[n] && this.flowDist[n] === -1) {
          this.flowDist[n] = d + 1;
          this.queue[tail++] = n;
        }
      }
      if (c + 1 < this.cols) {
        const n = idx + 1;
        if (!this.blocked[n] && this.flowDist[n] === -1) {
          this.flowDist[n] = d + 1;
          this.queue[tail++] = n;
        }
      }
      if (r > 0) {
        const n = idx - this.cols;
        if (!this.blocked[n] && this.flowDist[n] === -1) {
          this.flowDist[n] = d + 1;
          this.queue[tail++] = n;
        }
      }
      if (r + 1 < this.rows) {
        const n = idx + this.cols;
        if (!this.blocked[n] && this.flowDist[n] === -1) {
          this.flowDist[n] = d + 1;
          this.queue[tail++] = n;
        }
      }
    }

    // Compute normalized direction vectors
    for (let i = 0; i < total; i++) {
      const d = this.flowDist[i];
      if (d <= 0) {
        this.flowX[i] = 0;
        this.flowZ[i] = 0;
        continue;
      }
      const r = (i / this.cols) | 0;
      const c = i - r * this.cols;
      let bestD = d;
      let bx = 0;
      let bz = 0;
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= this.rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const nc = c + dc;
          if (nc < 0 || nc >= this.cols) continue;
          const nd = this.flowDist[nr * this.cols + nc];
          if (nd >= 0 && nd < bestD) {
            bestD = nd;
            bx = dc;
            bz = dr;
          }
        }
      }
      const len = Math.sqrt(bx * bx + bz * bz) || 1;
      this.flowX[i] = bx / len;
      this.flowZ[i] = bz / len;
    }
  }

  public sampleFlow(wx: number, wz: number): { x: number; z: number } {
    const { c, r } = this.worldToCell(wx, wz);
    const idx = r * this.cols + c;
    return { x: this.flowX[idx], z: this.flowZ[idx] };
  }

  public isBlocked(wx: number, wz: number): boolean {
    const { c, r } = this.worldToCell(wx, wz);
    return this.blocked[r * this.cols + c] === 1;
  }
}
