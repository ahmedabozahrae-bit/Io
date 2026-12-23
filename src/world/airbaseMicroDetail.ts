import * as THREE from 'three';
import { PhysicsWorld } from '../core/physics';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface AirbaseMicroDetailHandle {
  update: (dt: number, elapsed: number, rainIntensity: number, windStrength: number) => void;
  dispose: () => void;
}

interface PlumeParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
}

interface Hawk {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  angle: number;
  speed: number;
  radX: number;
  radZ: number;
  alt: number;
  phase: number;
}

export function buildAirbaseMicroDetail(
  parent: THREE.Group,
  physics: PhysicsWorld,
  maxAniso: number
): AirbaseMicroDetailHandle {
  const g = new THREE.Group();
  parent.add(g);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(x: T): T => {
    geos.push(x);
    return x;
  };
  const trackMat = <T extends THREE.Material>(x: T): T => {
    mats.push(x);
    return x;
  };
  const trackTex = <T extends THREE.Texture>(x: T): T => {
    textures.push(x);
    return x;
  };

  const rand = seededRand(99173);
  const aniso = Math.min(8, Math.max(1, maxAniso));
  const dummy = new THREE.Object3D();

  // Shared PBR Materials
  const heliBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4238, roughness: 0.64, metalness: 0.36 })
  );
  const heliDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.42, metalness: 0.78 })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10222f,
      roughness: 0.08,
      metalness: 0.92,
      transparent: true,
      opacity: 0.76,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x626b76, roughness: 0.38, metalness: 0.82 })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.46, metalness: 0.84 })
  );
  const redToolMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb92228, roughness: 0.36, metalness: 0.46 })
  );
  const yellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.46, metalness: 0.2 })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x866848, roughness: 0.9, metalness: 0.02 })
  );
  const oliveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b553b, roughness: 0.72, metalness: 0.28 })
  );
  const navRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2838 }));
  const navGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const amberGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa28 }));

  // ------------------------------------------------------------------
  // 1. Hero Parked Tactical Stealth Utility Helicopter on West Helipad
  // ------------------------------------------------------------------
  const heli = new THREE.Group();
  heli.position.set(-40, 0.08, 34);
  heli.rotation.y = 0.52;

  // Main armored fuselage & lower keel
  const hHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 1.65, 2.25)), heliBodyMat);
  hHull.position.set(0.2, 1.55, 0);
  hHull.castShadow = true;
  hHull.receiveShadow = true;
  heli.add(hHull);
  const hNose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.18, 2.5, 6)), heliBodyMat);
  hNose.rotation.z = -Math.PI / 2;
  hNose.position.set(4.1, 1.32, 0);
  hNose.scale.set(0.75, 1, 1);
  heli.add(hNose);
  // FLIR electro-optical gimbal dome under nose
  const flir = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), heliDarkMat);
  flir.position.set(4.55, 0.72, 0);
  heli.add(flir);
  const flirLens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), glassMat);
  flirLens.position.set(4.78, 0.72, 0);
  heli.add(flirLens);

  // Sloped armored cockpit canopy + mullions
  const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.05, 2.02)), glassMat);
  canopy.position.set(2.55, 1.88, 0);
  canopy.rotation.z = -0.34;
  heli.add(canopy);
  const mullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.12, 0.08)), heliDarkMat);
  mullion.position.set(3.22, 1.88, 0);
  mullion.rotation.z = -0.34;
  heli.add(mullion);

  // Side armored doors + sliding rail + stub pylons with quad rocket pods
  for (const side of [-1, 1]) {
    const doorRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.1, 0.12)), heliDarkMat);
    doorRail.position.set(0.3, 2.28, side * 1.15);
    heli.add(doorRail);

    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.22, 1.75)), heliBodyMat);
    wing.position.set(0.75, 1.5, side * 1.95);
    wing.rotation.x = side * 0.08;
    heli.add(wing);

    // Rocket pod cylinder
    const pod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.45, 12)), heliDarkMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(0.9, 1.24, side * 2.38);
    heli.add(pod);
    const podFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12)), steelMat);
    podFace.rotation.z = Math.PI / 2;
    podFace.position.set(1.62, 1.24, side * 2.38);
    heli.add(podFace);

    // Nav light on wingtip
    const navTip = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.09, 8, 8)),
      side < 0 ? navRedMat : navGreenMat
    );
    navTip.position.set(0.8, 1.52, side * 2.86);
    heli.add(navTip);

    // Twin top turbo-shaft engine nacelles + IR exhaust shroud
    const eng = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.38, 2.7, 10)), heliBodyMat);
    eng.rotation.z = Math.PI / 2;
    eng.position.set(0.15, 2.66, side * 0.72);
    heli.add(eng);
    const exhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.34, 0.55, 8)), heliDarkMat);
    exhaust.rotation.z = Math.PI / 2 - 0.18;
    exhaust.position.set(-1.35, 2.72, side * 0.72);
    heli.add(exhaust);

    // Steel landing skids + cross struts
    const skid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 8)), heliDarkMat);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.65, 0.12, side * 1.25);
    heli.add(skid);
    const skidTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 8)), heliDarkMat);
    skidTip.rotation.z = 0.85;
    skidTip.position.set(3.25, 0.36, side * 1.25);
    heli.add(skidTip);
    for (const sx of [-0.75, 1.85]) {
      const strut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.92, 6)), steelMat);
      strut.position.set(sx, 0.52, side * 1.04);
      strut.rotation.x = side * 0.38;
      heli.add(strut);
    }
  }

  // Tail boom + horizontal stabilator + swept vertical fin + yellow tip stripe
  const boom = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.62, 6.2, 8)), heliBodyMat);
  boom.rotation.z = Math.PI / 2 + 0.04;
  boom.position.set(-5.35, 1.82, 0);
  boom.castShadow = true;
  heli.add(boom);
  const hStab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.14, 2.8)), heliBodyMat);
  hStab.position.set(-7.6, 1.72, 0);
  heli.add(hStab);
  const vFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 2.35, 0.24)), heliBodyMat);
  vFin.position.set(-8.2, 2.55, 0);
  vFin.rotation.z = 0.28;
  heli.add(vFin);
  const finStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.3, 0.27)), yellowMat);
  finStripe.position.set(-8.45, 3.35, 0);
  finStripe.rotation.z = 0.28;
  heli.add(finStripe);
  const tailBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 8, 8)), amberGlowMat);
  tailBeacon.position.set(-8.62, 3.72, 0);
  heli.add(tailBeacon);

  // Main 4-blade rotor assembly (slowly windmilling with wind)
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.35, 3.22, 0);
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.68, 10)), heliDarkMat);
  mast.position.y = -0.34;
  mainRotor.add(mast);
  const hubCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.24, 12)), heliDarkMat);
  mainRotor.add(hubCap);
  const mBladeGeo = trackGeo(new THREE.BoxGeometry(6.4, 0.05, 0.34));
  const mTipGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.055, 0.35));
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = (i / 4) * Math.PI * 2;
    const bl = new THREE.Mesh(mBladeGeo, heliDarkMat);
    bl.position.x = 3.25;
    bl.rotation.x = 0.08;
    bl.castShadow = true;
    holder.add(bl);
    const tip = new THREE.Mesh(mTipGeo, yellowMat);
    tip.position.x = 6.12;
    tip.rotation.x = 0.08;
    holder.add(tip);
    mainRotor.add(holder);
  }
  heli.add(mainRotor);

  // Tail anti-torque 4-blade rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-8.38, 2.7, 0.32);
  const tBladeGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.14, 0.04));
  for (let i = 0; i < 2; i++) {
    const tb = new THREE.Mesh(tBladeGeo, heliDarkMat);
    tb.rotation.z = (i * Math.PI) / 2;
    tailRotor.add(tb);
  }
  heli.add(tailRotor);

  // Whip comms antennas on spine
  for (const ax of [-2.2, -3.1]) {
    const ant = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.025, 1.35, 5)), darkSteelMat);
    ant.position.set(ax, 2.85, 0.25);
    ant.rotation.z = 0.25;
    heli.add(ant);
  }

  g.add(heli);
  // Solid impenetrable collider so players cannot clip inside the parked helicopter
  physics.addBox(-40, 1.35, 34, 6.2, 2.7, 4.4, 'metal', true);

  // ------------------------------------------------------------------
  // 2. Sequenced Runway Approach "Rabbit" Strobe Lights
  // ------------------------------------------------------------------
  const rabbitMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; idx: number }[] = [];
  const rabPedGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.42, 6));
  const rabBulbGeo = trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
  for (let i = 0; i < 6; i++) {
    const x = -58 + i * 2.2;
    const ped = new THREE.Mesh(rabPedGeo, darkSteelMat);
    ped.position.set(x, 0.21, 0);
    g.add(ped);
    const mat = trackMat(new THREE.MeshBasicMaterial({ color: 0xeef8ff }));
    const bulb = new THREE.Mesh(rabBulbGeo, mat);
    bulb.position.set(x, 0.46, 0);
    g.add(bulb);
    rabbitMeshes.push({ mesh: bulb, mat, idx: i });
  }

  // ------------------------------------------------------------------
  // 3. Animated Wreckage Fire/Smoke Column & Fuel Depot Steam Plume
  // ------------------------------------------------------------------
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 64;
  smokeCanvas.height = 64;
  {
    const ctx = smokeCanvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.55, 'rgba(220,220,220,0.42)');
    grad.addColorStop(1, 'rgba(180,180,180,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const smokeTex = trackTex(new THREE.CanvasTexture(smokeCanvas));

  // Plane engine smoke column (34 soft dark puffs curling skyward)
  const smokeCount = 34;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokePuffs: PlumeParticle[] = [];
  for (let i = 0; i < smokeCount; i++) {
    const p: PlumeParticle = {
      x: 23.8 + (rand() - 0.5) * 0.8,
      y: 1.6 + (i / smokeCount) * 14,
      z: 13.2 + (rand() - 0.5) * 0.8,
      vx: 0.4 + rand() * 0.4,
      vy: 2.2 + rand() * 1.1,
      vz: -0.2 + rand() * 0.4,
      age: (i / smokeCount) * 5.2,
      life: 5.2,
      baseScale: 1,
    };
    smokePuffs.push(p);
    smokePos[i * 3] = p.x;
    smokePos[i * 3 + 1] = p.y;
    smokePos[i * 3 + 2] = p.z;
  }
  const smokeGeo = trackGeo(new THREE.BufferGeometry());
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = trackMat(
    new THREE.PointsMaterial({
      map: smokeTex,
      color: 0x22252a,
      size: 4.8,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  g.add(smokePoints);

  // Flickering fire glow core inside broken cargo plane wing engine
  const fireCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b1c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const fireCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.68, 10, 8)), fireCoreMat);
  fireCore.position.set(23.8, 1.48, 13.2);
  g.add(fireCore);

  // White steam vent wisps rising from fuel depot manifold
  const steamCount = 18;
  const steamPos = new Float32Array(steamCount * 3);
  const steamPuffs: PlumeParticle[] = [];
  for (let i = 0; i < steamCount; i++) {
    const p: PlumeParticle = {
      x: -38 + (rand() - 0.5) * 0.4,
      y: 5.3 + (i / steamCount) * 5.0,
      z: 24.1 + (rand() - 0.5) * 0.4,
      vx: 0.35 + rand() * 0.25,
      vy: 1.5 + rand() * 0.6,
      vz: 0.1 + rand() * 0.2,
      age: (i / steamCount) * 3.0,
      life: 3.0,
      baseScale: 1,
    };
    steamPuffs.push(p);
    steamPos[i * 3] = p.x;
    steamPos[i * 3 + 1] = p.y;
    steamPos[i * 3 + 2] = p.z;
  }
  const steamGeo = trackGeo(new THREE.BufferGeometry());
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamMat = trackMat(
    new THREE.PointsMaterial({
      map: smokeTex,
      color: 0xe6edf5,
      size: 2.2,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  g.add(new THREE.Points(steamGeo, steamMat));

  // ------------------------------------------------------------------
  // 4. Interior Hangar Dioramas (H-01 Jet Engine Cradle + Tool Chests + Telemetry Screens)
  // ------------------------------------------------------------------
  const makeScreenTex = (title: string, color: string, barColor: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#08121a';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 152);
    ctx.fillStyle = color;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(title, 18, 34);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(18, 52 + i * 19, 220, 11);
      ctx.fillStyle = barColor;
      ctx.fillRect(18, 52 + i * 19, 60 + ((i * 37) % 150), 11);
    }
    const t = trackTex(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const screenCyanMat = trackMat(
    new THREE.MeshBasicMaterial({ map: makeScreenTex('SYS // DIAGNOSTIC', '#22d3ee', '#0ea5e9') })
  );
  const screenAmberMat = trackMat(
    new THREE.MeshBasicMaterial({ map: makeScreenTex('ARMORY // STOCK', '#fbbf24', '#f59e0b') })
  );

  // Rolling red mechanic tool cabinets inside both hangars
  for (const [tx, tz, rotY] of [
    [-35.6, -29.5, Math.PI / 2],
    [35.6, -29.5, -Math.PI / 2],
  ]) {
    const tc = new THREE.Group();
    tc.position.set(tx, 0.14, tz);
    tc.rotation.y = rotY;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 1.25, 0.68)), redToolMat);
    body.position.y = 0.72;
    tc.add(body);
    for (let d = 0; d < 4; d++) {
      const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.04, 0.05)), steelMat);
      handle.position.set(0, 0.32 + d * 0.26, 0.36);
      tc.add(handle);
    }
    g.add(tc);
    physics.addBox(tx, 0.78, tz, 0.85, 1.45, 1.65, 'metal', true);
  }

  // H-01 Spare Jet Turbofan Engine resting on yellow maintenance cradle
  {
    const ex = -28;
    const ez = -30.5;
    const cradle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.2, 1.55)), yellowMat);
    cradle.position.set(ex, 0.28, ez);
    g.add(cradle);
    for (const ox of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.88, 1.15)), yellowMat);
      leg.position.set(ex + ox, 0.78, ez);
      g.add(leg);
    }
    const core = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.48, 2.8, 16)), steelMat);
    core.rotation.z = Math.PI / 2;
    core.position.set(ex, 1.32, ez);
    g.add(core);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.58, 0.07, 8, 18)), darkSteelMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(ex + 1.4, 1.32, ez);
    g.add(ring);
    physics.addBox(ex, 0.95, ez, 2.9, 1.8, 1.6, 'metal', true);
  }

  // H-02 Armory Workbench + green ammo tins
  {
    const wx = 28;
    const wz = -31.8;
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.12, 1.1)), woodMat);
    top.position.set(wx, 1.02, wz);
    g.add(top);
    for (const ox of [-1.42, 1.42]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.92, 0.98)), darkSteelMat);
      leg.position.set(wx + ox, 0.56, wz);
      g.add(leg);
    }
    for (const ox of [-0.9, -0.35, 0.45]) {
      const tin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.24, 0.22)), oliveMat);
      tin.position.set(wx + ox, 1.2, wz);
      g.add(tin);
    }
    physics.addBox(wx, 0.65, wz, 3.25, 1.25, 1.15, 'metal', true);
  }

  // Glowing wall telemetry screens inside hangars
  const scr1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.9, 1.18)), screenCyanMat);
  scr1.position.set(-22.2, 2.4, -35.12);
  g.add(scr1);
  const scr2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.9, 1.18)), screenAmberMat);
  scr2.position.set(22.2, 2.4, -35.12);
  g.add(scr2);

  // Subtle volumetric warm light shafts inside both hangars
  const shaftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffdf9e,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const shaftGeo = trackGeo(new THREE.ConeGeometry(2.8, 6.2, 12, 1, true));
  for (const cx of [-28, 28]) {
    for (const sz of [-32, -26]) {
      const sh = new THREE.Mesh(shaftGeo, shaftMat);
      sh.position.set(cx, 3.1, sz);
      g.add(sh);
    }
  }

  // ------------------------------------------------------------------
  // 5. Illuminated Directional Runway Taxiway Signs
  // ------------------------------------------------------------------
  const makeTaxiSign = (text: string, bg: string, fg: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#111418';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = fg;
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
    const t = trackTex(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const taxiDefs: [number, number, number, string, string, string][] = [
    [-19, 11.4, Math.PI, '← RWY 09-27', '#eab308', '#14171c'],
    [19, -11.4, 0, 'H-01 / H-02 →', '#eab308', '#14171c'],
    [-22, 19.8, Math.PI / 2, 'FUEL JP-8 →', '#dc2626', '#ffffff'],
  ];
  for (const [sx, sz, ry, txt, bg, fg] of taxiDefs) {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = ry;
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.56, 0.24)), darkSteelMat);
    box.position.y = 0.52;
    sg.add(box);
    const faceMat = trackMat(new THREE.MeshBasicMaterial({ map: makeTaxiSign(txt, bg, fg) }));
    const f1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.05, 0.48)), faceMat);
    f1.position.set(0, 0.52, 0.13);
    const f2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.05, 0.48)), faceMat);
    f2.position.set(0, 0.52, -0.13);
    f2.rotation.y = Math.PI;
    sg.add(f1, f2);
    for (const ox of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.28, 0.1)), steelMat);
      leg.position.set(ox, 0.14, 0);
      sg.add(leg);
    }
    g.add(sg);
  }

  // ------------------------------------------------------------------
  // 6. Corner Watchtower Steel X-Bracing + Perimeter Wire Fence Strands
  // ------------------------------------------------------------------
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.12, 5.2, 0.12));
  for (const [tx, tz] of [
    [-52, -38],
    [52, -38],
    [-52, 38],
    [52, 38],
  ]) {
    for (let tier = 0; tier < 2; tier++) {
      const y = 2.4 + tier * 4.1;
      for (const s of [-1, 1]) {
        const b1 = new THREE.Mesh(braceGeo, steelMat);
        b1.position.set(tx, y, tz + s * 0.72);
        b1.rotation.z = 0.55;
        g.add(b1);
        const b2 = new THREE.Mesh(braceGeo, steelMat);
        b2.position.set(tx, y, tz + s * 0.72);
        b2.rotation.z = -0.55;
        g.add(b2);
      }
    }
  }

  // Horizontal tensioned barbed-wire perimeter strands around north/south/east/west fence posts
  const wireRailGeoN = trackGeo(new THREE.BoxGeometry(114, 0.035, 0.035));
  const wireRailGeoE = trackGeo(new THREE.BoxGeometry(0.035, 0.035, 70));
  for (const wy of [1.2, 2.2, 3.2, 4.05]) {
    for (const sz of [-44.2, 44.2]) {
      const wr = new THREE.Mesh(wireRailGeoN, steelMat);
      wr.position.set(0, wy, sz);
      g.add(wr);
    }
    for (const sx of [-59.2, 59.2]) {
      const wr = new THREE.Mesh(wireRailGeoE, steelMat);
      wr.position.set(sx, wy, 0);
      g.add(wr);
    }
  }

  // ------------------------------------------------------------------
  // 7. Ultra-Dense Desert Surface Scatter (InstancedMesh = tiny draw calls!)
  //    (680 sandstone slabs, 260 plane wreckage shards, 42 pallets, 96 road reflectors, 320 desert shrubs)
  // ------------------------------------------------------------------
  const cTmp = new THREE.Color();
  // (a) Sandstone shale slabs removed for clean ground surface

  // (b) 260 twisted wreckage debris shards radiating from crashed cargo plane
  const shardGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.05, 0.28));
  const shardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.65 })
  );
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, 260);
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const d = 3.2 + rand() * 17;
    dummy.position.set(26 + Math.cos(a) * d, 0.08, 20 + Math.sin(a) * d);
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
    dummy.scale.set(0.5 + rand() * 1.8, 0.7 + rand() * 1.2, 0.5 + rand() * 1.5);
    dummy.updateMatrix();
    shards.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(rand() > 0.3 ? 0x676b64 : rand() > 0.5 ? 0x26292d : 0x8c2f2d);
    shards.setColorAt(i, cTmp);
  }
  shards.instanceMatrix.needsUpdate = true;
  if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
  shards.computeBoundingSphere();
  g.add(shards);

  // (c) 42 wooden shipping pallets scattered near hangars & crates
  const palletGeo = trackGeo(new THREE.BoxGeometry(1.25, 0.14, 1.05));
  const pallets = new THREE.InstancedMesh(palletGeo, woodMat, 42);
  const palletAnchors: [number, number][] = [
    [-40, -18], [-16, -20], [16, -20], [40, -18],
    [-44, 16], [42, 14], [-14, 31], [14, 31],
  ];
  for (let i = 0; i < 42; i++) {
    const [ax, az] = palletAnchors[i % palletAnchors.length];
    const stack = Math.floor(i / palletAnchors.length);
    dummy.position.set(ax + (rand() - 0.5) * 2.2, 0.08 + stack * 0.15, az + (rand() - 0.5) * 2.2);
    dummy.rotation.set(0, rand() * 0.6, 0);
    dummy.scale.setScalar(0.95 + rand() * 0.15);
    dummy.updateMatrix();
    pallets.setMatrixAt(i, dummy.matrix);
  }
  pallets.instanceMatrix.needsUpdate = true;
  pallets.computeBoundingSphere();
  g.add(pallets);

  // (d) 96 red/amber road edge reflector delineators lining the apron perimeter
  const reflGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.18));
  const reflMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const reflectors = new THREE.InstancedMesh(reflGeo, reflMat, 96);
  for (let i = 0; i < 96; i++) {
    const side = i < 48 ? -1 : 1;
    const k = i % 48;
    dummy.position.set(-54 + k * 2.3, 0.075, side * 12.2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    reflectors.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(side < 0 ? 0xff4433 : 0xffaa22);
    reflectors.setColorAt(i, cTmp);
  }
  reflectors.instanceMatrix.needsUpdate = true;
  if (reflectors.instanceColor) reflectors.instanceColor.needsUpdate = true;
  reflectors.computeBoundingSphere();
  g.add(reflectors);

  // (e) 320 dry desert tumbleweeds & thorn-shrub mounds
  const shrubGeo = trackGeo(new THREE.DodecahedronGeometry(0.42, 0));
  const shrubMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98 }));
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 320);
  for (let i = 0; i < 320; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 52 + rand() * 76;
    let x = Math.cos(a) * rad * 1.15;
    let z = Math.sin(a) * rad * 0.9;
    if (Math.abs(x) < 62 && Math.abs(z) < 14) z += z >= 0 ? 20 : -20;
    const sc = 0.55 + rand() * 1.15;
    dummy.position.set(x, sc * 0.24, z);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc * 1.15);
    dummy.updateMatrix();
    shrubs.setMatrixAt(i, dummy.matrix);
    const tone = rand();
    cTmp.setHex(tone < 0.33 ? 0x6c653e : tone < 0.66 ? 0x8d7b52 : 0x4f5637);
    shrubs.setColorAt(i, cTmp);
  }
  shrubs.instanceMatrix.needsUpdate = true;
  if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
  shrubs.computeBoundingSphere();
  g.add(shrubs);

  // ------------------------------------------------------------------
  // 8. Soaring Flock of 7 Desert Hawks Circling High Thermal Currents
  // ------------------------------------------------------------------
  const hawkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.9, side: THREE.DoubleSide })
  );
  const hBodyGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.65, 5));
  const hWingGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.28));
  const hawks: Hawk[] = [];
  for (let i = 0; i < 7; i++) {
    const hg = new THREE.Group();
    const bd = new THREE.Mesh(hBodyGeo, hawkMat);
    bd.rotation.x = Math.PI / 2;
    hg.add(bd);
    const wl = new THREE.Mesh(hWingGeo, hawkMat);
    wl.rotation.x = -Math.PI / 2;
    wl.position.set(-0.48, 0, 0);
    const wr = new THREE.Mesh(hWingGeo, hawkMat);
    wr.rotation.x = -Math.PI / 2;
    wr.position.set(0.48, 0, 0);
    hg.add(wl, wr);
    g.add(hg);
    hawks.push({
      group: hg,
      wingL: wl,
      wingR: wr,
      angle: (i / 7) * Math.PI * 2,
      speed: 0.28 + rand() * 0.14,
      radX: 28 + rand() * 34,
      radZ: 22 + rand() * 28,
      alt: 24 + rand() * 16,
      phase: rand() * Math.PI * 2,
    });
  }

  return {
    update: (dt: number, elapsed: number, rainIntensity: number, windStrength: number) => {
      // Gently windmill parked helicopter rotors with ambient desert wind
      const rSpeed = 0.28 + windStrength * 0.9;
      mainRotor.rotation.y += dt * rSpeed;
      tailRotor.rotation.z += dt * rSpeed * 3.2;

      // Chasing runway approach rabbit strobe lights
      const activeIdx = Math.floor(elapsed * 8.5) % rabbitMeshes.length;
      for (let i = 0; i < rabbitMeshes.length; i++) {
        rabbitMeshes[i].mat.color.setHex(i === activeIdx ? 0xffffff : 0x1c2836);
      }

      // Update curling wreckage smoke column
      const sArr = smokeGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < smokeCount; i++) {
        const p = smokePuffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          p.age = 0;
          p.x = 23.8 + (Math.random() - 0.5) * 0.6;
          p.y = 1.6;
          p.z = 13.2 + (Math.random() - 0.5) * 0.6;
        } else {
          p.x += (p.vx + windStrength * 2.2) * dt;
          p.y += p.vy * dt;
          p.z += (p.vz + windStrength * 0.5) * dt;
        }
        sArr[i * 3] = p.x;
        sArr[i * 3 + 1] = p.y;
        sArr[i * 3 + 2] = p.z;
      }
      smokeGeo.attributes.position.needsUpdate = true;

      // Flickering fire core inside crashed wing engine
      const flick = 0.72 + Math.sin(elapsed * 19.0) * 0.18 + Math.cos(elapsed * 31.0) * 0.12;
      fireCore.scale.setScalar(flick * Math.max(0.45, 1.0 - rainIntensity * 0.4));
      fireCoreMat.opacity = Math.max(0.28, 0.85 * flick - rainIntensity * 0.25);

      // Update fuel depot vent steam wisps
      const stArr = steamGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < steamCount; i++) {
        const p = steamPuffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          p.age = 0;
          p.x = -38 + (Math.random() - 0.5) * 0.35;
          p.y = 5.3;
          p.z = 24.1 + (Math.random() - 0.5) * 0.35;
        } else {
          p.x += (p.vx + windStrength * 1.4) * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
        }
        stArr[i * 3] = p.x;
        stArr[i * 3 + 1] = p.y;
        stArr[i * 3 + 2] = p.z;
      }
      steamGeo.attributes.position.needsUpdate = true;

      // Soaring desert hawks with natural glide + occasional flap
      for (let i = 0; i < hawks.length; i++) {
        const h = hawks[i];
        h.angle += dt * h.speed;
        const x = Math.cos(h.angle) * h.radX;
        const z = Math.sin(h.angle) * h.radZ;
        const nx = Math.cos(h.angle + 0.05) * h.radX;
        const nz = Math.sin(h.angle + 0.05) * h.radZ;
        const bob = Math.sin(elapsed * 0.7 + h.phase) * 1.4;
        h.group.position.set(x, h.alt + bob, z);
        h.group.lookAt(nx, h.alt + bob, nz);
        h.group.rotateZ(0.24);
        const flap = Math.sin(elapsed * 2.2 + h.phase) > 0.72 ? Math.sin(elapsed * 14 + h.phase) * 0.42 : 0.08;
        h.wingL.rotation.z = flap;
        h.wingR.rotation.z = -flap;
      }
    },
    dispose: () => {
      parent.remove(g);
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
      textures.forEach((x) => x.dispose());
    },
  };
}
