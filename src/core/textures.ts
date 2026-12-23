import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTextureSet {
  sandMap: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  sandRough: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRough: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  corrugatedNormal: THREE.CanvasTexture;
  corrugatedRough: THREE.CanvasTexture;
  metalPanelMap: THREE.CanvasTexture;
  metalPanelNormal: THREE.CanvasTexture;
  metalPanelRough: THREE.CanvasTexture;
  sandbagMap: THREE.CanvasTexture;
  sandbagNormal: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  crateNormal: THREE.CanvasTexture;
  crateRough: THREE.CanvasTexture;
  runwayDecalMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  mesaMap: THREE.CanvasTexture;
  mesaNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 512): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Fast Sobel height-to-tangent-space normal map generator.
 * Produces crisp physical surface relief from any grayscale height canvas.
 */
function buildNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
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
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

export function createProceduralTextures(maxAniso: number, size = 512): ProceduralTextureSet {
  const aniso = Math.min(16, Math.max(1, maxAniso));
  const detailScale = Math.max(1, size / 512);
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Desert Sand / Hardpan (layered dune ripples, pebbles, quartz sparkles, dry cracks)
  const sandC = makeCanvas(size);
  const sandB = makeCanvas(size);
  const sandR = makeCanvas(size);
  {
    const r = seededRand(101);
    const { ctx } = sandC;
    const { ctx: bctx } = sandB;
    const { ctx: rctx } = sandR;
    ctx.fillStyle = '#bc9f7a';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#eaeaea';
    rctx.fillRect(0, 0, size, size);

    // Broad warm dusty ochre & compacted sandstone tonal patches
    for (let i = 0; i < 64; i++) {
      const x = r() * size;
      const y = r() * size;
      const rad = (28 + r() * 82) * detailScale;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      if (r() > 0.45) {
        g.addColorStop(0, 'rgba(138, 108, 76, 0.2)');
        g.addColorStop(1, 'rgba(138, 108, 76, 0)');
      } else {
        g.addColorStop(0, 'rgba(222, 198, 162, 0.2)');
        g.addColorStop(1, 'rgba(222, 198, 162, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Subtle wind-carved sand ripples (photorealistic muted relief)
    const step = Math.max(3, Math.round(4 * detailScale));
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step * 2) {
        const wave = Math.sin((y / size) * Math.PI * 22 + Math.sin((x / size) * Math.PI * 4) * 1.15);
        const shade = wave * 12;
        ctx.fillStyle = `rgba(${188 + shade}, ${159 + shade}, ${122 + shade}, 0.16)`;
        ctx.fillRect(x, y, step * 2 + 1, step);
        const bVal = Math.max(0, Math.min(255, Math.round(128 + wave * 34)));
        bctx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.34)`;
        bctx.fillRect(x, y, step * 2 + 1, step);
      }
    }

    // Subtle dry alkali hairline cracks
    ctx.strokeStyle = 'rgba(92, 70, 48, 0.22)';
    bctx.strokeStyle = 'rgba(42, 42, 42, 0.45)';
    ctx.lineWidth = 1.1 * detailScale;
    bctx.lineWidth = 1.6 * detailScale;
    for (let i = 0; i < 12; i++) {
      let cx = r() * size;
      let cy = r() * size;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (r() - 0.5) * 38 * detailScale;
        cy += (r() - 0.5) * 38 * detailScale;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    // Dense grit, pebbles & subtle quartz glint specks
    const gritCount = Math.round(6800 * detailScale);
    for (let i = 0; i < gritCount; i++) {
      const x = r() * size;
      const y = r() * size;
      const sz = (1 + r() * 2.5) * detailScale;
      const roll = r();
      if (roll < 0.04) {
        // Quartz micro-sparkle (slightly lower roughness)
        ctx.fillStyle = 'rgba(248, 232, 200, 0.28)';
        rctx.fillStyle = 'rgba(130, 130, 130, 0.55)';
        rctx.fillRect(x, y, sz, sz);
      } else if (roll < 0.52) {
        ctx.fillStyle = 'rgba(94, 72, 48, 0.22)';
        bctx.fillStyle = 'rgba(65, 65, 65, 0.28)';
        bctx.fillRect(x, y, sz, sz);
      } else {
        ctx.fillStyle = 'rgba(226, 202, 166, 0.2)';
        bctx.fillStyle = 'rgba(212, 212, 212, 0.26)';
        bctx.fillRect(x, y, sz, sz);
      }
      ctx.fillRect(x, y, sz, sz);
    }
  }
  const sandMap = track(finalizeTexture(sandC.canvas, true, 26, 26, aniso));
  const sandBump = track(finalizeTexture(sandB.canvas, false, 26, 26, aniso));
  const sandNormal = track(finalizeTexture(buildNormalCanvas(sandB.canvas, 2.2), false, 26, 26, aniso));
  const sandRough = track(finalizeTexture(sandR.canvas, false, 26, 26, aniso));

  // 2. Weathered Asphalt (crushed basalt aggregate, tar snake cracks, oil patches, sand drifts)
  const aspC = makeCanvas(size);
  const aspB = makeCanvas(size);
  const aspR = makeCanvas(size);
  {
    const r = seededRand(202);
    const { ctx } = aspC;
    const { ctx: bctx } = aspB;
    const { ctx: rctx } = aspR;
    // Sun-bleached warm dusty desert tarmac blending naturally with sandstone dust
    ctx.fillStyle = '#73685b';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#d8d8d8';
    rctx.fillRect(0, 0, size, size);

    // Aggregate mineral speckle field (warm sandstone & dark basalt grain)
    const aggCount = Math.round(11000 * detailScale);
    for (let i = 0; i < aggCount; i++) {
      const x = r() * size;
      const y = r() * size;
      const sz = (1 + r() * 2.1) * detailScale;
      const v = 78 + Math.floor(r() * 58);
      ctx.fillStyle = `rgba(${v + 12},${v + 3},${v - 8},0.34)`;
      ctx.fillRect(x, y, sz, sz);
      const bv = 70 + Math.floor(r() * 116);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.42)`;
      bctx.fillRect(x, y, sz, sz);
      const rv = 168 + Math.floor(r() * 80);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
      rctx.fillRect(x, y, sz, sz);
    }

    // Weathered dark patches & faint tire-polished sheen
    for (let i = 0; i < 20; i++) {
      const x = r() * size;
      const y = r() * size;
      const rx = (22 + r() * 68) * detailScale;
      const ry = (12 + r() * 34) * detailScale;
      ctx.fillStyle = 'rgba(32, 27, 22, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      rctx.fillStyle = 'rgba(105, 105, 105, 0.42)';
      rctx.beginPath();
      rctx.ellipse(x, y, rx * 0.85, ry * 0.85, r() * Math.PI, 0, Math.PI * 2);
      rctx.fill();
    }

    // Heavy wind-blown warm sandstone dust drift veils
    for (let i = 0; i < 48; i++) {
      const x = r() * size;
      const y = r() * size;
      const w = (55 + r() * 160) * detailScale;
      const h = (14 + r() * 44) * detailScale;
      ctx.fillStyle = 'rgba(196,166,126,0.11)';
      ctx.fillRect(x, y, w, h);
    }

    // Tar-sealed cracks (slightly glossy ridges)
    for (let i = 0; i < 11; i++) {
      let cx = r() * size;
      let cy = r() * size;
      ctx.strokeStyle = 'rgba(16,18,21,0.68)';
      ctx.lineWidth = (1.4 + r() * 1.4) * detailScale;
      bctx.strokeStyle = 'rgba(24,24,24,0.8)';
      bctx.lineWidth = 2.0 * detailScale;
      rctx.strokeStyle = 'rgba(80,80,80,0.65)';
      rctx.lineWidth = 3.2 * detailScale;
      ctx.beginPath();
      bctx.beginPath();
      rctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      rctx.moveTo(cx, cy);
      for (let s = 0; s < 7; s++) {
        cx += (r() - 0.5) * 48 * detailScale;
        cy += (r() - 0.5) * 48 * detailScale;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
        rctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
      rctx.stroke();
    }
  }
  const asphaltMap = track(finalizeTexture(aspC.canvas, true, 12, 4, aniso));
  const asphaltBump = track(finalizeTexture(aspB.canvas, false, 12, 4, aniso));
  const asphaltNormal = track(finalizeTexture(buildNormalCanvas(aspB.canvas, 3.0), false, 12, 4, aniso));
  const asphaltRough = track(finalizeTexture(aspR.canvas, false, 12, 4, aniso));

  // 3. Weathered Concrete Panels (beveled joints, tie holes, rebar rust bleeds, pitting, dust)
  const concC = makeCanvas(size);
  const concB = makeCanvas(size);
  const concR = makeCanvas(size);
  {
    const r = seededRand(303);
    const { ctx } = concC;
    const { ctx: bctx } = concB;
    const { ctx: rctx } = concR;
    // Photorealistic sun-baked desert sandstone ashlar masonry & aged lime plaster
    ctx.fillStyle = '#c8af8d';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#8e8e8e';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#dadada';
    rctx.fillRect(0, 0, size, size);

    // Broad stucco/plaster mottled tonal variation
    for (let i = 0; i < 72; i++) {
      const x = r() * size;
      const y = r() * size;
      const rad = (24 + r() * 72) * detailScale;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      if (r() > 0.48) {
        g.addColorStop(0, 'rgba(232, 212, 182, 0.2)');
        g.addColorStop(1, 'rgba(232, 212, 182, 0)');
      } else {
        g.addColorStop(0, 'rgba(138, 112, 82, 0.18)');
        g.addColorStop(1, 'rgba(138, 112, 82, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Staggered weathered sandstone ashlar stone courses with recessed mortar joints
    const rows = 8;
    const rowH = size / rows;
    for (let ry = 0; ry < rows; ry++) {
      const y = ry * rowH;
      const cols = 4;
      const colW = size / cols;
      const xOff = (ry % 2) * (colW * 0.5);
      for (let rx = -1; rx <= cols; rx++) {
        const x = rx * colW + xOff;
        const delta = Math.floor((r() - 0.5) * 28);
        const warm = Math.floor((r() - 0.5) * 14);
        ctx.fillStyle = `rgba(${198 + delta + warm},${174 + delta},${140 + delta - Math.floor(warm * 0.4)},0.48)`;
        ctx.fillRect(x + 2 * detailScale, y + 2 * detailScale, colW - 4 * detailScale, rowH - 4 * detailScale);
        const bv = 122 + Math.floor((r() - 0.5) * 44);
        bctx.fillStyle = `rgba(${bv},${bv},${bv},0.48)`;
        bctx.fillRect(x + 2 * detailScale, y + 2 * detailScale, colW - 4 * detailScale, rowH - 4 * detailScale);

        // Soft upper bevel highlight catching desert sunlight
        ctx.fillStyle = 'rgba(244,228,200,0.22)';
        ctx.fillRect(x + 2 * detailScale, y + 2 * detailScale, colW - 4 * detailScale, 2.2 * detailScale);

        // Recessed dark dusty mortar joint
        ctx.strokeStyle = 'rgba(84,66,46,0.52)';
        ctx.lineWidth = 2.6 * detailScale;
        ctx.strokeRect(x, y, colW, rowH);
        bctx.strokeStyle = '#262626';
        bctx.lineWidth = 3.8 * detailScale;
        bctx.strokeRect(x, y, colW, rowH);
        rctx.strokeStyle = '#f2f2f2';
        rctx.lineWidth = 3.5 * detailScale;
        rctx.strokeRect(x, y, colW, rowH);
      }
    }

    // Fine sand/limestone surface pitting, pores & chipped grain
    const pitCount = Math.round(7600 * detailScale);
    for (let i = 0; i < pitCount; i++) {
      const x = r() * size;
      const y = r() * size;
      const v = 98 + Math.floor(r() * 88);
      const sz = (1.2 + r() * 2.8) * detailScale;
      ctx.fillStyle = `rgba(${v + 12},${v - 2},${v - 18},0.18)`;
      ctx.fillRect(x, y, sz, sz);
      const bv = 64 + Math.floor(r() * 124);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
      bctx.fillRect(x, y, sz * 0.9, sz * 0.9);
    }

    // Subtle vertical dust/rain streaks & lower-wall ambient occlusion grime
    for (let i = 0; i < 64; i++) {
      const sx = r() * size;
      const sw = (2 + r() * 9) * detailScale;
      const sh = (40 + r() * 180) * detailScale;
      const sy = r() * (size - sh * 0.5);
      const sg = ctx.createLinearGradient(0, sy, 0, sy + sh);
      sg.addColorStop(0, 'rgba(92, 72, 50, 0.16)');
      sg.addColorStop(1, 'rgba(92, 72, 50, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, sy, sw, sh);
    }

    // Hairline plaster cracks
    ctx.strokeStyle = 'rgba(66,52,36,0.38)';
    bctx.strokeStyle = 'rgba(32,32,32,0.58)';
    ctx.lineWidth = 1.1 * detailScale;
    bctx.lineWidth = 1.6 * detailScale;
    for (let i = 0; i < 10; i++) {
      let cx = r() * size;
      let cy = r() * size;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (r() - 0.5) * 32 * detailScale;
        cy += (r() - 0.5) * 32 * detailScale;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    // Ground-contact warm dust & ambient darkening gradient
    const dust = ctx.createLinearGradient(0, size * 0.65, 0, size);
    dust.addColorStop(0, 'rgba(130,104,74,0)');
    dust.addColorStop(1, 'rgba(98,76,52,0.34)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, 0, size, size);
  }
  const concreteMap = track(finalizeTexture(concC.canvas, true, 2, 2, aniso));
  const concreteBump = track(finalizeTexture(concB.canvas, false, 2, 2, aniso));
  const concreteNormal = track(finalizeTexture(buildNormalCanvas(concB.canvas, 2.8), false, 2, 2, aniso));
  const concreteRough = track(finalizeTexture(concR.canvas, false, 2, 2, aniso));

  // 4. Corrugated Painted Metal (Hangars — ribs, fastener screws, lap seam, rust streaks, grime)
  const corC = makeCanvas(size);
  const corB = makeCanvas(size);
  const corR = makeCanvas(size);
  {
    const r = seededRand(404);
    const { ctx } = corC;
    const { ctx: bctx } = corB;
    const { ctx: rctx } = corR;
    const ribs = 24;
    const ribW = size / ribs;
    for (let i = 0; i < ribs; i++) {
      const grad = ctx.createLinearGradient(i * ribW, 0, (i + 1) * ribW, 0);
      grad.addColorStop(0, '#5e564a');
      grad.addColorStop(0.24, '#847866');
      grad.addColorStop(0.5, '#9f917c');
      grad.addColorStop(0.76, '#756a5a');
      grad.addColorStop(1, '#50483e');
      ctx.fillStyle = grad;
      ctx.fillRect(i * ribW, 0, ribW + 1, size);

      const bgrad = bctx.createLinearGradient(i * ribW, 0, (i + 1) * ribW, 0);
      bgrad.addColorStop(0, '#2e2e2e');
      bgrad.addColorStop(0.26, '#c8c8c8');
      bgrad.addColorStop(0.5, '#f2f2f2');
      bgrad.addColorStop(0.74, '#c8c8c8');
      bgrad.addColorStop(1, '#2e2e2e');
      bctx.fillStyle = bgrad;
      bctx.fillRect(i * ribW, 0, ribW + 1, size);

      const rgrad = rctx.createLinearGradient(i * ribW, 0, (i + 1) * ribW, 0);
      rgrad.addColorStop(0, '#b8b8b8');
      rgrad.addColorStop(0.5, '#7c7c7c');
      rgrad.addColorStop(1, '#b8b8b8');
      rctx.fillStyle = rgrad;
      rctx.fillRect(i * ribW, 0, ribW + 1, size);
    }

    // Horizontal sheet overlap seams + fastener screw heads
    for (const seamY of [size * 0.25, size * 0.5, size * 0.75]) {
      ctx.fillStyle = 'rgba(22,26,30,0.58)';
      ctx.fillRect(0, seamY - 2 * detailScale, size, 3.5 * detailScale);
      bctx.fillStyle = '#222222';
      bctx.fillRect(0, seamY - 2 * detailScale, size, 4 * detailScale);
      for (let i = 0; i < ribs; i++) {
        const sx = i * ribW + ribW * 0.5;
        ctx.fillStyle = 'rgba(218,225,232,0.55)';
        ctx.beginPath();
        ctx.arc(sx, seamY + 5 * detailScale, 1.8 * detailScale, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#ffffff';
        bctx.beginPath();
        bctx.arc(sx, seamY + 5 * detailScale, 2.1 * detailScale, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // Rust streaks & desert dust vertical grime
    for (let i = 0; i < 820; i++) {
      const rx = r() * size;
      const ry = r() * size;
      const rw = (2 + r() * 7) * detailScale;
      const rh = (14 + r() * 58) * detailScale;
      const isRust = r() > 0.52;
      ctx.fillStyle = isRust ? 'rgba(128,72,38,0.11)' : 'rgba(24,27,31,0.1)';
      ctx.fillRect(rx, ry, rw, rh);
      if (isRust) {
        rctx.fillStyle = 'rgba(225,225,225,0.28)';
        rctx.fillRect(rx, ry, rw, rh);
      }
    }
  }
  const corrugatedMap = track(finalizeTexture(corC.canvas, true, 3, 2, aniso));
  const corrugatedBump = track(finalizeTexture(corB.canvas, false, 3, 2, aniso));
  const corrugatedNormal = track(finalizeTexture(buildNormalCanvas(corB.canvas, 3.6), false, 3, 2, aniso));
  const corrugatedRough = track(finalizeTexture(corR.canvas, false, 3, 2, aniso));

  // 5. Brushed / Riveted Military Metal Panel (with normal + roughness maps)
  const metC = makeCanvas(size);
  const metB = makeCanvas(size);
  const metR = makeCanvas(size);
  {
    const { ctx } = metC;
    const { ctx: bctx } = metB;
    const { ctx: rctx } = metR;
    const r = seededRand(505);
    ctx.fillStyle = '#5c646c';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#6c6c6c';
    rctx.fillRect(0, 0, size, size);

    // Recessed armor panel border + mid seam
    const pad = 10 * detailScale;
    ctx.strokeStyle = 'rgba(18,22,26,0.58)';
    ctx.lineWidth = 4 * detailScale;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    bctx.strokeStyle = '#1f1f1f';
    bctx.lineWidth = 6 * detailScale;
    bctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, size * 0.5);
    bctx.lineTo(size, size * 0.5);
    bctx.moveTo(size * 0.5, 0);
    bctx.lineTo(size * 0.5, size);
    bctx.stroke();

    // Raised dome rivets with bevel halos
    const rStep = size / 11;
    for (let i = rStep * 0.8; i < size - rStep * 0.5; i += rStep) {
      const pts: [number, number][] = [
        [i, 24 * detailScale],
        [i, size - 24 * detailScale],
        [24 * detailScale, i],
        [size - 24 * detailScale, i],
        [i, size * 0.5 - 12 * detailScale],
        [i, size * 0.5 + 12 * detailScale],
      ];
      for (const [rx, ry] of pts) {
        ctx.fillStyle = 'rgba(18,20,24,0.55)';
        ctx.beginPath();
        ctx.arc(rx, ry, 4.4 * detailScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(218,226,236,0.55)';
        ctx.beginPath();
        ctx.arc(rx - 0.8 * detailScale, ry - 0.8 * detailScale, 3.0 * detailScale, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#f0f0f0';
        bctx.beginPath();
        bctx.arc(rx, ry, 3.8 * detailScale, 0, Math.PI * 2);
        bctx.fill();
        rctx.fillStyle = '#3a3a3a';
        rctx.beginPath();
        rctx.arc(rx, ry, 3.6 * detailScale, 0, Math.PI * 2);
        rctx.fill();
      }
    }

    // Brushed grain & chipped paint micro-scratches
    for (let i = 0; i < Math.round(1400 * detailScale); i++) {
      const sx = r() * size;
      const sy = r() * size;
      const len = (18 + r() * 44) * detailScale;
      const bright = r() > 0.52;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(sx, sy, len, 1.4 * detailScale);
      rctx.fillStyle = bright ? 'rgba(55,55,55,0.22)' : 'rgba(160,160,160,0.18)';
      rctx.fillRect(sx, sy, len, 1.6 * detailScale);
    }
    // Subtle corner stencil code
    ctx.fillStyle = 'rgba(220,224,228,0.26)';
    ctx.font = `bold ${Math.round(16 * detailScale)}px monospace`;
    ctx.fillText('AFZ-04 // MIL-STD', 38 * detailScale, 58 * detailScale);
  }
  const metalPanelMap = track(finalizeTexture(metC.canvas, true, 1, 1, aniso));
  const metalPanelNormal = track(finalizeTexture(buildNormalCanvas(metB.canvas, 3.2), false, 1, 1, aniso));
  const metalPanelRough = track(finalizeTexture(metR.canvas, false, 1, 1, aniso));

  // 6. Sandbag Burlap Weave + normal relief
  const bagSize = Math.min(512, size);
  const bagC = makeCanvas(bagSize);
  const bagB = makeCanvas(bagSize);
  {
    const { ctx } = bagC;
    const { ctx: bctx } = bagB;
    const r = seededRand(606);
    ctx.fillStyle = '#9e8b6b';
    ctx.fillRect(0, 0, bagSize, bagSize);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, bagSize, bagSize);

    // Individual interlaced burlap threads
    const ts = 6;
    for (let y = 0; y < bagSize; y += ts) {
      for (let x = 0; x < bagSize; x += ts) {
        const alt = ((x / ts + y / ts) & 1) === 0;
        ctx.fillStyle = alt ? 'rgba(62,50,34,0.18)' : 'rgba(218,198,162,0.14)';
        ctx.fillRect(x, y, ts - 1, ts - 1);
        bctx.fillStyle = alt ? '#5e5e5e' : '#b2b2b2';
        bctx.fillRect(x, y, ts - 1, ts - 1);
      }
    }

    // Staggered sandbag course seams
    const rowH = bagSize / 8;
    const colW = bagSize / 4;
    ctx.strokeStyle = 'rgba(54,44,30,0.52)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#202020';
    bctx.lineWidth = 5;
    for (let y = 0; y < bagSize; y += rowH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(bagSize, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(bagSize, y);
      bctx.stroke();
      const offset = (Math.round(y / rowH) % 2) * (colW * 0.5);
      for (let x = offset; x < bagSize; x += colW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x, y + rowH);
        bctx.stroke();
      }
    }
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(130,112,84,0.12)' : 'rgba(62,52,36,0.12)';
      ctx.fillRect(r() * bagSize, r() * bagSize, 4 + r() * 8, 2 + r() * 4);
    }
  }
  const sandbagMap = track(finalizeTexture(bagC.canvas, true, 2, 1, aniso));
  const sandbagNormal = track(finalizeTexture(buildNormalCanvas(bagB.canvas, 3.0), false, 2, 1, aniso));

  // 7. Military Supply Crate (planks, steel frame, rivets, stencils, roughness)
  const crateSize = Math.min(512, size);
  const crateC = makeCanvas(crateSize);
  const crateB = makeCanvas(crateSize);
  const crateR = makeCanvas(crateSize);
  {
    const { ctx } = crateC;
    const { ctx: bctx } = crateB;
    const { ctx: rctx } = crateR;
    const s = crateSize / 256;
    ctx.fillStyle = '#535d46';
    ctx.fillRect(0, 0, crateSize, crateSize);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, crateSize, crateSize);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, 0, crateSize, crateSize);

    // Horizontal wood/composite slat seams
    ctx.strokeStyle = 'rgba(26,32,20,0.42)';
    ctx.lineWidth = 2 * s;
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 3 * s;
    for (let y = 32 * s; y < crateSize; y += 32 * s) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(crateSize, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(crateSize, y);
      bctx.stroke();
    }

    // Heavy steel perimeter frame & cross brace
    ctx.strokeStyle = '#2d3326';
    ctx.lineWidth = 12 * s;
    ctx.strokeRect(6 * s, 6 * s, crateSize - 12 * s, crateSize - 12 * s);
    bctx.strokeStyle = '#e0e0e0';
    bctx.lineWidth = 12 * s;
    bctx.strokeRect(6 * s, 6 * s, crateSize - 12 * s, crateSize - 12 * s);
    rctx.strokeStyle = '#6e6e6e';
    rctx.lineWidth = 12 * s;
    rctx.strokeRect(6 * s, 6 * s, crateSize - 12 * s, crateSize - 12 * s);

    ctx.lineWidth = 7 * s;
    bctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.moveTo(12 * s, 12 * s);
    ctx.lineTo(crateSize - 12 * s, crateSize - 12 * s);
    ctx.moveTo(crateSize - 12 * s, 12 * s);
    ctx.lineTo(12 * s, crateSize - 12 * s);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(12 * s, 12 * s);
    bctx.lineTo(crateSize - 12 * s, crateSize - 12 * s);
    bctx.moveTo(crateSize - 12 * s, 12 * s);
    bctx.lineTo(12 * s, crateSize - 12 * s);
    bctx.stroke();

    // Rivets along steel frame
    for (let i = 28 * s; i <= crateSize - 28 * s; i += 40 * s) {
      for (const [rx, ry] of [
        [i, 8 * s],
        [i, crateSize - 8 * s],
        [8 * s, i],
        [crateSize - 8 * s, i],
      ]) {
        ctx.fillStyle = 'rgba(200,208,195,0.5)';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#ffffff';
        bctx.beginPath();
        bctx.arc(rx, ry, 2.5 * s, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // Stenciled logistics label + hazard band
    ctx.fillStyle = 'rgba(232,226,204,0.72)';
    ctx.fillRect(28 * s, 108 * s, 96 * s, 38 * s);
    ctx.fillStyle = '#20261a';
    ctx.font = `bold ${Math.round(11 * s)}px monospace`;
    ctx.fillText('7.62 NATO', 34 * s, 124 * s);
    ctx.fillText('LOT #AZ-408', 34 * s, 138 * s);

    ctx.fillStyle = '#e5b318';
    ctx.fillRect(28 * s, 152 * s, 96 * s, 10 * s);
    ctx.fillStyle = '#181c14';
    for (let x = 28 * s; x < 120 * s; x += 16 * s) {
      ctx.fillRect(x, 152 * s, 8 * s, 10 * s);
    }
  }
  const crateMap = track(finalizeTexture(crateC.canvas, true, 1, 1, aniso));
  const crateNormal = track(finalizeTexture(buildNormalCanvas(crateB.canvas, 3.0), false, 1, 1, aniso));
  const crateRough = track(finalizeTexture(crateR.canvas, false, 1, 1, aniso));

  // 8. Runway Markings Decal (high-res with painted 09 / 27 threshold numbers, skids, center dashes)
  const rwCanvas = document.createElement('canvas');
  rwCanvas.width = 2048;
  rwCanvas.height = 512;
  {
    const ctx = rwCanvas.getContext('2d')!;
    const r = seededRand(808);
    ctx.clearRect(0, 0, 2048, 512);
    // Crisp sunlit white runway markings
    ctx.fillStyle = 'rgba(248,246,240,0.92)';
    // Side edge lines
    ctx.fillRect(20, 30, 2008, 16);
    ctx.fillRect(20, 466, 2008, 16);
    // Dashed centerline
    for (let x = 310; x < 1740; x += 136) {
      ctx.fillRect(x, 242, 82, 28);
    }
    // Threshold piano keys (both ends)
    for (let i = 0; i < 6; i++) {
      const y = 68 + i * 64;
      ctx.fillRect(36, y, 114, 32);
      ctx.fillRect(1898, y, 114, 32);
    }
    // Painted runway designation numerals ("09" west, "27" east)
    ctx.font = 'bold 92px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(232, 256);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('09', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(1816, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('27', 0, 0);
    ctx.restore();

    // Aiming point & touchdown zone blocks
    ctx.fillRect(360, 88, 144, 38);
    ctx.fillRect(360, 386, 144, 38);
    ctx.fillRect(1544, 88, 144, 38);
    ctx.fillRect(1544, 386, 144, 38);
    for (const bx of [590, 740, 1308, 1158]) {
      ctx.fillRect(bx, 108, 68, 22);
      ctx.fillRect(bx, 382, 68, 22);
    }

    // Layered dual-wheel dark rubber tire skid marks (high-contrast against sun-bleached tarmac)
    ctx.fillStyle = 'rgba(14,15,18,0.48)';
    for (let i = 0; i < 34; i++) {
      ctx.fillRect(320 + i * 44, 148 + (i % 4) * 20, 220 + r() * 170, 9);
      ctx.fillRect(390 + i * 42, 290 + (i % 3) * 18, 210 + r() * 150, 9);
    }
    ctx.strokeStyle = 'rgba(12,13,16,0.34)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      const sy = 180 + r() * 150;
      ctx.beginPath();
      ctx.moveTo(280 + r() * 200, sy);
      ctx.quadraticCurveTo(960, sy + (r() - 0.5) * 44, 1680 - r() * 160, sy + (r() - 0.5) * 22);
      ctx.stroke();
    }
    // Subtle weathering speckle knocking paint back cleanly
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 340; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.16})`;
      ctx.fillRect(r() * 2048, r() * 512, 4 + r() * 14, 4 + r() * 10);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const runwayDecalMap = track(finalizeTexture(rwCanvas, true, 1, 1, aniso));
  runwayDecalMap.wrapS = THREE.ClampToEdgeWrapping;
  runwayDecalMap.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Soft radial contact shadow
  const shC = makeCanvas(128);
  {
    const ctx = shC.ctx;
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const contactShadowMap = track(finalizeTexture(shC.canvas, true, 1, 1, 1));
  contactShadowMap.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowMap.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Stratified Desert Mesa / Sandstone Butte Rock Texture + Normal Relief
  const mesaC = makeCanvas(512);
  const mesaB = makeCanvas(512);
  {
    const r = seededRand(909);
    const { ctx } = mesaC;
    const { ctx: bctx } = mesaB;
    ctx.fillStyle = '#c4986d';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // Horizontal sedimentary terracotta/ochre/sandstone rock bands
    const bands = ['#b88459', '#cfa476', '#a46e47', '#d8b489', '#996642', '#c8996c'];
    for (let y = 0; y < 512; ) {
      const h = 8 + Math.floor(r() * 26);
      ctx.fillStyle = bands[Math.floor(r() * bands.length)];
      ctx.fillRect(0, y, 512, h);
      const bv = 90 + Math.floor(r() * 95);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 512, h);
      // Dark bedding plane seam
      ctx.fillStyle = 'rgba(62,38,22,0.34)';
      ctx.fillRect(0, y, 512, 2);
      bctx.fillStyle = '#2c2c2c';
      bctx.fillRect(0, y, 512, 2);
      y += h;
    }
    // Vertical cliff fissures & sunlit talus streaks
    for (let i = 0; i < 160; i++) {
      const fx = r() * 512;
      const fy = r() * 512;
      const fh = 24 + r() * 140;
      ctx.fillStyle = r() > 0.45 ? 'rgba(66,42,24,0.2)' : 'rgba(244,218,180,0.16)';
      ctx.fillRect(fx, fy, 2 + r() * 4, fh);
      bctx.fillStyle = r() > 0.5 ? '#3e3e3e' : '#b8b8b8';
      bctx.fillRect(fx, fy, 2 + r() * 3, fh);
    }
  }
  const mesaMap = track(finalizeTexture(mesaC.canvas, true, 3, 1, aniso));
  const mesaNormal = track(finalizeTexture(buildNormalCanvas(mesaB.canvas, 3.0), false, 3, 1, aniso));

  return {
    sandMap,
    sandBump,
    sandNormal,
    sandRough,
    asphaltMap,
    asphaltBump,
    asphaltNormal,
    asphaltRough,
    concreteMap,
    concreteBump,
    concreteNormal,
    concreteRough,
    corrugatedMap,
    corrugatedBump,
    corrugatedNormal,
    corrugatedRough,
    metalPanelMap,
    metalPanelNormal,
    metalPanelRough,
    sandbagMap,
    sandbagNormal,
    crateMap,
    crateNormal,
    crateRough,
    runwayDecalMap,
    contactShadowMap,
    mesaMap,
    mesaNormal,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
