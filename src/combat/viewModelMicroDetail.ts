import * as THREE from 'three';
import { WeaponId } from '../core/types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Adds museum-grade photorealistic close-up micro-detail to BOTH first-person arms & wrists:
 * - Individual forearm skin micro-hairs catching grazing sunlight (instanced, 1 draw call)
 * - Subtle bifurcating subcutaneous dorsal forearm veins
 * - Heavy nylon cross-stitching dashes around fingerless glove cuff hems & backhand armor
 * - Hex carbon-knuckle armor rivets & Velcro micro-ribs
 * - Right-wrist braided paracord survival bracelet with steel shackle clasp
 * - Sapphire crystal dome lens + ticking sweep second-hand pivot hint on left watch
 */
export function addHandMicroDetail(
  arm: THREE.Group,
  wrist: THREE.Group,
  isRight: boolean,
  steelMat: THREE.Material,
  darkMat: THREE.Material,
  skinMat: THREE.MeshStandardMaterial,
  forearm?: THREE.Object3D
): void {
  const s = isRight ? 1 : -1;
  const rand = seededRand(isRight ? 7001 : 7002);
  const dummy = new THREE.Object3D();
  const skinTarget: THREE.Object3D = forearm ?? arm;
  const zOffset = forearm ? 0 : 0.158;

  // Sculpted forearm radial lookup matching anatomical LatheGeometry profile
  const forearmRadiusAt = (lz: number): number => {
    const t = THREE.MathUtils.clamp(lz / 0.62, 0, 1);
    if (t < 0.12) return THREE.MathUtils.lerp(0.039, 0.0425, t / 0.12);
    if (t < 0.36) return THREE.MathUtils.lerp(0.0425, 0.0565, (t - 0.12) / 0.24);
    if (t < 0.62) return THREE.MathUtils.lerp(0.0565, 0.0665, (t - 0.36) / 0.26);
    return THREE.MathUtils.lerp(0.0665, 0.0725, (t - 0.62) / 0.38);
  };

  // 1. Subcutaneous forearm veins (flush along angled sculpted bare forearm skin)
  const veinColor = new THREE.Color(skinMat.color).lerp(new THREE.Color(0x3b5862), 0.36);
  const veinMat = new THREE.MeshStandardMaterial({
    color: veinColor,
    roughness: 0.58,
    metalness: 0.03,
    transparent: true,
    opacity: 0.28,
  });
  const veinOffsets: [number, number, number][] = [
    [s * -0.28, 0.01, 0.19],
    [s * 0.08, 0.02, 0.24],
    [s * 0.42, 0.03, -0.14],
    [s * -0.58, 0.02, 0.31],
  ];
  for (const [angBase, zStart, rz] of veinOffsets) {
    const pts: THREE.Vector3[] = [];
    for (let p = 0; p < 4; p++) {
      const lz = zStart + p * 0.065;
      const r = forearmRadiusAt(lz) - 0.0004;
      const a = angBase + (p % 2 === 1 ? s * 0.08 * Math.sin(rz * 10) : -s * 0.04);
      pts.push(new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, lz + zOffset));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const vein = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0014, 6, false), veinMat);
    skinTarget.add(vein);
  }

  // 2. 780 Instanced ultra-fine forearm micro-hairs catching grazing sunlight (1 draw call!)
  const hairGeo = new THREE.BoxGeometry(0.00048, 0.00048, 0.0085);
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1b,
    roughness: 0.82,
    metalness: 0.02,
    transparent: true,
    opacity: 0.38,
  });
  const hairCount = 780;
  const hairs = new THREE.InstancedMesh(hairGeo, hairMat, hairCount);
  for (let i = 0; i < hairCount; i++) {
    const ang = (rand() - 0.5) * Math.PI * 1.45;
    const lz = 0.015 + rand() * 0.255;
    const rad = forearmRadiusAt(lz) + 0.0005;
    const x = Math.sin(ang) * rad;
    const y = Math.cos(ang) * rad;
    dummy.position.set(x, y, lz + zOffset);
    dummy.rotation.set(0.24 + (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.4, -ang);
    dummy.scale.setScalar(0.62 + rand() * 0.92);
    dummy.updateMatrix();
    hairs.setMatrixAt(i, dummy.matrix);
  }
  hairs.instanceMatrix.needsUpdate = true;
  skinTarget.add(hairs);

  // 3a. 128 Cuff hem heavy nylon cross-stitches attached to ARM so they never separate during wrist flexion!
  const stitchGeo = new THREE.BoxGeometry(0.00135, 0.0011, 0.0044);
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0xd6cdc0, roughness: 0.88, metalness: 0.05 });
  const cuffStitchCount = 128;
  const cuffStitches = new THREE.InstancedMesh(stitchGeo, stitchMat, cuffStitchCount);
  let csi = 0;
  for (let i = 0; i < 64 && csi < cuffStitchCount; i++) {
    const a = (i / 64) * Math.PI * 2;
    dummy.position.set(Math.sin(a) * 0.0446, Math.cos(a) * 0.0446 - 0.004, 0.061);
    dummy.rotation.set(0, 0, -a);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cuffStitches.setMatrixAt(csi++, dummy.matrix);
  }
  for (let i = 0; i < 64 && csi < cuffStitchCount; i++) {
    const a = (i / 64) * Math.PI * 2;
    dummy.position.set(Math.sin(a) * 0.0459, Math.cos(a) * 0.0459 - 0.004, 0.123);
    dummy.rotation.set(0, 0, -a);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cuffStitches.setMatrixAt(csi++, dummy.matrix);
  }
  cuffStitches.instanceMatrix.needsUpdate = true;
  arm.add(cuffStitches);

  // 3b. 132 Backhand & double-row knuckle-border tactical stitches attached to WRIST
  const stitchCount = 132;
  const stitches = new THREE.InstancedMesh(stitchGeo, stitchMat, stitchCount);
  let si = 0;
  // Dorsal backhand perimeter seam (68 stitches)
  for (let i = 0; i < 68 && si < stitchCount; i++) {
    const t = i / 68;
    const edge = Math.floor(t * 4);
    const f = (t * 4) % 1;
    let sx = 0;
    let sz = 0;
    if (edge === 0) {
      sx = THREE.MathUtils.lerp(-0.032, 0.032, f);
      sz = -0.026;
    } else if (edge === 1) {
      sx = 0.032;
      sz = THREE.MathUtils.lerp(-0.026, 0.056, f);
    } else if (edge === 2) {
      sx = THREE.MathUtils.lerp(0.032, -0.032, f);
      sz = 0.056;
    } else {
      sx = -0.032;
      sz = THREE.MathUtils.lerp(0.056, -0.026, f);
    }
    dummy.position.set(sx, 0.0226, sz);
    dummy.rotation.set(0, edge % 2 === 0 ? Math.PI / 2 : 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stitches.setMatrixAt(si++, dummy.matrix);
  }
  // Double-row knuckle-border tactical stitching (64 stitches)
  for (let i = 0; i < 64 && si < stitchCount; i++) {
    const row = i < 32 ? 0 : 1;
    const f = (i % 32) / 31;
    dummy.position.set(THREE.MathUtils.lerp(-0.031, 0.031, f), 0.0242, row === 0 ? -0.0155 : -0.0085);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.setScalar(0.92);
    dummy.updateMatrix();
    stitches.setMatrixAt(si++, dummy.matrix);
  }
  stitches.instanceMatrix.needsUpdate = true;
  wrist.add(stitches);

  // 4. Micro carbon-knuckle armor rivets & palm silicone grip beads (128 studs, 1 draw call!)
  const studGeo = new THREE.CylinderGeometry(0.0015, 0.0018, 0.0022, 6);
  const studs = new THREE.InstancedMesh(studGeo, steelMat, 128);
  let ri = 0;
  for (let r = 0; r < 24 && ri < 128; r++) {
    const f = r / 23;
    dummy.position.set(THREE.MathUtils.lerp(-0.029, 0.029, f), 0.0248, -0.024 + (r % 2) * 0.0042);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    studs.setMatrixAt(ri++, dummy.matrix);
  }
  // Dense anti-slip palm silicone micro-dots (104 dots across palmar patch)
  while (ri < 128) {
    const px = (rand() - 0.5) * 0.058;
    const pz = -0.021 + rand() * 0.072;
    dummy.position.set(px, -0.0238, pz);
    dummy.rotation.set(Math.PI, 0, 0);
    dummy.scale.setScalar(1.15);
    dummy.updateMatrix();
    studs.setMatrixAt(ri++, dummy.matrix);
  }
  studs.instanceMatrix.needsUpdate = true;
  wrist.add(studs);

  // 5. Right wrist braided olive/charcoal paracord survival bracelet with steel shackle clasp
  if (isRight) {
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b4432, roughness: 0.94, metalness: 0.04 });
    const wz = 0.156;
    const cordGeo = new THREE.TorusGeometry(0.0425, 0.0038, 8, 28);
    for (const dz of [-0.008, 0, 0.008]) {
      const braid = new THREE.Mesh(cordGeo, dz === 0 ? darkMat : cordMat);
      braid.position.set(0, -0.004, wz + dz);
      arm.add(braid);
    }
    // Knot ridges around bracelet
    const knotGeo = new THREE.BoxGeometry(0.0045, 0.009, 0.021);
    const knots = new THREE.InstancedMesh(knotGeo, cordMat, 18);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      dummy.position.set(Math.sin(a) * 0.045, Math.cos(a) * 0.045 - 0.004, wz);
      dummy.rotation.set(0, 0, -a);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      knots.setMatrixAt(k, dummy.matrix);
    }
    knots.instanceMatrix.needsUpdate = true;
    arm.add(knots);
    // Steel U-shackle clasp on top
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.024), steelMat);
    clasp.position.set(0, 0.043, wz);
    arm.add(clasp);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.022, 8), steelMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.043, wz + 0.013);
    arm.add(pin);
  } else {
    // 6. Left wrist watch sapphire crystal dome glass & micro knurled side bezel ring
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2e8ff,
      roughness: 0.04,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      clearcoat: 1.0,
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.0162, 20, 10, 0, Math.PI * 2, 0, Math.PI / 4), glassMat);
    lens.position.set(0, 0.0412, 0.158);
    arm.add(lens);
  }
}

function makeSerialPlateTexture(id: WeaponId): THREE.CanvasTexture {
  const labels: Record<WeaponId, [string, string]> = {
    vx9: ['VX-9 CARBINE', '5.56x45 NATO // SN-0492'],
    breaker12: ['BREAKER-12', '12 GAUGE // SN-1184'],
    sparrow: ['SPARROW .45', '.45 ACP // SN-3307'],
    longbow: ['LONGBOW DMR', '7.62x51 WIN // SN-0071'],
    skylance: ['SKYLANCE AA', '84MM IR // SN-9012'],
  };
  const [title, sub] = labels[id];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1f25';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#9aa3ae';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#e6ecf2';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(title, 16, 29);
  ctx.fillStyle = '#98a6b5';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(sub, 16, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * Adds photorealistic close-up mechanical micro-detail onto every single weapon rig:
 * - 360 instanced diamond-knurled stipple grip studs along BOTH flanks of pistol grip
 * - Curved machined trigger, trigger guard bow, bolt catch paddle & takedown pins
 * - High-resolution laser-etched metallic serial/caliber plate on receiver side
 * - Brass cartridge top round visible inside ejection port
 * - Tactical QD sling swivel loop & heat-blued barrel muzzle crown ring
 * - Coiled braided laser pressure-switch cable along upper rail
 */
export function addWeaponMicroDetail(
  id: WeaponId,
  root: THREE.Group,
  steelMat: THREE.Material,
  secondaryMat: THREE.Material,
  accentMat: THREE.Material
): void {
  const dummy = new THREE.Object3D();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4ae4f, roughness: 0.24, metalness: 0.94 });
  const heatBlueMat = new THREE.MeshStandardMaterial({ color: 0x3a4864, roughness: 0.28, metalness: 0.9 });

  // 1. 360 Diamond-knurled grip stipple micro-studs along pistol grip (1 draw call!)
  const stipGeo = new THREE.TetrahedronGeometry(0.0017, 0);
  const stipCount = 360;
  const stip = new THREE.InstancedMesh(stipGeo, secondaryMat, stipCount);
  const isPistol = id === 'sparrow';
  const gripZ = isPistol ? 0.015 : id === 'skylance' ? -0.1 : 0.02;
  const gripY = isPistol ? -0.055 : -0.08;
  const halfW = isPistol ? 0.016 : 0.0178;
  let si = 0;
  for (let side = -1; side <= 1; side += 2) {
    for (let row = 0; row < 15 && si < stipCount; row++) {
      for (let col = 0; col < 12 && si < stipCount; col++) {
        const fy = row / 14 - 0.5;
        const fz = col / 11 - 0.5;
        const zOff = gripZ + fz * 0.036 + fy * -0.02;
        dummy.position.set(side * halfW, gripY + fy * 0.078, zOff);
        dummy.rotation.set(0, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI / 4);
        dummy.scale.setScalar(0.95);
        dummy.updateMatrix();
        stip.setMatrixAt(si++, dummy.matrix);
      }
    }
  }
  stip.instanceMatrix.needsUpdate = true;
  root.add(stip);

  // 2. Machined trigger guard bow, curved trigger shoe, bolt catch & takedown detent pins
  const guardZ = isPistol ? -0.02 : -0.04;
  const guardY = isPistol ? -0.024 : -0.044;
  const guardBot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.044), secondaryMat);
  guardBot.position.set(0, guardY - 0.02, guardZ);
  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.0045), secondaryMat);
  guardFront.position.set(0, guardY - 0.009, guardZ - 0.02);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.022, 0.007), steelMat);
  trigger.position.set(0, guardY - 0.004, guardZ - 0.004);
  trigger.rotation.x = 0.34;
  root.add(guardBot, guardFront, trigger);

  // Ambidextrous takedown pins + bolt release paddle
  for (const pz of [-0.01, -0.15]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.064, 8), steelMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, -0.014, pz);
    root.add(pin);
  }
  const boltCatch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.014), steelMat);
  boltCatch.position.set(-0.03, 0.004, -0.075);
  root.add(boltCatch);

  // 3. Laser-etched metallic serial/caliber plate bolted to receiver left flank
  const plateTex = makeSerialPlateTexture(id);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.34,
    metalness: 0.72,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.014), plateMat);
  plate.rotation.y = -Math.PI / 2;
  plate.position.set(isPistol ? -0.019 : -0.0305, isPistol ? 0.012 : 0.012, isPistol ? -0.055 : -0.08);
  root.add(plate);

  // 4. Visible gleaming brass cartridge peeking inside ejection port (non-launcher weapons)
  if (id !== 'skylance') {
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0044, 0.034, 8), brassMat);
    casing.rotation.x = Math.PI / 2;
    casing.position.set(isPistol ? 0.016 : 0.024, 0.016, -0.08);
    root.add(casing);
  }

  // 5. Rear QD tactical sling swivel loop + steel anchor
  const swivel = new THREE.Mesh(new THREE.TorusGeometry(0.0095, 0.0022, 6, 14), steelMat);
  swivel.rotation.y = Math.PI / 2;
  swivel.position.set(-0.032, -0.012, 0.055);
  root.add(swivel);

  // 6. Braided PEQ laser pressure-switch wire running along upper handguard + heat-blued barrel collar
  if (id === 'vx9' || id === 'longbow') {
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.026, 0.026, -0.36),
      new THREE.Vector3(0.028, 0.036, -0.29),
      new THREE.Vector3(0.024, 0.044, -0.22),
      new THREE.Vector3(0.012, 0.046, -0.17),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 10, 0.002, 5, false),
      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.86 })
    );
    root.add(cable);
    const blueCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0145, 0.0145, 0.016, 14),
      heatBlueMat
    );
    blueCollar.rotation.x = Math.PI / 2;
    blueCollar.position.set(0, 0.008, id === 'vx9' ? -0.57 : -0.72);
    root.add(blueCollar);
  }

  // 7. Tiny machined front iron backup sight blade glow pip
  if (id !== 'skylance') {
    const pip = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), accentMat);
    pip.position.set(0, isPistol ? 0.036 : 0.055, isPistol ? -0.165 : -0.455);
    root.add(pip);
  }
}
