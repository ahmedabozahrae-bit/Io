import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

THREE.Cache.enabled = true;

export type EnvModelKey =
  | 'ammo_box'
  | 'barrel_03'
  | 'concrete_road_barrier_02'
  | 'metal_jerrycan_green'
  | 'old_military_crate'
  | 'old_military_crate_closed'
  | 'planter_pot_clay'
  | 'wooden_crate_01';

export type EnvTextureKey =
  | 'sandstone_blocks_04'
  | 'seaworn_sandstone_brick'
  | 'rough_plaster_03'
  | 'stone_floor'
  | 'square_cobblestone'
  | 'sand_01'
  | 'wood_planks';

export interface NormalizedModelAsset {
  key: EnvModelKey;
  root: THREE.Group;
  size: THREE.Vector3;
  animations: THREE.AnimationClip[];
  dispose: () => void;
}

export interface PbrTextureSet {
  key: EnvTextureKey;
  map: THREE.Texture;
  normalMap: THREE.Texture;
  armMap: THREE.Texture;
  dispose: () => void;
}

export interface EnvAssetPack {
  models: Partial<Record<EnvModelKey, NormalizedModelAsset>>;
  textures: Partial<Record<EnvTextureKey, PbrTextureSet>>;
  dispose: () => void;
}

/**
 * Ensures UV1 exists on a geometry so Three.js PBR `aoMap` works cleanly
 * whether the material samples channel 0 or channel 1.
 */
export function ensureSecondaryUv(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (uv && !geo.attributes.uv1) {
    geo.setAttribute('uv1', uv);
  }
  return geo;
}

/**
 * Clones a loaded GLTF prop (deep scene hierarchy) sharing geometries & textures
 * for mobile GPU memory efficiency while allowing per-instance transform/color tweaks.
 */
export function cloneNormalizedModel(asset: NormalizedModelAsset): THREE.Group {
  const cloned = asset.root.clone(true);
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return cloned;
}

/**
 * Clones a rigged skinned GLTF character safely via SkeletonUtils.
 */
export function cloneRiggedCharacter(scene: THREE.Object3D): THREE.Object3D {
  const cloned = SkeletonUtils.clone(scene);
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return cloned;
}

const ENV_MODEL_PATHS: { key: Exclude<EnvModelKey, 'old_military_crate_closed'>; url: string }[] = [
  { key: 'ammo_box', url: '/assets/models/env/ammo_box/ammo_box_1k.gltf' },
  { key: 'barrel_03', url: '/assets/models/env/barrel_03/barrel_03_1k.gltf' },
  { key: 'concrete_road_barrier_02', url: '/assets/models/env/concrete_road_barrier_02/concrete_road_barrier_02_1k.gltf' },
  { key: 'metal_jerrycan_green', url: '/assets/models/env/metal_jerrycan_green/metal_jerrycan_green_1k.gltf' },
  { key: 'old_military_crate', url: '/assets/models/env/old_military_crate/old_military_crate_1k.gltf' },
  { key: 'planter_pot_clay', url: '/assets/models/env/planter_pot_clay/planter_pot_clay_1k.gltf' },
  { key: 'wooden_crate_01', url: '/assets/models/env/wooden_crate_01/wooden_crate_01_1k.gltf' },
];

const ENV_TEXTURE_DEFS: { key: EnvTextureKey; base: string; repeat: [number, number] }[] = [
  { key: 'sandstone_blocks_04', base: '/assets/textures/env/sandstone_blocks_04', repeat: [1, 1] },
  { key: 'seaworn_sandstone_brick', base: '/assets/textures/env/seaworn_sandstone_brick', repeat: [1, 1] },
  { key: 'rough_plaster_03', base: '/assets/textures/env/rough_plaster_03', repeat: [1, 1] },
  { key: 'stone_floor', base: '/assets/textures/env/stone_floor', repeat: [1, 1] },
  { key: 'square_cobblestone', base: '/assets/textures/env/square_cobblestone', repeat: [1, 1] },
  { key: 'sand_01', base: '/assets/textures/env/sand_01', repeat: [30, 30] },
  { key: 'wood_planks', base: '/assets/textures/env/wood_planks', repeat: [2, 2] },
];

export class GameAssetLoader {
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private ktx2Loader: KTX2Loader;
  private textureLoader: THREE.TextureLoader;
  private rgbeLoader: RGBELoader;
  private exrLoader: EXRLoader;
  private manager: THREE.LoadingManager;
  private maxAniso: number;

  constructor(renderer?: THREE.WebGLRenderer) {
    this.manager = new THREE.LoadingManager();
    this.dracoLoader = new DRACOLoader(this.manager);
    this.dracoLoader.setDecoderPath('/decoders/draco/');
    this.dracoLoader.preload();

    this.ktx2Loader = new KTX2Loader(this.manager);
    this.ktx2Loader.setTranscoderPath('/decoders/basis/');
    if (renderer) {
      this.ktx2Loader.detectSupport(renderer);
    }

    this.gltfLoader = new GLTFLoader(this.manager);
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.textureLoader = new THREE.TextureLoader(this.manager);
    this.rgbeLoader = new RGBELoader(this.manager);
    this.exrLoader = new EXRLoader(this.manager);

    this.maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  }

  public async loadGltfRaw(url: string): Promise<GLTF> {
    return this.gltfLoader.loadAsync(url);
  }

  public async loadHdrOrExr(url: string): Promise<THREE.DataTexture> {
    const tex = url.toLowerCase().endsWith('.exr')
      ? await this.exrLoader.loadAsync(url)
      : await this.rgbeLoader.loadAsync(url);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  private normalizeObjectToGroundPivot(
    key: EnvModelKey,
    sourceRoot: THREE.Object3D,
    animations: THREE.AnimationClip[] = []
  ): NormalizedModelAsset {
    const disposableGeos = new Set<THREE.BufferGeometry>();
    const disposableMats = new Set<THREE.Material>();
    const disposableTex = new Set<THREE.Texture>();

    sourceRoot.updateMatrixWorld(true);
    sourceRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.geometry) {
          ensureSecondaryUv(obj.geometry);
          disposableGeos.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          disposableMats.add(m);
          if (m instanceof THREE.MeshStandardMaterial) {
            if (m.map) {
              m.map.colorSpace = THREE.SRGBColorSpace;
              m.map.anisotropy = this.maxAniso;
              disposableTex.add(m.map);
            }
            if (m.normalMap) {
              m.normalMap.anisotropy = this.maxAniso;
              disposableTex.add(m.normalMap);
            }
            if (m.roughnessMap) {
              m.roughnessMap.anisotropy = this.maxAniso;
              disposableTex.add(m.roughnessMap);
              // Poly Haven ARM textures pack Ambient Occlusion in the R channel
              if (!m.aoMap) {
                m.aoMap = m.roughnessMap;
                m.aoMapIntensity = 0.85;
              }
            }
            if (m.metalnessMap) {
              disposableTex.add(m.metalnessMap);
            }
            m.needsUpdate = true;
          }
        }
      }
    });

    const box = new THREE.Box3().setFromObject(sourceRoot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Offset child inside pivot wrapper so local origin sits at bottom-center (minY = 0)
    const inner = new THREE.Group();
    inner.add(sourceRoot);
    sourceRoot.position.x -= center.x;
    sourceRoot.position.z -= center.z;
    sourceRoot.position.y -= box.min.y;

    const wrapper = new THREE.Group();
    wrapper.name = `asset_${key}`;
    wrapper.add(inner);

    return {
      key,
      root: wrapper,
      size: new THREE.Vector3(
        Math.max(0.01, size.x),
        Math.max(0.01, size.y),
        Math.max(0.01, size.z)
      ),
      animations,
      dispose: () => {
        disposableGeos.forEach((g) => g.dispose());
        disposableMats.forEach((m) => m.dispose());
        disposableTex.forEach((t) => t.dispose());
      },
    };
  }

  public async loadNormalizedModel(
    key: EnvModelKey,
    url: string
  ): Promise<NormalizedModelAsset> {
    const gltf = await this.gltfLoader.loadAsync(url);
    return this.normalizeObjectToGroundPivot(key, gltf.scene, gltf.animations);
  }

  public async loadPbrTextureSet(
    key: EnvTextureKey,
    baseUrl: string,
    repeatX = 1,
    repeatY = 1
  ): Promise<PbrTextureSet> {
    const [map, normalMap, armMap] = await Promise.all([
      this.textureLoader.loadAsync(`${baseUrl}/diff.jpg`),
      this.textureLoader.loadAsync(`${baseUrl}/nor_gl.jpg`),
      this.textureLoader.loadAsync(`${baseUrl}/arm.jpg`),
    ]);

    map.colorSpace = THREE.SRGBColorSpace;
    normalMap.colorSpace = THREE.NoColorSpace;
    armMap.colorSpace = THREE.NoColorSpace;

    for (const t of [map, normalMap, armMap]) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
      t.anisotropy = this.maxAniso;
      t.needsUpdate = true;
    }

    return {
      key,
      map,
      normalMap,
      armMap,
      dispose: () => {
        map.dispose();
        normalMap.dispose();
        armMap.dispose();
      },
    };
  }

  public async loadEnvAssetPack(
    onProgress?: (fraction: number, label: string) => void
  ): Promise<EnvAssetPack> {
    const models: Partial<Record<EnvModelKey, NormalizedModelAsset>> = {};
    const textures: Partial<Record<EnvTextureKey, PbrTextureSet>> = {};

    const totalTasks = ENV_MODEL_PATHS.length + ENV_TEXTURE_DEFS.length;
    let completed = 0;

    const bump = (label: string) => {
      completed++;
      onProgress?.(Math.min(1, completed / totalTasks), label);
    };

    const modelJobs = ENV_MODEL_PATHS.map(async ({ key, url }) => {
      try {
        const asset = await this.loadNormalizedModel(key, url);
        models[key] = asset;

        // Extract closed single-crate sub-assembly (_a) from old_military_crate pair for exact single-crate cover props
        if (key === 'old_military_crate') {
          const singleGroup = new THREE.Group();
          const sourceInner = asset.root.children[0]?.children[0];
          if (sourceInner) {
            for (const child of sourceInner.children) {
              if (child.name.endsWith('_a')) {
                singleGroup.add(child.clone(true));
              }
            }
          }
          if (singleGroup.children.length > 0) {
            models.old_military_crate_closed = this.normalizeObjectToGroundPivot(
              'old_military_crate_closed',
              singleGroup
            );
          }
        }
      } catch (err) {
        console.warn(`[AssetLoader] Failed to load model ${key} (${url}):`, err);
      } finally {
        bump(`Loaded 3D model: ${key.replace(/_/g, ' ')}`);
      }
    });

    const texJobs = ENV_TEXTURE_DEFS.map(async ({ key, base, repeat }) => {
      try {
        textures[key] = await this.loadPbrTextureSet(key, base, repeat[0], repeat[1]);
      } catch (err) {
        console.warn(`[AssetLoader] Failed to load PBR set ${key} (${base}):`, err);
      } finally {
        bump(`Loaded PBR material: ${key.replace(/_/g, ' ')}`);
      }
    });

    await Promise.allSettled([...modelJobs, ...texJobs]);

    return {
      models,
      textures,
      dispose: () => {
        Object.values(models).forEach((m) => m?.dispose());
        Object.values(textures).forEach((t) => t?.dispose());
      },
    };
  }

  public dispose(): void {
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
  }
}
