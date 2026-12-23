import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface AirbaseSwarmHandle {
  totalModels: number;
  dispose: () => void;
}

const PER_CATEGORY = 4000;

/**
 * Adds 32,000 ultra-lean grounded 3D models (4,000 in each of 8 distinct categories)
 * packed into only 8 static InstancedMesh draw calls for zero per-frame CPU overhead.
 */
export function buildAirbaseSwarmDetail(parent: THREE.Group): AirbaseSwarmHandle {
  const g = new THREE.Group();
  parent.add(g);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(x: T): T => {
    geos.push(x);
    return x;
  };
  const trackMat = <T extends THREE.Material>(x: T): T => {
    mats.push(x);
    return x;
  };

  const rand = seededRand(40004000);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  // (Ground cobbles, pebbles & micro-rocks removed for clean desert ground)

  // ------------------------------------------------------------------
  // 2. 4,000 Desert Dry Grass Blades & Scrub Tufts
  // ------------------------------------------------------------------
  {
    const geo = trackGeo(new THREE.ConeGeometry(0.11, 0.52, 3));
    geo.translate(0, 0.26, 0);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0 })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, PER_CATEGORY);
    for (let i = 0; i < PER_CATEGORY; i++) {
      const a = rand() * Math.PI * 2;
      const rad = 36 + rand() * 112;
      let x = Math.cos(a) * rad * 1.2;
      let z = Math.sin(a) * rad * 0.92;
      if (Math.abs(x) < 59 && Math.abs(z) < 13) z += z >= 0 ? 15 + rand() * 10 : -15 - rand() * 10;
      const sc = 0.45 + rand() * 1.35;
      dummy.position.set(x, 0.0, z);
      dummy.rotation.set((rand() - 0.5) * 0.42, rand() * Math.PI * 2, (rand() - 0.5) * 0.42);
      dummy.scale.set(sc * (0.6 + rand() * 0.7), sc * (0.5 + rand() * 1.1), sc * 0.6);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const t = rand();
      c.setHex(
        t < 0.34 ? 0x7a7644 : t < 0.66 ? 0x9b8952 : t < 0.88 ? 0x5d6138 : 0xae9c65
      );
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }

  // ------------------------------------------------------------------
  // 3. 4,000 Structural Steel Rivets, Anchor Bolts & Gusset Studs
  //    (Hangars, fuel pad curb, blast deflectors, containers, tower)
  // ------------------------------------------------------------------
  {
    const geo = trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.085));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.86 })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, PER_CATEGORY);
    let idx = 0;
    const put = (x: number, y: number, z: number, hex: number) => {
      if (idx >= PER_CATEGORY) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.85 + rand() * 0.45);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      c.setHex(hex);
      mesh.setColorAt(idx, c);
      idx++;
    };

    // Hangar exterior walls & front/rear steel fascia rivet bands
    for (const cx of [-28, 28]) {
      for (let z = -35.8; z <= -20.2; z += 0.28) {
        for (const y of [0.45, 2.1, 3.8, 5.5]) {
          put(cx - 10.05, y, z, 0x6f7782);
          put(cx + 10.05, y, z, 0x6f7782);
        }
      }
      for (let x = -9.8; x <= 9.8; x += 0.26) {
        for (const y of [6.12, 6.48, 6.84, 7.18]) {
          put(cx + x, y, -19.95, 0x86909c);
        }
      }
    }
    // Control tower base horizontal bolt courses
    for (const y of [0.55, 1.85, 3.15, 4.1]) {
      for (let x = -5.4; x <= 5.4; x += 0.32) {
        put(x, y, -26.46, 0x5c646d);
        put(x, y, -35.54, 0x5c646d);
      }
    }
    // Apron curb steel anchor bolts running East–West
    for (let x = -55; x <= 55; x += 0.34) {
      put(x, 0.19, -9.8, 0x9aa3ad);
      put(x, 0.19, 9.8, 0x9aa3ad);
      put(x, 0.19, -19.2, 0x838c96);
      put(x, 0.19, 19.2, 0x838c96);
    }
    // Fill remaining seamlessly around container roofs & jet blast bases
    while (idx < PER_CATEGORY) {
      const side = idx % 2 === 0 ? -1 : 1;
      const x = -56 + rand() * 112;
      const z = side * (9.5 + rand() * 0.6);
      put(x, 0.085, z, rand() > 0.5 ? 0x6a727d : 0x3b4148);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }

  // ------------------------------------------------------------------
  // 4. 4,000 Spent Brass Shell Casings & Belt Links Across Combat Zones
  // ------------------------------------------------------------------
  {
    const geo = trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.032));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.92 })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, PER_CATEGORY);
    const zones: [number, number, number][] = [
      [-2, 12.2, 4.2], [-28, 13.1, 4.4], [24, -10.8, 4.2], [0, 35.1, 4.4],
      [-14, -6.8, 3.8], [14, -6.8, 3.8], [-22, 7.2, 3.6], [8, 8.2, 3.6],
      [-46, -2, 3.8], [-28, -24, 6.2], [28, -24, 6.2], [26, 20, 6.0],
      [-34, 24, 4.6], [0, 0, 12.0], [0, -17, 4.2], [0, 22, 6.5],
    ];
    for (let i = 0; i < PER_CATEGORY; i++) {
      const [zx, zz, spread] = zones[i % zones.length];
      dummy.position.set(
        zx + (rand() - 0.5) * spread * 2,
        0.048 + (Math.abs(zx) === 28 && zz < -20 ? 0.1 : 0),
        zz + (rand() - 0.5) * spread * 1.4
      );
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.15);
      const sc = 0.8 + rand() * 0.55;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      c.setHex(i % 6 === 0 ? 0x3b4046 : rand() > 0.35 ? 0xd2ad4d : 0xb38a36);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }

  // (Concrete spall chips, shards & horizon talus scree boulders removed for clean ground)

  // ------------------------------------------------------------------
  // 7. 4,000 Flat Tarmac Aggregate Patches, Tar Dots & Dust Specks
  // ------------------------------------------------------------------
  {
    const geo = trackGeo(new THREE.PlaneGeometry(0.26, 0.26));
    geo.rotateX(-Math.PI / 2);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, PER_CATEGORY);
    for (let i = 0; i < PER_CATEGORY; i++) {
      const onApron = i >= 2600;
      const x = onApron ? -54 + rand() * 108 : -57 + rand() * 114;
      const z = onApron ? -29 + rand() * 18 : -10.8 + rand() * 21.6;
      const sc = 0.5 + rand() * 2.2;
      dummy.position.set(x, 0.056, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc * (0.7 + rand() * 0.9), 1, sc * (0.7 + rand() * 0.9));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const t = rand();
      c.setHex(t < 0.42 ? 0x16171a : t < 0.72 ? 0x2f2d28 : 0x9c8664);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }

  // ------------------------------------------------------------------
  // 8. 4,000 Perimeter Barbed-Wire Spikes & Hangar Truss Clamps
  // ------------------------------------------------------------------
  {
    const geo = trackGeo(new THREE.ConeGeometry(0.036, 0.22, 3));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.88 })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, PER_CATEGORY);
    let idx = 0;
    const put = (x: number, y: number, z: number, rx: number, rz: number, hex: number) => {
      if (idx >= PER_CATEGORY) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, 0, rz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      c.setHex(hex);
      mesh.setColorAt(idx, c);
      idx++;
    };

    // North & South fence barbed wire spike clusters (2,000 spikes)
    for (let i = 0; i < 1000; i++) {
      const f = i / 999;
      const x = -58.5 + f * 117;
      put(x, 4.18, -44.2, (i % 2 === 0 ? 0.5 : -0.5), 0.2, 0x8b949e);
      put(x, 4.18, 44.2, (i % 2 === 0 ? 0.5 : -0.5), -0.2, 0x8b949e);
    }
    // East & West fence barbed wire spike clusters (1,200 spikes)
    for (let i = 0; i < 600; i++) {
      const f = i / 599;
      const z = -43.5 + f * 87;
      put(-59.2, 4.18, z, 0.2, (i % 2 === 0 ? 0.5 : -0.5), 0x8b949e);
      put(59.2, 4.18, z, -0.2, (i % 2 === 0 ? 0.5 : -0.5), 0x8b949e);
    }
    // Hangar interior overhead truss clamps (800 clamps)
    for (const cx of [-28, 28]) {
      for (let i = 0; i < 400; i++) {
        const z = -35.6 + (i % 40) * 0.39;
        const x = cx - 9.2 + Math.floor(i / 40) * 2.04;
        put(x, 6.26, z, Math.PI, 0, 0x454c56);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }

  return {
    totalModels: PER_CATEGORY * 5,
    dispose: () => {
      parent.remove(g);
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
    },
  };
}
