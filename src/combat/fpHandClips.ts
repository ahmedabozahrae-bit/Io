import * as THREE from 'three';
import type {
  ArmBoneChain,
  ArmSide,
  FingerBoneChain,
  FingerName,
  LoadedFpAnatomicalRig,
} from './fpAnatomicalRig';

export type FpClipId =
  | 'inspect_hands'
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'ads'
  | 'fire_trigger'
  | 'reload_tactical'
  | 'reload_empty'
  | 'grenade_throw';

export interface FpClipMeta {
  id: FpClipId;
  label: string;
  duration: number;
  loop: boolean;
}

export const FP_CLIP_CATALOG: FpClipMeta[] = [
  { id: 'inspect_hands', label: 'Inspect Hands + Finger Curl', duration: 3.4, loop: true },
  { id: 'idle', label: 'Idle Breathing + Micro-Motion', duration: 2.8, loop: true },
  { id: 'walk', label: 'Walk Bob (Synced Stride)', duration: 1.0, loop: true },
  { id: 'sprint', label: 'Sprint Tactical Low-Ready', duration: 0.72, loop: true },
  { id: 'ads', label: 'ADS Sight Alignment', duration: 0.9, loop: true },
  { id: 'fire_trigger', label: 'Fire (Trigger Pull + Recoil)', duration: 0.45, loop: false },
  { id: 'reload_tactical', label: 'Reload Tactical (~2.0s)', duration: 2.0, loop: false },
  { id: 'reload_empty', label: 'Reload Empty (~2.6s)', duration: 2.6, loop: false },
  { id: 'grenade_throw', label: 'Grenade Pin + Release', duration: 1.85, loop: false },
];

const _euler = new THREE.Euler(0, 0, 0, 'ZYX');
const _offsetQ = new THREE.Quaternion();
const _finalQ = new THREE.Quaternion();

interface FingerPose {
  mcp: number; // radians palm-ward (+Z)
  pip: number;
  dip: number;
  splay?: number; // radians X
  yaw?: number; // radians Y (thumb opposition)
}

interface ArmPose {
  shoulder: [number, number, number];
  upperArm: [number, number, number];
  foreArm: [number, number, number];
  hand: [number, number, number];
  fingers: Record<FingerName, FingerPose>;
}

interface FullPoseKeyframe {
  t: number; // seconds
  left: ArmPose;
  right: ArmPose;
}

function makeRelaxedFingers(curlBias = 0.25): Record<FingerName, FingerPose> {
  return {
    thumb: { mcp: 0.18 + curlBias * 0.18, pip: 0.22 + curlBias * 0.22, dip: 0, splay: 0.12, yaw: 0.38 },
    index: { mcp: 0.22 + curlBias * 0.25, pip: 0.32 + curlBias * 0.32, dip: 0.21 + curlBias * 0.2, splay: -0.04 },
    middle: { mcp: 0.28 + curlBias * 0.28, pip: 0.38 + curlBias * 0.34, dip: 0.25 + curlBias * 0.22, splay: 0 },
    ring: { mcp: 0.34 + curlBias * 0.3, pip: 0.44 + curlBias * 0.34, dip: 0.29 + curlBias * 0.22, splay: 0.03 },
    pinky: { mcp: 0.4 + curlBias * 0.32, pip: 0.5 + curlBias * 0.34, dip: 0.33 + curlBias * 0.22, splay: 0.06 },
  };
}

function makeOpenFingers(): Record<FingerName, FingerPose> {
  return {
    thumb: { mcp: 0.04, pip: 0.05, dip: 0, splay: 0.18, yaw: 0.25 },
    index: { mcp: 0.05, pip: 0.08, dip: 0.05, splay: -0.09 },
    middle: { mcp: 0.06, pip: 0.09, dip: 0.06, splay: -0.02 },
    ring: { mcp: 0.08, pip: 0.11, dip: 0.07, splay: 0.04 },
    pinky: { mcp: 0.1, pip: 0.14, dip: 0.09, splay: 0.1 },
  };
}

function makeClosedGripFingers(triggerPull = 0): Record<FingerName, FingerPose> {
  return {
    thumb: { mcp: 0.56, pip: 0.72, dip: 0, splay: 0.24, yaw: 0.55 },
    index: {
      mcp: 0.25 + triggerPull * 0.75,
      pip: 0.36 + triggerPull * 0.85,
      dip: 0.24 + triggerPull * 0.55,
      splay: -0.05,
    },
    middle: { mcp: 1.08, pip: 1.28, dip: 0.84, splay: 0 },
    ring: { mcp: 1.14, pip: 1.32, dip: 0.86, splay: 0.02 },
    pinky: { mcp: 1.18, pip: 1.36, dip: 0.88, splay: 0.05 },
  };
}

function makeHookClawFingers(): Record<FingerName, FingerPose> {
  return {
    thumb: { mcp: 0.32, pip: 0.28, dip: 0, splay: 0.12, yaw: 0.3 },
    index: { mcp: 0.95, pip: 1.45, dip: 0.95, splay: -0.03 },
    middle: { mcp: 0.98, pip: 1.48, dip: 0.96, splay: 0.01 },
    ring: { mcp: 1.2, pip: 1.45, dip: 0.92, splay: 0.04 },
    pinky: { mcp: 1.25, pip: 1.45, dip: 0.92, splay: 0.07 },
  };
}

function baseLeftArm(overrides?: Partial<ArmPose>): ArmPose {
  return {
    shoulder: [-0.05, 0, 0.14],
    upperArm: [-0.58, -0.32, 0.96],
    foreArm: [-1.42, 0.35, 0],
    hand: [-0.08, -0.55, 0.12],
    fingers: makeRelaxedFingers(0.35),
    ...overrides,
  };
}

function baseRightArm(overrides?: Partial<ArmPose>): ArmPose {
  return {
    shoulder: [0.05, 0, 0.14],
    upperArm: [0.58, 0.32, 0.96],
    foreArm: [1.42, -0.35, 0],
    hand: [0.08, 0.55, 0.12],
    fingers: makeRelaxedFingers(0.35),
    ...overrides,
  };
}

function mirrorSideSign(side: ArmSide): number {
  return side === 'left' ? 1 : -1;
}

function buildTrackForBone(
  bone: THREE.Bone | null,
  restQuat: THREE.Quaternion | undefined,
  times: number[],
  eulers: [number, number, number][]
): THREE.QuaternionKeyframeTrack | null {
  if (!bone || !restQuat) return null;
  const values: number[] = [];
  for (let i = 0; i < eulers.length; i++) {
    const [ex, ey, ez] = eulers[i];
    _euler.set(ex, ey, ez, 'ZYX');
    _offsetQ.setFromEuler(_euler);
    _finalQ.copy(restQuat).multiply(_offsetQ);
    values.push(_finalQ.x, _finalQ.y, _finalQ.z, _finalQ.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(
    `${bone.name}.quaternion`,
    times,
    values,
    THREE.InterpolateSmooth
  );
  return track;
}

function pushFingerTracks(
  tracks: THREE.KeyframeTrack[],
  restMap: Map<THREE.Bone, THREE.Quaternion>,
  finger: FingerBoneChain,
  isThumb: boolean,
  times: number[],
  poses: FingerPose[]
): void {
  const mcpEulers: [number, number, number][] = poses.map((p) => [
    p.splay ?? 0,
    isThumb ? (p.yaw ?? 0.35) : 0,
    p.mcp,
  ]);
  const pipEulers: [number, number, number][] = poses.map((p) => [0, 0, p.pip]);
  const dipEulers: [number, number, number][] = poses.map((p) => [0, 0, p.dip]);

  const t1 = buildTrackForBone(finger.proximal, finger.proximal ? restMap.get(finger.proximal) : undefined, times, mcpEulers);
  const t2 = buildTrackForBone(finger.intermediate, finger.intermediate ? restMap.get(finger.intermediate) : undefined, times, pipEulers);
  const t3 = isThumb
    ? null
    : buildTrackForBone(finger.distal, finger.distal ? restMap.get(finger.distal) : undefined, times, dipEulers);

  if (t1) tracks.push(t1);
  if (t2) tracks.push(t2);
  if (t3) tracks.push(t3);
}

function pushArmTracks(
  tracks: THREE.KeyframeTrack[],
  restMap: Map<THREE.Bone, THREE.Quaternion>,
  arm: ArmBoneChain,
  times: number[],
  armPoses: ArmPose[]
): void {
  const addBone = (bone: THREE.Bone | null, picker: (a: ArmPose) => [number, number, number]) => {
    if (!bone) return;
    const t = buildTrackForBone(bone, restMap.get(bone), times, armPoses.map(picker));
    if (t) tracks.push(t);
  };

  addBone(arm.shoulder, (a) => a.shoulder);
  addBone(arm.upperArm, (a) => a.upperArm);
  addBone(arm.foreArm, (a) => a.foreArm);
  addBone(arm.hand, (a) => a.hand);

  const fingerNames: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  for (const fname of fingerNames) {
    pushFingerTracks(
      tracks,
      restMap,
      arm.fingers[fname],
      fname === 'thumb',
      times,
      armPoses.map((a) => a.fingers[fname])
    );
  }
}

function compileClip(
  id: FpClipId,
  duration: number,
  rig: LoadedFpAnatomicalRig,
  keyframes: FullPoseKeyframe[]
): THREE.AnimationClip {
  const times = keyframes.map((k) => k.t);
  const tracks: THREE.KeyframeTrack[] = [];
  pushArmTracks(tracks, rig.restLocalQuats, rig.leftArm, times, keyframes.map((k) => k.left));
  pushArmTracks(tracks, rig.restLocalQuats, rig.rightArm, times, keyframes.map((k) => k.right));
  const clip = new THREE.AnimationClip(id, duration, tracks);
  clip.optimize();
  return clip;
}

export function buildAllFpClips(rig: LoadedFpAnatomicalRig): Map<FpClipId, THREE.AnimationClip> {
  const clips = new Map<FpClipId, THREE.AnimationClip>();

  // 1. INSPECT HANDS (Stage 1 hero pose + anatomical 5-finger curl/open showcase)
  {
    const open = makeOpenFingers();
    const curled = makeClosedGripFingers(0.95);
    const waveA: Record<FingerName, FingerPose> = {
      thumb: { mcp: 0.72, pip: 0.95, dip: 0, splay: 0.25, yaw: 0.65 },
      index: { mcp: 1.25, pip: 1.45, dip: 0.95, splay: -0.04 },
      middle: { mcp: 0.48, pip: 0.58, dip: 0.38, splay: 0 },
      ring: { mcp: 0.14, pip: 0.18, dip: 0.12, splay: 0.04 },
      pinky: { mcp: 0.1, pip: 0.12, dip: 0.08, splay: 0.08 },
    };
    const waveB: Record<FingerName, FingerPose> = {
      thumb: { mcp: 0.25, pip: 0.3, dip: 0, splay: 0.18, yaw: 0.35 },
      index: { mcp: 0.12, pip: 0.16, dip: 0.1, splay: -0.06 },
      middle: { mcp: 0.75, pip: 0.95, dip: 0.62, splay: 0 },
      ring: { mcp: 1.35, pip: 1.55, dip: 1.0, splay: 0.03 },
      pinky: { mcp: 1.4, pip: 1.6, dip: 1.05, splay: 0.06 },
    };

    clips.set(
      'inspect_hands',
      compileClip('inspect_hands', 3.4, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ hand: [-0.06, -0.58, 0.1], fingers: open }),
          right: baseRightArm({ hand: [0.06, 0.58, 0.1], fingers: open }),
        },
        {
          t: 0.85,
          left: baseLeftArm({ foreArm: [-1.45, 0.42, 0.04], hand: [-0.04, -0.68, 0.16], fingers: waveA }),
          right: baseRightArm({ foreArm: [1.45, -0.42, -0.04], hand: [0.04, 0.68, 0.16], fingers: waveA }),
        },
        {
          t: 1.7,
          left: baseLeftArm({ foreArm: [-1.48, 0.38, 0.02], hand: [-0.08, -0.62, 0.22], fingers: curled }),
          right: baseRightArm({ foreArm: [1.48, -0.38, -0.02], hand: [0.08, 0.62, 0.22], fingers: curled }),
        },
        {
          t: 2.55,
          left: baseLeftArm({ foreArm: [-1.4, 0.32, 0], hand: [-0.06, -0.54, 0.14], fingers: waveB }),
          right: baseRightArm({ foreArm: [1.4, -0.32, 0], hand: [0.06, 0.54, 0.14], fingers: waveB }),
        },
        {
          t: 3.4,
          left: baseLeftArm({ hand: [-0.06, -0.58, 0.1], fingers: open }),
          right: baseRightArm({ hand: [0.06, 0.58, 0.1], fingers: open }),
        },
      ])
    );
  }

  // 2. IDLE (subtle breathing + organic micro-finger motion)
  {
    const fA = makeRelaxedFingers(0.45);
    const fB = makeRelaxedFingers(0.58);
    clips.set(
      'idle',
      compileClip('idle', 2.8, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ upperArm: [-0.52, -0.34, 1.02], foreArm: [-1.46, 0.28, 0], fingers: fA }),
          right: baseRightArm({ upperArm: [0.52, 0.34, 1.02], foreArm: [1.46, -0.28, 0], fingers: fA }),
        },
        {
          t: 1.4,
          left: baseLeftArm({ shoulder: [-0.07, 0, 0.11], upperArm: [-0.55, -0.33, 1.0], foreArm: [-1.49, 0.3, 0], fingers: fB }),
          right: baseRightArm({ shoulder: [0.07, 0, 0.11], upperArm: [0.55, 0.33, 1.0], foreArm: [1.49, -0.3, 0], fingers: fB }),
        },
        {
          t: 2.8,
          left: baseLeftArm({ upperArm: [-0.52, -0.34, 1.02], foreArm: [-1.46, 0.28, 0], fingers: fA }),
          right: baseRightArm({ upperArm: [0.52, 0.34, 1.02], foreArm: [1.46, -0.28, 0], fingers: fA }),
        },
      ])
    );
  }

  // 3. WALK (bob synced to footsteps)
  {
    const grip = makeClosedGripFingers(0.1);
    clips.set(
      'walk',
      compileClip('walk', 1.0, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ upperArm: [-0.48, -0.36, 1.04], foreArm: [-1.42, 0.26, 0], hand: [-0.1, -0.5, 0.14], fingers: grip }),
          right: baseRightArm({ upperArm: [0.6, 0.3, 0.98], foreArm: [1.5, -0.28, 0], hand: [0.08, 0.5, 0.12], fingers: grip }),
        },
        {
          t: 0.25,
          left: baseLeftArm({ upperArm: [-0.56, -0.34, 1.0], foreArm: [-1.48, 0.3, 0], hand: [-0.06, -0.54, 0.18], fingers: grip }),
          right: baseRightArm({ upperArm: [0.54, 0.34, 1.02], foreArm: [1.44, -0.32, 0], hand: [0.05, 0.54, 0.16], fingers: grip }),
        },
        {
          t: 0.5,
          left: baseLeftArm({ upperArm: [-0.6, -0.3, 0.98], foreArm: [-1.5, 0.28, 0], hand: [-0.08, -0.5, 0.12], fingers: grip }),
          right: baseRightArm({ upperArm: [0.48, 0.36, 1.04], foreArm: [1.42, -0.26, 0], hand: [0.1, 0.5, 0.14], fingers: grip }),
        },
        {
          t: 0.75,
          left: baseLeftArm({ upperArm: [-0.54, -0.34, 1.02], foreArm: [-1.44, 0.32, 0], hand: [-0.05, -0.54, 0.16], fingers: grip }),
          right: baseRightArm({ upperArm: [0.56, 0.34, 1.0], foreArm: [1.48, -0.3, 0], hand: [0.06, 0.54, 0.18], fingers: grip }),
        },
        {
          t: 1.0,
          left: baseLeftArm({ upperArm: [-0.48, -0.36, 1.04], foreArm: [-1.42, 0.26, 0], hand: [-0.1, -0.5, 0.14], fingers: grip }),
          right: baseRightArm({ upperArm: [0.6, 0.3, 0.98], foreArm: [1.5, -0.28, 0], hand: [0.08, 0.5, 0.12], fingers: grip }),
        },
      ])
    );
  }

  // 4. SPRINT (separate cross-chest tactical weapon run pose)
  {
    const grip = makeClosedGripFingers(0);
    clips.set(
      'sprint',
      compileClip('sprint', 0.72, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ upperArm: [-0.36, -0.68, 1.12], foreArm: [-1.62, 0.42, 0], hand: [-0.14, -0.4, 0.22], fingers: grip }),
          right: baseRightArm({ upperArm: [0.42, 0.58, 1.08], foreArm: [1.58, -0.38, 0], hand: [0.16, 0.42, 0.22], fingers: grip }),
        },
        {
          t: 0.36,
          left: baseLeftArm({ upperArm: [-0.48, -0.56, 1.04], foreArm: [-1.72, 0.48, 0], hand: [-0.18, -0.36, 0.28], fingers: grip }),
          right: baseRightArm({ upperArm: [0.54, 0.48, 1.02], foreArm: [1.68, -0.44, 0], hand: [0.2, 0.38, 0.28], fingers: grip }),
        },
        {
          t: 0.72,
          left: baseLeftArm({ upperArm: [-0.36, -0.68, 1.12], foreArm: [-1.62, 0.42, 0], hand: [-0.14, -0.4, 0.22], fingers: grip }),
          right: baseRightArm({ upperArm: [0.42, 0.58, 1.08], foreArm: [1.58, -0.38, 0], hand: [0.16, 0.42, 0.22], fingers: grip }),
        },
      ])
    );
  }

  // 5. ADS (centered sight alignment preview)
  {
    const gripReady = makeClosedGripFingers(0.08);
    clips.set(
      'ads',
      compileClip('ads', 0.9, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ upperArm: [-0.66, -0.48, 0.96], foreArm: [-1.62, 0.44, 0], hand: [-0.04, -0.68, 0.16], fingers: gripReady }),
          right: baseRightArm({ upperArm: [0.68, 0.46, 0.94], foreArm: [1.68, -0.46, 0], hand: [0.05, 0.65, 0.16], fingers: gripReady }),
        },
        {
          t: 0.45,
          left: baseLeftArm({ upperArm: [-0.67, -0.48, 0.95], foreArm: [-1.63, 0.45, 0], hand: [-0.04, -0.68, 0.17], fingers: gripReady }),
          right: baseRightArm({ upperArm: [0.69, 0.46, 0.93], foreArm: [1.69, -0.47, 0], hand: [0.05, 0.65, 0.17], fingers: gripReady }),
        },
        {
          t: 0.9,
          left: baseLeftArm({ upperArm: [-0.66, -0.48, 0.96], foreArm: [-1.62, 0.44, 0], hand: [-0.04, -0.68, 0.16], fingers: gripReady }),
          right: baseRightArm({ upperArm: [0.68, 0.46, 0.94], foreArm: [1.68, -0.46, 0], hand: [0.05, 0.65, 0.16], fingers: gripReady }),
        },
      ])
    );
  }

  // 6. FIRE TRIGGER (index pulls trigger BEFORE wrist/arm recoil)
  {
    const preTrigger = makeClosedGripFingers(0.05);
    const fullTrigger = makeClosedGripFingers(1.0);
    clips.set(
      'fire_trigger',
      compileClip('fire_trigger', 0.45, rig, [
        {
          t: 0.0,
          left: baseLeftArm({ fingers: preTrigger }),
          right: baseRightArm({ fingers: preTrigger }),
        },
        {
          t: 0.07,
          left: baseLeftArm({ fingers: preTrigger }),
          right: baseRightArm({ fingers: fullTrigger }), // Index squeezes trigger BEFORE recoil!
        },
        {
          t: 0.16,
          left: baseLeftArm({ upperArm: [-0.64, -0.32, 0.9], foreArm: [-1.52, 0.35, 0], hand: [-0.14, -0.55, 0.24], fingers: preTrigger }),
          right: baseRightArm({ upperArm: [0.64, 0.32, 0.9], foreArm: [1.52, -0.35, 0], hand: [0.14, 0.55, 0.24], fingers: fullTrigger }),
        },
        {
          t: 0.45,
          left: baseLeftArm({ fingers: preTrigger }),
          right: baseRightArm({ fingers: preTrigger }),
        },
      ])
    );
  }

  // 7. RELOAD TACTICAL (~2.0s)
  {
    const grip = makeClosedGripFingers(0);
    const open = makeOpenFingers();
    const magClamp = makeClosedGripFingers(0.95);
    clips.set(
      'reload_tactical',
      compileClip('reload_tactical', 2.0, rig, [
        { t: 0.0, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
        {
          t: 0.36,
          left: baseLeftArm({ upperArm: [-0.46, -0.45, 1.02], foreArm: [-1.3, 0.48, 0], hand: [-0.05, -0.7, 0.08], fingers: open }),
          right: baseRightArm({ upperArm: [0.56, 0.38, 1.0], foreArm: [1.46, -0.3, 0], hand: [0.18, 0.42, 0.18], fingers: grip }),
        },
        {
          t: 0.84,
          left: baseLeftArm({ upperArm: [-0.3, -0.25, 1.18], foreArm: [-0.92, 0.22, 0], hand: [-0.12, -0.48, 0.2], fingers: magClamp }),
          right: baseRightArm({ upperArm: [0.56, 0.38, 1.0], foreArm: [1.46, -0.3, 0], hand: [0.22, 0.4, 0.2], fingers: grip }),
        },
        {
          t: 1.38,
          left: baseLeftArm({ upperArm: [-0.52, -0.42, 0.98], foreArm: [-1.42, 0.45, 0], hand: [-0.06, -0.68, 0.14], fingers: magClamp }),
          right: baseRightArm({ upperArm: [0.6, 0.35, 0.95], foreArm: [1.48, -0.34, 0], hand: [0.12, 0.52, 0.16], fingers: grip }),
        },
        {
          t: 1.56,
          left: baseLeftArm({ upperArm: [-0.54, -0.42, 0.96], foreArm: [-1.48, 0.48, 0], hand: [-0.04, -0.72, 0.26], fingers: open }),
          right: baseRightArm({ upperArm: [0.62, 0.34, 0.92], foreArm: [1.5, -0.35, 0], hand: [0.06, 0.56, 0.12], fingers: grip }),
        },
        { t: 2.0, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
      ])
    );
  }

  // 8. RELOAD EMPTY (~2.6s with charging handle pull)
  {
    const grip = makeClosedGripFingers(0);
    const open = makeOpenFingers();
    const magClamp = makeClosedGripFingers(0.95);
    const hookClaw = makeHookClawFingers();
    clips.set(
      'reload_empty',
      compileClip('reload_empty', 2.6, rig, [
        { t: 0.0, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
        {
          t: 0.42,
          left: baseLeftArm({ upperArm: [-0.46, -0.45, 1.02], foreArm: [-1.3, 0.48, 0], hand: [-0.05, -0.7, 0.08], fingers: open }),
          right: baseRightArm({ upperArm: [0.56, 0.38, 1.0], foreArm: [1.46, -0.3, 0], hand: [0.22, 0.4, 0.2], fingers: grip }),
        },
        {
          t: 0.96,
          left: baseLeftArm({ upperArm: [-0.3, -0.25, 1.18], foreArm: [-0.92, 0.22, 0], hand: [-0.12, -0.48, 0.2], fingers: magClamp }),
          right: baseRightArm({ upperArm: [0.56, 0.38, 1.0], foreArm: [1.46, -0.3, 0], hand: [0.24, 0.38, 0.22], fingers: grip }),
        },
        {
          t: 1.48,
          left: baseLeftArm({ upperArm: [-0.52, -0.42, 0.98], foreArm: [-1.42, 0.45, 0], hand: [-0.06, -0.68, 0.14], fingers: magClamp }),
          right: baseRightArm({ upperArm: [0.6, 0.35, 0.95], foreArm: [1.48, -0.34, 0], hand: [0.12, 0.52, 0.16], fingers: grip }),
        },
        {
          t: 1.88,
          left: baseLeftArm({ upperArm: [-0.62, -0.48, 0.9], foreArm: [-1.62, 0.52, 0], hand: [-0.1, -0.66, 0.22], fingers: hookClaw }),
          right: baseRightArm({ upperArm: [0.58, 0.36, 0.96], foreArm: [1.46, -0.35, 0], hand: [-0.08, 0.58, 0.14], fingers: grip }),
        },
        {
          t: 2.16,
          left: baseLeftArm({ upperArm: [-0.52, -0.42, 0.96], foreArm: [-1.52, 0.46, 0], hand: [-0.16, -0.6, 0.28], fingers: hookClaw }),
          right: baseRightArm({ upperArm: [0.62, 0.34, 0.94], foreArm: [1.48, -0.35, 0], hand: [-0.1, 0.56, 0.18], fingers: grip }),
        },
        { t: 2.6, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
      ])
    );
  }

  // 9. GRENADE (draw, right/other hand pulls pin, wind-up, release with fingers opening on release frame)
  {
    const grip = makeClosedGripFingers(0);
    const holdFrag = makeClosedGripFingers(0.85);
    const open = makeOpenFingers();
    const s = mirrorSideSign('left');
    clips.set(
      'grenade_throw',
      compileClip('grenade_throw', 1.85, rig, [
        { t: 0.0, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
        {
          t: 0.38,
          left: baseLeftArm({ upperArm: [-0.58 * s, -0.45, 0.94], foreArm: [-1.52, 0.38, 0], hand: [-0.06, -0.6, 0.14], fingers: holdFrag }),
          right: baseRightArm({ upperArm: [0.46, 0.45, 1.08], foreArm: [1.48, -0.42, 0], hand: [0.06, 0.6, 0.14], fingers: makeHookClawFingers() }),
        },
        {
          t: 0.72,
          left: baseLeftArm({ upperArm: [-0.62, -0.4, 0.92], foreArm: [-1.58, 0.42, 0], hand: [-0.08, -0.62, 0.16], fingers: holdFrag }),
          right: baseRightArm({ upperArm: [0.32, 0.52, 1.15], foreArm: [1.28, -0.3, 0], hand: [0.12, 0.5, 0.22], fingers: makeHookClawFingers() }),
        },
        {
          t: 1.05,
          // Wind-up back
          left: baseLeftArm({ upperArm: [-0.88, -0.1, 0.62], foreArm: [-1.82, 0.22, 0], hand: [-0.15, -0.45, 0.2], fingers: holdFrag }),
          right: baseRightArm({ upperArm: [0.45, 0.32, 1.14], foreArm: [1.35, -0.25, 0], hand: [0.08, 0.48, 0.12], fingers: grip }),
        },
        {
          t: 1.24,
          // Release frame: fingers snap open cleanly!
          left: baseLeftArm({ upperArm: [-0.65, -0.58, 0.88], foreArm: [-0.85, 0.18, 0], hand: [-0.1, -0.55, 0.28], fingers: open }),
          right: baseRightArm({ upperArm: [0.5, 0.34, 1.04], foreArm: [1.42, -0.3, 0], hand: [0.08, 0.52, 0.14], fingers: grip }),
        },
        {
          t: 1.5,
          // Follow-through
          left: baseLeftArm({ upperArm: [-0.48, -0.62, 1.06], foreArm: [-0.72, 0.2, 0], hand: [-0.12, -0.52, 0.22], fingers: open }),
          right: baseRightArm({ fingers: grip }),
        },
        { t: 1.85, left: baseLeftArm({ fingers: grip }), right: baseRightArm({ fingers: grip }) },
      ])
    );
  }

  return clips;
}
