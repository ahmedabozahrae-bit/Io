import * as THREE from 'three';

export interface EnemyPalette {
  armour: THREE.MeshStandardMaterial;
  armourDark: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  visor: THREE.MeshStandardMaterial;
  vent: THREE.MeshStandardMaterial;
  shield: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function buildHexArmorMaps(): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 256;
  const cA = document.createElement('canvas');
  const cH = document.createElement('canvas');
  const cR = document.createElement('canvas');
  cA.width = cH.width = cR.width = size;
  cA.height = cH.height = cR.height = size;
  const aCtx = cA.getContext('2d')!;
  const hCtx = cH.getContext('2d')!;
  const rCtx = cR.getContext('2d')!;

  aCtx.fillStyle = '#2d333b';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a4a4a4';
  rCtx.fillRect(0, 0, size, size);

  // Subtle tactical micro-hex weave
  const r = 10;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  aCtx.strokeStyle = 'rgba(12,15,19,0.55)';
  aCtx.lineWidth = 1.6;
  hCtx.strokeStyle = '#303030';
  hCtx.lineWidth = 2.0;
  rCtx.strokeStyle = '#dcdcdc';
  rCtx.lineWidth = 2.0;

  for (let gx = -1; gx < size / dx + 2; gx++) {
    for (let gy = -1; gy < size / dy + 2; gy++) {
      const cx = gx * dx;
      const cy = gy * dy + (gx % 2 === 0 ? 0 : dy * 0.5);
      for (const ctx of [aCtx, hCtx, rCtx]) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i;
          const px = cx + Math.cos(ang) * (r - 0.6);
          const py = cy + Math.sin(ang) * (r - 0.6);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  // Diagonal wear & edge scratches
  let seed = 919;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 24;
    const ang = (rand() - 0.5) * 1.2;
    aCtx.strokeStyle = 'rgba(140,152,166,0.16)';
    aCtx.lineWidth = 1.1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();
    rCtx.strokeStyle = 'rgba(48,48,48,0.45)';
    rCtx.lineWidth = 1.3;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rCtx.stroke();
  }

  // Fast Sobel normal conversion
  const src = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const dstImg = nCtx.createImageData(size, size);
  const dst = dstImg.data;
  const smp = (x: number, y: number) => src[((((y + size) % size) * size) + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (smp(x + 1, y) - smp(x - 1, y)) * 2.4;
      const ny = (smp(x, y + 1) - smp(x, y - 1)) * 2.4;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * size + x) * 4;
      dst[i] = Math.round((-nx * inv * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);

  const albedo = new THREE.CanvasTexture(cA);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.colorSpace = THREE.SRGBColorSpace;

  const normal = new THREE.CanvasTexture(nCanvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(3, 3);
  normal.colorSpace = THREE.NoColorSpace;

  const rough = new THREE.CanvasTexture(cR);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(3, 3);
  rough.colorSpace = THREE.NoColorSpace;

  return { albedo, normal, rough };
}

export function createEnemyPalette(): EnemyPalette {
  const hex = buildHexArmorMaps();

  const armour = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hex.albedo,
    normalMap: hex.normal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: hex.rough,
    roughness: 0.65,
    metalness: 0.42,
  });
  const armourDark = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    normalMap: hex.normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: hex.rough,
    roughness: 0.72,
    metalness: 0.34,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x525b68,
    normalMap: hex.normal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: hex.rough,
    roughness: 0.3,
    metalness: 0.88,
  });
  const visor = new THREE.MeshStandardMaterial({
    color: 0xff2838,
    emissive: 0xe52d3c,
    emissiveIntensity: 2.5,
    roughness: 0.12,
    metalness: 0.25,
  });
  const vent = new THREE.MeshStandardMaterial({
    color: 0xff4656,
    emissive: 0xe52d3c,
    emissiveIntensity: 3.1,
    roughness: 0.2,
    metalness: 0.3,
  });
  const shield = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    armour,
    armourDark,
    metal,
    visor,
    vent,
    shield,
    dispose: () => {
      hex.albedo.dispose();
      hex.normal.dispose();
      hex.rough.dispose();
      armour.dispose();
      armourDark.dispose();
      metal.dispose();
      visor.dispose();
      vent.dispose();
      shield.dispose();
    },
  };
}
