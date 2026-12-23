import * as THREE from 'three';
import { WEAPON_FINISHES, WeaponFinishId } from './types';

export interface SkinTextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  metalness: number;
  roughness: number;
  emissive: number;
  emissiveIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

const cache = new Map<WeaponFinishId, SkinTextureBundle>();
let cachedAniso = 4;

export function setSkinTextureAnisotropy(aniso: number): void {
  cachedAniso = Math.max(1, Math.min(16, aniso));
}

function hexStr(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mkCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = cachedAniso;
  tex.needsUpdate = true;
  return tex;
}

function drawStandardTan(ctx: CanvasRenderingContext2D, bctx: CanvasRenderingContext2D, rctx: CanvasRenderingContext2D, s: number) {
  const rng = seededRand(101);
  // Photorealistic parkerized dark warm-charcoal blued gunmetal steel with brushed machining marks & oil sheen
  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#44403b');
  grad.addColorStop(0.28, '#36322f');
  grad.addColorStop(0.62, '#2d2a27');
  grad.addColorStop(1, '#23201e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#7c7c7c'; // satin oil-rubbed steel
  rctx.fillRect(0, 0, s, s);

  // Subtle horizontal brushed machining streaks & oil-film mottling
  for (let y = 0; y < s; y += 2) {
    const a = 0.03 + rng() * 0.065;
    ctx.fillStyle = rng() > 0.5 ? `rgba(218,210,198,${a})` : `rgba(12,11,10,${a})`;
    ctx.fillRect(0, y, s, 1);
    const rv = 92 + Math.floor(rng() * 58);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    rctx.fillRect(0, y, s, 2);
  }
  // Fine bead-blasted parkerized micro-pitting
  for (let i = 0; i < 6500; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const v = 96 + Math.floor(rng() * 68);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
  }
  // Worn oil-rubbed patina & subtle warm silver edge scratches along receivers
  for (let i = 0; i < 42; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const rad = 18 + rng() * 52;
    const og = rctx.createRadialGradient(x, y, 2, x, y, rad);
    og.addColorStop(0, rng() > 0.5 ? 'rgba(62,62,62,0.34)' : 'rgba(155,155,155,0.28)');
    og.addColorStop(1, 'rgba(124,124,124,0)');
    rctx.fillStyle = og;
    rctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.strokeStyle = 'rgba(212,204,190,0.26)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 95; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const len = 10 + rng() * 38;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 6);
    ctx.stroke();
    rctx.strokeStyle = 'rgba(42,42,42,0.55)';
    rctx.lineWidth = 1.4;
    rctx.beginPath();
    rctx.moveTo(x, y);
    rctx.lineTo(x + len, y + (rng() - 0.5) * 6);
    rctx.stroke();
  }
  // Subtle stamped steel panel seam & rivet heads
  ctx.strokeStyle = 'rgba(16,14,12,0.5)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(20, 20, s - 40, s - 40);
  bctx.strokeStyle = '#323232';
  bctx.lineWidth = 3.2;
  bctx.strokeRect(20, 20, s - 40, s - 40);
  for (const [rx, ry] of [[38, 38], [s - 38, 38], [38, s - 38], [s - 38, s - 38], [s * 0.5, 38], [s * 0.5, s - 38]]) {
    ctx.fillStyle = 'rgba(18,16,14,0.65)';
    ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(176,170,158,0.42)';
    ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 3.2, 0, Math.PI * 2); ctx.fill();
    bctx.fillStyle = '#efefef';
    bctx.beginPath(); bctx.arc(rx, ry, 4.5, 0, Math.PI * 2); bctx.fill();
  }
}

function drawStormSlate(ctx: CanvasRenderingContext2D, bctx: CanvasRenderingContext2D, rctx: CanvasRenderingContext2D, s: number) {
  const rng = seededRand(202);
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, '#3e4a59');
  grad.addColorStop(0.5, '#556578');
  grad.addColorStop(1, '#2b3440');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 0, s, s);

  // Anodized horizontal brushed metal machining lines
  for (let y = 0; y < s; y += 2) {
    const a = 0.04 + rng() * 0.09;
    ctx.fillStyle = rng() > 0.5 ? `rgba(210,225,240,${a})` : `rgba(18,24,32,${a})`;
    ctx.fillRect(0, y, s, 1);
    const bv = 112 + Math.round(rng() * 32);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, s, 1);
  }
  // Tactical diagonal urban stealth stripes
  ctx.fillStyle = 'rgba(18,24,32,0.42)';
  for (let i = -s; i < s * 2; i += 88) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 28, 0);
    ctx.lineTo(i - 90, s);
    ctx.lineTo(i - 118, s);
    ctx.closePath();
    ctx.fill();
  }
  // Crisp steel accent pinstripe
  ctx.strokeStyle = 'rgba(180,205,230,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, s - 36, s - 36);
}

function drawArcticHex(ctx: CanvasRenderingContext2D, bctx: CanvasRenderingContext2D, rctx: CanvasRenderingContext2D, s: number) {
  const rng = seededRand(303);
  ctx.fillStyle = '#cad5e0';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#585858';
  rctx.fillRect(0, 0, s, s);

  const r = 34;
  const hStep = r * 1.5;
  const vStep = r * Math.sqrt(3);
  const colors = ['#eef4f8', '#dce5ee', '#a9b8c7', '#4b5a69', '#8295a8'];

  for (let gx = -1; gx < s / hStep + 2; gx++) {
    for (let gy = -1; gy < s / vStep + 2; gy++) {
      const cx = gx * hStep;
      const cy = gy * vStep + (gx % 2 === 0 ? 0 : vStep / 2);
      const col = colors[Math.floor(rng() * colors.length)];
      ctx.beginPath();
      bctx.beginPath();
      rctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k;
        const px = cx + Math.cos(ang) * (r - 2);
        const py = cy + Math.sin(ang) * (r - 2);
        if (k === 0) {
          ctx.moveTo(px, py);
          bctx.moveTo(px, py);
          rctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
          bctx.lineTo(px, py);
          rctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      bctx.closePath();
      rctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#273340';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const bv = col === '#4b5a69' ? 60 : 195;
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fill();
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 3;
      bctx.stroke();

      const rv = col === '#4b5a69' ? 140 : 48;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fill();
    }
  }
}

function drawDuneViper(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(404);
  ctx.fillStyle = '#242d1d';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#555555';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#848484';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Overlapping reptile / tactical viper scales
  const sw = 32;
  const sh = 26;
  for (let row = -1; row < s / sh + 2; row++) {
    for (let col = -1; col < s / sw + 2; col++) {
      const cx = col * sw + (row % 2 === 0 ? 0 : sw * 0.5);
      const cy = row * sh;
      const g = ctx.createRadialGradient(cx, cy - 6, 2, cx, cy, sw * 0.65);
      const hot = rng() > 0.87;
      if (hot) {
        g.addColorStop(0, '#4ade80');
        g.addColorStop(0.6, '#15803d');
        g.addColorStop(1, '#121a10');
        ectx.beginPath();
        ectx.arc(cx, cy, 7, 0, Math.PI * 2);
        ectx.fillStyle = '#22c55e';
        ectx.fill();
      } else {
        const shade = rng() > 0.45 ? '#6d784e' : '#4a5436';
        g.addColorStop(0, shade);
        g.addColorStop(0.85, '#2b3320');
        g.addColorStop(1, '#13170e');
      }
      ctx.beginPath();
      ctx.ellipse(cx, cy, sw * 0.56, sh * 0.62, 0, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#0e120b';
      ctx.lineWidth = 2;
      ctx.stroke();

      const bg = bctx.createRadialGradient(cx, cy - 4, 2, cx, cy, sw * 0.55);
      bg.addColorStop(0, '#e8e8e8');
      bg.addColorStop(1, '#262626');
      bctx.beginPath();
      bctx.ellipse(cx, cy, sw * 0.54, sh * 0.6, 0, 0, Math.PI * 2);
      bctx.fillStyle = bg;
      bctx.fill();
    }
  }
}

function drawCyanOps(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  ctx.fillStyle = '#141d26';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#646464';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#646464';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Crisp woven carbon fiber twill
  const step = 16;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const parity = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = parity ? '#1f2b38' : '#10171f';
      ctx.fillRect(x, y, step, step);
      ctx.fillStyle = parity ? 'rgba(130,175,210,0.09)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      bctx.fillStyle = parity ? '#b8b8b8' : '#4a4a4a';
      bctx.fillRect(x, y, step - 1, step - 1);
      rctx.fillStyle = parity ? '#383838' : '#808080';
      rctx.fillRect(x, y, step, step);
    }
  }
  // Sharp Kestrel cyan angled chevron stripes & glowing circuit veins
  ctx.strokeStyle = '#22d3ee';
  ectx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 10;
  ectx.lineWidth = 8;
  for (const offset of [90, 260, 430]) {
    ctx.beginPath();
    ctx.moveTo(0, offset);
    ctx.lineTo(s * 0.5, offset - 70);
    ctx.lineTo(s, offset);
    ctx.stroke();

    ectx.beginPath();
    ectx.moveTo(0, offset);
    ectx.lineTo(s * 0.5, offset - 70);
    ectx.lineTo(s, offset);
    ectx.stroke();
  }
  ctx.strokeStyle = '#eef4f8';
  ctx.lineWidth = 2.5;
  for (const offset of [112, 282]) {
    ctx.beginPath();
    ctx.moveTo(0, offset);
    ctx.lineTo(s * 0.5, offset - 70);
    ctx.lineTo(s, offset);
    ctx.stroke();
  }
}

function drawCrimsonDamascus(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  ctx.fillStyle = '#181417';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Forged Damascus wavy bands + molten signal-red veins
  for (let i = 0; i < 42; i++) {
    const baseY = (i / 42) * s;
    const hot = i % 7 === 0 || i % 11 === 0;
    ctx.beginPath();
    bctx.beginPath();
    ectx.beginPath();
    for (let x = 0; x <= s; x += 8) {
      const y =
        baseY +
        Math.sin(x * 0.018 + i * 0.55) * 20 +
        Math.cos(x * 0.042 - i * 0.3) * 8;
      if (x === 0) {
        ctx.moveTo(x, y);
        bctx.moveTo(x, y);
        ectx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        bctx.lineTo(x, y);
        ectx.lineTo(x, y);
      }
    }
    if (hot) {
      ctx.strokeStyle = '#ff2a3c';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ectx.strokeStyle = '#e52d3c';
      ectx.lineWidth = 5;
      ectx.stroke();
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 4;
      bctx.stroke();
    } else {
      ctx.strokeStyle = i % 2 === 0 ? '#4d232b' : '#2a2d36';
      ctx.lineWidth = 6;
      ctx.stroke();
      bctx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#5e5e5e';
      bctx.lineWidth = 5;
      bctx.stroke();
    }
  }
}

function drawNeonPhantom(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(707);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#0f1022');
  bg.addColorStop(0.5, '#1d1233');
  bg.addColorStop(1, '#091521');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#2d2d2d';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Shattered holographic prism facets with violet/cyan glowing seams
  for (let i = 0; i < 42; i++) {
    const x0 = rng() * s;
    const y0 = rng() * s;
    const rad = 36 + rng() * 68;
    const a1 = rng() * Math.PI * 2;
    const a2 = a1 + 0.9 + rng() * 0.9;
    const a3 = a2 + 0.9 + rng() * 0.9;
    const pts = [
      [x0 + Math.cos(a1) * rad, y0 + Math.sin(a1) * rad],
      [x0 + Math.cos(a2) * rad, y0 + Math.sin(a2) * rad],
      [x0 + Math.cos(a3) * rad, y0 + Math.sin(a3) * rad],
    ];
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    const fillChoice = rng();
    ctx.fillStyle =
      fillChoice > 0.66
        ? 'rgba(192,132,252,0.28)'
        : fillChoice > 0.33
          ? 'rgba(34,211,238,0.22)'
          : 'rgba(16,18,32,0.72)';
    ctx.fill();

    const edgeCol = fillChoice > 0.5 ? '#c084fc' : '#22d3ee';
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (fillChoice > 0.58) {
      ectx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ectx.moveTo(px, py) : ectx.lineTo(px, py)));
      ectx.closePath();
      ectx.strokeStyle = edgeCol;
      ectx.lineWidth = 3;
      ectx.stroke();
    }

    const bv = Math.round(90 + fillChoice * 140);
    bctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? bctx.moveTo(px, py) : bctx.lineTo(px, py)));
    bctx.closePath();
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fill();
  }
}

function drawObsidianChrome(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  // Mirror-polished titanium/chrome base with obsidian racing band & gold filigree trim
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, '#eef4f8');
  grad.addColorStop(0.28, '#9eb1c4');
  grad.addColorStop(0.5, '#f8fbff');
  grad.addColorStop(0.75, '#7e90a4');
  grad.addColorStop(1, '#dce7f2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#202020'; // mirror smooth!
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Brushed sheen grain
  for (let y = 0; y < s; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,32,0.06)';
    ctx.fillRect(0, y, s, 1);
  }

  // Deep obsidian armor diagonals
  ctx.fillStyle = '#0e131a';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.28);
  ctx.lineTo(s * 0.72, 0);
  ctx.lineTo(s, 0);
  ctx.lineTo(0, s * 0.54);
  ctx.closePath();
  ctx.fill();
  rctx.fillStyle = '#555555';
  rctx.beginPath();
  rctx.moveTo(0, s * 0.28);
  rctx.lineTo(s * 0.72, 0);
  rctx.lineTo(s, 0);
  rctx.lineTo(0, s * 0.54);
  rctx.closePath();
  rctx.fill();

  // 24K Gold filigree border lines
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.28);
  ctx.lineTo(s * 0.72, 0);
  ctx.moveTo(0, s * 0.54);
  ctx.lineTo(s, s * 0.14);
  ctx.stroke();

  // Razor-sharp cyan/red core plasma channels
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 5;
  ectx.strokeStyle = '#22d3ee';
  ectx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.41);
  ctx.lineTo(s * 0.86, s * 0.06);
  ctx.stroke();
  ectx.beginPath();
  ectx.moveTo(0, s * 0.41);
  ectx.lineTo(s * 0.86, s * 0.06);
  ectx.stroke();

  // Signal red geometric inlay triangle
  ctx.fillStyle = '#e52d3c';
  ctx.beginPath();
  ctx.moveTo(s * 0.55, s * 0.65);
  ctx.lineTo(s * 0.82, s * 0.58);
  ctx.lineTo(s * 0.68, s * 0.84);
  ctx.closePath();
  ctx.fill();
  ectx.fillStyle = '#e52d3c';
  ectx.beginPath();
  ectx.moveTo(s * 0.55, s * 0.65);
  ectx.lineTo(s * 0.82, s * 0.58);
  ectx.lineTo(s * 0.68, s * 0.84);
  ectx.closePath();
  ectx.fill();
}

function drawSolarGold(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(808);
  // Mirror-forged 24K brushed gold with matte ebony bevel panels & radiant amber veins
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(0.28, '#e6a817');
  grad.addColorStop(0.55, '#fff3a1');
  grad.addColorStop(0.8, '#b87f09');
  grad.addColorStop(1, '#ffd43b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#282828';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,210,0.14)' : 'rgba(90,56,0,0.08)';
    ctx.fillRect(0, y, s, 1);
  }
  // Royal ebony chevrons
  ctx.fillStyle = '#181410';
  rctx.fillStyle = '#5c5c5c';
  for (const ox of [40, 220, 400]) {
    ctx.beginPath();
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox + 68, 0);
    ctx.lineTo(ox + 18, s);
    ctx.lineTo(ox - 50, s);
    ctx.closePath();
    ctx.fill();
    rctx.beginPath();
    rctx.moveTo(ox, 0);
    rctx.lineTo(ox + 68, 0);
    rctx.lineTo(ox + 18, s);
    rctx.lineTo(ox - 50, s);
    rctx.closePath();
    rctx.fill();

    // Glowing solar pinstripe
    ctx.strokeStyle = '#ffbe0b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ectx.strokeStyle = '#ffbe0b';
    ectx.lineWidth = 5;
    ectx.beginPath();
    ectx.moveTo(ox + 34, 0);
    ectx.lineTo(ox - 16, s);
    ectx.stroke();
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.moveTo(ox, 0);
    bctx.lineTo(ox - 50, s);
    bctx.stroke();
  }
}

function drawFrostCore(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(909);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#09203f');
  bg.addColorStop(0.5, '#1b4f72');
  bg.addColorStop(1, '#53b8d9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#222222';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Shattered crystalline ice facets
  for (let i = 0; i < 62; i++) {
    const cx = rng() * s;
    const cy = rng() * s;
    const sides = 3 + Math.floor(rng() * 3);
    const rad = 24 + rng() * 58;
    ctx.beginPath();
    bctx.beginPath();
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + rng() * 0.4;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (k === 0) {
        ctx.moveTo(px, py);
        bctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
        bctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    bctx.closePath();
    const bright = rng();
    ctx.fillStyle =
      bright > 0.7
        ? 'rgba(202,240,248,0.48)'
        : bright > 0.35
          ? 'rgba(72,202,228,0.3)'
          : 'rgba(10,36,70,0.6)';
    ctx.fill();
    ctx.strokeStyle = '#caf0f8';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const bv = Math.round(70 + bright * 175);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fill();
  }
  // Glowing cryo-fissure cracks
  ectx.strokeStyle = '#38bdf8';
  ctx.strokeStyle = '#e0f7ff';
  for (let i = 0; i < 12; i++) {
    let x = rng() * s;
    let y = 0;
    ectx.lineWidth = 3.5;
    ctx.lineWidth = 2.5;
    ectx.beginPath();
    ctx.beginPath();
    ectx.moveTo(x, y);
    ctx.moveTo(x, y);
    while (y < s) {
      x += (rng() - 0.5) * 42;
      y += 28 + rng() * 34;
      ectx.lineTo(x, y);
      ctx.lineTo(x, y);
    }
    ectx.stroke();
    ctx.stroke();
  }
}

function drawInfernoMagma(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(1010);
  // Cooled volcanic basalt plates over molten orange-white magma cracks
  ctx.fillStyle = '#140c0b';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#d0d0d0';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#929292';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Basalt stone grain
  for (let i = 0; i < 2400; i++) {
    const v = 14 + Math.floor(rng() * 26);
    ctx.fillStyle = `rgb(${v + 8},${v},${v})`;
    ctx.fillRect(rng() * s, rng() * s, 3, 3);
  }

  // Flowing glowing lava rivers
  for (let i = 0; i < 18; i++) {
    let x = rng() * s;
    let y = rng() * s;
    const horiz = rng() > 0.45;
    const width = 4 + rng() * 9;
    ctx.beginPath();
    ectx.beginPath();
    bctx.beginPath();
    rctx.beginPath();
    ctx.moveTo(x, y);
    ectx.moveTo(x, y);
    bctx.moveTo(x, y);
    rctx.moveTo(x, y);
    for (let step = 0; step < 12; step++) {
      x += horiz ? 34 + rng() * 22 : (rng() - 0.5) * 44;
      y += horiz ? (rng() - 0.5) * 44 : 34 + rng() * 22;
      ctx.lineTo(x, y);
      ectx.lineTo(x, y);
      bctx.lineTo(x, y);
      rctx.lineTo(x, y);
    }
    ctx.lineCap = 'round';
    ectx.lineCap = 'round';
    ctx.strokeStyle = '#ff4800';
    ctx.lineWidth = width + 4;
    ctx.stroke();
    ctx.strokeStyle = '#ffaa00';
    ctx.lineWidth = Math.max(2, width * 0.45);
    ctx.stroke();

    ectx.strokeStyle = '#ff6d00';
    ectx.lineWidth = width + 3;
    ectx.stroke();
    ectx.strokeStyle = '#fff066';
    ectx.lineWidth = Math.max(1.5, width * 0.35);
    ectx.stroke();

    bctx.strokeStyle = '#202020';
    bctx.lineWidth = width + 5;
    bctx.stroke();
    rctx.strokeStyle = '#181818';
    rctx.lineWidth = width + 4;
    rctx.stroke();
  }
}

function drawVoidEclipse(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(1111);
  // Deep cosmic obsidian violet with blazing golden eclipse rings & fine nebula shimmer
  const bg = ctx.createRadialGradient(s * 0.5, s * 0.5, 24, s * 0.5, s * 0.5, s * 0.72);
  bg.addColorStop(0, '#090612');
  bg.addColorStop(0.5, '#191130');
  bg.addColorStop(1, '#0d0919');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#1c1c1c';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Subtle star dust
  for (let i = 0; i < 420; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const rad = rng() * 1.8;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255,214,102,0.65)' : 'rgba(192,132,252,0.65)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    if (rng() > 0.72) {
      ectx.fillStyle = '#ffbe0b';
      ectx.beginPath();
      ectx.arc(x, y, rad + 0.5, 0, Math.PI * 2);
      ectx.fill();
    }
  }
  // Twin gilded eclipse orbital rings
  for (const [cx, cy, rr, col] of [
    [s * 0.35, s * 0.48, 128, '#ffbe0b'],
    [s * 0.65, s * 0.52, 92, '#c084fc'],
  ] as [number, number, number, string][]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
    ectx.strokeStyle = col;
    ectx.lineWidth = 8;
    ectx.beginPath();
    ectx.arc(cx, cy, rr, 0, Math.PI * 2);
    ectx.stroke();
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 8;
    bctx.beginPath();
    bctx.arc(cx, cy, rr, 0, Math.PI * 2);
    bctx.stroke();
  }
  // Sharp diagonal gold trim bands
  ctx.strokeStyle = '#ffbe0b';
  ctx.lineWidth = 4;
  ectx.strokeStyle = '#ffbe0b';
  ectx.lineWidth = 4;
  for (const off of [80, 260, 440]) {
    ctx.beginPath();
    ctx.moveTo(0, off);
    ctx.lineTo(s, off - 120);
    ctx.stroke();
    ectx.beginPath();
    ectx.moveTo(0, off);
    ectx.lineTo(s, off - 120);
    ectx.stroke();
  }
}

function drawPlasmaVortex(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#041219');
  bg.addColorStop(0.5, '#0a3842');
  bg.addColorStop(1, '#041c24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#202020';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Swirling ionized emerald-cyan vortex arcs
  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    const rad = 28 + t * 230;
    const startA = t * Math.PI * 5;
    const col = i % 2 === 0 ? '#00f5d4' : '#22d3ee';
    ctx.strokeStyle = col;
    ctx.lineWidth = 6 + (i % 3) * 2;
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.5, rad, startA, startA + 1.9);
    ctx.stroke();

    ectx.strokeStyle = col;
    ectx.lineWidth = 5;
    ectx.beginPath();
    ectx.arc(s * 0.5, s * 0.5, rad, startA, startA + 1.9);
    ectx.stroke();

    bctx.strokeStyle = '#e8e8e8';
    bctx.lineWidth = 7;
    bctx.beginPath();
    bctx.arc(s * 0.5, s * 0.5, rad, startA, startA + 1.9);
    bctx.stroke();
  }
}

function drawRoyalOnyx(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  ctx.fillStyle = '#0d0d11';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#282828';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Tight diamond quilted carbon inlay
  const step = 32;
  ctx.strokeStyle = '#242228';
  ctx.lineWidth = 2;
  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 3;
  for (let i = -s; i < s * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, s); ctx.lineTo(i + s, 0); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i + s, s); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, s); bctx.lineTo(i + s, 0); bctx.stroke();
  }
  // Baroque 24K gold ornate filigree borders + ruby core lines
  ctx.strokeStyle = '#ffbe0b';
  bctx.strokeStyle = '#ffffff';
  for (const pad of [22, 46, 70]) {
    ctx.lineWidth = pad === 46 ? 8 : 3;
    ctx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
    bctx.lineWidth = pad === 46 ? 9 : 4;
    bctx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
  }
  // Glowing crimson ruby emblem diamonds
  for (const [cx, cy] of [[s * 0.25, s * 0.5], [s * 0.5, s * 0.5], [s * 0.75, s * 0.5]]) {
    ctx.fillStyle = '#e52d3c';
    ectx.fillStyle = '#e52d3c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36); ctx.lineTo(cx + 26, cy); ctx.lineTo(cx, cy + 36); ctx.lineTo(cx - 26, cy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = 4; ctx.stroke();
    ectx.beginPath();
    ectx.moveTo(cx, cy - 30); ectx.lineTo(cx + 22, cy); ectx.lineTo(cx, cy + 30); ectx.lineTo(cx - 22, cy);
    ectx.closePath(); ectx.fill();
  }
}

function drawNovaHyper(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(1313);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#eef4ff');
  bg.addColorStop(0.32, '#c084fc');
  bg.addColorStop(0.65, '#38bdf8');
  bg.addColorStop(1, '#ff3b9a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#141414';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Starburst incandescent overdrive streaks
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2;
    const len = 120 + rng() * 190;
    const x1 = s * 0.5 + Math.cos(a) * len;
    const y1 = s * 0.5 + Math.sin(a) * len;
    const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#38bdf8' : '#ff3b9a';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 + rng() * 5;
    ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.5); ctx.lineTo(x1, y1); ctx.stroke();
    ectx.strokeStyle = col;
    ectx.lineWidth = 3 + rng() * 4;
    ectx.beginPath(); ectx.moveTo(s * 0.5, s * 0.5); ectx.lineTo(x1, y1); ectx.stroke();
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 4;
    bctx.beginPath(); bctx.moveTo(s * 0.5, s * 0.5); bctx.lineTo(x1, y1); bctx.stroke();
  }
}

function drawCelestialPrism(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(1414);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#eef7ff');
  bg.addColorStop(0.28, '#22d3ee');
  bg.addColorStop(0.55, '#c084fc');
  bg.addColorStop(0.8, '#fbbf24');
  bg.addColorStop(1, '#f43f5e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#101010';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#08040f';
  ectx.fillRect(0, 0, s, s);

  // Shimmering diamond crystal facets
  const cols = ['#ffffff', '#38bdf8', '#e879f9', '#fde047', '#00f5d4'];
  for (let i = 0; i < 65; i++) {
    const cx = rng() * s;
    const cy = rng() * s;
    const r = 18 + rng() * 44;
    const col = cols[i % cols.length];
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.25 + rng() * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    bctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#4a4a4a';
    bctx.beginPath();
    bctx.moveTo(cx, cy - r);
    bctx.lineTo(cx + r * 0.72, cy);
    bctx.lineTo(cx, cy + r);
    bctx.lineTo(cx - r * 0.72, cy);
    bctx.closePath();
    bctx.fill();

    if (i % 3 === 0) {
      ectx.strokeStyle = col;
      ectx.lineWidth = 2.2;
      ectx.beginPath();
      ectx.moveTo(cx, cy - r);
      ectx.lineTo(cx + r * 0.72, cy);
      ectx.lineTo(cx, cy + r);
      ectx.lineTo(cx - r * 0.72, cy);
      ectx.closePath();
      ectx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBioReactor(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(1515);
  ctx.fillStyle = '#0d1a14';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#505050';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#404040';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Dark titanium hexagonal containment grid
  const step = 44;
  ctx.strokeStyle = '#1f3d2e';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#c8c8c8';
  bctx.lineWidth = 4;
  for (let y = 0; y < s + step; y += step) {
    for (let x = 0; x < s + step; x += step) {
      const ox = (Math.floor(y / step) % 2) * (step * 0.5);
      ctx.strokeRect(x + ox - 16, y - 16, 32, 32);
      bctx.strokeRect(x + ox - 16, y - 16, 32, 32);
    }
  }

  // Pulsing neon-emerald reactor veins
  for (let i = 0; i < 24; i++) {
    let px = rng() * s;
    let py = rng() * s;
    ctx.strokeStyle = i % 3 === 0 ? '#ccff00' : '#39ff14';
    ectx.strokeStyle = i % 3 === 0 ? '#aaff00' : '#39ff14';
    bctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 + rng() * 3.5;
    ectx.lineWidth = 4 + rng() * 3;
    bctx.lineWidth = 5;
    ctx.beginPath(); ectx.beginPath(); bctx.beginPath();
    ctx.moveTo(px, py); ectx.moveTo(px, py); bctx.moveTo(px, py);
    for (let k = 0; k < 5; k++) {
      px += (rng() - 0.5) * 140;
      py += (rng() - 0.5) * 140;
      ctx.lineTo(px, py); ectx.lineTo(px, py); bctx.lineTo(px, py);
    }
    ctx.stroke(); ectx.stroke(); bctx.stroke();
  }
}

function drawCrimsonOverlord(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  ctx.fillStyle = '#120709';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#5a5a5a';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#1c1c1c';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Diagonal engraved obsidian armor plates
  ctx.strokeStyle = '#331018';
  bctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 4;
  bctx.lineWidth = 6;
  for (let i = -s; i < s * 2; i += 48) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i + s, s); bctx.stroke();
  }
  // Royal imperial gold filigree & scarlet plasma conduits
  for (const pad of [18, 42, 68]) {
    ctx.strokeStyle = pad === 42 ? '#e52d3c' : '#ffbe0b';
    ctx.lineWidth = pad === 42 ? 7 : 3;
    ctx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 6;
    bctx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
    if (pad === 42) {
      ectx.strokeStyle = '#ff2a44';
      ectx.lineWidth = 8;
      ectx.strokeRect(pad, pad, s - pad * 2, s - pad * 2);
    }
  }
  // Sovereign glowing crimson crown chevrons
  for (let cx = 64; cx < s; cx += 128) {
    for (const cy of [s * 0.34, s * 0.66]) {
      ctx.strokeStyle = '#ffbe0b';
      ectx.strokeStyle = '#e52d3c';
      ctx.lineWidth = 6;
      ectx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 42, cy + 20); ctx.lineTo(cx, cy - 28); ctx.lineTo(cx + 42, cy + 20);
      ctx.stroke();
      ectx.beginPath();
      ectx.moveTo(cx - 42, cy + 12); ectx.lineTo(cx, cy - 36); ectx.lineTo(cx + 42, cy + 12);
      ectx.stroke();
    }
  }
}

function drawQuantumObsidian(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(4041);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#040611');
  bg.addColorStop(0.5, '#0c1430');
  bg.addColorStop(1, '#060918');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#626262';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#181818';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Micro carbon lattice plates
  const step = 32;
  ctx.strokeStyle = '#1d2b57';
  bctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 1.6;
  bctx.lineWidth = 2.5;
  for (let i = -s; i < s * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, s); ctx.lineTo(i + s, 0); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i + s, s); bctx.stroke();
  }
  // Electric indigo + cyan quantum trace circuits
  for (let i = 0; i < 34; i++) {
    let x = Math.floor(rng() * 16) * 32;
    let y = Math.floor(rng() * 16) * 32;
    const col = i % 2 === 0 ? '#38bdf8' : '#818cf8';
    ctx.strokeStyle = col;
    ectx.strokeStyle = col;
    bctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5 + (i % 3);
    ectx.lineWidth = 3.5 + (i % 2) * 1.5;
    bctx.lineWidth = 4;
    ctx.beginPath(); ectx.beginPath(); bctx.beginPath();
    ctx.moveTo(x, y); ectx.moveTo(x, y); bctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      if (rng() > 0.5) x += (rng() > 0.5 ? 1 : -1) * 64;
      else y += (rng() > 0.5 ? 1 : -1) * 64;
      ctx.lineTo(x, y); ectx.lineTo(x, y); bctx.lineTo(x, y);
    }
    ctx.stroke(); ectx.stroke(); bctx.stroke();
    ectx.fillStyle = '#e0f2fe';
    ectx.beginPath(); ectx.arc(x, y, 4.5, 0, Math.PI * 2); ectx.fill();
  }
}

function drawPhoenixEmber(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(5052);
  const bg = ctx.createRadialGradient(s * 0.5, s * 0.5, 24, s * 0.5, s * 0.5, s * 0.72);
  bg.addColorStop(0, '#361306');
  bg.addColorStop(0.55, '#1d0904');
  bg.addColorStop(1, '#0c0402');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#242424';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Swept forged phoenix feather plumes in molten gold & solar orange
  for (let row = 0; row < 10; row++) {
    const cy = row * 56 + 18;
    for (let col = -1; col < 10; col++) {
      const cx = col * 62 + (row % 2) * 31;
      const g = ctx.createLinearGradient(cx, cy - 26, cx, cy + 28);
      g.addColorStop(0, '#ffbe0b');
      g.addColorStop(0.45, '#ff5400');
      g.addColorStop(1, '#1b0703');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 28);
      ctx.quadraticCurveTo(cx + 28, cy, cx, cy + 30);
      ctx.quadraticCurveTo(cx - 28, cy, cx, cy - 28);
      ctx.fill();

      ctx.strokeStyle = '#ffdf6b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      bctx.strokeStyle = '#f0f0f0';
      bctx.lineWidth = 2.6;
      bctx.beginPath();
      bctx.moveTo(cx, cy - 26);
      bctx.quadraticCurveTo(cx + 24, cy, cx, cy + 26);
      bctx.stroke();

      if (rng() > 0.35) {
        ectx.strokeStyle = rng() > 0.5 ? '#ff6d00' : '#ffbe0b';
        ectx.lineWidth = 2.2;
        ectx.beginPath();
        ectx.moveTo(cx, cy - 26);
        ectx.quadraticCurveTo(cx + 26, cy, cx, cy + 28);
        ectx.stroke();
      }
    }
  }
  // Floating glowing ember sparks
  for (let i = 0; i < 220; i++) {
    const ex = rng() * s;
    const ey = rng() * s;
    const rad = 1 + rng() * 2.4;
    ectx.fillStyle = rng() > 0.4 ? '#ffaa00' : '#fff3b0';
    ectx.beginPath(); ectx.arc(ex, ey, rad, 0, Math.PI * 2); ectx.fill();
  }
}

function drawOmegaPrism(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(6063);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#eef6ff');
  bg.addColorStop(0.32, '#c8e7ff');
  bg.addColorStop(0.65, '#f8d0ff');
  bg.addColorStop(1, '#fff3c4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#101010';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  const palette = ['#00f5d4', '#38bdf8', '#c084fc', '#ff3b9a', '#ffbe0b'];
  // Razor-sharp diamond prism facets
  for (let i = 0; i < 84; i++) {
    const cx = rng() * s;
    const cy = rng() * s;
    const rx = 20 + rng() * 58;
    const ry = 20 + rng() * 58;
    const col = palette[i % palette.length];
    ctx.fillStyle = `${col}66`;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const bv = Math.round(90 + rng() * 165);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.moveTo(cx, cy - ry);
    bctx.lineTo(cx + rx, cy);
    bctx.lineTo(cx, cy + ry);
    bctx.lineTo(cx - rx, cy);
    bctx.closePath();
    bctx.fill();

    if (i % 3 === 0) {
      ectx.strokeStyle = col;
      ectx.lineWidth = 2.6;
      ectx.beginPath();
      ectx.moveTo(cx, cy - ry);
      ectx.lineTo(cx + rx, cy);
      ectx.lineTo(cx, cy + ry);
      ectx.lineTo(cx - rx, cy);
      ectx.closePath();
      ectx.stroke();
    }
  }
}

function drawAstralNova(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(8101);
  const bg = ctx.createRadialGradient(s * 0.5, s * 0.5, 20, s * 0.5, s * 0.5, s * 0.72);
  bg.addColorStop(0, '#0f285e');
  bg.addColorStop(0.5, '#071230');
  bg.addColorStop(1, '#02050f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#181818';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Cosmic starfield & constellation laser veins
  const stars: [number, number][] = [];
  for (let i = 0; i < 65; i++) {
    const sx = rng() * s;
    const sy = rng() * s;
    stars.push([sx, sy]);
    const sr = 1.5 + rng() * 3.5;
    const col = i % 3 === 0 ? '#00f5d4' : i % 3 === 1 ? '#38bdf8' : '#ffffff';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    ectx.fillStyle = col;
    ectx.beginPath(); ectx.arc(sx, sy, sr * 1.4, 0, Math.PI * 2); ectx.fill();
  }
  ctx.strokeStyle = 'rgba(56,189,248,0.55)';
  ctx.lineWidth = 2;
  ectx.strokeStyle = '#38bdf8';
  ectx.lineWidth = 2.2;
  bctx.strokeStyle = '#c8c8c8';
  bctx.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    const a = stars[i];
    const b = stars[(i + 7) % stars.length];
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ectx.beginPath(); ectx.moveTo(a[0], a[1]); ectx.lineTo(b[0], b[1]); ectx.stroke();
    bctx.beginPath(); bctx.moveTo(a[0], a[1]); bctx.lineTo(b[0], b[1]); bctx.stroke();
  }
  // Golden orbital ring arcs
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = '#ffbe0b';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(s * 0.5, s * 0.5, 90 + k * 56, 36 + k * 24, 0.45 * k, 0, Math.PI * 2); ctx.stroke();
    ectx.strokeStyle = '#ffd166';
    ectx.lineWidth = 4;
    ectx.beginPath(); ectx.ellipse(s * 0.5, s * 0.5, 90 + k * 56, 36 + k * 24, 0.45 * k, 0, Math.PI * 2); ectx.stroke();
  }
}

function drawVoidMonarch(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(9207);
  ctx.fillStyle = '#090412';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#505050';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#121212';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, s, s);

  // Diagonal amethyst obsidian armor shards with magenta rift lightning
  for (let i = 0; i < 48; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const w = 24 + rng() * 64;
    const h = 16 + rng() * 48;
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#2a0f45');
    grad.addColorStop(1, '#120620');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = i % 2 === 0 ? '#c084fc' : '#ff3b9a';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x, y, w, h);
    bctx.fillStyle = `rgb(${110 + (i % 6) * 20},${110 + (i % 6) * 20},${110 + (i % 6) * 20})`;
    bctx.fillRect(x, y, w, h);
    if (i % 3 === 0) {
      ectx.strokeStyle = i % 2 === 0 ? '#ff3b9a' : '#c084fc';
      ectx.lineWidth = 3;
      ectx.strokeRect(x, y, w, h);
    }
  }
  // Glowing crown lightning bolts across center
  for (let b = 0; b < 5; b++) {
    let lx = 0;
    let ly = 70 + b * 95;
    ctx.strokeStyle = '#ff6ad5';
    ctx.lineWidth = 4;
    ectx.strokeStyle = '#ff3b9a';
    ectx.lineWidth = 5;
    ctx.beginPath(); ectx.beginPath();
    ctx.moveTo(lx, ly); ectx.moveTo(lx, ly);
    while (lx < s) {
      lx += 28 + rng() * 34;
      ly += (rng() - 0.5) * 44;
      ctx.lineTo(lx, ly); ectx.lineTo(lx, ly);
    }
    ctx.stroke(); ectx.stroke();
  }
}

function drawSolarTitan(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  ectx: CanvasRenderingContext2D,
  s: number
) {
  const rng = seededRand(9941);
  const bg = ctx.createLinearGradient(0, 0, s, s);
  bg.addColorStop(0, '#fff3b0');
  bg.addColorStop(0.35, '#ffbe0b');
  bg.addColorStop(0.7, '#ff6d00');
  bg.addColorStop(1, '#370617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#0c0c0c';
  rctx.fillRect(0, 0, s, s);
  ectx.fillStyle = '#220b00';
  ectx.fillRect(0, 0, s, s);

  // Forged imperial gold Damascus chevron plates with molten plasma channels
  for (let y = -40; y < s + 40; y += 44) {
    ctx.strokeStyle = '#1d1208';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s * 0.5, y + 36);
    ctx.lineTo(s, y);
    ctx.stroke();

    ctx.strokeStyle = '#ffe57f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y + 10);
    ctx.lineTo(s * 0.5, y + 46);
    ctx.lineTo(s, y + 10);
    ctx.stroke();

    ectx.strokeStyle = '#ff9f1c';
    ectx.lineWidth = 4;
    ectx.beginPath();
    ectx.moveTo(0, y + 10);
    ectx.lineTo(s * 0.5, y + 46);
    ectx.lineTo(s, y + 10);
    ectx.stroke();

    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 6;
    bctx.beginPath();
    bctx.moveTo(0, y + 10);
    bctx.lineTo(s * 0.5, y + 46);
    bctx.lineTo(s, y + 10);
    bctx.stroke();
  }
  for (let i = 0; i < 45; i++) {
    const ex = rng() * s;
    const ey = rng() * s;
    const er = 3 + rng() * 10;
    ectx.fillStyle = '#fff3b0';
    ectx.beginPath(); ectx.arc(ex, ey, er, 0, Math.PI * 2); ectx.fill();
  }
}

let cachedGloveMaps: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
let cachedSleeveMaps: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;

export function getGlovePbrMaps(): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (cachedGloveMaps) return cachedGloveMaps;
  const s = 512;
  const rng = seededRand(2026);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, s, s);
  // Tactical leather pebble grain + hexagonal Kevlar grip dots
  for (let i = 0; i < 6500; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const v = 90 + Math.floor(rng() * 115);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 3, 3);
    const rv = 145 + Math.floor(rng() * 75);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 4, 4);
  }
  // Micro-stitch seam lines
  bctx.strokeStyle = '#f0f0f0';
  bctx.lineWidth = 2;
  bctx.setLineDash([6, 4]);
  for (const y of [64, 192, 320, 448]) {
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(s, y); bctx.stroke();
  }
  cachedGloveMaps = {
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  return cachedGloveMaps;
}

export function getSleevePbrMaps(): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (cachedSleeveMaps) return cachedSleeveMaps;
  const s = 512;
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, s, s);
  // Fine military ripstop grid weave
  const step = 12;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      bctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#9c9c9c' : '#666666';
      bctx.fillRect(x, y, step - 1, step - 1);
    }
    bctx.fillStyle = '#cfcfcf';
    bctx.fillRect(0, y, s, 1);
  }
  for (let x = 0; x < s; x += step * 2) {
    bctx.fillStyle = '#d4d4d4';
    bctx.fillRect(x, 0, 1, s);
  }
  cachedSleeveMaps = {
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  return cachedSleeveMaps;
}

export function getSkinTextureBundle(skinId: WeaponFinishId): SkinTextureBundle {
  const existing = cache.get(skinId);
  if (existing) return existing;

  const def = WEAPON_FINISHES[skinId] || WEAPON_FINISHES.standard;
  const size = 512;
  const [albedoC, ctx] = mkCanvas(size);
  const [bumpC, bctx] = mkCanvas(size);
  const [roughC, rctx] = mkCanvas(size);
  let emissiveC: HTMLCanvasElement | undefined;

  switch (skinId) {
    case 'standard':
      drawStandardTan(ctx, bctx, rctx, size);
      break;
    case 'slate':
      drawStormSlate(ctx, bctx, rctx, size);
      break;
    case 'arctic':
      drawArcticHex(ctx, bctx, rctx, size);
      break;
    case 'dune_viper': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawDuneViper(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'cyan_ops': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawCyanOps(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'crimson': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawCrimsonDamascus(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'neon_phantom': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawNeonPhantom(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'obsidian_chrome': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawObsidianChrome(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'solar_gold': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawSolarGold(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'frost_core': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawFrostCore(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'inferno_magma': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawInfernoMagma(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'void_eclipse': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawVoidEclipse(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'plasma_vortex': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawPlasmaVortex(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'royal_onyx': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawRoyalOnyx(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'nova_hyper': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawNovaHyper(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'celestial_prism': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawCelestialPrism(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'bio_reactor': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawBioReactor(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'crimson_overlord': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawCrimsonOverlord(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'quantum_obsidian': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawQuantumObsidian(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'phoenix_ember': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawPhoenixEmber(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'omega_prism': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawOmegaPrism(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'astral_nova': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawAstralNova(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'void_monarch': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawVoidMonarch(ctx, bctx, rctx, ectx, size);
      break;
    }
    case 'solar_titan': {
      const [ec, ectx] = mkCanvas(size);
      emissiveC = ec;
      drawSolarTitan(ctx, bctx, rctx, ectx, size);
      break;
    }
    default: {
      ctx.fillStyle = hexStr(def.primary);
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);
      rctx.fillStyle = '#808080';
      rctx.fillRect(0, 0, size, size);
    }
  }

  const bundle: SkinTextureBundle = {
    map: finalizeTex(albedoC, true),
    bumpMap: finalizeTex(bumpC, false),
    roughnessMap: finalizeTex(roughC, false),
    emissiveMap: emissiveC ? finalizeTex(emissiveC, true) : undefined,
    metalness: def.metalness,
    roughness: def.roughness,
    emissive: emissiveC ? 0xffffff : (def.emissive ?? 0x000000),
    emissiveIntensity: emissiveC ? (def.emissiveIntensity ?? 1.1) : 0,
    clearcoat:
      def.tier === 'mythic' || def.tier === 'legendary'
        ? 1.0
        : def.tier === 'epic'
          ? 0.65
          : def.tier === 'rare'
            ? 0.35
            : 0,
    clearcoatRoughness:
      def.tier === 'mythic' ? 0.04 : def.tier === 'legendary' ? 0.08 : 0.22,
  };

  cache.set(skinId, bundle);
  return bundle;
}

let cachedFaceTex: THREE.CanvasTexture | null = null;
let cachedBalaclavaMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedCargoMaps: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
const patchCache = new Map<string, THREE.CanvasTexture>();

/** Realistic tanned tactical soldier face texture mapped onto the sculpted human head */
export function getHumanFaceTexture(): THREE.CanvasTexture {
  if (cachedFaceTex) return cachedFaceTex;
  const s = 512;
  const [c, ctx] = mkCanvas(s);
  const rng = seededRand(8801);

  // Realistic olive-tan human skin base with subtle cheek warmth & forehead tan
  const skinG = ctx.createRadialGradient(s * 0.5, s * 0.44, 24, s * 0.5, s * 0.5, s * 0.56);
  skinG.addColorStop(0, '#cfa282');
  skinG.addColorStop(0.55, '#b88868');
  skinG.addColorStop(0.85, '#8c6147');
  skinG.addColorStop(1, '#5e402e');
  ctx.fillStyle = skinG;
  ctx.fillRect(0, 0, s, s);

  // Capillary warmth across cheekbones & nose bridge
  for (const [cx, cy, rad, col] of [
    [s * 0.36, s * 0.5, 48, 'rgba(182,88,68,0.12)'],
    [s * 0.64, s * 0.5, 48, 'rgba(182,88,68,0.12)'],
    [s * 0.5, s * 0.48, 34, 'rgba(205,120,92,0.1)'],
  ] as [number, number, number, string][]) {
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    cg.addColorStop(0, col);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dermal skin pores & subtle sun-weathered freckles
  for (let i = 0; i < 6500; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const dark = rng() > 0.46;
    ctx.fillStyle = dark ? 'rgba(62,36,22,0.12)' : 'rgba(242,208,178,0.09)';
    ctx.fillRect(x, y, rng() > 0.8 ? 2 : 1.4, rng() > 0.8 ? 2 : 1.4);
  }

  // Realistic deep orbital eye-socket & under-helmet brim shadow
  const browShade = ctx.createLinearGradient(0, s * 0.3, 0, s * 0.52);
  browShade.addColorStop(0, 'rgba(20,13,9,0.72)');
  browShade.addColorStop(0.32, 'rgba(28,17,11,0.42)');
  browShade.addColorStop(0.68, 'rgba(38,24,15,0.16)');
  browShade.addColorStop(1, 'rgba(38,24,15,0)');
  ctx.fillStyle = browShade;
  ctx.fillRect(0, s * 0.3, s, s * 0.22);

  // Subtle vertical frown lines (glabella creases) for realistic focused soldier gaze
  ctx.strokeStyle = 'rgba(56,30,18,0.34)';
  ctx.lineWidth = 2;
  for (const fx of [s * 0.486, s * 0.514]) {
    ctx.beginPath();
    ctx.moveTo(fx, s * 0.38);
    ctx.lineTo(fx, s * 0.435);
    ctx.stroke();
  }

  // Photorealistic human eyes with individual eyebrow hairs, socket crease, iris fibers, sclera AO & catchlights
  for (const ex of [s * 0.402, s * 0.598]) {
    const ey = s * 0.448;
    const isLeft = ex < s * 0.5;
    // Soft deep socket AO halo
    const sock = ctx.createRadialGradient(ex, ey, 6, ex, ey, 34);
    sock.addColorStop(0, 'rgba(32,18,12,0.52)');
    sock.addColorStop(1, 'rgba(32,18,12,0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.arc(ex, ey, 34, 0, Math.PI * 2);
    ctx.fill();

    // Thick realistic eyebrows drawn with directional hair strokes
    ctx.save();
    ctx.translate(ex, ey - 22);
    ctx.rotate(isLeft ? 0.14 : -0.14);
    ctx.fillStyle = 'rgba(34,24,17,0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let h = -28; h <= 28; h += 2.2) {
      ctx.strokeStyle = rng() > 0.35 ? '#1b130e' : '#3a2b20';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(h, 4 + (rng() - 0.5) * 3);
      ctx.lineTo(h + (isLeft ? 4 : -4), -5 + (rng() - 0.5) * 3);
      ctx.stroke();
    }
    ctx.restore();

    // Sclera (warm realistic off-white with corner shadow)
    const sclG = ctx.createLinearGradient(ex - 20, ey, ex + 20, ey);
    sclG.addColorStop(0, '#9e9188');
    sclG.addColorStop(0.28, '#dcd6d0');
    sclG.addColorStop(0.72, '#dcd6d0');
    sclG.addColorStop(1, '#9e9188');
    ctx.fillStyle = sclG;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 19, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pinkish tear duct at inner corner
    ctx.fillStyle = 'rgba(178,108,100,0.68)';
    ctx.beginPath();
    ctx.arc(isLeft ? ex + 16 : ex - 16, ey + 0.8, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Detailed fibrous hazel/amber-brown iris
    const irG = ctx.createRadialGradient(ex, ey, 1.5, ex, ey, 8.2);
    irG.addColorStop(0, '#140f0a');
    irG.addColorStop(0.35, '#594228');
    irG.addColorStop(0.78, '#382a1a');
    irG.addColorStop(1, '#120e0a');
    ctx.fillStyle = irG;
    ctx.beginPath();
    ctx.arc(ex, ey, 8.2, 0, Math.PI * 2);
    ctx.fill();
    for (let a = 0; a < 20; a++) {
      const ang = (a / 20) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(165,126,74,0.28)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * 3.8, ey + Math.sin(ang) * 3.8);
      ctx.lineTo(ex + Math.cos(ang) * 7.6, ey + Math.sin(ang) * 7.6);
      ctx.stroke();
    }

    // Crisp pupil + top eyelid shadow across sclera/iris
    ctx.fillStyle = '#080706';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(20,12,8,0.42)';
    ctx.beginPath();
    ctx.ellipse(ex, ey - 3.5, 19, 6.2, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Sharp dual daylight specular catchlights
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ex - 2.6, ey - 2.4, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(ex + 2.8, ey + 2.1, 1.0, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line & subtle lower lid crease
    ctx.strokeStyle = '#120b08';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.ellipse(ex, ey - 0.5, 19.5, 8.8, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(64,36,22,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 3.2, 18, 9.2, 0, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  }

  // Sculpted nose bridge highlight & flank shadow
  const noseShadow = ctx.createLinearGradient(s * 0.44, s * 0.44, s * 0.56, s * 0.44);
  noseShadow.addColorStop(0, 'rgba(62,36,20,0.34)');
  noseShadow.addColorStop(0.5, 'rgba(248,218,188,0.22)');
  noseShadow.addColorStop(1, 'rgba(62,36,20,0.32)');
  ctx.fillStyle = noseShadow;
  ctx.fillRect(s * 0.44, s * 0.44, s * 0.12, s * 0.12);

  cachedFaceTex = finalizeTex(c, true);
  return cachedFaceTex;
}

/** High-detail ribbed woven tactical balaclava / slate-grey lower face gaiter maps */
export function getBalaclavaMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedBalaclavaMaps) return cachedBalaclavaMaps;
  const s = 512;
  const rng = seededRand(8813);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);

  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#7c828a');
  grad.addColorStop(0.5, '#6d737a');
  grad.addColorStop(1, '#52575e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);

  // Horizontal breathable micro-knit rib bands + diagonal fabric twist
  for (let y = 0; y < s; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)';
    ctx.fillRect(0, y, s, 3);
    bctx.fillStyle = y % 12 === 0 ? '#a8a8a8' : '#585858';
    bctx.fillRect(0, y, s, 3);
  }
  for (let x = 0; x < s; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, 0, 1.5, s);
    bctx.fillStyle = x % 8 === 0 ? '#969696' : '#686868';
    bctx.fillRect(x, 0, 1.5, s);
  }
  // Subtle micro-lint & breathing wear variance
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rng() * s, rng() * s, 2, 2);
  }
  // Center flatlock vertical seam stitch + side tension creases
  ctx.strokeStyle = 'rgba(28,32,38,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.moveTo(s * 0.5, 0);
  ctx.lineTo(s * 0.5, s);
  ctx.stroke();
  ctx.setLineDash([]);
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 5;
  bctx.beginPath();
  bctx.moveTo(s * 0.5, 0);
  bctx.lineTo(s * 0.5, s);
  bctx.stroke();

  // Top edge reinforced hem binding hugging cheekbones/nose
  ctx.fillStyle = 'rgba(32,36,42,0.5)';
  ctx.fillRect(0, 0, s, 16);

  cachedBalaclavaMaps = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
  };
  return cachedBalaclavaMaps;
}

/** Wrinkled tactical cotton ripstop cargo pants fabric maps */
export function getCargoFabricMaps(): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (cachedCargoMaps) return cachedCargoMaps;
  const s = 512;
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);
  const rng = seededRand(9912);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, s, s);
  // Ripstop grid
  for (let i = 0; i < s; i += 16) {
    bctx.fillStyle = '#929292';
    bctx.fillRect(0, i, s, 1);
    bctx.fillRect(i, 0, 1, s);
  }
  // Soft diagonal trouser crease folds
  for (let i = 0; i < 38; i++) {
    const y = rng() * s;
    const x1 = rng() * s * 0.4;
    const x2 = x1 + 90 + rng() * 220;
    const grad = bctx.createLinearGradient(0, y - 14, 0, y + 14);
    grad.addColorStop(0, 'rgba(128,128,128,0)');
    grad.addColorStop(0.5, rng() > 0.5 ? 'rgba(215,215,215,0.45)' : 'rgba(55,55,55,0.45)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = grad;
    bctx.fillRect(x1, y - 14, x2 - x1, 28);
  }
  cachedCargoMaps = {
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  return cachedCargoMaps;
}

/** Crisp Velcro stitched chest unit patch with bold high-contrast stencil lettering */
export function getChestPatchTexture(label: string, fgHex: string, bgHex = '#23282e'): THREE.CanvasTexture {
  const key = `${label}|${fgHex}|${bgHex}`;
  const hit = patchCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven Velcro loop noise
  const rng = seededRand(label.charCodeAt(0) * 77 + 13);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(rng() * w, rng() * h, 3, 2);
  }

  // Heavy outer stitched border
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.setLineDash([]);

  // Crisp bold stencil lettering
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = label.length <= 4 ? 148 : label.length <= 6 ? 112 : 84;
  ctx.font = `900 ${fontSize}px "Arial Black", Impact, sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 6;
  ctx.fillText(label, w * 0.5, h * 0.53);

  const tex = finalizeTex(c, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  patchCache.set(key, tex);
  return tex;
}

const fingerlessCache = new Map<
  string,
  { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
>();
let cachedArmSkinMaps: {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} | null = null;

/** Procedural 1024x1024 ultra-high-detail bare forearm & hand dermal tissue PBR maps */
export function getArmSkinMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  if (cachedArmSkinMaps) return cachedArmSkinMaps;
  const s = 1024;
  const rng = seededRand(7741);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  // Warm sunlit tanned dermal gradient matching bright desert daylight reference
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, '#dba27c');
  grad.addColorStop(0.45, '#c98d66');
  grad.addColorStop(1, '#aa714d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, s, s);

  // Subdermal capillary mottling (oxygenated warm rose + cool pale melanin blotches)
  for (let i = 0; i < 420; i++) {
    const cx = rng() * s;
    const cy = rng() * s;
    const rad = 18 + rng() * 58;
    const warm = rng() > 0.42;
    const mg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    mg.addColorStop(0, warm ? 'rgba(196,92,72,0.065)' : 'rgba(242,208,176,0.055)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    const rv = warm ? 156 : 196;
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.06)`;
    rctx.beginPath();
    rctx.arc(cx, cy, rad * 0.7, 0, Math.PI * 2);
    rctx.fill();
  }

  // Primary anatomical veins & branching venule tributaries
  for (let i = 0; i < 12; i++) {
    let x = 44 + i * 82 + (rng() - 0.5) * 28;
    const w = i % 2 === 0 ? 7 : 4.5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(66,76,82,0.16)' : 'rgba(78,72,76,0.11)';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    bctx.strokeStyle = 'rgba(176,176,176,0.65)';
    bctx.lineWidth = w + 3;
    bctx.lineCap = 'round';
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x, 0);
    bctx.moveTo(x, 0);
    for (let y = 0; y <= s; y += 64) {
      x += (rng() - 0.5) * 34;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
      // Branching venule fork
      if (y > 64 && y < s - 96 && rng() > 0.62) {
        const bx = x + (rng() > 0.5 ? 1 : -1) * (28 + rng() * 52);
        const by = y + 48 + rng() * 68;
        ctx.save();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = 'rgba(72,78,84,0.1)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + bx) * 0.5, y + 20, bx, by);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Fine dermal Langer's skin tension lines & cross-hatch micro-creases
  for (let i = 0; i < 640; i++) {
    const lx = rng() * s;
    const ly = rng() * s;
    const len = 18 + rng() * 48;
    const ang = (rng() > 0.5 ? 0.18 : -0.18) + (rng() - 0.5) * 0.25;
    const ex = lx + Math.cos(ang) * len;
    const ey = ly + Math.sin(ang) * len;
    ctx.strokeStyle = 'rgba(84,46,24,0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    bctx.strokeStyle = rng() > 0.5 ? 'rgba(104,104,104,0.38)' : 'rgba(150,150,150,0.32)';
    bctx.lineWidth = 1.2;
    bctx.beginPath();
    bctx.moveTo(lx, ly);
    bctx.lineTo(ex, ey);
    bctx.stroke();
  }

  // 24,000 high-frequency epidermal follicle pores & micro-oil roughness grain
  for (let i = 0; i < 24000; i++) {
    const px = rng() * s;
    const py = rng() * s;
    const sz = rng() > 0.85 ? 2.5 : 1.5;
    const dark = rng() > 0.46;
    ctx.fillStyle = dark ? 'rgba(86,48,26,0.12)' : 'rgba(246,208,176,0.095)';
    ctx.fillRect(px, py, sz, sz);
    const bv = dark ? 102 : 154;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(px, py, sz, sz);
    const rv = dark ? 204 : 152;
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    rctx.fillRect(px, py, sz + 0.5, sz + 0.5);
  }

  // 1,600 natural sunlit forearm micro-hairs aligned along muscle grain
  for (let i = 0; i < 1600; i++) {
    const hx = rng() * s;
    const hy = rng() * s;
    const glint = rng() > 0.72;
    ctx.strokeStyle = glint ? 'rgba(222,188,152,0.18)' : 'rgba(64,42,26,0.19)';
    ctx.lineWidth = glint ? 0.9 : 1.1;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(
      hx + (rng() - 0.5) * 6,
      hy + 6 + rng() * 6,
      hx + (rng() - 0.5) * 11,
      hy + 12 + rng() * 14
    );
    ctx.stroke();
  }

  cachedArmSkinMaps = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  return cachedArmSkinMaps;
}

/**
 * High-detail 512x512 procedural graphic fingerless tactical glove textures:
 * matte black/charcoal leather, diagonal crimson/white shredder stripes,
 * ribbed crimson wrist cuff, and bone-grey hexagonal center crest emblem plate.
 */
export function getFingerlessGloveMaps(
  accentHex = '#b81d2a',
  plateHex = '#d5d8dc'
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const key = `${accentHex}|${plateHex}`;
  const hit = fingerlessCache.get(key);
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(accentHex.charCodeAt(1) * 97 + 431);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  // Matte black & charcoal tactical base
  ctx.fillStyle = '#18191d';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#c0c0c0';
  rctx.fillRect(0, 0, s, s);

  // Diagonal aggressive crisp white/bone-grey & crimson shredder graphic panels across backhand
  ctx.fillStyle = '#f0f2f4';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.24);
  ctx.lineTo(s * 0.46, s * 0.06);
  ctx.lineTo(s * 0.6, s * 0.46);
  ctx.lineTo(s * 0.12, s * 0.64);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accentHex;
  for (let i = 0; i < 6; i++) {
    const ox = 20 + i * 82;
    ctx.beginPath();
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox + 38, 0);
    ctx.lineTo(ox - 66, s * 0.8);
    ctx.lineTo(ox - 104, s * 0.8);
    ctx.closePath();
    ctx.fill();
  }

  // Dark matte overlay cutout near knuckles for contrast + crisp stitch trim
  ctx.fillStyle = '#111216';
  ctx.fillRect(0, 0, s, s * 0.16);
  ctx.strokeStyle = 'rgba(240,242,245,0.45)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(0, s * 0.165); ctx.lineTo(s, s * 0.165); ctx.stroke();
  ctx.setLineDash([]);

  // Fine tactical leather pebble grain & diagonal ballistic weave
  for (let i = 0; i < 4800; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const v = 86 + Math.floor(rng() * 118);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2.5, 2.5);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.095)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Ribbed crimson-red elastic wrist cuff band at bottom (y > 0.72 * s) with white diagonal racing hash marks
  const cuffY = Math.round(s * 0.72);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, cuffY, s, s - cuffY);
  bctx.fillStyle = '#a0a0a0';
  bctx.fillRect(0, cuffY, s, s - cuffY);
  for (let x = 0; x < s; x += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, cuffY, 3, s - cuffY);
    bctx.fillStyle = '#505050';
    bctx.fillRect(x, cuffY, 3, s - cuffY);
  }
  ctx.fillStyle = '#eef2f5';
  for (let x = -40; x < s + 40; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, cuffY + 26);
    ctx.lineTo(x + 14, cuffY + 26);
    ctx.lineTo(x - 10, s);
    ctx.lineTo(x - 24, s);
    ctx.closePath();
    ctx.fill();
  }
  // Cuff double-stitch border
  ctx.strokeStyle = '#d5d8dc';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  ctx.beginPath(); ctx.moveTo(0, cuffY + 4); ctx.lineTo(s, cuffY + 4); ctx.stroke();
  ctx.setLineDash([]);

  // Center armored bone-grey hexagonal crest plate on back of hand
  const cx = s * 0.5;
  const cy = s * 0.44;
  const hw = 108;
  const hh = 96;
  const drawHex = (g: CanvasRenderingContext2D, scale = 1) => {
    g.beginPath();
    g.moveTo(cx - hw * 0.55 * scale, cy - hh * scale);
    g.lineTo(cx + hw * 0.55 * scale, cy - hh * scale);
    g.lineTo(cx + hw * scale, cy);
    g.lineTo(cx + hw * 0.55 * scale, cy + hh * scale);
    g.lineTo(cx - hw * 0.55 * scale, cy + hh * scale);
    g.lineTo(cx - hw * scale, cy);
    g.closePath();
  };
  drawHex(ctx, 1.0);
  ctx.fillStyle = plateHex;
  ctx.fill();
  ctx.strokeStyle = '#202226';
  ctx.lineWidth = 8;
  ctx.stroke();

  drawHex(bctx, 1.0);
  bctx.fillStyle = '#efefef';
  bctx.fill();
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 8;
  bctx.stroke();

  drawHex(rctx, 1.0);
  rctx.fillStyle = '#484848';
  rctx.fill();

  // Sharp original dark tactical shield / skull-inspired geometric insignia inside hex plate
  ctx.fillStyle = '#181a1f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 58);
  ctx.lineTo(cx + 46, cy - 28);
  ctx.lineTo(cx + 38, cy + 28);
  ctx.lineTo(cx, cy + 60);
  ctx.lineTo(cx - 38, cy + 28);
  ctx.lineTo(cx - 46, cy - 28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = plateHex;
  // Geometric eye slits + chevron fangs
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy - 10); ctx.lineTo(cx - 8, cy - 2); ctx.lineTo(cx - 24, cy + 12); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 30, cy - 10); ctx.lineTo(cx + 8, cy - 2); ctx.lineTo(cx + 24, cy + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy + 22); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx + 16, cy + 22); ctx.lineTo(cx, cy + 36); ctx.closePath(); ctx.fill();
  // Corner micro-rivets on plate
  for (const [rx, ry] of [
    [cx - 56, cy - 72],
    [cx + 56, cy - 72],
    [cx - 56, cy + 72],
    [cx + 56, cy + 72],
  ]) {
    ctx.fillStyle = '#383c42';
    ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill();
    bctx.fillStyle = '#ffffff';
    bctx.beginPath(); bctx.arc(rx, ry, 7, 0, Math.PI * 2); bctx.fill();
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.wrapS = THREE.ClampToEdgeWrapping;
  out.map.wrapT = THREE.ClampToEdgeWrapping;
  fingerlessCache.set(key, out);
  return out;
}

const gloveCuffCache = new Map<
  string,
  { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
>();
const gloveCrestCache = new Map<string, THREE.CanvasTexture>();

/** Seamless horizontal ribbed elastic wrist cuff with diagonal white racing hash marks & double stitch border */
export function getGloveCuffMaps(accentHex = '#b81d2a'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = gloveCuffCache.get(accentHex);
  if (hit) return hit;

  const s = 512;
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, s, s);

  // Fine vertical elastic rib grooves wrapping around the wrist cuff
  for (let x = 0; x < s; x += 10) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, 0, 3, s);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 3, 0, 2, s);
    bctx.fillStyle = '#3c3c3c';
    bctx.fillRect(x, 0, 3, s);
    bctx.fillStyle = '#dcdcdc';
    bctx.fillRect(x + 4, 0, 4, s);
  }

  // Bold diagonal white racing stripes matching the fingerless cuff silhouette
  ctx.fillStyle = '#f0f3f6';
  for (let x = -64; x < s + 64; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, s * 0.24);
    ctx.lineTo(x + 18, s * 0.24);
    ctx.lineTo(x - 16, s * 0.88);
    ctx.lineTo(x - 34, s * 0.88);
    ctx.closePath();
    ctx.fill();
  }

  // Dark upper/lower elastic hem binding & crisp double-stitch dashes
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, s, 40);
  ctx.fillRect(0, s - 34, s, 34);
  ctx.strokeStyle = '#e4e8ec';
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(s, 56);
  ctx.moveTo(0, s - 50);
  ctx.lineTo(s, s - 50);
  ctx.stroke();
  ctx.setLineDash([]);

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.repeat.set(2, 1);
  out.bumpMap.repeat.set(2, 1);
  out.roughnessMap.repeat.set(2, 1);
  gloveCuffCache.set(accentHex, out);
  return out;
}

/** High-contrast 1:1 bone-grey hexagonal emblem plate with original geometric crest insignia & corner rivets */
export function getGloveCrestTexture(accentHex = '#b81d2a', plateHex = '#d5d8dc'): THREE.CanvasTexture {
  const key = `${accentHex}|${plateHex}`;
  const hit = gloveCrestCache.get(key);
  if (hit) return hit;

  const s = 512;
  const [c, ctx] = mkCanvas(s);
  const cx = s * 0.5;
  const cy = s * 0.5;

  // Metallic brushed sheen gradient across beveled shield plate
  const plateGrad = ctx.createLinearGradient(0, 0, s, s);
  plateGrad.addColorStop(0, '#eef1f4');
  plateGrad.addColorStop(0.5, plateHex);
  plateGrad.addColorStop(1, '#9ca4ae');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(0, 0, s, s);

  // Subtle brushed metal armor grain on hex emblem plate
  const rng = seededRand(4021 + accentHex.charCodeAt(1) * 19);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(20,24,28,0.11)';
    ctx.fillRect(rng() * s, rng() * s, 16, 2);
  }

  // Outer dark hexagonal border ring
  const hexPath = (r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  hexPath(228);
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 24;
  ctx.stroke();

  hexPath(192);
  ctx.strokeStyle = '#4e555e';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Sharp original dark geometric tactical shield-crest emblem
  ctx.fillStyle = '#17191e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 134);
  ctx.lineTo(cx + 112, cy - 70);
  ctx.lineTo(cx + 92, cy + 56);
  ctx.lineTo(cx, cy + 144);
  ctx.lineTo(cx - 92, cy + 56);
  ctx.lineTo(cx - 112, cy - 70);
  ctx.closePath();
  ctx.fill();

  // Pale bone-grey stylized angular visor/eye slits & lower teeth chevrons
  ctx.fillStyle = plateHex;
  ctx.beginPath();
  ctx.moveTo(cx - 74, cy - 30);
  ctx.lineTo(cx - 18, cy - 6);
  ctx.lineTo(cx - 58, cy + 30);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 74, cy - 30);
  ctx.lineTo(cx + 18, cy - 6);
  ctx.lineTo(cx + 58, cy + 30);
  ctx.closePath();
  ctx.fill();

  // Crown ridge notches
  ctx.fillRect(cx - 12, cy - 102, 24, 48);
  // Crimson / operator-accent lower diamond chevron
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(cx - 40, cy + 44);
  ctx.lineTo(cx, cy + 12);
  ctx.lineTo(cx + 40, cy + 44);
  ctx.lineTo(cx, cy + 88);
  ctx.closePath();
  ctx.fill();

  // Subtle corner rivet dots around perimeter
  ctx.fillStyle = '#2d3238';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTex(c, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  gloveCrestCache.set(key, tex);
  return tex;
}

const tacticalCharcoalCache = new Map<
  string,
  { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
>();

/** Ultra-dense 1024x1024 pebbled goat-leather, 2x2 carbon knuckle weave, perforated mesh & double-stitched tactical glove PBR maps */
export function getTacticalCharcoalGloveMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('hand');
  if (hit) return hit;

  const s = 1024;
  const rng = seededRand(8831);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  // Rich sunlit graphite-to-black goat leather base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#23262b');
  grad.addColorStop(0.28, '#34383f');
  grad.addColorStop(0.62, '#272a30');
  grad.addColorStop(1, '#191b1f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#bcbcbc'; // semi-matte oiled leather ~0.73 roughness
  rctx.fillRect(0, 0, s, s);

  // Multi-scale pebbled full-grain leather cells (organic micro-hills & deep pore valleys!)
  for (let i = 0; i < 18500; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const rad = 1.6 + rng() * 3.8;
    const bright = rng() > 0.44;
    // Deep valley halo in bump
    bctx.fillStyle = bright ? 'rgba(182,182,182,0.42)' : 'rgba(56,56,56,0.46)';
    bctx.beginPath();
    bctx.ellipse(x, y, rad, rad * (0.7 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
    // Subtle pebbled highlight/shadow in albedo
    ctx.fillStyle = bright ? 'rgba(195,202,212,0.055)' : 'rgba(0,0,0,0.095)';
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.9, rad * 0.65, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    // Micro sheen drop on raised pebble crowns
    const rv = bright ? 132 : 212;
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    rctx.fillRect(x - rad * 0.5, y - rad * 0.5, rad, rad);
  }

  // Fine high-frequency leather pores & worn stress creases
  for (let i = 0; i < 420; i++) {
    const y0 = rng() * s;
    const x0 = rng() * s;
    const len = 36 + rng() * 140;
    const ang = (rng() - 0.5) * 0.35;
    ctx.strokeStyle = rng() > 0.62 ? 'rgba(170,176,184,0.09)' : 'rgba(8,10,12,0.22)';
    ctx.lineWidth = 1.2 + rng() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(
      x0 + Math.cos(ang) * len * 0.5,
      y0 + Math.sin(ang) * len * 0.5 + (rng() - 0.5) * 14,
      x0 + Math.cos(ang) * len,
      y0 + Math.sin(ang) * len
    );
    ctx.stroke();
    bctx.strokeStyle = 'rgba(38,38,38,0.45)';
    bctx.lineWidth = 1.8;
    bctx.stroke();
  }

  // Breathable perforated tactical mesh gusset panel across upper-mid backhand (y = 0.30..0.52)
  for (let y = s * 0.3; y < s * 0.5; y += 12) {
    const off = (Math.floor(y / 12) % 2) * 6;
    for (let x = s * 0.08 + off; x < s * 0.92; x += 12) {
      ctx.fillStyle = 'rgba(10,12,15,0.72)';
      ctx.beginPath();
      ctx.arc(x, y, 2.7, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#1e1e1e';
      bctx.beginPath();
      bctx.arc(x, y, 2.9, 0, Math.PI * 2);
      bctx.fill();
      rctx.fillStyle = '#e8e8e8';
      rctx.beginPath();
      rctx.arc(x, y, 2.9, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  // Molded 2x2 diagonal twill carbon-fiber knuckle band (y = 0.04..0.21)
  const cfStep = 10;
  for (let y = s * 0.04; y < s * 0.21; y += cfStep) {
    for (let x = s * 0.04; x < s * 0.96; x += cfStep) {
      const diag = (Math.floor(x / cfStep) + Math.floor(y / cfStep)) % 2 === 0;
      ctx.fillStyle = diag ? 'rgba(72,78,86,0.42)' : 'rgba(18,20,24,0.52)';
      ctx.fillRect(x, y, cfStep - 1, cfStep - 1);
      bctx.fillStyle = diag ? '#b4b4b4' : '#585858';
      bctx.fillRect(x, y, cfStep - 1, cfStep - 1);
      rctx.fillStyle = diag ? '#4e4e4e' : '#8e8e8e';
      rctx.fillRect(x, y, cfStep - 1, cfStep - 1);
    }
  }

  // Curved horizontal segmented armor flex channels + crisp double-row contrast nylon stitching
  const drawSeamArc = (yCenter: number, sag: number, width: number) => {
    const path = (g: CanvasRenderingContext2D, dy = 0) => {
      g.beginPath();
      g.moveTo(-12, yCenter + sag + dy);
      g.quadraticCurveTo(s * 0.5, yCenter - sag + dy, s + 12, yCenter + sag + dy);
    };
    path(ctx);
    ctx.strokeStyle = '#0f1114';
    ctx.lineWidth = width;
    ctx.stroke();

    // Worn silver-grey leather edge scuff along raised upper rim
    path(ctx, -width * 0.52);
    ctx.strokeStyle = 'rgba(182,188,196,0.16)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Double parallel nylon stitch rows
    for (const dy of [-width * 0.65, width * 0.65]) {
      path(ctx, dy);
      ctx.strokeStyle = 'rgba(215,212,202,0.48)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([12, 9]);
      ctx.stroke();
      path(bctx, dy);
      bctx.strokeStyle = '#ececec';
      bctx.lineWidth = 3.6;
      bctx.setLineDash([12, 9]);
      bctx.stroke();
    }
    ctx.setLineDash([]);
    bctx.setLineDash([]);

    path(bctx);
    bctx.strokeStyle = '#1d1d1d';
    bctx.lineWidth = width;
    bctx.stroke();

    path(rctx);
    rctx.strokeStyle = '#969696';
    rctx.lineWidth = width + 6;
    rctx.stroke();
  };

  drawSeamArc(s * 0.24, 34, 22);
  drawSeamArc(s * 0.55, 42, 24);
  drawSeamArc(s * 0.79, 26, 20);

  // Subtle vertical sculpted ridge & worn knuckle crown sheen highlights
  for (let i = 0; i < 4; i++) {
    const px = s * (0.14 + i * 0.24);
    const pg = ctx.createRadialGradient(px, s * 0.13, 6, px, s * 0.13, 98);
    pg.addColorStop(0, 'rgba(220,226,235,0.16)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(px - 108, 0, 216, s * 0.34);

    const rg = rctx.createRadialGradient(px, s * 0.13, 6, px, s * 0.13, 86);
    rg.addColorStop(0, '#5a5a5a');
    rg.addColorStop(1, 'rgba(188,188,188,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(px - 92, 0, 184, s * 0.28);
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.wrapS = THREE.ClampToEdgeWrapping;
  out.map.wrapT = THREE.ClampToEdgeWrapping;
  tacticalCharcoalCache.set('hand', out);
  return out;
}

/** 512x512 crisp 2x2 diagonal twill carbon-fiber knuckle shell PBR maps */
export function getCarbonKnuckleMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('carbon_knuckle');
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(8873);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#6c6c6c';
  rctx.fillRect(0, 0, s, s);

  const step = 16;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const idx = (Math.floor(x / step) + Math.floor(y / step)) % 4;
      const bright = idx < 2;
      const g = bright ? '#363b42' : '#181b1f';
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, y + 2, step - 4, 4);
      bctx.fillStyle = bright ? '#c4c4c4' : '#4a4a4a';
      bctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      rctx.fillStyle = bright ? '#404040' : '#888888';
      rctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  // Subtle micro combat scuffs across molded hard shell
  for (let i = 0; i < 90; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const len = 8 + rng() * 34;
    const a = rng() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(205,212,220,0.13)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  tacticalCharcoalCache.set('carbon_knuckle', out);
  return out;
}

/** High-detail 1024x1024 pebbled leather & neoprene tactical wrist cuff with double-stitched piping */
export function getTacticalCharcoalCuffMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('cuff');
  if (hit) return hit;

  const s = 1024;
  const rng = seededRand(8839);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#2a2d33');
  grad.addColorStop(0.45, '#1e2126');
  grad.addColorStop(1, '#14161a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, s, s);

  // Pebbled goat leather grain across cuff band
  for (let i = 0; i < 12000; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const rad = 1.5 + rng() * 3.0;
    const bright = rng() > 0.45;
    bctx.fillStyle = bright ? 'rgba(176,176,176,0.4)' : 'rgba(60,60,60,0.4)';
    bctx.beginPath();
    bctx.arc(x, y, rad, 0, Math.PI * 2);
    bctx.fill();
    ctx.fillStyle = bright ? 'rgba(190,196,204,0.048)' : 'rgba(0,0,0,0.09)';
    ctx.beginPath();
    ctx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thick double-stitched edge binding & subtle seam channel
  ctx.fillStyle = '#111316';
  ctx.fillRect(0, 0, s, 56);
  ctx.fillRect(0, s - 64, s, 64);
  for (const sy of [82, 102, s - 88, s - 108]) {
    ctx.strokeStyle = 'rgba(218,214,204,0.45)';
    ctx.lineWidth = 4.5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(s, sy);
    ctx.stroke();
    bctx.strokeStyle = '#eaeaea';
    bctx.lineWidth = 5;
    bctx.setLineDash([18, 12]);
    bctx.beginPath();
    bctx.moveTo(0, sy);
    bctx.lineTo(s, sy);
    bctx.stroke();
  }
  ctx.setLineDash([]);
  bctx.setLineDash([]);

  // Molded horizontal grip fold & Velcro rib channels
  for (const gy of [s * 0.42, s * 0.48, s * 0.54]) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, gy, s, 14);
    ctx.fillStyle = 'rgba(200,206,214,0.09)';
    ctx.fillRect(0, gy - 4, s, 4);
    bctx.fillStyle = '#242424';
    bctx.fillRect(0, gy, s, 14);
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.repeat.set(2, 1);
  out.bumpMap.repeat.set(2, 1);
  out.roughnessMap.repeat.set(2, 1);
  tacticalCharcoalCache.set('cuff', out);
  return out;
}

/** Rich satin-varnished laminated walnut/mahogany rifle furniture PBR maps */
export function getWoodFurnitureMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('walnut_wood');
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(4409);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#6c3422';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#8c8c8c'; // satin varnished wood sheen
  rctx.fillRect(0, 0, s, s);

  // Flowing laminated hardwood grain bands
  for (let y = 0; y < s; y += 2) {
    const wave = Math.sin(y * 0.085) * 0.5 + Math.sin(y * 0.24 + 1.4) * 0.35 + (rng() - 0.5) * 0.25;
    const r = Math.round(92 + wave * 34);
    const g = Math.round(44 + wave * 18);
    const b = Math.round(28 + wave * 12);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, s, 2);

    const bv = Math.round(128 + wave * 38);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, s, 2);

    const rv = Math.round(126 - wave * 30);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, s, 2);
  }
  // Fine elongated wood pores & dark growth streaks
  for (let i = 0; i < 620; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const w = 24 + rng() * 96;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(34,14,8,0.28)' : 'rgba(156,82,52,0.18)';
    ctx.fillRect(x, y, w, 1.8);
    bctx.fillStyle = 'rgba(42,42,42,0.34)';
    bctx.fillRect(x, y, w, 1.6);
  }
  // Subtle palm wear darkening near edges
  const wear = ctx.createLinearGradient(0, s * 0.55, 0, s);
  wear.addColorStop(0, 'rgba(28,12,8,0)');
  wear.addColorStop(1, 'rgba(28,12,8,0.38)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, s, s);

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  tacticalCharcoalCache.set('walnut_wood', out);
  return out;
}

/** Realistic dark-navy ripstop cotton combat shirt fabric PBR maps (matches FID operator) */
export function getNavyShirtMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('navy_shirt');
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(5107);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#253147';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#e6e6e6'; // matte cotton/ripstop
  rctx.fillRect(0, 0, s, s);

  // Ripstop grid + diagonal twill weave
  for (let i = 0; i < s; i += 4) {
    ctx.fillStyle = i % 16 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, i, s, 1);
    ctx.fillRect(i, 0, 1, s);
    bctx.fillStyle = i % 16 === 0 ? '#a8a8a8' : '#707070';
    bctx.fillRect(0, i, s, 1);
    bctx.fillRect(i, 0, 1, s);
  }
  // Soft cloth crease waves & shoulder wear mottling
  for (let i = 0; i < 42; i++) {
    const y = rng() * s;
    const x1 = rng() * s * 0.35;
    const w = 110 + rng() * 240;
    const h = 16 + rng() * 22;
    const fg = ctx.createLinearGradient(0, y - h, 0, y + h);
    const bright = rng() > 0.48;
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, bright ? 'rgba(92,112,148,0.14)' : 'rgba(10,16,28,0.28)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(x1, y - h, w, h * 2);

    const bg = bctx.createLinearGradient(0, y - h, 0, y + h);
    bg.addColorStop(0, 'rgba(128,128,128,0)');
    bg.addColorStop(0.5, bright ? 'rgba(205,205,205,0.42)' : 'rgba(54,54,54,0.44)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.fillRect(x1, y - h, w, h * 2);
  }
  // Micro fiber grain
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(rng() * s, rng() * s, 2, 2);
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.repeat.set(2, 2);
  out.bumpMap.repeat.set(2, 2);
  out.roughnessMap.repeat.set(2, 2);
  tacticalCharcoalCache.set('navy_shirt', out);
  return out;
}

/** 1000D Olive-Drab Cordura ballistic nylon vest & helmet cover PBR maps */
export function getMolleCorduraMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('molle_cordura');
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(5209);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#4e553e';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, s, s);

  // Heavy ballistic Cordura crosshatch basketweave
  for (let y = 0; y < s; y += 6) {
    for (let x = 0; x < s; x += 6) {
      const parity = ((x / 6) + (y / 6)) % 2 === 0;
      ctx.fillStyle = parity ? 'rgba(255,255,255,0.036)' : 'rgba(0,0,0,0.068)';
      ctx.fillRect(x, y, 5, 5);
      bctx.fillStyle = parity ? '#a4a4a4' : '#5e5e5e';
      bctx.fillRect(x, y, 5, 5);
    }
  }
  // Subtle desert dust weathering & seam edge abrasion
  for (let i = 0; i < 650; i++) {
    const cx = rng() * s;
    const cy = rng() * s;
    const rad = 10 + rng() * 28;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, rng() > 0.5 ? 'rgba(155,140,108,0.06)' : 'rgba(22,26,18,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Horizontal webbing stitch lines
  for (let y = 32; y < s; y += 64) {
    ctx.strokeStyle = 'rgba(26,30,22,0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(182,174,142,0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.lineTo(s, y + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    bctx.strokeStyle = '#363636';
    bctx.lineWidth = 5;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(s, y);
    bctx.stroke();
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.repeat.set(2, 2);
  out.bumpMap.repeat.set(2, 2);
  out.roughnessMap.repeat.set(2, 2);
  tacticalCharcoalCache.set('molle_cordura', out);
  return out;
}

/** Warm stone-grey / light-khaki tactical ripstop cargo trousers PBR maps */
export function getKhakiCargoMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('khaki_cargo');
  if (hit) return hit;

  const s = 512;
  const rng = seededRand(5311);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#a39d90';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#e8e8e8';
  rctx.fillRect(0, 0, s, s);

  // Ripstop micro-grid
  for (let i = 0; i < s; i += 14) {
    ctx.fillStyle = 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, i, s, 1);
    ctx.fillRect(i, 0, 1, s);
    bctx.fillStyle = '#9a9a9a';
    bctx.fillRect(0, i, s, 1);
    bctx.fillRect(i, 0, 1, s);
  }
  // Natural trouser fold creases & subtle knee/shin dust darkening
  for (let i = 0; i < 46; i++) {
    const y = rng() * s;
    const x1 = rng() * s * 0.4;
    const w = 100 + rng() * 250;
    const h = 14 + rng() * 24;
    const bright = rng() > 0.5;
    const cg = ctx.createLinearGradient(0, y - h, 0, y + h);
    cg.addColorStop(0, 'rgba(0,0,0,0)');
    cg.addColorStop(0.5, bright ? 'rgba(218,210,196,0.16)' : 'rgba(64,58,48,0.22)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(x1, y - h, w, h * 2);

    const bg = bctx.createLinearGradient(0, y - h, 0, y + h);
    bg.addColorStop(0, 'rgba(128,128,128,0)');
    bg.addColorStop(0.5, bright ? 'rgba(212,212,212,0.45)' : 'rgba(54,54,54,0.46)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.fillRect(x1, y - h, w, h * 2);
  }
  // Fine twill texture noise
  for (let i = 0; i < 4800; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(48,42,32,0.045)';
    ctx.fillRect(rng() * s, rng() * s, 2, 2);
  }

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  out.map.repeat.set(2, 2);
  out.bumpMap.repeat.set(2, 2);
  out.roughnessMap.repeat.set(2, 2);
  tacticalCharcoalCache.set('khaki_cargo', out);
  return out;
}

/** Oiled black pebble-grain tactical combat boot leather PBR maps */
export function getBootLeatherMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const hit = tacticalCharcoalCache.get('boot_leather');
  if (hit) return hit;

  const s = 256;
  const rng = seededRand(5413);
  const [c, ctx] = mkCanvas(s);
  const [bc, bctx] = mkCanvas(s);
  const [rc, rctx] = mkCanvas(s);

  ctx.fillStyle = '#1b1d20';
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#929292'; // subtle oiled leather sheen
  rctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 4200; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const v = 90 + Math.floor(rng() * 80);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = rng() > 0.72 ? 'rgba(130,118,98,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Dust scuff near lower welt edge
  const dust = ctx.createLinearGradient(0, s * 0.65, 0, s);
  dust.addColorStop(0, 'rgba(132,118,94,0)');
  dust.addColorStop(1, 'rgba(132,118,94,0.28)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, s * 0.65, s, s * 0.35);

  const out = {
    map: finalizeTex(c, true),
    bumpMap: finalizeTex(bc, false),
    roughnessMap: finalizeTex(rc, false),
  };
  tacticalCharcoalCache.set('boot_leather', out);
  return out;
}
