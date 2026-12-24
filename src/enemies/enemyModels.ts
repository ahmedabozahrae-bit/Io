import * as THREE from 'three';
import { EnemyPalette } from '../core/materials';
import { EnemyType } from '../core/types';

import { RiggedNpcInstance } from './riggedNpcPool';

export interface EnemyVisual {
  root: THREE.Group;
  proceduralBody?: THREE.Group;
  rigged?: RiggedNpcInstance;
  upperBody?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  helmetMesh?: THREE.Object3D;
  wheelMesh?: THREE.Object3D;
  rotors?: THREE.Object3D[];
  shieldMesh?: THREE.Object3D;
  bossPods?: THREE.Object3D[];
  bossCore?: THREE.Object3D;
  laserLine?: THREE.Line;
  muzzleOffset: THREE.Vector3;
  weakOffset: THREE.Vector3;
  weakRadius: number;
  bodyOffset: THREE.Vector3;
  bodyRadius: number;
  isAir: boolean;
}

export function buildEnemyVisual(type: EnemyType, pal: EnemyPalette): EnemyVisual {
  const root = new THREE.Group();

  if (type === 'trooper' || type === 'rusher' || type === 'gunner') {
    const scale = type === 'gunner' ? 1.15 : type === 'rusher' ? 0.96 : 1.0;
    const bulk = type === 'gunner' ? 1.32 : type === 'rusher' ? 0.88 : 1.0;
    const proceduralBody = new THREE.Group();
    root.add(proceduralBody);

    // Legs with knee guards and combat boots
    const legGeo = new THREE.BoxGeometry(0.22 * bulk, 0.78, 0.24 * bulk);
    const kneeGeo = new THREE.BoxGeometry(0.2 * bulk, 0.14, 0.08 * bulk);
    const bootGeo = new THREE.BoxGeometry(0.24 * bulk, 0.16, 0.34 * bulk);
    const leftLeg = new THREE.Mesh(legGeo, pal.armourDark);
    leftLeg.position.set(-0.15 * bulk, 0.39, 0);
    leftLeg.castShadow = true;
    const lk = new THREE.Mesh(kneeGeo, pal.metal);
    lk.position.set(0, -0.02, 0.12 * bulk);
    const lb = new THREE.Mesh(bootGeo, pal.metal);
    lb.position.set(0, -0.32, 0.05);
    leftLeg.add(lk, lb);

    const rightLeg = new THREE.Mesh(legGeo, pal.armourDark);
    rightLeg.position.set(0.15 * bulk, 0.39, 0);
    rightLeg.castShadow = true;
    const rk = new THREE.Mesh(kneeGeo, pal.metal);
    rk.position.set(0, -0.02, 0.12 * bulk);
    const rb = new THREE.Mesh(bootGeo, pal.metal);
    rb.position.set(0, -0.32, 0.05);
    rightLeg.add(rk, rb);
    proceduralBody.add(leftLeg, rightLeg);

    // Upper body pivot for aim turn
    const upper = new THREE.Group();
    upper.position.set(0, 0.82, 0);
    proceduralBody.add(upper);

    // Torso / layered ballistic chest rig + utility belt
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.48 * bulk, 0.62, 0.3 * bulk),
      pal.armour
    );
    torso.position.set(0, 0.31, 0);
    torso.castShadow = true;
    upper.add(torso);

    const chestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.4 * bulk, 0.34, 0.08 * bulk),
      type === 'gunner' ? pal.metal : pal.armourDark
    );
    chestPlate.position.set(0, 0.4, 0.16 * bulk);
    upper.add(chestPlate);

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.51 * bulk, 0.11, 0.34 * bulk),
      pal.armourDark
    );
    belt.position.set(0, 0.06, 0);
    upper.add(belt);
    for (const px of [-0.18, 0.18]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.1), pal.metal);
      pouch.position.set(px * bulk, 0.06, 0.17 * bulk);
      upper.add(pouch);
    }

    // Layered shoulder pauldrons & forearm bracers
    const padGeo = new THREE.BoxGeometry(0.19 * bulk, 0.18, 0.28 * bulk);
    const lp = new THREE.Mesh(padGeo, type === 'gunner' ? pal.metal : pal.armourDark);
    lp.position.set(-0.31 * bulk, 0.54, 0);
    const rp = new THREE.Mesh(padGeo, type === 'gunner' ? pal.metal : pal.armourDark);
    rp.position.set(0.31 * bulk, 0.54, 0);
    upper.add(lp, rp);

    // Tactical spine pack / ammo pack
    const pack = new THREE.Mesh(
      type === 'gunner'
        ? new THREE.BoxGeometry(0.48, 0.52, 0.28)
        : new THREE.BoxGeometry(0.32 * bulk, 0.36, 0.16),
      pal.metal
    );
    pack.position.set(0, 0.36, type === 'gunner' ? -0.26 : -0.2);
    upper.add(pack);
    const packLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), pal.visor);
    packLed.position.set(0, 0.44, type === 'gunner' ? -0.41 : -0.29);
    upper.add(packLed);

    // Head + helmet rim + red visor (weak point)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.3), pal.armour);
    head.position.set(0, 0.78, 0.02);
    head.castShadow = true;
    upper.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.09, 0.06), pal.visor);
    visor.position.set(0, 0.79, 0.16);
    upper.add(visor);

    const helmetRim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.34), pal.metal);
    helmetRim.position.set(0, 0.88, 0.03);
    upper.add(helmetRim);

    // Gunner breakable helmet crest
    let helmetMesh: THREE.Object3D | undefined;
    if (type === 'gunner') {
      helmetMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.38), pal.metal);
      helmetMesh.position.set(0, 0.91, 0.02);
      upper.add(helmetMesh);
    }

    // Detailed held rifle / shotgun / LMG with magazine, optic & barrel muzzle
    const gunLen = type === 'gunner' ? 0.94 : type === 'rusher' ? 0.62 : 0.76;
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.12, gunLen),
      pal.metal
    );
    gun.position.set(0.26 * bulk, 0.36, 0.34);
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, type === 'gunner' ? 0.18 : 0.2, 0.12),
      pal.armourDark
    );
    mag.position.set(0, -0.11, 0.02);
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.22, 8),
      pal.armourDark
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.015, gunLen * 0.5 + 0.08);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.14), pal.visor);
    sight.position.set(0, 0.085, -0.02);
    gun.add(mag, muzzle, sight);
    upper.add(gun);

    // Sweeping laser telegraph for Gunner (attached to root so it stays visible with rigged mesh)
    let laserLine: THREE.Line | undefined;
    if (type === 'gunner') {
      const lGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0.26 * bulk, 1.18, 0.8),
        new THREE.Vector3(0, 1.02, 34),
      ]);
      laserLine = new THREE.Line(
        lGeo,
        new THREE.LineBasicMaterial({ color: 0xe52d3c, transparent: true, opacity: 0.75 })
      );
      laserLine.visible = false;
      root.add(laserLine);
    }

    // Rusher hood crest accent
    if (type === 'rusher') {
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 6), pal.visor);
      hood.position.set(0, 0.96, -0.02);
      upper.add(hood);
    }

    root.scale.setScalar(scale);
    return {
      root,
      proceduralBody,
      upperBody: upper,
      leftLeg,
      rightLeg,
      helmetMesh,
      laserLine,
      muzzleOffset: new THREE.Vector3(0, 1.25 * scale, 0.65 * scale),
      weakOffset: new THREE.Vector3(0, 1.6 * scale, 0.04),
      weakRadius: 0.32 * scale,
      bodyOffset: new THREE.Vector3(0, 0.95 * scale, 0),
      bodyRadius: 0.62 * scale,
      isAir: false,
    };
  }

  if (type === 'pinwheel') {
    const wheel = new THREE.Group();
    wheel.position.y = 0.62;
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.16, 10, 18), pal.armourDark);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 14), pal.metal);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10), pal.metal);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), pal.vent);
    wheel.add(sensor);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.12), pal.visor);
      stud.position.set(0, Math.sin(a) * 0.62, Math.cos(a) * 0.62);
      stud.rotation.x = a;
      wheel.add(stud);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.05), pal.metal);
      spoke.position.set(0, Math.sin(a) * 0.28, Math.cos(a) * 0.28);
      spoke.rotation.x = a;
      wheel.add(spoke);
    }
    root.add(wheel);
    return {
      root,
      wheelMesh: wheel,
      muzzleOffset: new THREE.Vector3(0, 0.62, 0),
      weakOffset: new THREE.Vector3(0, 0.62, 0),
      weakRadius: 0.5,
      bodyOffset: new THREE.Vector3(0, 0.62, 0),
      bodyRadius: 0.78,
      isAir: false,
    };
  }

  if (type === 'bulwark') {
    // Hover tank hull with reactive side skirts & sloped brow
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.0, 4.0), pal.armour);
    hull.position.y = 1.05;
    hull.castShadow = true;
    root.add(hull);
    for (const sx of [-1.52, 1.52]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 3.6), pal.armourDark);
      skirt.position.set(sx, 0.88, 0);
      root.add(skirt);
    }
    const turret = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.74, 2.25), pal.armourDark);
    turret.position.set(0, 1.85, -0.1);
    turret.castShadow = true;
    root.add(turret);
    // Main cannon barrel + muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.4, 10), pal.metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 1.86, 1.65);
    root.add(barrel);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), pal.armourDark);
    brake.position.set(0, 1.86, 2.82);
    root.add(brake);
    // Twin rocket pods
    for (const sx of [-1.28, 1.28]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.56, 1.35), pal.metal);
      pod.position.set(sx, 1.9, 0.25);
      root.add(pod);
    }
    // Comms antenna
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.3, 6), pal.metal);
    ant.position.set(-0.85, 2.7, -0.95);
    root.add(ant);
    // Glowing hover pads with thruster ring
    for (const [px, pz] of [[-1.3, 1.4], [1.3, 1.4], [-1.3, -1.4], [1.3, -1.4]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.26, 10), pal.metal);
      p.position.set(px, 0.48, pz);
      root.add(p);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 6, 12), pal.shield);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(px, 0.33, pz);
      root.add(glow);
    }
    // Glowing rear reactor vent (x3 crit weak point!)
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 0.36), pal.vent);
    vent.position.set(0, 1.18, -2.06);
    root.add(vent);
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.94, 0.2), pal.metal);
    ventFrame.position.set(0, 1.18, -1.96);
    root.add(ventFrame);
    // Frontal cyan energy shield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 0.16), pal.shield);
    shield.position.set(0, 1.45, 2.38);
    root.add(shield);

    return {
      root,
      shieldMesh: shield,
      muzzleOffset: new THREE.Vector3(0, 1.9, 1.6),
      weakOffset: new THREE.Vector3(0, 1.2, -2.1),
      weakRadius: 0.95,
      bodyOffset: new THREE.Vector3(0, 1.25, 0),
      bodyRadius: 2.1,
      isAir: false,
    };
  }

  if (type === 'lobber') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 2.9), pal.armour);
    body.position.y = 0.85;
    body.castShadow = true;
    root.add(body);
    // Side ammo racks
    for (const sx of [-1.06, 1.06]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 1.7), pal.metal);
      rack.position.set(sx, 1.18, -0.35);
      root.add(rack);
    }
    // 6 reinforced wheels with hubs
    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
    wGeo.rotateZ(Math.PI / 2);
    const hGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.32, 8);
    hGeo.rotateZ(Math.PI / 2);
    for (const wz of [-1.0, 0, 1.0]) {
      for (const wx of [-1.08, 1.08]) {
        const w = new THREE.Mesh(wGeo, pal.armourDark);
        w.position.set(wx, 0.38, wz);
        root.add(w);
        const h = new THREE.Mesh(hGeo, pal.metal);
        h.position.set(wx, 0.38, wz);
        root.add(h);
      }
    }
    // Upward mortar tube + recoil collar & support struts
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.36, 1.95, 12), pal.metal);
    tube.position.set(0, 1.75, -0.15);
    tube.rotation.x = -0.55;
    tube.castShadow = true;
    root.add(tube);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12), pal.armourDark);
    collar.position.set(0, 2.35, -0.55);
    collar.rotation.x = Math.PI / 2 - 0.55;
    root.add(collar);
    // Sensor eye (weak point) with housing rim
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), pal.visor);
    eye.position.set(0, 1.15, 1.42);
    root.add(eye);
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.05, 6, 12), pal.metal);
    eyeRing.position.set(0, 1.15, 1.38);
    root.add(eyeRing);

    return {
      root,
      muzzleOffset: new THREE.Vector3(0, 2.4, -0.4),
      weakOffset: new THREE.Vector3(0, 1.15, 1.45),
      weakRadius: 0.45,
      bodyOffset: new THREE.Vector3(0, 1.0, 0),
      bodyRadius: 1.45,
      isAir: false,
    };
  }

  if (type === 'gnat') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), pal.armour);
    root.add(core);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.62), pal.armourDark);
    cap.position.set(0, 0.28, -0.04);
    root.add(cap);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), pal.visor);
    eye.position.set(0, -0.05, 0.36);
    root.add(eye);
    const rotors: THREE.Object3D[] = [];
    for (const [rx, rz] of [[-0.62, -0.55], [0.62, -0.55], [-0.62, 0.55], [0.62, 0.55]]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.1), pal.metal);
      arm.position.set(rx * 0.6, 0.05, rz * 0.6);
      root.add(arm);
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 5, 12), pal.metal);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(rx, 0.12, rz);
      root.add(shroud);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.09), pal.armourDark);
      blade.position.set(rx, 0.12, rz);
      root.add(blade);
      rotors.push(blade);
    }
    return {
      root,
      rotors,
      muzzleOffset: new THREE.Vector3(0, -0.1, 0.5),
      weakOffset: new THREE.Vector3(0, -0.05, 0.36),
      weakRadius: 0.36,
      bodyOffset: new THREE.Vector3(0, 0, 0),
      bodyRadius: 0.85,
      isAir: true,
    };
  }

  if (type === 'vulture') {
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 4.2), pal.armour);
    fuse.castShadow = true;
    root.add(fuse);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.6, 1.35), pal.visor);
    canopy.position.set(0, 0.15, 1.85);
    root.add(canopy);
    // Belly turret pod
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 8), pal.metal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(0, -0.68, 1.1);
    root.add(pod);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 1.45), pal.armourDark);
    wing.position.set(0, 0.1, -0.2);
    root.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 1.1), pal.metal);
    tail.position.set(0, 0.68, -1.9);
    root.add(tail);
    const rotors: THREE.Object3D[] = [];
    for (const sx of [-2.8, 2.8]) {
      const duct = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.18, 8, 16), pal.metal);
      duct.rotation.x = Math.PI / 2;
      duct.position.set(sx, 0.12, -0.2);
      root.add(duct);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.18), pal.visor);
      bl.position.set(sx, 0.12, -0.2);
      root.add(bl);
      rotors.push(bl);
    }
    return {
      root,
      rotors,
      muzzleOffset: new THREE.Vector3(0, -0.5, 2.2),
      weakOffset: new THREE.Vector3(0, 0.15, 1.85),
      weakRadius: 0.85,
      bodyOffset: new THREE.Vector3(0, 0, 0),
      bodyRadius: 2.3,
      isAir: true,
    };
  }

  if (type === 'javelin') {
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.4, 10), pal.armour);
    fuse.rotation.x = Math.PI / 2;
    root.add(fuse);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 1.4), pal.visor);
    canopy.position.set(0, 0.48, 0.65);
    root.add(canopy);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.2, 2.2), pal.armourDark);
    wings.position.set(0, 0, -0.4);
    root.add(wings);
    // Wingtip missile rails
    for (const sx of [-3.4, 3.4]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), pal.metal);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 0, -0.2);
      root.add(rail);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 1.55), pal.metal);
    tail.position.set(0, 0.85, -2.0);
    root.add(tail);
    const exhaust = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), pal.vent);
    exhaust.position.set(0, 0, -2.6);
    root.add(exhaust);
    const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.09, 6, 12), pal.metal);
    nozzle.position.set(0, 0, -2.45);
    root.add(nozzle);
    return {
      root,
      muzzleOffset: new THREE.Vector3(0, -0.4, 0),
      weakOffset: new THREE.Vector3(0, 0, -2.5),
      weakRadius: 0.9,
      bodyOffset: new THREE.Vector3(0, 0, 0),
      bodyRadius: 2.4,
      isAir: true,
    };
  }

  if (type === 'mule') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 6.2), pal.armour);
    root.add(body);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.4), pal.visor);
    nose.position.set(0, 0.1, 3.2);
    root.add(nose);
    const roofSpine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 4.8), pal.armourDark);
    roofSpine.position.set(0, 1.28, -0.2);
    root.add(roofSpine);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.8, 1.6), pal.metal);
    tailFin.position.set(0, 1.4, -2.8);
    root.add(tailFin);
    const rotors: THREE.Object3D[] = [];
    for (const sx of [-2.8, 2.8]) {
      const boom = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.8), pal.metal);
      boom.position.set(sx * 0.72, 0.75, 0);
      root.add(boom);
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.4, 10), pal.armourDark);
      nacelle.position.set(sx, 0.65, 0);
      root.add(nacelle);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.28), pal.armourDark);
      blade.position.set(sx, 1.25, 0);
      root.add(blade);
      rotors.push(blade);
    }
    return {
      root,
      rotors,
      muzzleOffset: new THREE.Vector3(0, -1.2, 0),
      weakOffset: new THREE.Vector3(0, 0.1, 3.2),
      weakRadius: 1.05,
      bodyOffset: new THREE.Vector3(0, 0, 0),
      bodyRadius: 3.1,
      isAir: true,
    };
  }

  // SKYBREAKER — Detailed Flying Fortress Boss
  const hull = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.0, 9.5), pal.armour);
  hull.castShadow = true;
  root.add(hull);
  // Armored prow wedge & lateral flank plating
  const prow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 1.8), pal.armourDark);
  prow.position.set(0, 0.2, 5.2);
  root.add(prow);
  for (const sx of [-6.0, 6.0]) {
    const flank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.8, 7.6), pal.metal);
    flank.position.set(sx, 0.2, -0.3);
    root.add(flank);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 4.4), pal.armourDark);
  bridge.position.set(0, 2.8, 1.2);
  root.add(bridge);
  const bridgeVisor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 0.3), pal.visor);
  bridgeVisor.position.set(0, 2.9, 3.45);
  root.add(bridgeVisor);
  // Twin comms masts above bridge
  for (const sx of [-2.2, 2.2]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 6), pal.metal);
    mast.position.set(sx, 5.1, 0.4);
    root.add(mast);
  }

  const wings = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 5.2), pal.metal);
  wings.position.set(0, 0.2, -0.5);
  root.add(wings);
  // Glowing power conduit bars across wings
  for (const sx of [-5.2, 5.2]) {
    const conduit = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.32, 0.45), pal.visor);
    conduit.position.set(sx, 0.72, -0.5);
    root.add(conduit);
  }

  const bossPods: THREE.Object3D[] = [];
  const podCoords: [number, number, number][] = [
    [-8.8, -0.4, -0.5],
    [8.8, -0.4, -0.5],
    [-4.8, -2.0, 3.6],
    [4.8, -2.0, 3.6],
  ];
  for (const [px, py, pz] of podCoords) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.0, 12), pal.vent);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(px, py, pz);
    root.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.16, 6, 14), pal.metal);
    ring.position.set(px, py, pz + 1.35);
    root.add(ring);
    bossPods.push(pod);
  }

  const bossCore = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 1), pal.vent);
  bossCore.position.set(0, -1.6, 4.5);
  bossCore.visible = false;
  root.add(bossCore);

  return {
    root,
    bossPods,
    bossCore,
    muzzleOffset: new THREE.Vector3(0, -1.8, 4.8),
    weakOffset: new THREE.Vector3(0, -1.6, 4.5),
    weakRadius: 2.3,
    bodyOffset: new THREE.Vector3(0, 0, 0),
    bodyRadius: 6.2,
    isAir: true,
  };
}
