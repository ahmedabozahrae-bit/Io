import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface AirbaseDetailHandle {
  update: (dt: number, elapsed: number, rainIntensity: number, windStrength: number) => void;
  dispose: () => void;
}

interface PatrolJet {
  group: THREE.Group;
  angle: number;
  speed: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  bankSign: number;
}

export function buildAirbaseUltraDetail(
  parent: THREE.Group,
  maxAniso: number
): AirbaseDetailHandle {
  const detailGroup = new THREE.Group();
  parent.add(detailGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const rand = seededRand(77731);
  const aniso = Math.min(8, Math.max(1, maxAniso));
  const dummy = new THREE.Object3D();

  // Shared PBR materials
  const darkSteel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.42, metalness: 0.86 })
  );
  const galvSteel = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f7780, roughness: 0.36, metalness: 0.82 })
  );
  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.88, metalness: 0.15 })
  );
  const extRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9252d, roughness: 0.34, metalness: 0.48 })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc8a448, roughness: 0.28, metalness: 0.9 })
  );
  const safetyYellow = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.44, metalness: 0.2 })
  );
  const coneOrange = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf15a1c, roughness: 0.62, metalness: 0.08 })
  );
  const coneWhite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.32, metalness: 0.15 })
  );
  const redStrobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2b3a }));
  const amberStrobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffb830 }));
  const whiteStrobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe8f4ff }));

  // ------------------------------------------------------------------
  // 1. Overhead Sagging Catenary Power Cables & Steel Insulators
  // ------------------------------------------------------------------
  const addCable = (
    a: [number, number, number],
    b: [number, number, number],
    sag = 1.6,
    radius = 0.036
  ) => {
    const p0 = new THREE.Vector3(a[0], a[1], a[2]);
    const p2 = new THREE.Vector3(b[0], b[1], b[2]);
    const p1 = p0.clone().lerp(p2, 0.5);
    p1.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 18, radius, 5, false)), cableMat);
    detailGroup.add(tube);
  };

  // Watchtowers perimeter lines + hangar-to-tower power runs
  const cablePairs: [[number, number, number], [number, number, number], number][] = [
    [[-52, 9.1, -38], [-38, 10.2, -32], 1.5],
    [[52, 9.1, -38], [38, 10.2, -32], 1.5],
    [[-18, 8.6, -30], [-5.2, 12.6, -31], 1.3],
    [[18, 8.6, -30], [5.2, 12.6, -31], 1.3],
    [[-52, 9.1, -38], [-52, 9.1, 38], 3.2],
    [[52, 9.1, -38], [52, 9.1, 38], 3.2],
    [[-52, 9.1, 38], [-38, 5.2, 29], 1.9],
    [[52, 9.1, 38], [44, 5.8, 2], 2.4],
  ];
  for (const [a, b, sag] of cablePairs) {
    addCable(a, b, sag, 0.038);
    // Thin parallel secondary comms cable slightly offset
    addCable([a[0], a[1] - 0.35, a[2] + 0.25], [b[0], b[1] - 0.35, b[2] + 0.25], sag + 0.25, 0.022);
  }

  // ------------------------------------------------------------------
  // 2. Animated Rooftop Radar Bar, Exhaust Fans & Anemometers
  // ------------------------------------------------------------------
  const spinningParts: { obj: THREE.Object3D; axis: 'y' | 'x'; speed: number }[] = [];

  // Control tower secondary surveillance radar array
  const ssrGroup = new THREE.Group();
  ssrGroup.position.set(0, 17.55, -33);
  const ssrPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 8)), galvSteel);
  ssrPole.position.y = -0.5;
  ssrGroup.add(ssrPole);
  const ssrBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.62, 0.22)), galvSteel);
  ssrBar.position.y = 0.35;
  ssrGroup.add(ssrBar);
  const ssrTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.65, 0.14, 0.26)), safetyYellow);
  ssrTrim.position.y = 0.05;
  ssrGroup.add(ssrTrim);
  const ssrTipL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), redStrobeMat);
  ssrTipL.position.set(-2.85, 0.35, 0);
  const ssrTipR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), redStrobeMat);
  ssrTipR.position.set(2.85, 0.35, 0);
  ssrGroup.add(ssrTipL, ssrTipR);
  detailGroup.add(ssrGroup);
  spinningParts.push({ obj: ssrGroup, axis: 'y', speed: 1.45 });

  // Rooftop HVAC spinning exhaust fan blades on both hangars
  const bladeGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.04, 0.22));
  for (const cx of [-28, 28]) {
    for (const vz of [-32.2, -25.2]) {
      const fan = new THREE.Group();
      fan.position.set(cx, 11.15, vz);
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(bladeGeo, darkSteel);
        b.rotation.y = (i / 3) * Math.PI * 2;
        b.rotation.x = 0.24;
        fan.add(b);
      }
      detailGroup.add(fan);
      spinningParts.push({ obj: fan, axis: 'y', speed: 4.8 + (cx > 0 ? 1.1 : 0) });
    }
  }

  // Spinning wind anemometer cups near helipad windsock masts
  for (const [mx, mz] of [
    [-45.1, 29.6],
    [45.1, 29.6],
  ]) {
    const anem = new THREE.Group();
    anem.position.set(mx, 5.55, mz);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 5)), galvSteel);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22);
      arm.rotation.y = -ang;
      anem.add(arm);
      const cup = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), coneOrange);
      cup.position.set(Math.cos(ang) * 0.44, 0, Math.sin(ang) * 0.44);
      anem.add(cup);
    }
    detailGroup.add(anem);
    spinningParts.push({ obj: anem, axis: 'y', speed: 3.4 });
  }

  // Flashing aviation obstruction strobe lights on watchtowers
  const watchStrobes: THREE.Mesh[] = [];
  for (const [tx, tz] of [
    [-52, -38],
    [52, -38],
    [-52, 38],
    [52, 38],
  ]) {
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6)), galvSteel);
    mast.position.set(tx, 10.35, tz);
    detailGroup.add(mast);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 10, 8)), whiteStrobeMat);
    bulb.position.set(tx, 11.32, tz);
    detailGroup.add(bulb);
    watchStrobes.push(bulb);
  }

  // ------------------------------------------------------------------
  // 3. Industrial Wall & Ground Micro-Props
  //    (Fire extinguishers, junction boxes, fuel hoses, tire chocks, cones)
  // ------------------------------------------------------------------
  const extPositions: [number, number, number, number][] = [
    [-19.2, 1.15, -20.5, 0],
    [-36.8, 1.15, -20.5, 0],
    [19.2, 1.15, -20.5, 0],
    [36.8, 1.15, -20.5, 0],
    [-1.8, 1.15, -26.38, 0],
    [-30.5, 1.15, 22.8, Math.PI / 2],
  ];
  for (const [ex, ey, ez, rotY] of extPositions) {
    const fg = new THREE.Group();
    fg.position.set(ex, ey, ez);
    fg.rotation.y = rotY;
    const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10)), extRed);
    fg.add(tank);
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 6)), extRed);
    cap.position.y = 0.28;
    fg.add(cap);
    const valve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.04, 0.12, 8)), brassMat);
    valve.position.y = 0.42;
    fg.add(valve);
    const nozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.025, 0.24, 6)), darkSteel);
    nozzle.position.set(0.08, 0.36, 0.06);
    nozzle.rotation.z = -0.6;
    fg.add(nozzle);
    detailGroup.add(fg);
  }

  // Electrical junction boxes + vertical galvanized conduit pipes on hangars & control tower
  const boxGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.86, 0.24));
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.8, 6));
  for (const [jx, jz] of [
    [-37.5, -20.2],
    [37.5, -20.2],
    [-3.6, -26.35],
    [3.6, -26.35],
  ]) {
    const jb = new THREE.Mesh(boxGeo, galvSteel);
    jb.position.set(jx, 1.55, jz);
    detailGroup.add(jb);
    const warn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.02)), safetyYellow);
    warn.position.set(jx, 1.65, jz + 0.13);
    detailGroup.add(warn);
    const cond = new THREE.Mesh(pipeGeo, darkSteel);
    cond.position.set(jx + 0.16, 4.1, jz - 0.05);
    detailGroup.add(cond);
  }

  // Coiled rubber fuel transfer hoses + brass couplings near fuel depot silos
  const hoseGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.055, 8, 20));
  for (const [hx, hz] of [
    [-32.2, 21.8],
    [-32.2, 27.2],
    [-28.5, 25.0],
  ]) {
    const hose = new THREE.Mesh(hoseGeo, cableMat);
    hose.rotation.x = Math.PI / 2;
    hose.position.set(hx, 0.14, hz);
    detailGroup.add(hose);
    const hose2 = new THREE.Mesh(hoseGeo, cableMat);
    hose2.rotation.x = Math.PI / 2;
    hose2.position.set(hx, 0.23, hz);
    hose2.scale.setScalar(0.82);
    detailGroup.add(hose2);
    const coupling = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8)), brassMat);
    coupling.position.set(hx + 0.45, 0.15, hz);
    coupling.rotation.z = Math.PI / 2;
    detailGroup.add(coupling);
  }

  // Traffic safety cones with reflective white collars (instanced!)
  const conePositions: [number, number][] = [
    [-34, -15.5], [-22, -15.5], [22, -15.5], [34, -15.5],
    [-40.5, 19.2], [-34.5, 19.2], [-28.5, 19.2],
    [-12, -18.5], [12, -18.5],
    [16, 15.8], [32, 14.5],
  ];
  const coneBaseGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.42));
  const coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.62, 10));
  const coneBandGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.125, 0.12, 10));
  const coneBases = new THREE.InstancedMesh(coneBaseGeo, darkSteel, conePositions.length);
  const coneBodies = new THREE.InstancedMesh(coneBodyGeo, coneOrange, conePositions.length);
  const coneBands = new THREE.InstancedMesh(coneBandGeo, coneWhite, conePositions.length);
  conePositions.forEach(([cx, cz], i) => {
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(cx, 0.07, cz);
    dummy.updateMatrix();
    coneBases.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx, 0.38, cz);
    dummy.updateMatrix();
    coneBodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(cx, 0.42, cz);
    dummy.updateMatrix();
    coneBands.setMatrixAt(i, dummy.matrix);
  });
  coneBases.instanceMatrix.needsUpdate = true;
  coneBodies.instanceMatrix.needsUpdate = true;
  coneBands.instanceMatrix.needsUpdate = true;
  coneBases.computeBoundingSphere();
  coneBodies.computeBoundingSphere();
  coneBands.computeBoundingSphere();
  detailGroup.add(coneBases, coneBodies, coneBands);

  // Heavy cable-protector ramps across tarmac aprons
  const rampGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.08, 0.52));
  for (const [rx, rz, rotY] of [
    [-28, -14.5, 0],
    [28, -14.5, 0],
    [-19, 24.5, Math.PI / 2],
  ]) {
    const rmp = new THREE.Mesh(rampGeo, safetyYellow);
    rmp.position.set(rx, 0.08, rz);
    rmp.rotation.y = rotY;
    detailGroup.add(rmp);
  }

  // Wheel chocks under tanker truck and Humvees
  const chockGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.28, 4));
  const chockCoords: [number, number][] = [
    [-31.9, 29.7], [-26.6, 29.7],
    [-17.5, 14.1], [-20.5, 11.9],
    [22.5, -6.9], [25.5, -9.1],
  ];
  const chocks = new THREE.InstancedMesh(chockGeo, safetyYellow, chockCoords.length);
  chockCoords.forEach(([cx, cz], i) => {
    dummy.position.set(cx, 0.12, cz);
    dummy.rotation.set(0, Math.PI / 4, 0);
    dummy.scale.set(1.2, 0.75, 0.9);
    dummy.updateMatrix();
    chocks.setMatrixAt(i, dummy.matrix);
  });
  chocks.instanceMatrix.needsUpdate = true;
  chocks.computeBoundingSphere();
  detailGroup.add(chocks);

  // ------------------------------------------------------------------
  // 4. High-Res Stenciled Ground Decals (PAD 01, PAD 02, JP-8 FUEL)
  // ------------------------------------------------------------------
  const makeFloorStencil = (title: string, sub: string, color: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 192);
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = color;
    ctx.font = 'bold 74px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 78);
    ctx.font = 'bold 30px monospace';
    ctx.fillText(sub, 256, 142);
    const t = trackTex(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const stencilConfigs: [string, string, string, number, number, number, number][] = [
    ['BAY-01', 'CAUTION JET BLAST', 'rgba(235, 196, 48, 0.68)', -28, -16.8, 7.2, 2.7],
    ['BAY-02', 'CAUTION JET BLAST', 'rgba(235, 196, 48, 0.68)', 28, -16.8, 7.2, 2.7],
    ['JP-8 FUEL', 'FLAMMABLE // NO SMOKING', 'rgba(229, 62, 62, 0.66)', -27.5, 22.8, 6.4, 2.4],
  ];
  for (const [title, sub, col, sx, sz, w, h] of stencilConfigs) {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: makeFloorStencil(title, sub, col),
        transparent: true,
        depthWrite: false,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx, 0.068, sz);
    detailGroup.add(m);
  }

  // ------------------------------------------------------------------
  // 5. Reflective Rainwater Puddles on Runway & Apron (intensify in rain!)
  // ------------------------------------------------------------------
  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = 256;
  puddleCanvas.height = 256;
  {
    const ctx = puddleCanvas.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.78)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const rad = 96 + Math.sin(a * 3) * 14 + Math.cos(a * 5) * 9;
      const px = 128 + Math.cos(a) * rad;
      const py = 128 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  const puddleAlpha = trackTex(new THREE.CanvasTexture(puddleCanvas));
  const puddleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x384654,
      alphaMap: puddleAlpha,
      transparent: true,
      opacity: 0.0,
      roughness: 0.06,
      metalness: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const puddleSpots: [number, number, number, number][] = [
    [-18, 2.4, 8.5, 5.2],
    [6, -3.2, 10.4, 6.0],
    [24, 4.1, 7.6, 4.8],
    [-34, -15.2, 6.8, 4.2],
    [29, -15.4, 7.2, 4.4],
    [-4, 15.0, 9.2, 5.0],
    [16, -1.6, 6.4, 4.2],
  ];
  for (const [px, pz, sx, sz] of puddleSpots) {
    const pm = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sx, sz)), puddleMat);
    pm.rotation.x = -Math.PI / 2;
    pm.rotation.z = rand() * Math.PI;
    pm.position.set(px, 0.069, pz);
    detailGroup.add(pm);
  }

  // ------------------------------------------------------------------
  // 6. Desert Scrub Grass, Multi-Arm Cacti & Layered Horizon Canyon Ridges
  // ------------------------------------------------------------------
  // Tufted dry scrub grass blades (instanced crossed blades = 1 draw call!)
  const tuftGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.58, 4));
  tuftGeo.translate(0, 0.29, 0);
  const tuftMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0 })
  );
  const tuftCount = 380;
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const tuftCol = new THREE.Color();
  for (let i = 0; i < tuftCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = i < 190 ? 40 + rand() * 32 : 70 + rand() * 64;
    let tx = Math.cos(angle) * dist * 1.25;
    let tz = Math.sin(angle) * dist * 0.92;
    // Keep runway clear
    if (Math.abs(tx) < 58 && Math.abs(tz) < 12) tz += tz >= 0 ? 18 : -18;
    const sc = 0.7 + rand() * 1.45;
    dummy.position.set(tx, 0.0, tz);
    dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
    dummy.scale.set(sc * (0.8 + rand() * 0.5), sc * (0.6 + rand() * 0.9), sc * 0.6);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    const tone = rand();
    tuftCol.setHex(tone < 0.35 ? 0x6f6e44 : tone < 0.7 ? 0x8a7d4a : 0x5c603a);
    tufts.setColorAt(i, tuftCol);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  detailGroup.add(tufts);

  // Desert Saguaro Cacti silhouettes along outer berm ring
  const cactusMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3f5b3a, roughness: 0.88, metalness: 0.02 })
  );
  const cStemGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 3.4, 7));
  const cArmGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 1.35, 6));
  const cSpots: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const rad = 74 + rand() * 34;
    cSpots.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.82]);
  }
  for (const [cx, cz] of cSpots) {
    const sc = 0.75 + rand() * 0.65;
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = rand() * Math.PI * 2;
    cg.scale.setScalar(sc);
    const stem = new THREE.Mesh(cStemGeo, cactusMat);
    stem.position.y = 1.7;
    cg.add(stem);
    const armL = new THREE.Mesh(cArmGeo, cactusMat);
    armL.position.set(-0.46, 1.9, 0);
    armL.rotation.z = 0.52;
    cg.add(armL);
    const armR = new THREE.Mesh(cArmGeo, cactusMat);
    armR.position.set(0.46, 2.25, 0);
    armR.rotation.z = -0.48;
    cg.add(armR);
    detailGroup.add(cg);
  }

  // Stratified distant canyon cliff wall ring behind mesas for monumental 360° horizon
  const ridgeGeo = trackGeo(new THREE.CylinderGeometry(18, 34, 34, 7));
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x87684b, roughness: 0.99, metalness: 0.0 })
  );
  const ridgeCount = 26;
  const ridges = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgeCount);
  const ridgeCol = new THREE.Color();
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const rad = 165 + rand() * 28;
    const sx = 1.2 + rand() * 1.4;
    const sy = 0.6 + rand() * 1.15;
    const sz = 0.7 + rand() * 0.8;
    dummy.position.set(Math.cos(a) * rad, sy * 15, Math.sin(a) * rad);
    dummy.rotation.set(0, a + Math.PI / 2, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    ridges.setMatrixAt(i, dummy.matrix);
    ridgeCol.setHex(i % 2 === 0 ? 0x9c7b5a : 0x7c6148);
    ridges.setColorAt(i, ridgeCol);
  }
  ridges.instanceMatrix.needsUpdate = true;
  if (ridges.instanceColor) ridges.instanceColor.needsUpdate = true;
  ridges.computeBoundingSphere();
  detailGroup.add(ridges);

  // ------------------------------------------------------------------
  // 7. Two Animated High-Altitude Stealth Patrol Jets + Glowing Contrails
  // ------------------------------------------------------------------
  const jetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c343d,
      roughness: 0.44,
      metalness: 0.78,
      side: THREE.DoubleSide,
    })
  );
  const burnerMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa44 }));
  const trailMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf4f8fc,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  const patrolJets: PatrolJet[] = [];
  for (let i = 0; i < 2; i++) {
    const jg = new THREE.Group();
    const fuselage = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.55, 8.2, 6)), jetMat);
    fuselage.rotation.x = Math.PI / 2;
    jg.add(fuselage);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -1.6);
    wingShape.lineTo(-4.8, -3.2);
    wingShape.lineTo(-0.4, 2.4);
    wingShape.lineTo(0.4, 2.4);
    wingShape.lineTo(4.8, -3.2);
    wingShape.closePath();
    const wingGeo = trackGeo(new THREE.ShapeGeometry(wingShape));
    const wing = new THREE.Mesh(wingGeo, jetMat);
    wing.rotation.x = Math.PI / 2;
    wing.position.set(0, -0.05, 0.2);
    jg.add(wing);
    // Twin glowing afterburners + contrail ribbons
    for (const bx of [-0.36, 0.36]) {
      const burn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 6, 6)), burnerMat);
      burn.position.set(bx, 0, -4.15);
      jg.add(burn);
      const trail = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 34)), trailMat);
      trail.rotation.x = -Math.PI / 2;
      trail.position.set(bx * 2.2, 0, -21);
      jg.add(trail);
    }
    detailGroup.add(jg);
    patrolJets.push({
      group: jg,
      angle: i * Math.PI + 0.4,
      speed: 0.14 + i * 0.04,
      radiusX: 118 + i * 24,
      radiusZ: 92 + i * 18,
      altitude: 42 + i * 11,
      bankSign: i === 0 ? 1 : -1,
    });
  }

  // ------------------------------------------------------------------
  // 8. Low-Skimming Wind-Blown Desert Sand Drift Wisps
  // ------------------------------------------------------------------
  const driftCount = 140;
  const driftPos = new Float32Array(driftCount * 3);
  for (let i = 0; i < driftCount; i++) {
    driftPos[i * 3] = (rand() - 0.5) * 124;
    driftPos[i * 3 + 1] = 0.25 + rand() * 1.4;
    driftPos[i * 3 + 2] = (rand() - 0.5) * 86;
  }
  const wispCanvas = document.createElement('canvas');
  wispCanvas.width = 64;
  wispCanvas.height = 64;
  {
    const ctx = wispCanvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(218, 192, 148, 0.72)');
    g.addColorStop(0.5, 'rgba(202, 174, 128, 0.25)');
    g.addColorStop(1, 'rgba(202, 174, 128, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const wispTex = trackTex(new THREE.CanvasTexture(wispCanvas));
  const driftGeo = trackGeo(new THREE.BufferGeometry());
  driftGeo.setAttribute('position', new THREE.BufferAttribute(driftPos, 3));
  const driftMat = trackMat(
    new THREE.PointsMaterial({
      map: wispTex,
      size: 2.2,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  const driftPoints = new THREE.Points(driftGeo, driftMat);
  detailGroup.add(driftPoints);

  // Reusable zero-GC puddle wetness target
  let curPuddleOpacity = 0;

  return {
    update: (dt: number, elapsed: number, rainIntensity: number, windStrength: number) => {
      // Spin radars, exhaust fans, and anemometers (scaled smoothly by wind!)
      const windMul = 0.7 + windStrength * 1.45;
      for (let i = 0; i < spinningParts.length; i++) {
        const sp = spinningParts[i];
        const mul = i === 0 ? 1.0 : windMul;
        if (sp.axis === 'y') sp.obj.rotation.y += dt * sp.speed * mul;
        else sp.obj.rotation.x += dt * sp.speed * mul;
      }

      // Flash watchtower obstruction strobes cleanly
      const strobeOn = (elapsed % 1.4) < 0.14 || ((elapsed + 0.22) % 1.4) < 0.08;
      whiteStrobeMat.color.setHex(strobeOn ? 0xffffff : 0x263240);
      const redPulse = (elapsed % 2.0) < 0.45;
      redStrobeMat.color.setHex(redPulse ? 0xff2b3a : 0x451216);
      amberStrobeMat.color.setHex(redPulse ? 0xffb830 : 0x422e10);

      // Fade reflective rainwater puddles smoothly with active rain
      const targetPuddle = Math.min(0.72, rainIntensity * 0.85);
      curPuddleOpacity = THREE.MathUtils.damp(curPuddleOpacity, targetPuddle, 0.45, dt);
      puddleMat.opacity = curPuddleOpacity;
      puddleMat.visible = curPuddleOpacity > 0.02;

      // Move high-altitude stealth jets along wide elliptical patrol loops
      for (let i = 0; i < patrolJets.length; i++) {
        const j = patrolJets[i];
        j.angle += dt * j.speed * j.bankSign;
        const x = Math.cos(j.angle) * j.radiusX;
        const z = Math.sin(j.angle) * j.radiusZ;
        const nx = Math.cos(j.angle + 0.03 * j.bankSign) * j.radiusX;
        const nz = Math.sin(j.angle + 0.03 * j.bankSign) * j.radiusZ;
        j.group.position.set(x, j.altitude + Math.sin(elapsed * 0.28 + i) * 2.5, z);
        j.group.lookAt(nx, j.altitude, nz);
        j.group.rotateZ(j.bankSign * 0.28);
      }

      // Blow low-altitude desert sand drift wisps across tarmac
      const driftSpeed = (3.4 + windStrength * 10.5) * dt;
      const arr = driftGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < driftCount; i++) {
        let px = arr[i * 3] + driftSpeed;
        let pz = arr[i * 3 + 2] + driftSpeed * 0.22;
        if (px > 62) px -= 124;
        if (pz > 43) pz -= 86;
        arr[i * 3] = px;
        arr[i * 3 + 2] = pz;
      }
      driftGeo.attributes.position.needsUpdate = true;
      driftMat.opacity = Math.max(0.04, 0.14 + windStrength * 0.24 - rainIntensity * 0.18);
    },
    dispose: () => {
      parent.remove(detailGroup);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
