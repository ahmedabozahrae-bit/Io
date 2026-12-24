import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EnemyType } from '../core/types';

export type RiggedLocomotionState = 'Idle' | 'Walk' | 'Run';

export interface RiggedNpcInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<RiggedLocomotionState, THREE.AnimationAction>>;
  currentState: RiggedLocomotionState;
  lodAccum: number;
  headBone?: THREE.Object3D;
  spineBone?: THREE.Object3D;
  tintApplied: boolean;
}

const SOLDIER_GLB_URL = '/assets/models/npc/soldier_base.glb';

const ARCHETYPE_TINT: Record<'trooper' | 'rusher' | 'gunner', number> = {
  trooper: 0x7d8874, // desert olive tactical
  rusher: 0x99383c,  // crimson assault vanguard
  gunner: 0x454e59,  // heavy charcoal gunmetal
};

export class RiggedNpcPool {
  private templateRoot: THREE.Object3D | null = null;
  private clips: THREE.AnimationClip[] = [];
  private baseScale = 1;
  private loading = false;
  private loaded = false;
  private pool: RiggedNpcInstance[] = [];

  public async preload(): Promise<void> {
    if (this.loaded || this.loading) return;
    this.loading = true;
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(SOLDIER_GLB_URL);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);

      // Normalize height to ~1.72m tactical soldier proportion
      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(0.2, size.y);
      this.baseScale = 1.72 / h;

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const oldMat = obj.material;
          if (oldMat instanceof THREE.MeshStandardMaterial) {
            const phys = new THREE.MeshPhysicalMaterial({
              color: oldMat.color,
              map: oldMat.map,
              normalMap: oldMat.normalMap,
              roughnessMap: oldMat.roughnessMap,
              metalnessMap: oldMat.metalnessMap,
              roughness: Math.max(0.42, oldMat.roughness),
              metalness: Math.min(0.45, oldMat.metalness),
              sheen: 0.45,
              sheenRoughness: 0.68,
              sheenColor: new THREE.Color(0xc8bfa8),
            });
            if (phys.map) phys.map.colorSpace = THREE.SRGBColorSpace;
            obj.material = phys;
            oldMat.dispose();
          }
        }
      });

      this.templateRoot = scene;
      this.clips = gltf.animations || [];
      this.loaded = true;
    } catch (err) {
      console.warn('[RiggedNpcPool] Could not load rigged soldier GLB, falling back to procedural rig:', err);
    } finally {
      this.loading = false;
    }
  }

  public isReady(): boolean {
    return this.loaded && this.templateRoot !== null;
  }

  public acquire(type: EnemyType): RiggedNpcInstance | null {
    if (!this.loaded || !this.templateRoot) return null;
    if (type !== 'trooper' && type !== 'rusher' && type !== 'gunner') return null;

    let inst = this.pool.pop();
    if (!inst) {
      const cloned = SkeletonUtils.clone(this.templateRoot);
      cloned.scale.setScalar(this.baseScale);
      const wrapper = new THREE.Group();
      wrapper.add(cloned);

      const mixer = new THREE.AnimationMixer(cloned);
      const actions: Partial<Record<RiggedLocomotionState, THREE.AnimationAction>> = {};
      for (const name of ['Idle', 'Walk', 'Run'] as RiggedLocomotionState[]) {
        const clip = this.clips.find((c) => c.name === name) || this.clips[0];
        if (clip) {
          const act = mixer.clipAction(clip);
          act.enabled = true;
          actions[name] = act;
        }
      }

      let headBone: THREE.Object3D | undefined;
      let spineBone: THREE.Object3D | undefined;
      cloned.traverse((obj) => {
        if (!headBone && /Head$/i.test(obj.name)) headBone = obj;
        if (!spineBone && /Spine2|Spine1/i.test(obj.name)) spineBone = obj;
      });

      inst = {
        root: wrapper,
        mixer,
        actions,
        currentState: 'Idle',
        lodAccum: 0,
        headBone,
        spineBone,
        tintApplied: false,
      };
    }

    const scaleMult = type === 'gunner' ? 1.16 : type === 'rusher' ? 0.96 : 1.0;
    inst.root.scale.setScalar(scaleMult);
    inst.root.visible = true;

    const tint = ARCHETYPE_TINT[type];
    inst.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshPhysicalMaterial) {
        if (!obj.userData.clonedMat) {
          obj.material = obj.material.clone();
          obj.userData.clonedMat = true;
        }
        obj.material.color.setHex(tint);
      }
    });

    const idleAct = inst.actions.Idle;
    if (idleAct) {
      for (const act of Object.values(inst.actions)) {
        act?.stop();
      }
      idleAct.reset().setEffectiveWeight(1).play();
      inst.currentState = 'Idle';
    }
    inst.lodAccum = 0;
    return inst;
  }

  public release(inst: RiggedNpcInstance): void {
    inst.root.parent?.remove(inst.root);
    inst.root.visible = false;
    if (this.pool.length < 24) {
      this.pool.push(inst);
    }
  }

  public update(inst: RiggedNpcInstance, dt: number, moveSpeed: number, distSq: number, flinchAmt: number): void {
    const desired: RiggedLocomotionState =
      moveSpeed > 4.2 ? 'Run' : moveSpeed > 0.35 ? 'Walk' : 'Idle';

    if (desired !== inst.currentState) {
      const from = inst.actions[inst.currentState];
      const to = inst.actions[desired];
      if (to) {
        to.reset().setEffectiveTimeScale(desired === 'Run' ? 1.12 : 1.0).setEffectiveWeight(1).play();
        if (from && from !== to) {
          from.crossFadeTo(to, 0.18, true);
        }
        inst.currentState = desired;
      }
    }

    // Distance-based animation LOD (saves CPU skinning ticks for far squads on mobile)
    const lodStep = distSq < 784 ? 0 : distSq < 2704 ? 0.05 : 0.1;
    inst.lodAccum += dt;
    if (inst.lodAccum >= lodStep) {
      inst.mixer.update(inst.lodAccum);
      inst.lodAccum = 0;
    }

    // Procedural additive upper-spine flinch reaction on hit
    if (inst.spineBone && flinchAmt > 0.001) {
      inst.spineBone.rotation.x -= flinchAmt * 0.35;
    }
  }

  public dispose(): void {
    for (const inst of this.pool) {
      inst.mixer.stopAllAction();
    }
    this.pool.length = 0;
    this.templateRoot = null;
  }
}
