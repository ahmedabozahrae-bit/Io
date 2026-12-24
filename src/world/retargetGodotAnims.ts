import * as THREE from 'three';
import type { GameAssetLoader } from '../core/assetLoader';

const GODOT_LIB_URL = '/assets/models/npc/anims/AnimationLibrary_Godot_Standard.gltf';

/**
 * Bidirectional bone role map connecting Godot Standard AnimationLibrary (Rigify DEF-*),
 * Mixamo (`mixamorig:*`), and Quaternius (`CharacterArmature`) human skeletons.
 */
export const BONE_ROLE_CANDIDATES = {
  hips: ['DEF-hips', 'mixamorig:Hips', 'Hips'],
  spine: ['DEF-spine.001', 'mixamorig:Spine', 'Torso'],
  spine1: ['DEF-spine.002', 'mixamorig:Spine1', 'Chest'],
  spine2: ['DEF-spine.003', 'mixamorig:Spine2', 'Chest'],
  neck: ['DEF-neck', 'mixamorig:Neck', 'Neck'],
  head: ['DEF-head', 'mixamorig:Head', 'Head'],

  shoulderL: ['DEF-shoulder.L', 'mixamorig:LeftShoulder', 'Shoulder.L'],
  upperArmL: ['DEF-upper_arm.L', 'mixamorig:LeftArm', 'UpperArm.L'],
  foreArmL: ['DEF-forearm.L', 'mixamorig:LeftForeArm', 'LowerArm.L'],
  handL: ['DEF-hand.L', 'mixamorig:LeftHand', 'Hand.L'],

  shoulderR: ['DEF-shoulder.R', 'mixamorig:RightShoulder', 'Shoulder.R'],
  upperArmR: ['DEF-upper_arm.R', 'mixamorig:RightArm', 'UpperArm.R'],
  foreArmR: ['DEF-forearm.R', 'mixamorig:RightForeArm', 'LowerArm.R'],
  handR: ['DEF-hand.R', 'mixamorig:RightHand', 'Hand.R'],

  thighL: ['DEF-thigh.L', 'mixamorig:LeftUpLeg', 'UpperLeg.L'],
  shinL: ['DEF-shin.L', 'mixamorig:LeftLeg', 'LowerLeg.L'],
  footL: ['DEF-foot.L', 'mixamorig:LeftFoot', 'Foot.L'],
  toeL: ['DEF-toe.L', 'mixamorig:LeftToeBase', 'Foot.L_end'],

  thighR: ['DEF-thigh.R', 'mixamorig:RightUpLeg', 'UpperLeg.R'],
  shinR: ['DEF-shin.R', 'mixamorig:RightLeg', 'LowerLeg.R'],
  footR: ['DEF-foot.R', 'mixamorig:RightFoot', 'Foot.R'],
  toeR: ['DEF-toe.R', 'mixamorig:RightToeBase', 'Foot.R_end'],

  thumb1L: ['DEF-thumb.01.L', 'mixamorig:LeftHandThumb1', 'Thumb1.L', 'Thumb2.L'],
  thumb2L: ['DEF-thumb.02.L', 'mixamorig:LeftHandThumb2', 'Thumb2.L', 'Thumb3.L'],
  thumb3L: ['DEF-thumb.03.L', 'mixamorig:LeftHandThumb3', 'Thumb3.L', 'Thumb3.L_end'],
  index1L: ['DEF-f_index.01.L', 'mixamorig:LeftHandIndex1', 'Index1.L', 'Index2.L'],
  index2L: ['DEF-f_index.02.L', 'mixamorig:LeftHandIndex2', 'Index2.L', 'Index3.L'],
  index3L: ['DEF-f_index.03.L', 'mixamorig:LeftHandIndex3', 'Index3.L', 'Index4.L'],
  middle1L: ['DEF-f_middle.01.L', 'mixamorig:LeftHandMiddle1', 'Middle1.L', 'Middle2.L'],
  middle2L: ['DEF-f_middle.02.L', 'mixamorig:LeftHandMiddle2', 'Middle2.L', 'Middle3.L'],
  middle3L: ['DEF-f_middle.03.L', 'mixamorig:LeftHandMiddle3', 'Middle3.L', 'Middle4.L'],
  ring1L: ['DEF-f_ring.01.L', 'mixamorig:LeftHandRing1', 'Ring1.L', 'Ring2.L'],
  ring2L: ['DEF-f_ring.02.L', 'mixamorig:LeftHandRing2', 'Ring2.L', 'Ring3.L'],
  ring3L: ['DEF-f_ring.03.L', 'mixamorig:LeftHandRing3', 'Ring3.L', 'Ring4.L'],
  pinky1L: ['DEF-f_pinky.01.L', 'mixamorig:LeftHandPinky1', 'Pinky1.L', 'Pinky2.L'],
  pinky2L: ['DEF-f_pinky.02.L', 'mixamorig:LeftHandPinky2', 'Pinky2.L', 'Pinky3.L'],
  pinky3L: ['DEF-f_pinky.03.L', 'mixamorig:LeftHandPinky3', 'Pinky3.L', 'Pinky4.L'],

  thumb1R: ['DEF-thumb.01.R', 'mixamorig:RightHandThumb1', 'Thumb1.R', 'Thumb2.R'],
  thumb2R: ['DEF-thumb.02.R', 'mixamorig:RightHandThumb2', 'Thumb2.R', 'Thumb3.R'],
  thumb3R: ['DEF-thumb.03.R', 'mixamorig:RightHandThumb3', 'Thumb3.R', 'Thumb3.R_end'],
  index1R: ['DEF-f_index.01.R', 'mixamorig:RightHandIndex1', 'Index1.R', 'Index2.R'],
  index2R: ['DEF-f_index.02.R', 'mixamorig:RightHandIndex2', 'Index2.R', 'Index3.R'],
  index3R: ['DEF-f_index.03.R', 'mixamorig:RightHandIndex3', 'Index3.R', 'Index4.R'],
  middle1R: ['DEF-f_middle.01.R', 'mixamorig:RightHandMiddle1', 'Middle1.R', 'Middle2.R'],
  middle2R: ['DEF-f_middle.02.R', 'mixamorig:RightHandMiddle2', 'Middle2.R', 'Middle3.R'],
  middle3R: ['DEF-f_middle.03.R', 'mixamorig:RightHandMiddle3', 'Middle3.R', 'Middle4.R'],
  ring1R: ['DEF-f_ring.01.R', 'mixamorig:RightHandRing1', 'Ring1.R', 'Ring2.R'],
  ring2R: ['DEF-f_ring.02.R', 'mixamorig:RightHandRing2', 'Ring2.R', 'Ring3.R'],
  ring3R: ['DEF-f_ring.03.R', 'mixamorig:RightHandRing3', 'Ring3.R', 'Ring4.R'],
  pinky1R: ['DEF-f_pinky.01.R', 'mixamorig:RightHandPinky1', 'Pinky1.R', 'Pinky2.R'],
  pinky2R: ['DEF-f_pinky.02.R', 'mixamorig:RightHandPinky2', 'Pinky2.R', 'Pinky3.R'],
  pinky3R: ['DEF-f_pinky.03.R', 'mixamorig:RightHandPinky3', 'Pinky3.R', 'Pinky4.R'],
} as const;

export type BoneRole = keyof typeof BONE_ROLE_CANDIDATES;

export interface ResolvedSkeletonRig {
  roles: Partial<Record<BoneRole, THREE.Bone>>;
  restLocalQuat: Map<THREE.Bone, THREE.Quaternion>;
  restWorldQuat: Map<THREE.Bone, THREE.Quaternion>;
  restWorldPos: Map<THREE.Bone, THREE.Vector3>;
  orderedRoles: BoneRole[];
}

const ORDERED_ROLES: BoneRole[] = [
  'hips',
  'spine',
  'spine1',
  'spine2',
  'neck',
  'head',
  'shoulderL',
  'upperArmL',
  'foreArmL',
  'handL',
  'shoulderR',
  'upperArmR',
  'foreArmR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'toeL',
  'thighR',
  'shinR',
  'footR',
  'toeR',
  'thumb1L', 'thumb2L', 'thumb3L',
  'index1L', 'index2L', 'index3L',
  'middle1L', 'middle2L', 'middle3L',
  'ring1L', 'ring2L', 'ring3L',
  'pinky1L', 'pinky2L', 'pinky3L',
  'thumb1R', 'thumb2R', 'thumb3R',
  'index1R', 'index2R', 'index3R',
  'middle1R', 'middle2R', 'middle3R',
  'ring1R', 'ring2R', 'ring3R',
  'pinky1R', 'pinky2R', 'pinky3R',
];

function findBone(allBones: THREE.Bone[], names: readonly string[]): THREE.Bone | null {
  for (const n of names) {
    const low = n.toLowerCase();
    for (const b of allBones) {
      if (b.name.toLowerCase() === low) return b;
    }
  }
  for (const n of names) {
    const low = n.toLowerCase();
    for (const b of allBones) {
      if (b.name.toLowerCase().endsWith(low)) return b;
    }
  }
  return null;
}

export function resolveSkeletonRig(root: THREE.Object3D): ResolvedSkeletonRig {
  root.updateMatrixWorld(true);
  const allBones: THREE.Bone[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Bone) allBones.push(obj);
  });

  const rootWorldInv = new THREE.Quaternion();
  root.getWorldQuaternion(rootWorldInv).invert();

  const roles: Partial<Record<BoneRole, THREE.Bone>> = {};
  const restLocalQuat = new Map<THREE.Bone, THREE.Quaternion>();
  const restWorldQuat = new Map<THREE.Bone, THREE.Quaternion>();
  const restWorldPos = new Map<THREE.Bone, THREE.Vector3>();

  for (const role of ORDERED_ROLES) {
    const bone = findBone(allBones, BONE_ROLE_CANDIDATES[role]);
    if (!bone) continue;
    roles[role] = bone;
    restLocalQuat.set(bone, bone.quaternion.clone());
    const wq = new THREE.Quaternion();
    bone.getWorldQuaternion(wq);
    wq.premultiply(rootWorldInv);
    restWorldQuat.set(bone, wq);
    const wp = new THREE.Vector3();
    bone.getWorldPosition(wp);
    root.worldToLocal(wp);
    restWorldPos.set(bone, wp);
  }

  return {
    roles,
    restLocalQuat,
    restWorldQuat,
    restWorldPos,
    orderedRoles: ORDERED_ROLES,
  };
}

/**
 * Applies a world-space (character Y-up, +Z forward) anatomical Euler rotation delta [rx, ry, rz] deg
 * cleanly on top of any skeleton's true bind pose (`W_target = DeltaWorld * W_rest -> Local`).
 * Eliminates T-pose/A-pose/twisted-limb artifacts caused by Quaternius vs Mixamo bone axis differences.
 */
export function setBoneWorldDeltaEuler(
  rig: ResolvedSkeletonRig,
  role: BoneRole,
  degX: number,
  degY: number,
  degZ: number,
  rootObj: THREE.Object3D,
  weight = 1.0
): void {
  const bone = rig.roles[role];
  if (!bone || !bone.parent) return;
  const wRest = rig.restWorldQuat.get(bone);
  if (!wRest) return;

  const d2r = Math.PI / 180;
  const deltaWorld = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(degX * d2r, degY * d2r, degZ * d2r, 'YXZ')
  );
  const desiredCharQuat = deltaWorld.multiply(wRest);

  const rootWorldQ = new THREE.Quaternion();
  rootObj.getWorldQuaternion(rootWorldQ);

  const parentWorldQ = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQ);

  const desiredWorldQ = rootWorldQ.multiply(desiredCharQuat);
  const localQ = parentWorldQ.invert().multiply(desiredWorldQ);

  if (weight >= 0.999) {
    bone.quaternion.copy(localQ);
  } else {
    bone.quaternion.slerp(localQ, weight);
  }
  bone.updateMatrixWorld(true);
}

interface GodotSourceCache {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  rig: ResolvedSkeletonRig;
}

let godotCache: GodotSourceCache | null = null;
let godotInflight: Promise<GodotSourceCache | null> | null = null;

export async function ensureGodotMocapLibrary(loader: GameAssetLoader | null): Promise<GodotSourceCache | null> {
  if (godotCache) return godotCache;
  if (godotInflight) return godotInflight;
  if (!loader) return null;

  godotInflight = (async () => {
    try {
      const gltf = await loader.loadGltfRaw(GODOT_LIB_URL);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      const rig = resolveSkeletonRig(scene);
      godotCache = { scene, clips: gltf.animations || [], rig };
      return godotCache;
    } catch (err) {
      console.warn('[Retarget] Failed to load Godot animation library:', err);
      return null;
    } finally {
      godotInflight = null;
    }
  })();

  return godotInflight;
}

/**
 * Retargets a named clip from `AnimationLibrary_Godot_Standard.gltf` onto any target character skeleton
 * using true Character-Space Delta Rotation transfer (sample source frame -> extract world delta ->
 * apply to target bind pose -> solve local quaternion per bone).
 */
export function retargetGodotClipToTarget(
  source: GodotSourceCache,
  clipName: string,
  targetRoot: THREE.Object3D,
  targetRig: ResolvedSkeletonRig,
  fps = 24
): THREE.AnimationClip | null {
  const srcClip = source.clips.find((c) => c.name === clipName);
  if (!srcClip) return null;

  // Save target current transforms cleanly so retargeting does not leave side effects
  const savedTargetQuats = new Map<THREE.Bone, THREE.Quaternion>();
  for (const r of targetRig.orderedRoles) {
    const b = targetRig.roles[r];
    if (b) savedTargetQuats.set(b, b.quaternion.clone());
  }

  // Restore source bind pose before sampling
  for (const r of source.rig.orderedRoles) {
    const sb = source.rig.roles[r];
    const rq = sb && source.rig.restLocalQuat.get(sb);
    if (sb && rq) sb.quaternion.copy(rq);
  }
  source.scene.updateMatrixWorld(true);

  const srcMixer = new THREE.AnimationMixer(source.scene);
  const srcAction = srcMixer.clipAction(srcClip);
  srcAction.reset().setEffectiveWeight(1).play();

  const duration = Math.max(0.2, srcClip.duration);
  const sampleCount = Math.max(2, Math.round(duration * fps) + 1);
  const times: number[] = [];
  const roleTracks = new Map<BoneRole, number[]>();

  const activeRoles: BoneRole[] = targetRig.orderedRoles.filter(
    (r) => r !== 'hips' && Boolean(source.rig.roles[r]) && Boolean(targetRig.roles[r])
  );
  for (const r of activeRoles) roleTracks.set(r, []);

  const srcRootInv = new THREE.Quaternion();
  source.scene.getWorldQuaternion(srcRootInv).invert();
  const tgtRootQ = new THREE.Quaternion();
  targetRoot.getWorldQuaternion(tgtRootQ);

  const wSrc = new THREE.Quaternion();
  const deltaChar = new THREE.Quaternion();
  const desiredWorld = new THREE.Quaternion();
  const parentWorld = new THREE.Quaternion();
  const localQ = new THREE.Quaternion();

  for (let i = 0; i < sampleCount; i++) {
    const t = (i / (sampleCount - 1)) * duration;
    times.push(t);
    srcMixer.setTime(t);
    source.scene.updateMatrixWorld(true);

    // Reset target rig to its bind pose before top-down solve on this sample
    for (const r of targetRig.orderedRoles) {
      const tb = targetRig.roles[r];
      const rq = tb && targetRig.restLocalQuat.get(tb);
      if (tb && rq) tb.quaternion.copy(rq);
    }
    targetRoot.updateMatrixWorld(true);

    for (const r of activeRoles) {
      const sb = source.rig.roles[r]!;
      const tb = targetRig.roles[r]!;
      const sRest = source.rig.restWorldQuat.get(sb)!;
      const tRest = targetRig.restWorldQuat.get(tb)!;

      sb.getWorldQuaternion(wSrc).premultiply(srcRootInv);
      deltaChar.copy(wSrc).multiply(sRest.clone().invert());

      desiredWorld.copy(deltaChar).multiply(tRest).premultiply(tgtRootQ);
      if (tb.parent) {
        tb.parent.getWorldQuaternion(parentWorld);
        localQ.copy(parentWorld).invert().multiply(desiredWorld);
      } else {
        localQ.copy(desiredWorld);
      }
      tb.quaternion.copy(localQ);
      tb.updateMatrixWorld(true);

      const arr = roleTracks.get(r)!;
      arr.push(localQ.x, localQ.y, localQ.z, localQ.w);
    }
  }

  srcMixer.stopAllAction();

  // Restore target bones back
  for (const [b, q] of savedTargetQuats.entries()) {
    b.quaternion.copy(q);
  }
  targetRoot.updateMatrixWorld(true);

  const tracks: THREE.KeyframeTrack[] = [];
  for (const [r, values] of roleTracks.entries()) {
    const tb = targetRig.roles[r];
    if (!tb || values.length === 0) continue;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${tb.name}.quaternion`, times, values));
  }

  return new THREE.AnimationClip(`retargeted_${clipName}`, duration, tracks);
}
