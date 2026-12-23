import * as THREE from 'three';

export type HandTier = 1 | 2 | 3 | 4;

export interface ArticulatedDigitLike {
  mcp: THREE.Group;
  pip: THREE.Group;
  dip: THREE.Group;
}

export interface HandServoPiston {
  rod: THREE.Mesh;
  baseLen: number;
  side: number;
}

export interface HandEvolutionRig {
  tier2Parts: THREE.Object3D[];
  tier3Parts: THREE.Object3D[];
  tier4Parts: THREE.Object3D[];
  pistons: HandServoPiston[];
  jointGlowMat: THREE.MeshStandardMaterial;
  servoMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshPhysicalMaterial;
  brassMat: THREE.MeshStandardMaterial;
}

/**
 * Builds evolvable mechanical joint hardware (Tier 1 -> Tier 4) directly on the
 * articulated arm, wrist, MCP/PIP/DIP finger joints, and thumb pivots so every
 * upgrade stage adds visible, moving joint engineering.
 */
export function buildHandEvolutionRig(
  arm: THREE.Group,
  wrist: THREE.Group,
  fingers: ArticulatedDigitLike[],
  thumb: ArticulatedDigitLike,
  isRight: boolean,
  steelMat: THREE.Material
): HandEvolutionRig {
  const s = isRight ? 1 : -1;
  const tier2Parts: THREE.Object3D[] = [];
  const tier3Parts: THREE.Object3D[] = [];
  const tier4Parts: THREE.Object3D[] = [];
  const pistons: HandServoPiston[] = [];

  const servoMat = new THREE.MeshStandardMaterial({
    color: 0x7b8896,
    roughness: 0.24,
    metalness: 0.92,
  });
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0x202730,
    roughness: 0.28,
    metalness: 0.82,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a44c,
    roughness: 0.26,
    metalness: 0.92,
  });
  const jointGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.1,
    roughness: 0.18,
    metalness: 0.65,
  });

  // =========================================================================
  // TIER 2 (Mk.II): Articulated Steel Wrist Gimbal Ring + Knuckle Joint Hinges
  // =========================================================================
  const wristRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.0435, 0.0028, 8, 28),
    servoMat
  );
  wristRing.position.set(0, -0.004, 0.064);
  arm.add(wristRing);
  tier2Parts.push(wristRing);

  // Dual lateral gimbal hinge pins connecting forearm cuff to rotating wrist pivot
  for (const side of [-1, 1]) {
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0056, 0.0056, 0.012, 12),
      steelMat
    );
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * 0.0445, -0.002, 0.058);
    arm.add(hinge);
    tier2Parts.push(hinge);

    const hingeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.014, 6),
      brassMat
    );
    hingeCap.rotation.z = Math.PI / 2;
    hingeCap.position.set(side * 0.0445, -0.002, 0.058);
    arm.add(hingeCap);
    tier2Parts.push(hingeCap);
  }

  // Per-finger MCP & PIP knuckle hinge collars (rotate directly with every joint!)
  const allDigits = [...fingers, thumb];
  allDigits.forEach((digit, idx) => {
    const isThumb = idx === 4;
    const rad = isThumb ? 0.0102 : idx === 3 ? 0.0078 : 0.009;

    // Tier 2: Precision steel MCP knuckle band & dorsal cap
    const mcpBand = new THREE.Mesh(
      new THREE.TorusGeometry(rad * 1.18, 0.0014, 6, 16),
      servoMat
    );
    digit.mcp.add(mcpBand);
    tier2Parts.push(mcpBand);

    const pipPin = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.34, rad * 0.34, rad * 2.25, 8),
      brassMat
    );
    pipPin.rotation.z = Math.PI / 2;
    digit.pip.add(pipPin);
    tier2Parts.push(pipPin);

    // Tier 3: Segmented exoskeleton dorsal armor bridges across MCP/PIP/DIP
    const p1Plate = new THREE.Mesh(
      new THREE.BoxGeometry(rad * 1.28, 0.0032, isThumb ? 0.018 : 0.022),
      armorMat
    );
    p1Plate.position.set(0, rad * 1.18, isThumb ? -0.012 : -0.014);
    digit.mcp.add(p1Plate);
    tier3Parts.push(p1Plate);

    const pipShield = new THREE.Mesh(
      new THREE.BoxGeometry(rad * 1.12, 0.0028, isThumb ? 0.015 : 0.017),
      armorMat
    );
    pipShield.position.set(0, rad * 1.05, isThumb ? -0.01 : -0.011);
    digit.pip.add(pipShield);
    tier3Parts.push(pipShield);

    // Tier 4: Glowing joint pivot rings & cybernetic fingertip armor plates
    const mcpGlow = new THREE.Mesh(
      new THREE.TorusGeometry(rad * 1.24, 0.00095, 6, 16),
      jointGlowMat
    );
    digit.mcp.add(mcpGlow);
    tier4Parts.push(mcpGlow);

    const pipGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.22, rad * 0.22, rad * 2.4, 8),
      jointGlowMat
    );
    pipGlow.rotation.z = Math.PI / 2;
    digit.pip.add(pipGlow);
    tier4Parts.push(pipGlow);

    const dipTipPlate = new THREE.Mesh(
      new THREE.BoxGeometry(rad * 0.96, 0.0024, isThumb ? 0.01 : 0.012),
      armorMat
    );
    dipTipPlate.position.set(0, rad * 0.88, isThumb ? -0.008 : -0.009);
    digit.dip.add(dipTipPlate);
    tier4Parts.push(dipTipPlate);

    const dipNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.0021, 8, 6),
      jointGlowMat
    );
    dipNode.position.set(0, rad * 0.98, isThumb ? -0.008 : -0.009);
    digit.dip.add(dipNode);
    tier4Parts.push(dipNode);
  });

  // =========================================================================
  // TIER 3 (Mk.III): Telescoping Wrist Servo Pistons + Forearm Exo Plates
  // =========================================================================
  for (const side of [-1, 1]) {
    // Outer hydraulic piston cylinder housing anchored on forearm cuff
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0052, 0.072, 10),
      armorMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(side * 0.044, 0.018, 0.118);
    arm.add(housing);
    tier3Parts.push(housing);

    // Inner gleaming piston rod that visibly telescopes as wrist flexes!
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0026, 0.0026, 0.068, 8),
      steelMat
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(side * 0.044, 0.018, 0.072);
    arm.add(rod);
    tier3Parts.push(rod);
    pistons.push({ rod, baseLen: 0.068, side });

    // Forearm titanium segmented armor shin plate
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.0075, 0.165),
      armorMat
    );
    plate.position.set(side * 0.036, 0.034, 0.195);
    plate.rotation.z = side * -0.45;
    plate.rotation.x = 0.08;
    arm.add(plate);
    tier3Parts.push(plate);
  }

  // Dorsal metacarpal energy conduit rails across back of hand (move with wrist!)
  const metaXs = [-0.024, -0.008, 0.008, 0.024];
  for (const mx of metaXs) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.0022, 0.0022, 0.064),
      brassMat
    );
    rail.position.set(mx * 0.96, 0.0295, 0.006);
    wrist.add(rail);
    tier3Parts.push(rail);

    const vein = new THREE.Mesh(
      new THREE.BoxGeometry(0.0014, 0.0015, 0.056),
      jointGlowMat
    );
    vein.position.set(mx * 0.96, 0.031, 0.004);
    wrist.add(vein);
    tier4Parts.push(vein);
  }

  // =========================================================================
  // TIER 4 (Mk.IV): Apex Cyber-Hand Halo Ring, Actuator Fins & Core Node
  // =========================================================================
  const apexRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.0485, 0.0026, 8, 32),
    jointGlowMat
  );
  apexRing.position.set(0, -0.004, 0.128);
  arm.add(apexRing);
  tier4Parts.push(apexRing);

  const wristCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0095, 0.0115, 0.006, 6),
    jointGlowMat
  );
  wristCore.position.set(0, 0.0335, 0.034);
  wrist.add(wristCore);
  tier4Parts.push(wristCore);

  // Swept aerodynamic forearm servo fins along outer edge
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.018, 0.044),
      armorMat
    );
    fin.position.set(s * 0.052, 0.024 + i * 0.004, 0.14 + i * 0.056);
    fin.rotation.x = 0.22;
    fin.rotation.z = s * -0.25;
    arm.add(fin);
    tier4Parts.push(fin);

    const finEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.003, 0.038),
      jointGlowMat
    );
    finEdge.position.set(s * 0.052, 0.033 + i * 0.004, 0.14 + i * 0.056);
    finEdge.rotation.x = 0.22;
    finEdge.rotation.z = s * -0.25;
    arm.add(finEdge);
    tier4Parts.push(finEdge);
  }

  return {
    tier2Parts,
    tier3Parts,
    tier4Parts,
    pistons,
    jointGlowMat,
    servoMat,
    armorMat,
    brassMat,
  };
}

export function applyHandEvolutionTier(rig: HandEvolutionRig, tier: HandTier): void {
  const show2 = tier >= 2;
  const show3 = tier >= 3;
  const show4 = tier >= 4;
  for (const p of rig.tier2Parts) p.visible = show2;
  for (const p of rig.tier3Parts) p.visible = show3;
  for (const p of rig.tier4Parts) p.visible = show4;
}

export function updateHandEvolutionMotion(
  rig: HandEvolutionRig,
  wristRotX: number,
  wristRotZ: number,
  jointActivity: number,
  elapsed: number,
  tier: HandTier
): void {
  if (tier >= 3) {
    // Pistons physically telescope forward/back with live wrist pitch & roll!
    for (let i = 0; i < rig.pistons.length; i++) {
      const p = rig.pistons[i];
      const delta = wristRotX * 0.022 + p.side * wristRotZ * 0.018;
      p.rod.position.z = 0.072 - delta;
      p.rod.scale.y = THREE.MathUtils.clamp(1 + delta * 4.5, 0.72, 1.35);
    }
  }
  if (tier >= 4) {
    const pulse = 0.95 + Math.sin(elapsed * 4.2) * 0.2 + Math.min(1.1, jointActivity * 0.8);
    rig.jointGlowMat.emissiveIntensity = pulse;
  }
}

export function disposeHandEvolutionRig(rig: HandEvolutionRig): void {
  rig.servoMat.dispose();
  rig.armorMat.dispose();
  rig.brassMat.dispose();
  rig.jointGlowMat.dispose();
}
