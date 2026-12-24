import * as THREE from 'three';
import type { GameAssetLoader } from '../core/assetLoader';
import {
  enforceAnatomicalJointLimits,
  FingerJointAnglesDeg,
  loadFpAnatomicalRig,
  LoadedFpAnatomicalRig,
  readFingerAnglesDeg,
  RigInspectionReport,
} from './fpAnatomicalRig';
import { buildAllFpClips, FP_CLIP_CATALOG, FpClipId } from './fpHandClips';

export interface FpDebugStateSnapshot {
  enabled: boolean;
  ready: boolean;
  loadingError: string;
  showSkeleton: boolean;
  showIkHelper: boolean;
  ikBlend: number;
  clipId: FpClipId;
  timeScale: number;
  paused: boolean;
  clipTime: number;
  clipDuration: number;
  report: RigInspectionReport | null;
  leftIndexAngles: FingerJointAnglesDeg;
  leftThumbAngles: FingerJointAnglesDeg;
  rightIndexAngles: FingerJointAnglesDeg;
  rightThumbAngles: FingerJointAnglesDeg;
}

export const DEFAULT_FP_DEBUG_SNAPSHOT: FpDebugStateSnapshot = {
  enabled: false,
  ready: false,
  loadingError: '',
  showSkeleton: true,
  showIkHelper: true,
  ikBlend: 0,
  clipId: 'inspect_hands',
  timeScale: 0.25,
  paused: false,
  clipTime: 0,
  clipDuration: 3.4,
  report: null,
  leftIndexAngles: { mcp: 0, pip: 0, dip: 0 },
  leftThumbAngles: { mcp: 0, pip: 0, dip: 0 },
  rightIndexAngles: { mcp: 0, pip: 0, dip: 0 },
  rightThumbAngles: { mcp: 0, pip: 0, dip: 0 },
};

export class FpArmsController {
  public readonly root = new THREE.Group();
  private rig: LoadedFpAnatomicalRig | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private clips = new Map<FpClipId, THREE.AnimationClip>();
  private actions = new Map<FpClipId, THREE.AnimationAction>();
  private currentAction: THREE.AnimationAction | null = null;

  public enabled = false;
  public ready = false;
  public loadingError = '';
  public showSkeleton = true;
  public showIkHelper = true;
  public ikBlend = 0.0; // Stage 1 defaults to FK clips; adjustable 0..1 to inspect CCDIKSolver live
  public clipId: FpClipId = 'inspect_hands';
  public timeScale = 0.25; // Slow-motion default in Stage 1 Skeleton Debug
  public paused = false;

  private _ikOffset = new THREE.Vector3();
  private _stepPending = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.root.name = 'fp_rigged_arms_controller';
    this.root.visible = false;
    camera.add(this.root);
  }

  public async preload(loader: GameAssetLoader): Promise<void> {
    if (this.rig) return;
    try {
      const rig = await loadFpAnatomicalRig(loader);
      this.rig = rig;
      this.root.add(rig.root);

      this.mixer = new THREE.AnimationMixer(rig.modelRoot);
      this.clips = buildAllFpClips(rig);
      for (const meta of FP_CLIP_CATALOG) {
        const clip = this.clips.get(meta.id);
        if (!clip) continue;
        const action = this.mixer.clipAction(clip);
        action.setLoop(meta.loop ? THREE.LoopRepeat : THREE.LoopOnce, meta.loop ? Infinity : 1);
        action.clampWhenFinished = !meta.loop;
        this.actions.set(meta.id, action);
      }

      this.ready = true;
      this.playClip(this.clipId, true);
      this.syncVisualFlags();
    } catch (err) {
      this.loadingError = err instanceof Error ? err.message : String(err);
      console.warn('[FpArmsController] Failed to load rigged FPS arms:', err);
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.root.visible = enabled && this.ready;
    this.syncVisualFlags();
    if (enabled && this.ready && !this.currentAction) {
      this.playClip(this.clipId, true);
    }
  }

  public setShowSkeleton(show: boolean): void {
    this.showSkeleton = show;
    this.syncVisualFlags();
  }

  public setShowIkHelper(show: boolean): void {
    this.showIkHelper = show;
    this.syncVisualFlags();
  }

  public setIkBlend(blend: number): void {
    this.ikBlend = THREE.MathUtils.clamp(blend, 0, 1);
  }

  public setTimeScale(scale: number): void {
    this.timeScale = THREE.MathUtils.clamp(scale, 0.05, 1.0);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public stepFrame(seconds = 1 / 60): void {
    this.paused = true;
    this._stepPending += seconds;
  }

  public playClip(id: FpClipId, immediate = false): void {
    this.clipId = id;
    const nextAction = this.actions.get(id);
    if (!nextAction) return;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (this.currentAction && this.currentAction !== nextAction && !immediate) {
      this.currentAction.crossFadeTo(nextAction, 0.16, true);
    } else if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.stop();
    }
    this.currentAction = nextAction;
    if (this.paused) {
      this._stepPending += 0.001;
    }
  }

  private syncVisualFlags(): void {
    if (!this.rig) return;
    this.root.visible = this.enabled && this.ready;
    this.rig.skeletonHelper.visible = this.enabled && this.showSkeleton;
    if (this.rig.ikHelper) {
      this.rig.ikHelper.visible = this.enabled && this.showSkeleton && this.showIkHelper;
    }
  }

  public update(dt: number, elapsed: number): void {
    if (!this.enabled || !this.ready || !this.rig || !this.mixer) return;

    const advance = this.paused
      ? this._stepPending
      : dt * this.timeScale;
    this._stepPending = 0;

    if (advance > 0) {
      this.mixer.update(advance);
    }

    // Apply optional CCDIKSolver pull so skeleton & IK constraints are verifiable live in Stage 1
    if (this.rig.ikSolver && this.ikBlend > 0.001) {
      const targetL = this.rig.leftArm.ikTargetBone;
      const targetR = this.rig.rightArm.ikTargetBone;
      if (targetL && this.rig.leftArm.hand) {
        this._ikOffset.set(
          -0.25 + Math.sin(elapsed * 1.4) * 0.03,
          -0.06 + Math.cos(elapsed * 1.8) * 0.025,
          -0.25
        );
        targetL.parent?.worldToLocal(targetL.position.copy(this._ikOffset));
      }
      if (targetR && this.rig.rightArm.hand) {
        this._ikOffset.set(
          0.25 - Math.sin(elapsed * 1.4) * 0.03,
          -0.06 + Math.cos(elapsed * 1.8) * 0.025,
          -0.25
        );
        targetR.parent?.worldToLocal(targetR.position.copy(this._ikOffset));
      }
      this.rig.ikSolver.update(this.ikBlend);
    }

    enforceAnatomicalJointLimits(this.rig);
    this.rig.modelRoot.updateMatrixWorld(true);
    if (this.rig.ikHelper && this.rig.ikHelper.visible) {
      const helper = this.rig.ikHelper as THREE.Object3D & { update?: () => void };
      helper.update?.();
    }
  }

  public getDebugSnapshot(): FpDebugStateSnapshot {
    const clipMeta = FP_CLIP_CATALOG.find((c) => c.id === this.clipId);
    const clipDuration = this.currentAction?.getClip().duration ?? clipMeta?.duration ?? 1;
    const clipTime = this.currentAction ? this.currentAction.time % Math.max(0.01, clipDuration) : 0;

    return {
      enabled: this.enabled,
      ready: this.ready,
      loadingError: this.loadingError,
      showSkeleton: this.showSkeleton,
      showIkHelper: this.showIkHelper,
      ikBlend: this.ikBlend,
      clipId: this.clipId,
      timeScale: this.timeScale,
      paused: this.paused,
      clipTime,
      clipDuration,
      report: this.rig?.report ?? null,
      leftIndexAngles: this.rig
        ? readFingerAnglesDeg(this.rig, 'left', 'index')
        : { mcp: 0, pip: 0, dip: 0 },
      leftThumbAngles: this.rig
        ? readFingerAnglesDeg(this.rig, 'left', 'thumb')
        : { mcp: 0, pip: 0, dip: 0 },
      rightIndexAngles: this.rig
        ? readFingerAnglesDeg(this.rig, 'right', 'index')
        : { mcp: 0, pip: 0, dip: 0 },
      rightThumbAngles: this.rig
        ? readFingerAnglesDeg(this.rig, 'right', 'thumb')
        : { mcp: 0, pip: 0, dip: 0 },
    };
  }

  public dispose(): void {
    this.mixer?.stopAllAction();
    this.rig?.dispose();
    this.rig = null;
    this.mixer = null;
    this.actions.clear();
    this.clips.clear();
  }
}
