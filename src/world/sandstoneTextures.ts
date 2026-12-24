import * as THREE from 'three';

export interface SandstoneTextureSet {
  ashlarMap: THREE.CanvasTexture;
  ashlarNormal: THREE.CanvasTexture;
  ashlarRough: THREE.CanvasTexture;

  plasterMap: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  plasterRough: THREE.CanvasTexture;

  terracottaMap: THREE.CanvasTexture;
  terracottaNormal: THREE.CanvasTexture;

  arabesqueMap: THREE.CanvasTexture;
  arabesqueNormal: THREE.CanvasTexture;

  friezeMap: THREE.CanvasTexture;
  friezeNormal: THREE.CanvasTexture;

  flagstoneMap: THREE.CanvasTexture;
  flagstoneNormal: THREE.CanvasTexture;
  flagstoneRough: THREE.CanvasTexture;

  cobbleMap: THREE.CanvasTexture;
  cobbleNormal: THREE.CanvasTexture;
  cobbleRough: THREE.CanvasTexture;

  pineCrateMap: THREE.CanvasTexture;
  pineCrateNormal: THREE.CanvasTexture;
  pineCrateRough: THREE.CanvasTexture;

  oliveCrateMap: THREE.CanvasTexture;
  oliveCrateNormal: THREE.CanvasTexture;

  hazardOrangeMap: THREE.CanvasTexture;
  tubeWrapMap: THREE.CanvasTexture;
  tubeWrapNormal: THREE.CanvasTexture;

  strapMap: THREE.CanvasTexture;
  shutterMap: THREE.CanvasTexture;
  shutterNormal: THREE.CanvasTexture;

  woodDoorMap: THREE.CanvasTexture;
  woodDoorNormal: THREE.CanvasTexture;

  palmBarkMap: THREE.CanvasTexture;
  palmBarkNormal: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;

  barrelWoodMap: THREE.CanvasTexture;
  barrelWoodNormal: THREE.CanvasTexture;

  siteADecal: THREE.CanvasTexture;
  siteBDecal: THREE.CanvasTexture;
  wearDecalMap: THREE.CanvasTexture;
  metalRough: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  sandFloorMap: THREE.CanvasTexture;
  sandFloorNormal: THREE.CanvasTexture;

  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function heightToNormal(height: Float32Array, w: number, h: number, strength: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const sample = (x: number, y: number) => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return height[yy * w + xx];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const i = (y * w + x) * 4;
      d[i] = ((-dx * invLen) * 0.5 + 0.5) * 255;
      d[i + 1] = ((-dy * invLen) * 0.5 + 0.5) * 255;
      d[i + 2] = ((dz * invLen) * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function finalizeColor(
  c: HTMLCanvasElement,
  aniso: number,
  rx = 1,
  ry = 1,
  clamp = false
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  return t;
}

function finalizeData(c: HTMLCanvasElement, aniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  return t;
}

function addGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rand: () => number,
  count: number,
  alpha: number,
  height?: Float32Array,
  hAmp = 0.08
): void {
  for (let i = 0; i < count; i++) {
    const x = (rand() * w) | 0;
    const y = (rand() * h) | 0;
    const s = 1 + ((rand() * 3) | 0);
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? `rgba(255,244,220,${alpha})` : `rgba(88,66,42,${alpha * 1.15})`;
    ctx.fillRect(x, y, s, s);
    if (height) {
      height[y * w + x] += (bright ? 1 : -1) * hAmp * rand();
    }
  }
}

export function createSandstoneTextures(anisotropy = 4): SandstoneTextureSet {
  const tracked: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    tracked.push(t);
    return t;
  };
  const rand = mulberry32(42071);

  // 1. Ashlar Sun-Bleached Limestone Masonry Blocks (Image 2 hero wall!)
  const buildAshlar = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#9a8466';
    ctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#e8e8e8';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.15);

    const rows = 8;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const cols = 4;
      const bw = s / cols;
      const offset = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + offset;
        const gap = 3;
        const tone = (rand() - 0.5) * 28;
        const red = Math.round(212 + tone + (rand() - 0.5) * 8);
        const green = Math.round(182 + tone * 0.88 + (rand() - 0.5) * 8);
        const blue = Math.round(138 + tone * 0.72 + (rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${red},${green},${blue})`;
        ctx.fillRect(x + gap, y + gap, bw - gap * 2, rowH - gap * 2);

        // Chiseled upper highlight + lower shadow lip
        ctx.fillStyle = 'rgba(255,244,222,0.28)';
        ctx.fillRect(x + gap, y + gap, bw - gap * 2, 4);
        ctx.fillStyle = 'rgba(72,54,34,0.26)';
        ctx.fillRect(x + gap, y + rowH - gap - 4, bw - gap * 2, 4);

        // Subtle weathering mottling inside each stone block
        for (let m = 0; m < 10; m++) {
          const mx = x + gap + rand() * (bw - gap * 2 - 12);
          const my = y + gap + rand() * (rowH - gap * 2 - 8);
          const mw = 8 + rand() * 26;
          const mh = 4 + rand() * 14;
          ctx.fillStyle =
            rand() > 0.45 ? 'rgba(138,108,74,0.16)' : 'rgba(245,232,208,0.14)';
          ctx.fillRect(mx, my, mw, mh);
        }

        const rg = Math.round(195 + rand() * 48);
        rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
        rctx.fillRect(x + gap, y + gap, bw - gap * 2, rowH - gap * 2);

        const baseH = 0.72 + (rand() - 0.5) * 0.22;
        const x0 = Math.max(0, Math.floor(x + gap));
        const x1 = Math.min(s, Math.floor(x + bw - gap));
        const y0 = Math.max(0, Math.floor(y + gap));
        const y1 = Math.min(s, Math.floor(y + rowH - gap));
        for (let py = y0; py < y1; py++) {
          const ev = Math.min(py - y0, y1 - 1 - py);
          const bevelY = Math.min(1, ev / 4);
          for (let px = x0; px < x1; px++) {
            const eh = Math.min(px - x0, x1 - 1 - px);
            const bevel = Math.min(bevelY, Math.min(1, eh / 4));
            h[py * s + px] = baseH * (0.55 + 0.45 * bevel) + (rand() - 0.5) * 0.08;
          }
        }
      }
    }
    // Dusty sandy bottom streaks and mortar specks
    addGrain(ctx, s, s, rand, 6500, 0.14, h, 0.06);
    const normal = heightToNormal(h, s, s, 2.8);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy, 1, 1)),
      normal: reg(normal),
      rough: reg(finalizeData(rc, anisotropy, 1, 1)),
    };
  };

  // 2. Smooth Warm-Grey Plastered Desert Adobe / Stucco (Image 2 tower/scaffolding walls!)
  const buildPlaster = (rBase: number, gBase: number, bBase: number, seedShift: number) => {
    const s = 512;
    const pr = mulberry32(8812 + seedShift);
    const [c, ctx] = makeCanvas(s, s);
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
    ctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.5);

    // Broad cloudy trowel patches
    for (let i = 0; i < 90; i++) {
      const x = pr() * s;
      const y = pr() * s;
      const rad = 28 + pr() * 92;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
      const warm = pr() > 0.48;
      grad.addColorStop(
        0,
        warm ? 'rgba(246,232,208,0.16)' : 'rgba(92,78,62,0.18)'
      );
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle vertical rainwater stain streaks from roofline
    for (let i = 0; i < 36; i++) {
      const x = pr() * s;
      const w = 4 + pr() * 16;
      const len = 60 + pr() * 240;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, 'rgba(68,58,46,0.22)');
      g.addColorStop(1, 'rgba(68,58,46,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, len);
    }

    // Fine sand-dust gradient rising from lower wall edge
    const dustG = ctx.createLinearGradient(0, s * 0.6, 0, s);
    dustG.addColorStop(0, 'rgba(218,192,148,0)');
    dustG.addColorStop(1, 'rgba(218,192,148,0.34)');
    ctx.fillStyle = dustG;
    ctx.fillRect(0, s * 0.6, s, s * 0.4);

    // Hairline plaster cracks
    ctx.strokeStyle = 'rgba(72,60,48,0.32)';
    for (let i = 0; i < 8; i++) {
      let cx = pr() * s;
      let cy = pr() * s;
      ctx.lineWidth = 0.8 + pr() * 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 6; k++) {
        cx += (pr() - 0.5) * 32;
        cy += pr() * 24;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    addGrain(ctx, s, s, pr, 8500, 0.08, h, 0.08);
    const normal = heightToNormal(h, s, s, 1.5);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
      rough: reg(finalizeData(rc, anisotropy)),
    };
  };

  // 3. Intricate Moroccan Carved Stucco Arabesque Relief Panel (Image 2 hero right arch!)
  const buildArabesque = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#d3b896';
    ctx.fillRect(0, 0, s, s);
    h.fill(0.25);

    const drawTile = (ox: number, oy: number, sz: number) => {
      const cx = ox + sz * 0.5;
      const cy = oy + sz * 0.5;
      // Outer recessed diamond pocket
      ctx.strokeStyle = '#7c6248';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, oy + 6);
      ctx.lineTo(ox + sz - 6, cy);
      ctx.lineTo(cx, oy + sz - 6);
      ctx.lineTo(ox + 6, cy);
      ctx.closePath();
      ctx.stroke();

      // Raised cream carved lattice edges
      ctx.strokeStyle = '#f2e2c8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, oy + 12);
      ctx.lineTo(ox + sz - 12, cy);
      ctx.lineTo(cx, oy + sz - 12);
      ctx.lineTo(ox + 12, cy);
      ctx.closePath();
      ctx.stroke();

      // Interlaced 8-point Moroccan star rosette
      for (const rot of [0, Math.PI / 4]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = '#8b6f52';
        ctx.lineWidth = 5;
        ctx.strokeRect(-sz * 0.2, -sz * 0.2, sz * 0.4, sz * 0.4);
        ctx.strokeStyle = '#efe0c4';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(-sz * 0.18, -sz * 0.18, sz * 0.36, sz * 0.36);
        ctx.restore();
      }
      // Deep inner circular floral boss
      ctx.fillStyle = '#7c6144';
      ctx.beginPath();
      ctx.arc(cx, cy, sz * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ead6b7';
      ctx.beginPath();
      ctx.arc(cx, cy, sz * 0.055, 0, Math.PI * 2);
      ctx.fill();

      // Corner trefoils
      for (const [tx, ty] of [
        [ox + 10, oy + 10],
        [ox + sz - 10, oy + 10],
        [ox + 10, oy + sz - 10],
        [ox + sz - 10, oy + sz - 10],
      ]) {
        ctx.strokeStyle = '#8a6f52';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, ty, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const grid = 4;
    const cell = s / grid;
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        drawTile(gx * cell, gy * cell, cell);
      }
    }

    // Derive crisp relief normal from luminance of carved canvas!
    const px = ctx.getImageData(0, 0, s, s).data;
    for (let i = 0; i < s * s; i++) {
      h[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    }
    const normal = heightToNormal(h, s, s, 4.2);
    normal.anisotropy = anisotropy;
    addGrain(ctx, s, s, rand, 3200, 0.08);
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 4. Geometric Horizontal Carved Frieze Band (for towers & parapet cornices)
  const buildFrieze = () => {
    const w = 512;
    const hPx = 128;
    const [c, ctx] = makeCanvas(w, hPx);
    const h = new Float32Array(w * hPx);
    ctx.fillStyle = '#d8c2a0';
    ctx.fillRect(0, 0, w, hPx);
    ctx.fillStyle = '#7e6548';
    ctx.fillRect(0, 12, w, 10);
    ctx.fillRect(0, hPx - 22, w, 10);
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = '#6c5339';
      ctx.beginPath();
      ctx.moveTo(x + 16, 30);
      ctx.lineTo(x + 28, 64);
      ctx.lineTo(x + 16, 98);
      ctx.lineTo(x + 4, 64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#efe0c2';
      ctx.beginPath();
      ctx.moveTo(x + 16, 44);
      ctx.lineTo(x + 22, 64);
      ctx.lineTo(x + 16, 84);
      ctx.lineTo(x + 10, 64);
      ctx.closePath();
      ctx.fill();
    }
    const px = ctx.getImageData(0, 0, w, hPx).data;
    for (let i = 0; i < w * hPx; i++) {
      h[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    }
    const normal = heightToNormal(h, w, hPx, 3.6);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 5. Sun-Bleached Rectangular Limestone Courtyard Flagstones (Images 2, 3, 5!)
  const buildFlagstone = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#b99c72';
    ctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#e4e4e4';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.18);

    const grid = 4;
    const tile = s / grid;
    for (let r = 0; r < grid; r++) {
      for (let col = 0; col < grid; col++) {
        const x = col * tile;
        const y = r * tile;
        const g = 4;
        const v = (rand() - 0.5) * 18;
        ctx.fillStyle = `rgb(${Math.round(234 + v)},${Math.round(212 + v * 0.9)},${Math.round(170 + v * 0.72)})`;
        ctx.fillRect(x + g, y + g, tile - g * 2, tile - g * 2);

        // Beveled bright edge catching desert sun
        ctx.strokeStyle = 'rgba(255,248,232,0.34)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + g + 1, y + g + 1, tile - g * 2 - 2, tile - g * 2 - 2);

        // Blown dust pockets in corners
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle =
            rand() > 0.5 ? 'rgba(182,150,104,0.16)' : 'rgba(255,246,225,0.14)';
          ctx.beginPath();
          ctx.ellipse(
            x + g + rand() * (tile - g * 2),
            y + g + rand() * (tile - g * 2),
            10 + rand() * 24,
            6 + rand() * 14,
            rand() * Math.PI,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        const rg = Math.round(196 + rand() * 38);
        rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
        rctx.fillRect(x + g, y + g, tile - g * 2, tile - g * 2);

        const base = 0.78 + (rand() - 0.5) * 0.14;
        for (let py = y + g; py < y + tile - g; py++) {
          for (let px = x + g; px < x + tile - g; px++) {
            const ev = Math.min(py - (y + g), y + tile - g - 1 - py);
            const eh = Math.min(px - (x + g), x + tile - g - 1 - px);
            const bev = Math.min(1, Math.min(ev, eh) / 4);
            h[py * s + px] = base * (0.65 + 0.35 * bev) + (rand() - 0.5) * 0.04;
          }
        }
      }
    }
    addGrain(ctx, s, s, rand, 6800, 0.1, h, 0.05);
    const normal = heightToNormal(h, s, s, 2.2);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
      rough: reg(finalizeData(rc, anisotropy)),
    };
  };

  // 6. Worn Rounded Cobblestone Underpass Paving (Image 4!)
  const buildCobble = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#6f5841';
    ctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#efefef';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.12);

    const rows = 10;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 8;
      const cw = s / cols;
      const off = (r % 2) * cw * 0.5;
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + off + cw * 0.5 + (rand() - 0.5) * 5;
        const cy = r * rh + rh * 0.5 + (rand() - 0.5) * 3;
        const rx = cw * 0.42 - rand() * 3;
        const ry = rh * 0.4 - rand() * 2;
        const v = (rand() - 0.5) * 38;
        ctx.fillStyle = `rgb(${Math.round(166 + v)},${Math.round(138 + v * 0.85)},${Math.round(104 + v * 0.7)})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,210,0.22)';
        ctx.beginPath();
        ctx.ellipse(cx - 2, cy - 3, rx * 0.58, ry * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();

        const rg = Math.round(165 + rand() * 60);
        rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
        rctx.beginPath();
        rctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        rctx.fill();

        const y0 = Math.max(0, Math.floor(cy - ry));
        const y1 = Math.min(s - 1, Math.ceil(cy + ry));
        const x0 = Math.max(0, Math.floor(cx - rx));
        const x1 = Math.min(s - 1, Math.ceil(cx + rx));
        for (let py = y0; py <= y1; py++) {
          for (let px = x0; px <= x1; px++) {
            const dx = (px - cx) / rx;
            const dy = (py - cy) / ry;
            const d2 = dx * dx + dy * dy;
            if (d2 < 1) {
              h[py * s + px] = Math.max(h[py * s + px], 0.25 + Math.sqrt(1 - d2) * 0.72);
            }
          }
        }
      }
    }
    addGrain(ctx, s, s, rand, 4500, 0.12, h, 0.04);
    const normal = heightToNormal(h, s, s, 3.6);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
      rough: reg(finalizeData(rc, anisotropy)),
    };
  };

  // 7. Raw Pine Military Crate Wood (Image 2 hero strapped crates!)
  const buildPineCrate = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#c9a374';
    ctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#d6d6d6';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.55);

    const planks = 6;
    const ph = s / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const v = (rand() - 0.5) * 20;
      ctx.fillStyle = `rgb(${Math.round(202 + v)},${Math.round(162 + v * 0.85)},${Math.round(114 + v * 0.7)})`;
      ctx.fillRect(0, y + 2, s, ph - 4);
      // Wood grain horizontal streaks
      for (let g = 0; g < 18; g++) {
        const gy = y + 3 + rand() * (ph - 6);
        ctx.strokeStyle =
          rand() > 0.45 ? 'rgba(138,94,52,0.22)' : 'rgba(242,216,176,0.22)';
        ctx.lineWidth = 1 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        for (let gx = 64; gx <= s; gx += 64) {
          ctx.lineTo(gx, gy + (rand() - 0.5) * 3);
        }
        ctx.stroke();
      }
      // Realistic pine knot
      if (rand() > 0.35) {
        const kx = 40 + rand() * (s - 80);
        const ky = y + ph * (0.28 + rand() * 0.44);
        ctx.fillStyle = 'rgba(112,72,38,0.68)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, 9 + rand() * 7, 5 + rand() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Plank seam dark line
      ctx.fillStyle = '#5f4226';
      ctx.fillRect(0, y, s, 3);
      for (let px = 0; px < s; px++) {
        const yy = Math.floor(y);
        h[yy * s + px] = 0.08;
        if (yy + 1 < s) h[(yy + 1) * s + px] = 0.14;
      }
    }
    // Outer nailed corner wood patches (matches pale corner blocks in Image 2!)
    ctx.fillStyle = '#ddc4a0';
    for (const [cx, cy] of [
      [14, 14],
      [s - 56, 14],
      [14, s - 56],
      [s - 56, s - 56],
    ]) {
      ctx.fillRect(cx, cy, 42, 42);
      ctx.fillStyle = '#5a4430';
      ctx.beginPath();
      ctx.arc(cx + 10, cy + 10, 3, 0, Math.PI * 2);
      ctx.arc(cx + 32, cy + 32, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ddc4a0';
    }
    addGrain(ctx, s, s, rand, 3200, 0.06, h, 0.05);
    const normal = heightToNormal(h, s, s, 2.2);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
      rough: reg(finalizeData(rc, anisotropy)),
    };
  };

  // 8. Olive-Green Military Ammo Crate (Image 4 bomb platform crates!)
  const buildOliveCrate = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#5c6a4d';
    ctx.fillRect(0, 0, s, s);
    h.fill(0.5);

    const planks = 5;
    const ph = s / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const v = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgb(${Math.round(92 + v)},${Math.round(108 + v)},${Math.round(76 + v)})`;
      ctx.fillRect(0, y + 3, s, ph - 6);
      ctx.fillStyle = '#333b2c';
      ctx.fillRect(0, y, s, 4);
      for (let g = 0; g < 12; g++) {
        ctx.fillStyle =
          rand() > 0.5 ? 'rgba(130,145,112,0.16)' : 'rgba(38,44,32,0.16)';
        ctx.fillRect(0, y + 4 + rand() * (ph - 8), s, 2);
      }
      for (let px = 0; px < s; px++) {
        h[Math.floor(y) * s + px] = 0.08;
      }
    }
    // Worn silver-sand scuffing + white military stencil
    ctx.fillStyle = 'rgba(225,218,195,0.72)';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('7.62 NATO', 46, 152);
    ctx.fillRect(46, 166, 210, 6);
    ctx.font = 'bold 26px monospace';
    ctx.fillText('LOT 04-88', 46, 206);
    // Steel edge band framing
    ctx.strokeStyle = '#3a4234';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, s - 22, s - 22);
    addGrain(ctx, s, s, rand, 3500, 0.1, h, 0.05);
    const normal = heightToNormal(h, s, s, 2.2);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 9. Orange & Dark-Slate Diagonal Hazard Trim Board (exact match to Image 2 crate tops!)
  const buildHazardOrange = () => {
    const [c, ctx] = makeCanvas(256, 48);
    ctx.fillStyle = '#cf5a1b';
    ctx.fillRect(0, 0, 256, 48);
    ctx.fillStyle = '#2d3238';
    for (let x = -48; x < 304; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 22, 0);
      ctx.lineTo(x + 4, 48);
      ctx.lineTo(x - 18, 48);
      ctx.closePath();
      ctx.fill();
    }
    return reg(finalizeColor(c, anisotropy, 2, 1));
  };

  // 10. Stacked Beige Artillery Tube Wrap (Image 2 left rack!)
  const buildTubeWrap = () => {
    const s = 256;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#c8b494');
    g.addColorStop(0.5, '#e2d2b4');
    g.addColorStop(1, '#baa27f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    h.fill(0.5);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = 'rgba(110,92,68,0.35)';
      ctx.fillRect(0, y, s, 3);
      for (let x = 0; x < s; x++) h[y * s + x] = 0.2;
    }
    addGrain(ctx, s, s, rand, 1800, 0.08, h, 0.04);
    const normal = heightToNormal(h, s, s, 1.8);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 11. Dark Olive-Charcoal Canvas Ratchet Strap
  const buildStrap = () => {
    const [c, ctx] = makeCanvas(64, 256);
    ctx.fillStyle = '#333633';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = 'rgba(72,78,72,0.45)';
    for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 64, 2);
    ctx.fillStyle = '#1f2220';
    ctx.fillRect(0, 0, 5, 256);
    ctx.fillRect(59, 0, 5, 256);
    return reg(finalizeColor(c, anisotropy));
  };

  // 12. Louvered Slate-Grey Wooden Window Shutter (Image 2!)
  const buildShutter = () => {
    const w = 128;
    const hPx = 256;
    const [c, ctx] = makeCanvas(w, hPx);
    const h = new Float32Array(w * hPx);
    ctx.fillStyle = '#484d52';
    ctx.fillRect(0, 0, w, hPx);
    h.fill(0.7);
    ctx.fillStyle = '#2c3035';
    ctx.fillRect(14, 16, w - 28, hPx - 32);
    for (let y = 20; y < hPx - 20; y += 11) {
      ctx.fillStyle = '#5a6066';
      ctx.fillRect(16, y, w - 32, 6);
      ctx.fillStyle = '#1d2125';
      ctx.fillRect(16, y + 6, w - 32, 3);
      for (let x = 16; x < w - 16; x++) {
        for (let k = 0; k < 6; k++) h[(y + k) * w + x] = 0.65 - k * 0.08;
      }
    }
    ctx.strokeStyle = '#363b40';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, hPx - 10);
    const normal = heightToNormal(h, w, hPx, 2.8);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 13. Ornate Studded Wooden Arch Double Door
  const buildWoodDoor = () => {
    const w = 256;
    const hPx = 512;
    const [c, ctx] = makeCanvas(w, hPx);
    const h = new Float32Array(w * hPx);
    ctx.fillStyle = '#6c492e';
    ctx.fillRect(0, 0, w, hPx);
    h.fill(0.5);
    for (let x = 0; x < w; x += 28) {
      ctx.fillStyle = x % 56 === 0 ? '#785234' : '#634128';
      ctx.fillRect(x + 2, 0, 24, hPx);
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(x, 0, 3, hPx);
      for (let y = 0; y < hPx; y++) h[y * w + x] = 0.1;
    }
    // Center seam
    ctx.fillStyle = '#24140a';
    ctx.fillRect(w * 0.5 - 3, 0, 6, hPx);
    // Horizontal carved iron-studded cross rails
    for (const ry of [120, 260, 410]) {
      ctx.fillStyle = '#4c321e';
      ctx.fillRect(0, ry, w, 24);
      for (let x = 18; x < w; x += 32) {
        ctx.fillStyle = '#282522';
        ctx.beginPath();
        ctx.arc(x, ry + 12, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Brass door rings
    ctx.strokeStyle = '#c49d56';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w * 0.5 - 28, 300, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5 + 28, 300, 14, 0, Math.PI * 2);
    ctx.stroke();
    const normal = heightToNormal(h, w, hPx, 2.4);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 14. Date Palm Scaly Bark + Feathery Pinnate Frond Alpha Texture
  const buildPalmBark = () => {
    const s = 256;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#6f5138';
    ctx.fillRect(0, 0, s, s);
    h.fill(0.35);
    const rows = 10;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 16;
      for (let x = -16; x < s + 16; x += 32) {
        ctx.fillStyle = rand() > 0.4 ? '#856246' : '#63462f';
        ctx.beginPath();
        ctx.moveTo(x + off + 16, r * rh);
        ctx.lineTo(x + off + 30, r * rh + rh * 0.55);
        ctx.lineTo(x + off + 16, r * rh + rh);
        ctx.lineTo(x + off + 2, r * rh + rh * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3c2818';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    const px = ctx.getImageData(0, 0, s, s).data;
    for (let i = 0; i < s * s; i++) {
      h[i] = px[i * 4] / 255;
    }
    const normal = heightToNormal(h, s, s, 3.4);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy, 1, 3)),
      normal: reg(normal),
    };
  };

  const buildPalmFrond = () => {
    const w = 128;
    const hPx = 512;
    const [c, ctx] = makeCanvas(w, hPx);
    ctx.clearRect(0, 0, w, hPx);
    // Central woody rachis stem
    ctx.strokeStyle = '#5c7238';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, hPx);
    ctx.lineTo(w * 0.5, 16);
    ctx.stroke();

    // Crisp pinnate leaflets projecting left & right
    for (let y = 26; y < hPx - 36; y += 11) {
      const f = 1 - Math.abs(y / hPx - 0.46) * 1.9;
      const len = Math.max(12, Math.min(60, 62 * Math.max(0.2, f)));
      for (const side of [-1, 1]) {
        ctx.fillStyle = rand() > 0.42 ? '#3f6229' : '#4f7634';
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y);
        ctx.quadraticCurveTo(
          w * 0.5 + side * len * 0.55,
          y - 10,
          w * 0.5 + side * len,
          y - 26
        );
        ctx.quadraticCurveTo(
          w * 0.5 + side * len * 0.45,
          y - 2,
          w * 0.5,
          y + 7
        );
        ctx.closePath();
        ctx.fill();
      }
    }
    return reg(finalizeColor(c, anisotropy, 1, 1, true));
  };

  // 15. Weathered Wooden Merchant Barrel
  const buildBarrelWood = () => {
    const s = 256;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    for (let x = 0; x < s; x += 24) {
      const v = (rand() - 0.5) * 20;
      ctx.fillStyle = `rgb(${Math.round(138 + v)},${Math.round(98 + v * 0.8)},${Math.round(62 + v * 0.6)})`;
      ctx.fillRect(x + 1, 0, 22, s);
      ctx.fillStyle = '#47301b';
      ctx.fillRect(x, 0, 2, s);
    }
    addGrain(ctx, s, s, rand, 1500, 0.08, h, 0.05);
    const normal = heightToNormal(h, s, s, 2.0);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy)),
      normal: reg(normal),
    };
  };

  // 16. Hand-painted Crimson Spray "A" & "B" Bomb Site Decals (Image 5!)
  const buildSiteDecal = (letter: 'A' | 'B') => {
    const s = 256;
    const [c, ctx] = makeCanvas(s, s);
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.translate(s * 0.5, s * 0.5);
    ctx.rotate(-0.22);
    // Rough outer crimson spray circle
    ctx.strokeStyle = 'rgba(164,20,16,0.92)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 84, 0.12, 0.1, Math.PI * 2 - 0.08);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130,12,10,0.55)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.ellipse(3, 4, 98, 86, 0.12, 0.3, Math.PI * 1.6);
    ctx.stroke();
    // Bold brushed letter
    ctx.fillStyle = 'rgba(176,22,18,0.95)';
    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 0, 8);
    // Spray splatters
    for (let i = 0; i < 42; i++) {
      const a = rand() * Math.PI * 2;
      const r = 74 + rand() * 44;
      ctx.fillStyle = `rgba(155,18,14,${0.35 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return reg(finalizeColor(c, anisotropy, 1, 1, true));
  };

  // 17. Warm Outer Desert Sand Floor
  const buildSandFloor = () => {
    const s = 512;
    const [c, ctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    ctx.fillStyle = '#dec498';
    ctx.fillRect(0, 0, s, s);
    h.fill(0.5);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        h[y * s + x] = 0.5 + Math.sin(x * 0.045 + Math.sin(y * 0.025) * 2.2) * 0.22;
      }
    }
    addGrain(ctx, s, s, rand, 7200, 0.1, h, 0.06);
    const normal = heightToNormal(h, s, s, 1.5);
    normal.anisotropy = anisotropy;
    return {
      map: reg(finalizeColor(c, anisotropy, 18, 18)),
      normal: reg(normal),
    };
  };

  // 18. Ground Dirt, Sand-Drift & Wear Grime Decal (eliminates sterile flagstones)
  const buildWearDecal = () => {
    const s = 256;
    const [c, ctx] = makeCanvas(s, s);
    ctx.clearRect(0, 0, s, s);
    const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, 10, s * 0.5, s * 0.5, s * 0.48);
    grad.addColorStop(0, 'rgba(92,72,48,0.42)');
    grad.addColorStop(0.45, 'rgba(116,92,64,0.24)');
    grad.addColorStop(0.8, 'rgba(132,108,76,0.08)');
    grad.addColorStop(1, 'rgba(132,108,76,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      const x = s * 0.5 + (rand() - 0.5) * s * 0.72;
      const y = s * 0.5 + (rand() - 0.5) * s * 0.72;
      const r = 3 + rand() * 16;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(64,48,32,0.12)' : 'rgba(176,148,104,0.1)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return reg(finalizeColor(c, anisotropy, 1, 1, true));
  };

  // 19. Weathered Brushed Metal Roughness & Normal Map (no flat solid metal surfaces)
  const buildWeatheredMetal = () => {
    const s = 256;
    const [rc, rctx] = makeCanvas(s, s);
    const h = new Float32Array(s * s);
    rctx.fillStyle = '#888888';
    rctx.fillRect(0, 0, s, s);
    h.fill(0.5);
    for (let i = 0; i < 420; i++) {
      const y = (rand() * s) | 0;
      const len = 18 + rand() * 90;
      const x = (rand() * s) | 0;
      const shade = 95 + ((rand() * 115) | 0);
      rctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      rctx.fillRect(x, y, len, 1 + ((rand() * 2) | 0));
      for (let k = 0; k < len; k++) {
        h[y * s + ((x + k) % s)] += (rand() - 0.5) * 0.25;
      }
    }
    for (let i = 0; i < 180; i++) {
      const x = (rand() * s) | 0;
      const y = (rand() * s) | 0;
      const rad = 2 + rand() * 6;
      rctx.fillStyle = 'rgba(220,220,220,0.28)';
      rctx.beginPath();
      rctx.arc(x, y, rad, 0, Math.PI * 2);
      rctx.fill();
    }
    const normal = heightToNormal(h, s, s, 1.4);
    normal.anisotropy = anisotropy;
    return {
      rough: reg(finalizeData(rc, anisotropy, 2, 2)),
      normal: reg(normal),
    };
  };

  const ashlar = buildAshlar();
  const plaster = buildPlaster(208, 194, 170, 1);
  const terracotta = buildPlaster(158, 76, 66, 2);
  const arabesque = buildArabesque();
  const frieze = buildFrieze();
  const flagstone = buildFlagstone();
  const cobble = buildCobble();
  const pineCrate = buildPineCrate();
  const oliveCrate = buildOliveCrate();
  const hazardOrangeMap = buildHazardOrange();
  const tubeWrap = buildTubeWrap();
  const strapMap = buildStrap();
  const shutter = buildShutter();
  const woodDoor = buildWoodDoor();
  const palmBark = buildPalmBark();
  const palmFrondMap = buildPalmFrond();
  const barrelWood = buildBarrelWood();
  const siteADecal = buildSiteDecal('A');
  const siteBDecal = buildSiteDecal('B');
  const wearDecalMap = buildWearDecal();
  const metalWeathered = buildWeatheredMetal();
  const sandFloor = buildSandFloor();

  return {
    ashlarMap: ashlar.map,
    ashlarNormal: ashlar.normal,
    ashlarRough: ashlar.rough,
    plasterMap: plaster.map,
    plasterNormal: plaster.normal,
    plasterRough: plaster.rough,
    terracottaMap: terracotta.map,
    terracottaNormal: terracotta.normal,
    arabesqueMap: arabesque.map,
    arabesqueNormal: arabesque.normal,
    friezeMap: frieze.map,
    friezeNormal: frieze.normal,
    flagstoneMap: flagstone.map,
    flagstoneNormal: flagstone.normal,
    flagstoneRough: flagstone.rough,
    cobbleMap: cobble.map,
    cobbleNormal: cobble.normal,
    cobbleRough: cobble.rough,
    pineCrateMap: pineCrate.map,
    pineCrateNormal: pineCrate.normal,
    pineCrateRough: pineCrate.rough,
    oliveCrateMap: oliveCrate.map,
    oliveCrateNormal: oliveCrate.normal,
    hazardOrangeMap,
    tubeWrapMap: tubeWrap.map,
    tubeWrapNormal: tubeWrap.normal,
    strapMap,
    shutterMap: shutter.map,
    shutterNormal: shutter.normal,
    woodDoorMap: woodDoor.map,
    woodDoorNormal: woodDoor.normal,
    palmBarkMap: palmBark.map,
    palmBarkNormal: palmBark.normal,
    palmFrondMap,
    barrelWoodMap: barrelWood.map,
    barrelWoodNormal: barrelWood.normal,
    siteADecal,
    siteBDecal,
    wearDecalMap,
    metalRough: metalWeathered.rough,
    metalNormal: metalWeathered.normal,
    sandFloorMap: sandFloor.map,
    sandFloorNormal: sandFloor.normal,
    dispose: () => {
      for (const t of tracked) t.dispose();
    },
  };
}
