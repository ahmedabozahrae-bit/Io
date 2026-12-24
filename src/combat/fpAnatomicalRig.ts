import * as THREE from 'three';
import { CCDIKSolver, IK } from 'three/examples/jsm/animation/CCDIKSolver.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GameAssetLoader } from '../core/assetLoader';

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export type ArmSide = 'left' | 'right';

export interface FingerBoneChain {
  name: FingerName;
  metacarpal: THREE.Bone | null;
  proximal: THREE.Bone | null; // MCP
  intermediate: THREE.Bone | null; // PIP (or IP for thumb)
  distal: THREE.Bone | null; // DIP (or tip for thumb)
}

export interface ArmBoneChain {
  side: ArmSide;
  shoulder: THREE.Bone | null;
  upperArm: THREE.Bone | null;
  foreArm: THREE.Bone | null;
  foreArmTwist: THREE.Bone | null;
  hand: THREE.Bone | null;
  fingers: Record<FingerName, FingerBoneChain>;
  ikTargetBone: THREE.Bone | null;
}

export interface FingerJointAnglesDeg {
  mcp: number;
  pip: number;
  dip: number;
}

export interface RigInspectionReport {
  sourceUrl: string;
  isDedicatedFpAsset: boolean;
  boneCount: number;
  meshCount: number;
  vertexCount: number;
  triangleCount: number;
  hasTwistBones: boolean;
  hasMetacarpals: boolean;
  hasAllFiveFingers: boolean;
  ikActive: boolean;
  missingFeatures: string[];
  recommendedDropPaths: {
    fpsArms: string;
    assaultRifle: string;
  };
}

export interface LoadedFpAnatomicalRig {
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  skeletonHelper: THREE.SkeletonHelper;
  ikSolver: CCDIKSolver | null;
  ikHelper: THREE.Object3D | null;
  leftArm: ArmBoneChain;
  rightArm: ArmBoneChain;
  allArmBones: THREE.Bone[];
  restLocalQuats: Map<THREE.Bone, THREE.Quaternion>;
  boneIndexMap: Map<THREE.Bone, number>;
  report: RigInspectionReport;
  dispose: () => void;
}

export const FP_ARMS_CUSTOM_URL = '/assets/models/fp/fps_arms.glb';
export const FP_ARMS_FALLBACK_URL = '/assets/models/npc/soldier_base.glb';

// Anatomical limits (radians)
const DEG2RAD = Math.PI / 180;
export const ANATOMICAL_LIMITS = {
  fingerMcpMin: 0,
  fingerMcpMax: 90 * DEG2RAD,
  fingerPipMin: 0,
  fingerPipMax: 100 * DEG2RAD,
  fingerDipMax: 80 * DEG2RAD,
  fingerDipRatio: 2 / 3,
  fingerSplayMax: 12 * DEG2RAD,
  thumbMcpMin: 0,
  thumbMcpMax: 50 * DEG2RAD,
  thumbIpMin: 0,
  thumbIpMax: 80 * DEG2RAD,
  elbowMin: 0,
  elbowMax: 145 * DEG2RAD,
} as const;

const _eulerScratch = new THREE.Euler(0, 0, 0, 'ZYX');
const _quatScratch = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();

function findBoneByCandidates(
  bones: THREE.Bone[],
  candidates: string[]
): THREE.Bone | null {
  for (const cand of candidates) {
    const lower = cand.toLowerCase();
    for (const b of bones) {
      if (b.name.toLowerCase() === lower) return b;
    }
  }
  for (const cand of candidates) {
    const lower = cand.toLowerCase();
    for (const b of bones) {
      if (b.name.toLowerCase().endsWith(lower)) return b;
    }
  }
  return null;
}

function resolveFingerChain(
  bones: THREE.Bone[],
  sidePrefixMixamo: 'Left' | 'Right',
  sideSuffixGeneric: 'l' | 'r',
  fingerMixamo: string,
  fingerGeneric: string,
  isThumb: boolean
): FingerBoneChain {
  const mPrefix = `mixamorig:${sidePrefixMixamo}Hand${fingerMixamo}`;
  const barePrefix = `${sidePrefixMixamo}Hand${fingerMixamo}`;

  const metacarpal = findBoneByCandidates(bones, [
    `${fingerGeneric}_metacarpal_${sideSuffixGeneric}`,
    `${fingerGeneric}Metacarpal_${sideSuffixGeneric.toUpperCase()}`,
    `metacarpal_${fingerGeneric}_${sideSuffixGeneric}`,
  ]);

  const proximal = findBoneByCandidates(bones, [
    `${mPrefix}1`,
    `${barePrefix}1`,
    `${fingerGeneric}_01_${sideSuffixGeneric}`,
    `${fingerGeneric}1_${sideSuffixGeneric}`,
    `${fingerGeneric}_proximal_${sideSuffixGeneric}`,
  ]);

  const intermediate = findBoneByCandidates(bones, [
    `${mPrefix}2`,
    `${barePrefix}2`,
    `${fingerGeneric}_02_${sideSuffixGeneric}`,
    `${fingerGeneric}2_${sideSuffixGeneric}`,
    `${fingerGeneric}_${isThumb ? 'distal' : 'intermediate'}_${sideSuffixGeneric}`,
  ]);

  const distal = findBoneByCandidates(bones, [
    `${mPrefix}3`,
    `${barePrefix}3`,
    `${fingerGeneric}_03_${sideSuffixGeneric}`,
    `${fingerGeneric}3_${sideSuffixGeneric}`,
    ...(isThumb ? [`${mPrefix}4`, `${barePrefix}4`] : []),
    `${fingerGeneric}_distal_${sideSuffixGeneric}`,
  ]);

  return {
    name: fingerGeneric as FingerName,
    metacarpal,
    proximal,
    intermediate,
    distal,
  };
}

function resolveArmChain(bones: THREE.Bone[], side: ArmSide): ArmBoneChain {
  const mSide = side === 'left' ? 'Left' : 'Right';
  const gSide = side === 'left' ? 'l' : 'r';

  const shoulder = findBoneByCandidates(bones, [
    `mixamorig:${mSide}Shoulder`,
    `${mSide}Shoulder`,
    `clavicle_${gSide}`,
    `shoulder_${gSide}`,
  ]);
  const upperArm = findBoneByCandidates(bones, [
    `mixamorig:${mSide}Arm`,
    `${mSide}Arm`,
    `upperarm_${gSide}`,
    `upper_arm_${gSide}`,
    `arm_upper_${gSide}`,
  ]);
  const foreArm = findBoneByCandidates(bones, [
    `mixamorig:${mSide}ForeArm`,
    `${mSide}ForeArm`,
    `lowerarm_${gSide}`,
    `forearm_${gSide}`,
    `lower_arm_${gSide}`,
  ]);
  const foreArmTwist = findBoneByCandidates(bones, [
    `mixamorig:${mSide}ForeArmTwist`,
    `${mSide}ForeArmTwist`,
    `lowerarm_twist_01_${gSide}`,
    `forearm_twist_${gSide}`,
    `twist_forearm_${gSide}`,
  ]);
  const hand = findBoneByCandidates(bones, [
    `mixamorig:${mSide}Hand`,
    `${mSide}Hand`,
    `hand_${gSide}`,
    `wrist_${gSide}`,
  ]);

  const fingers: Record<FingerName, FingerBoneChain> = {
    thumb: resolveFingerChain(bones, mSide, gSide, 'Thumb', 'thumb', true),
    index: resolveFingerChain(bones, mSide, gSide, 'Index', 'index', false),
    middle: resolveFingerChain(bones, mSide, gSide, 'Middle', 'middle', false),
    ring: resolveFingerChain(bones, mSide, gSide, 'Ring', 'ring', false),
    pinky: resolveFingerChain(bones, mSide, gSide, 'Pinky', 'pinky', false),
  };

  return {
    side,
    shoulder,
    upperArm,
    foreArm,
    foreArmTwist,
    hand,
    fingers,
    ikTargetBone: null,
  };
}

function collectArmBoneSet(chain: ArmBoneChain, skeletonBones: THREE.Bone[]): Set<number> {
  const keepIndices = new Set<number>();
  const startNodes: (THREE.Bone | null)[] = [chain.shoulder, chain.upperArm, chain.foreArm, chain.hand];

  const markSubtree = (obj: THREE.Object3D) => {
    if (obj instanceof THREE.Bone) {
      const idx = skeletonBones.indexOf(obj);
      if (idx >= 0) keepIndices.add(idx);
    }
    for (const c of obj.children) markSubtree(c);
  };

  for (const s of startNodes) {
    if (s) {
      markSubtree(s);
      break;
    }
  }
  return keepIndices;
}

/**
 * Strips non-arm triangles (legs, torso, helmet) when using a full-body fallback GLB
 * so only genuine rigged SkinnedMesh arms/hands remain in first-person view.
 */
function filterArmGeometryBySkinIndices(
  mesh: THREE.SkinnedMesh,
  keepBoneIndices: Set<number>
): boolean {
  const geo = mesh.geometry;
  const skinIndex = geo.getAttribute('skinIndex');
  const skinWeight = geo.getAttribute('skinWeight');
  if (!skinIndex || !skinWeight) return false;

  const indexAttr = geo.getIndex();
  const vertexCount = geo.getAttribute('position').count;
  const vertexWeightInArm = new Float32Array(vertexCount);

  for (let v = 0; v < vertexCount; v++) {
    let wSum = 0;
    for (let k = 0; k < 4; k++) {
      const bIdx = Math.round(skinIndex.getComponent(v, k));
      const w = skinWeight.getComponent(v, k);
      if (w > 0.01 && keepBoneIndices.has(bIdx)) {
        wSum += w;
      }
    }
    vertexWeightInArm[v] = wSum;
  }

  const keptIndices: number[] = [];
  if (indexAttr) {
    const arr = indexAttr.array;
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i];
      const b = arr[i + 1];
      const c = arr[i + 2];
      // Keep triangle only if all 3 vertices are predominantly weighted to arm/hand bones
      if (
        vertexWeightInArm[a] >= 0.45 &&
        vertexWeightInArm[b] >= 0.45 &&
        vertexWeightInArm[c] >= 0.45
      ) {
        keptIndices.push(a, b, c);
      }
    }
  } else {
    for (let i = 0; i < vertexCount; i += 3) {
      if (
        vertexWeightInArm[i] >= 0.45 &&
        vertexWeightInArm[i + 1] >= 0.45 &&
        vertexWeightInArm[i + 2] >= 0.45
      ) {
        keptIndices.push(i, i + 1, i + 2);
      }
    }
  }

  if (keptIndices.length === 0) return false;
  const clonedGeo = geo.clone();
  clonedGeo.setIndex(keptIndices);
  clonedGeo.computeBoundingSphere();
  clonedGeo.computeBoundingBox();
  mesh.geometry = clonedGeo;
  return true;
}

/**
 * Upgrades skin/arm GLB material to MeshPhysicalMaterial with subtle subsurface-scattering sheen
 * and wrap diffuse shader term while keeping the original GLB albedo & normal textures intact.
 */
function upgradeToPbrSssMaterial(mesh: THREE.SkinnedMesh): void {
  const applyMat = (src: THREE.Material): THREE.Material => {
    const std = src as THREE.MeshStandardMaterial;
    const map = std.map || null;
    const normalMap = std.normalMap || null;
    const roughnessMap = std.roughnessMap || null;
    const metalnessMap = std.metalnessMap || null;
    const aoMap = std.aoMap || null;

    if (map) map.colorSpace = THREE.SRGBColorSpace;
    if (normalMap) normalMap.colorSpace = THREE.NoColorSpace;
    if (roughnessMap) roughnessMap.colorSpace = THREE.NoColorSpace;

    const phys = new THREE.MeshPhysicalMaterial({
      name: `${src.name || 'fp_arm'}_pbr_sss`,
      color: std.color ? std.color.clone() : new THREE.Color(0xffffff),
      map,
      normalMap,
      normalScale: std.normalScale ? std.normalScale.clone() : new THREE.Vector2(1.15, 1.15),
      roughnessMap,
      metalnessMap,
      aoMap,
      metalness: typeof std.metalness === 'number' ? Math.min(0.65, std.metalness) : 0.15,
      roughness: typeof std.roughness === 'number' ? Math.max(0.38, std.roughness) : 0.56,
      sheen: 0.42,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xd98a6c), // warm dermal subsurface bounce
      clearcoat: 0.08,
      clearcoatRoughness: 0.48,
      side: THREE.FrontSide,
    });

    // Subtle warm subsurface wrap scattering for skin/gloves under direct sun & rim light
    phys.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         vec3 sssTint = vec3(0.24, 0.09, 0.05) * (1.0 - roughnessFactor) * 0.42;
         reflectedLight.directDiffuse += diffuseColor.rgb * sssTint;`
      );
    };
    phys.customProgramCacheKey = () => 'fp_arm_sss_v1';
    phys.needsUpdate = true;
    return phys;
  };

  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map(applyMat);
  } else if (mesh.material) {
    mesh.material = applyMat(mesh.material);
  }
}

function appendIkTargetBone(
  parentObj: THREE.Object3D,
  skeleton: THREE.Skeleton,
  name: string,
  restPosWorld: THREE.Vector3
): THREE.Bone {
  const targetBone = new THREE.Bone();
  targetBone.name = name;
  parentObj.add(targetBone);
  parentObj.updateMatrixWorld(true);
  parentObj.worldToLocal(targetBone.position.copy(restPosWorld));
  targetBone.updateMatrixWorld(true);

  const inv = new THREE.Matrix4().copy(targetBone.matrixWorld).invert();
  skeleton.bones.push(targetBone);
  skeleton.boneInverses.push(inv);
  return targetBone;
}

function createArmIkChain(
  skeleton: THREE.Skeleton,
  arm: ArmBoneChain,
  targetBone: THREE.Bone
): IK | null {
  if (!arm.hand || !arm.foreArm || !arm.upperArm) return null;
  const effectorIdx = skeleton.bones.indexOf(arm.hand);
  const foreIdx = skeleton.bones.indexOf(arm.foreArm);
  const upperIdx = skeleton.bones.indexOf(arm.upperArm);
  const targetIdx = skeleton.bones.indexOf(targetBone);
  if (effectorIdx < 0 || foreIdx < 0 || upperIdx < 0 || targetIdx < 0) return null;

  // Verify strict parent->child invariant required by CCDIKSolver._valid()
  if (arm.hand.parent !== arm.foreArm || arm.foreArm.parent !== arm.upperArm) {
    return null;
  }

  const links: IK['links'] = [
    {
      index: foreIdx,
      // Elbow hinges only toward forward/upward flexion (no backward elbow snap)
      rotationMin: new THREE.Vector3(
        arm.side === 'left' ? -145 * DEG2RAD : 0,
        -0.35,
        -0.3
      ),
      rotationMax: new THREE.Vector3(
        arm.side === 'left' ? 0 : 145 * DEG2RAD,
        0.35,
        0.3
      ),
    },
    {
      index: upperIdx,
      rotationMin: new THREE.Vector3(-1.45, -1.35, -1.35),
      rotationMax: new THREE.Vector3(1.45, 1.35, 1.35),
    },
  ];

  if (arm.shoulder && arm.upperArm.parent === arm.shoulder) {
    const shIdx = skeleton.bones.indexOf(arm.shoulder);
    if (shIdx >= 0) {
      links.push({
        index: shIdx,
        rotationMin: new THREE.Vector3(-0.35, -0.35, -0.35),
        rotationMax: new THREE.Vector3(0.35, 0.35, 0.35),
      });
    }
  }

  return {
    target: targetIdx,
    effector: effectorIdx,
    links,
    iteration: 8,
    minAngle: 0.004,
    maxAngle: 0.28,
    blendFactor: 0.65,
  };
}

/**
 * Clamps all finger MCP/PIP/DIP, Thumb MCP/IP, and ForeArm elbow angles
 * relative to rest bind pose so joints never bend backwards or exceed anatomical limits.
 */
export function enforceAnatomicalJointLimits(rig: LoadedFpAnatomicalRig): void {
  const clampFinger = (finger: FingerBoneChain, isThumb: boolean) => {
    // 1. Proximal / MCP
    let mcpCurl = 0;
    if (finger.proximal) {
      const rest = rig.restLocalQuats.get(finger.proximal);
      if (rest) {
        _deltaQuat.copy(rest).invert().multiply(finger.proximal.quaternion);
        _eulerScratch.setFromQuaternion(_deltaQuat, 'ZYX');
        if (isThumb) {
          mcpCurl = THREE.MathUtils.clamp(
            _eulerScratch.z,
            ANATOMICAL_LIMITS.thumbMcpMin,
            ANATOMICAL_LIMITS.thumbMcpMax
          );
          _eulerScratch.z = mcpCurl;
          _eulerScratch.x = THREE.MathUtils.clamp(_eulerScratch.x, -0.55, 0.65);
          _eulerScratch.y = THREE.MathUtils.clamp(_eulerScratch.y, -0.85, 0.85);
        } else {
          mcpCurl = THREE.MathUtils.clamp(
            _eulerScratch.z,
            ANATOMICAL_LIMITS.fingerMcpMin,
            ANATOMICAL_LIMITS.fingerMcpMax
          );
          _eulerScratch.z = mcpCurl;
          _eulerScratch.x = THREE.MathUtils.clamp(
            _eulerScratch.x,
            -ANATOMICAL_LIMITS.fingerSplayMax,
            ANATOMICAL_LIMITS.fingerSplayMax
          );
          _eulerScratch.y = THREE.MathUtils.clamp(_eulerScratch.y, -0.14, 0.14);
        }
        _quatScratch.setFromEuler(_eulerScratch);
        finger.proximal.quaternion.copy(rest).multiply(_quatScratch);
      }
    }

    // 2. Intermediate / PIP (or Thumb IP)
    let pipCurl = 0;
    if (finger.intermediate) {
      const rest = rig.restLocalQuats.get(finger.intermediate);
      if (rest) {
        _deltaQuat.copy(rest).invert().multiply(finger.intermediate.quaternion);
        _eulerScratch.setFromQuaternion(_deltaQuat, 'ZYX');
        if (isThumb) {
          pipCurl = THREE.MathUtils.clamp(
            _eulerScratch.z,
            ANATOMICAL_LIMITS.thumbIpMin,
            ANATOMICAL_LIMITS.thumbIpMax
          );
        } else {
          pipCurl = THREE.MathUtils.clamp(
            _eulerScratch.z,
            ANATOMICAL_LIMITS.fingerPipMin,
            ANATOMICAL_LIMITS.fingerPipMax
          );
        }
        _eulerScratch.set(0, 0, pipCurl, 'ZYX');
        _quatScratch.setFromEuler(_eulerScratch);
        finger.intermediate.quaternion.copy(rest).multiply(_quatScratch);
      }
    }

    // 3. Distal / DIP (clamped to 0..80 deg and <= ~2/3 of PIP motion)
    if (finger.distal && !isThumb) {
      const rest = rig.restLocalQuats.get(finger.distal);
      if (rest) {
        _deltaQuat.copy(rest).invert().multiply(finger.distal.quaternion);
        _eulerScratch.setFromQuaternion(_deltaQuat, 'ZYX');
        const coupledMax = Math.min(
          ANATOMICAL_LIMITS.fingerDipMax,
          Math.max(0.08, pipCurl * ANATOMICAL_LIMITS.fingerDipRatio + 0.08)
        );
        const dipCurl = THREE.MathUtils.clamp(_eulerScratch.z, 0, coupledMax);
        _eulerScratch.set(0, 0, dipCurl, 'ZYX');
        _quatScratch.setFromEuler(_eulerScratch);
        finger.distal.quaternion.copy(rest).multiply(_quatScratch);
      }
    }
  };

  for (const arm of [rig.leftArm, rig.rightArm]) {
    clampFinger(arm.fingers.thumb, true);
    clampFinger(arm.fingers.index, false);
    clampFinger(arm.fingers.middle, false);
    clampFinger(arm.fingers.ring, false);
    clampFinger(arm.fingers.pinky, false);

    // ForeArm twist coupling if explicit twist bone is present
    if (arm.foreArmTwist && arm.hand) {
      const restTwist = rig.restLocalQuats.get(arm.foreArmTwist);
      const restHand = rig.restLocalQuats.get(arm.hand);
      if (restTwist && restHand) {
        _deltaQuat.copy(restHand).invert().multiply(arm.hand.quaternion);
        _eulerScratch.setFromQuaternion(_deltaQuat, 'ZYX');
        const pronation = THREE.MathUtils.clamp(_eulerScratch.y * 0.5, -0.9, 0.9);
        _eulerScratch.set(0, pronation, 0, 'ZYX');
        _quatScratch.setFromEuler(_eulerScratch);
        arm.foreArmTwist.quaternion.copy(restTwist).multiply(_quatScratch);
      }
    }
  }
}

export function readFingerAnglesDeg(
  rig: LoadedFpAnatomicalRig,
  side: ArmSide,
  fingerName: FingerName
): FingerJointAnglesDeg {
  const arm = side === 'left' ? rig.leftArm : rig.rightArm;
  const f = arm.fingers[fingerName];
  const readZ = (bone: THREE.Bone | null) => {
    if (!bone) return 0;
    const rest = rig.restLocalQuats.get(bone);
    if (!rest) return 0;
    _deltaQuat.copy(rest).invert().multiply(bone.quaternion);
    _eulerScratch.setFromQuaternion(_deltaQuat, 'ZYX');
    return Math.round((_eulerScratch.z * 180) / Math.PI);
  };
  return {
    mcp: readZ(f.proximal),
    pip: readZ(f.intermediate),
    dip: fingerName === 'thumb' ? 0 : readZ(f.distal),
  };
}

export async function loadFpAnatomicalRig(
  loader: GameAssetLoader
): Promise<LoadedFpAnatomicalRig> {
  let sourceUrl = FP_ARMS_CUSTOM_URL;
  let isDedicatedFpAsset = true;
  let gltf;

  try {
    gltf = await loader.loadGltfRaw(FP_ARMS_CUSTOM_URL);
  } catch {
    isDedicatedFpAsset = false;
    sourceUrl = FP_ARMS_FALLBACK_URL;
    gltf = await loader.loadGltfRaw(FP_ARMS_FALLBACK_URL);
  }

  const modelRoot = SkeletonUtils.clone(gltf.scene);
  modelRoot.name = 'fp_rigged_arms_model';

  // Position model so eyes/camera sit cleanly behind shoulders looking down -Z in first-person
  // soldier_base.glb shoulders sit around y=1.51m, z=0.058m facing -Z
  const root = new THREE.Group();
  root.name = 'fp_arms_rig_root';
  root.add(modelRoot);
  if (!isDedicatedFpAsset) {
    modelRoot.position.set(0, -1.45, 0.05);
  }

  let primarySkinnedMesh: THREE.SkinnedMesh | null = null;
  let meshCount = 0;
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      meshCount++;
      obj.frustumCulled = false;
      obj.castShadow = false;
      obj.receiveShadow = true;
      if (!primarySkinnedMesh || obj.name.toLowerCase().includes('body') || obj.name.toLowerCase().includes('arm') || obj.name.toLowerCase().includes('vanguard')) {
        primarySkinnedMesh = obj;
      }
    } else if (obj instanceof THREE.Mesh) {
      // Hide visor/helmet meshes when using full-body NPC fallback
      if (!isDedicatedFpAsset && obj.name.toLowerCase().includes('visor')) {
        obj.visible = false;
      }
    }
  });

  if (!primarySkinnedMesh) {
    throw new Error(`No SkinnedMesh found in ${sourceUrl}`);
  }
  const skinnedMesh: THREE.SkinnedMesh = primarySkinnedMesh;
  const skeleton = skinnedMesh.skeleton;
  if (!skeleton || skeleton.bones.length === 0) {
    throw new Error(`SkinnedMesh in ${sourceUrl} has no skeleton`);
  }

  // Hide any secondary visor skinned mesh in fallback full-body asset
  modelRoot.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj !== skinnedMesh) {
      if (!isDedicatedFpAsset && obj.name.toLowerCase().includes('visor')) {
        obj.visible = false;
      }
    }
  });

  const leftArm = resolveArmChain(skeleton.bones, 'left');
  const rightArm = resolveArmChain(skeleton.bones, 'right');

  // Record rest-pose quaternions for anatomical clamping & pose deltas
  const restLocalQuats = new Map<THREE.Bone, THREE.Quaternion>();
  const boneIndexMap = new Map<THREE.Bone, number>();
  skeleton.bones.forEach((b, i) => {
    restLocalQuats.set(b, b.quaternion.clone());
    boneIndexMap.set(b, i);
  });

  // Collect arm bone indices & mask out torso/legs/head on full-body fallback
  const armIndices = new Set<number>();
  for (const idx of collectArmBoneSet(leftArm, skeleton.bones)) armIndices.add(idx);
  for (const idx of collectArmBoneSet(rightArm, skeleton.bones)) armIndices.add(idx);

  const allArmBones: THREE.Bone[] = [];
  armIndices.forEach((idx) => {
    const b = skeleton.bones[idx];
    if (b) allArmBones.push(b);
  });

  if (!isDedicatedFpAsset && armIndices.size > 0) {
    filterArmGeometryBySkinIndices(skinnedMesh, armIndices);
  }

  upgradeToPbrSssMaterial(skinnedMesh);

  // Append CCDIK target bones under hips/root and register into skeleton before building CCDIKSolver
  root.updateMatrixWorld(true);
  const ikParent: THREE.Object3D =
    skeleton.bones.find((b) => b.name.toLowerCase().includes('hips') || b.name.toLowerCase().includes('root'))?.parent ||
    modelRoot;

  const ikChains: IK[] = [];
  if (leftArm.hand) {
    const lw = new THREE.Vector3();
    leftArm.hand.getWorldPosition(lw);
    leftArm.ikTargetBone = appendIkTargetBone(ikParent, skeleton, 'IKTarget_L', lw);
    const leftIk = createArmIkChain(skeleton, leftArm, leftArm.ikTargetBone);
    if (leftIk) ikChains.push(leftIk);
  }
  if (rightArm.hand) {
    const rw = new THREE.Vector3();
    rightArm.hand.getWorldPosition(rw);
    rightArm.ikTargetBone = appendIkTargetBone(ikParent, skeleton, 'IKTarget_R', rw);
    const rightIk = createArmIkChain(skeleton, rightArm, rightArm.ikTargetBone);
    if (rightIk) ikChains.push(rightIk);
  }

  let ikSolver: CCDIKSolver | null = null;
  let ikHelper: THREE.Object3D | null = null;
  if (ikChains.length > 0) {
    ikSolver = new CCDIKSolver(skinnedMesh, ikChains);
    ikHelper = ikSolver.createHelper(0.014);
    ikHelper.visible = false;
    root.add(ikHelper);
  }

  // SkeletonHelper attached at modelRoot for accurate bone overlay
  const skeletonHelper = new THREE.SkeletonHelper(modelRoot);
  skeletonHelper.visible = false;
  const skelMat = skeletonHelper.material as THREE.LineBasicMaterial;
  if (skelMat) {
    skelMat.depthTest = false;
    skelMat.transparent = true;
    skelMat.opacity = 0.92;
  }
  skeletonHelper.renderOrder = 999;
  root.add(skeletonHelper);

  const hasTwistBones = !!(leftArm.foreArmTwist && rightArm.foreArmTwist);
  const hasMetacarpals = !!(leftArm.fingers.index.metacarpal && rightArm.fingers.index.metacarpal);
  const fingerNames: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  const hasAllFiveFingers =
    fingerNames.every((f) => leftArm.fingers[f].proximal && leftArm.fingers[f].intermediate) &&
    fingerNames.every((f) => rightArm.fingers[f].proximal && rightArm.fingers[f].intermediate);

  const missingFeatures: string[] = [];
  if (!isDedicatedFpAsset) {
    missingFeatures.push(
      'Dedicated FPS bare-forearm + fingerless-glove GLB (using arm-masked soldier_base.glb SkinnedMesh)'
    );
  }
  if (!hasTwistBones) missingFeatures.push('Forearm twist bones (LowerArmTwist_L/R)');
  if (!hasMetacarpals) missingFeatures.push('Explicit finger metacarpal bones');
  if (!isDedicatedFpAsset) {
    missingFeatures.push('Bare forearm pores/veins/knuckle-crease/nail PBR maps & fingerless glove mesh');
  }

  const posAttr = skinnedMesh.geometry.getAttribute('position');
  const idxAttr = skinnedMesh.geometry.getIndex();
  const vertexCount = posAttr ? posAttr.count : 0;
  const triangleCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(vertexCount / 3);

  const report: RigInspectionReport = {
    sourceUrl,
    isDedicatedFpAsset,
    boneCount: skeleton.bones.length,
    meshCount,
    vertexCount,
    triangleCount,
    hasTwistBones,
    hasMetacarpals,
    hasAllFiveFingers,
    ikActive: !!ikSolver,
    missingFeatures,
    recommendedDropPaths: {
      fpsArms: 'public/assets/models/fp/fps_arms.glb',
      assaultRifle: 'public/assets/models/fp/assault_rifle.glb',
    },
  };

  const dispose = () => {
    skeletonHelper.dispose();
    if (ikHelper) {
      ikHelper.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry?.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material?.dispose();
        }
      });
    }
    modelRoot.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry?.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material?.dispose();
      }
    });
  };

  return {
    root,
    modelRoot,
    skinnedMesh,
    skeleton,
    skeletonHelper,
    ikSolver,
    ikHelper,
    leftArm,
    rightArm,
    allArmBones,
    restLocalQuats,
    boneIndexMap,
    report,
    dispose,
  };
}
