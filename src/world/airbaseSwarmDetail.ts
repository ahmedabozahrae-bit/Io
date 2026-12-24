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

/**
 * Lightweight grounded arena accents strictly inside the playable combat map
 * (all exterior grass swarms, overdraw tarmac specks, and invisible micro-spikes removed for smooth FPS).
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

  // Lightweight brass shell casings inside primary combat zones only (600 instances, 1 draw call)
  const casingCount = 600;
  {
    const geo = trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.032));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.9 })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, casingCount);
    const zones: [number, number, number][] = [
      [-2, 12.2, 4.2], [-28, 13.1, 4.4], [24, -10.8, 4.2], [0, 35.1, 4.4],
      [-14, -6.8, 3.8], [14, -6.8, 3.8], [-22, 7.2, 3.6], [8, 8.2, 3.6],
      [-28, -24, 6.2], [28, -24, 6.2], [26, 20, 6.0], [0, 0, 12.0],
    ];
    for (let i = 0; i < casingCount; i++) {
      const [zx, zz, spread] = zones[i % zones.length];
      dummy.position.set(
        zx + (rand() - 0.5) * spread * 2,
        0.048 + (Math.abs(zx) === 28 && zz < -20 ? 0.1 : 0),
        zz + (rand() - 0.5) * spread * 1.4
      );
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
      const sc = 0.85 + rand() * 0.45;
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

  return {
    totalModels: casingCount,
    dispose: () => {
      parent.remove(g);
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
    },
  };
}
