import * as THREE from 'three';
import { LightingState } from '../core/types';
import { WeatherSystem } from './weather';

interface LightingPreset {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  dustOpacity: number;
  searchlightsOn: number;
  nightFactor: number;
  cloudLight: number;
  cloudShadow: number;
}

const PRESETS: Record<LightingState, LightingPreset> = {
  afternoon: {
    skyTop: 0x769ec0,
    skyHorizon: 0xe6cfa6,
    fogColor: 0xd5ba92,
    fogDensity: 0.0044,
    sunColor: 0xffe2b4,
    sunIntensity: 3.05,
    sunPos: [64, 36, 44],
    hemiSky: 0xffecc9,
    hemiGround: 0x9c7d56,
    hemiIntensity: 1.24,
    exposure: 1.12,
    dustOpacity: 0.28,
    searchlightsOn: 0,
    nightFactor: 0.0,
    cloudLight: 0xfff3de,
    cloudShadow: 0x9c8870,
  },
  dusk: {
    skyTop: 0x1b2b4e,
    skyHorizon: 0xd17954,
    fogColor: 0x7e5a4f,
    fogDensity: 0.0064,
    sunColor: 0xffb184,
    sunIntensity: 1.9,
    sunPos: [-78, 17, 24],
    hemiSky: 0x5c6d99,
    hemiGround: 0x4b3830,
    hemiIntensity: 0.74,
    exposure: 1.08,
    dustOpacity: 0.38,
    searchlightsOn: 0.4,
    nightFactor: 0.42,
    cloudLight: 0xffc6a0,
    cloudShadow: 0x3b3852,
  },
  night: {
    skyTop: 0x060c18,
    skyHorizon: 0x16263c,
    fogColor: 0x101a28,
    fogDensity: 0.0076,
    sunColor: 0xa2c4f0,
    sunIntensity: 1.02,
    sunPos: [40, 64, -42],
    hemiSky: 0x264062,
    hemiGround: 0x1a2028,
    hemiIntensity: 0.62,
    exposure: 1.18,
    dustOpacity: 0.24,
    searchlightsOn: 1.0,
    nightFactor: 1.0,
    cloudLight: 0x6483ad,
    cloudShadow: 0x0b121e,
  },
  storm: {
    skyTop: 0x1f252b,
    skyHorizon: 0x606266,
    fogColor: 0x4d5157,
    fogDensity: 0.0115,
    sunColor: 0xc2d0e0,
    sunIntensity: 1.12,
    sunPos: [-50, 42, -28],
    hemiSky: 0x606d7d,
    hemiGround: 0x2d3033,
    hemiIntensity: 0.76,
    exposure: 1.02,
    dustOpacity: 0.42,
    searchlightsOn: 0.95,
    nightFactor: 0.45,
    cloudLight: 0xa7b3bf,
    cloudShadow: 0x232930,
  },
};

export class LightingRig {
  public sunLight: THREE.DirectionalLight;
  public rimLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public fog: THREE.FogExp2;
  private skyMat: THREE.ShaderMaterial;
  private skyMesh: THREE.Mesh;
  private dustPoints: THREE.Points;
  private dustMat: THREE.PointsMaterial;
  private dustTex: THREE.CanvasTexture;
  private dustPositions: Float32Array;
  private searchlights: { pivot: THREE.Group; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  private envTex: THREE.Texture | null = null;
  private sceneRef: THREE.Scene;

  public currentState: LightingState = 'afternoon';
  private fromPreset: LightingPreset = PRESETS.afternoon;
  private toPreset: LightingPreset = PRESETS.afternoon;
  private blendT = 1;
  private blendDuration = 1;
  private currentExposure = PRESETS.afternoon.exposure;
  private currentNight = PRESETS.afternoon.nightFactor;

  // Cloud scroll offset integrated by wind speed so changes never jump
  private cloudOffsetX = 0;
  private cloudOffsetZ = 0;

  // Scratch colors
  private _cA = new THREE.Color();
  private _cB = new THREE.Color();
  private _cOut = new THREE.Color();
  private _cStormSky = new THREE.Color(0x1f2833);
  private _cStormHorizon = new THREE.Color(0x525d69);
  private _cStormFog = new THREE.Color(0x4a5562);
  private _cCloudLight = new THREE.Color(0xfff8ee);
  private _cCloudShadow = new THREE.Color(0x627994);
  private _cStormCloudLight = new THREE.Color(0x9fb0c2);
  private _cStormCloudShadow = new THREE.Color(0x1e252e);
  private _cFlashTint = new THREE.Color(0xdbeeff);
  private _vPos = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    isSoftwareGl: boolean,
    shadowSize: number
  ) {
    this.sceneRef = scene;

    // Procedural sunlit desert sandstone PMREM environment (eliminates sterile indoor white reflections!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0xcab28f);
    const skyGeo = new THREE.SphereGeometry(28, 24, 16);
    const skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(0x6d93b5) },
        uMid: { value: new THREE.Color(0xe9d2ad) },
        uBot: { value: new THREE.Color(0x8e6f4c) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBot;
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 col = y >= 0.0
            ? mix(uMid, uTop, pow(y, 0.58))
            : mix(uMid, uBot, pow(-y, 0.45));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyDomeMat));
    // Warm HDR-bright solar disc for realistic steel/rib/rivet specular glints
    const sunDiscMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.6, 2.4) });
    const sunCard = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 10), sunDiscMat);
    sunCard.position.set(14, 11, 10);
    envScene.add(sunCard);
    // Warm sandstone courtyard bounce cards so undersides reflect sandy daylight
    const wallCardMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.18, 0.85) });
    const wallCardA = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), wallCardMat);
    wallCardA.position.set(-14, 2, 0);
    wallCardA.lookAt(0, 2, 0);
    envScene.add(wallCardA);
    const wallCardB = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), wallCardMat);
    wallCardB.position.set(0, 2, -16);
    wallCardB.lookAt(0, 2, 0);
    envScene.add(wallCardB);
    this.envTex = pmrem.fromScene(envScene, 0.045).texture;
    scene.environment = this.envTex;
    skyGeo.dispose();
    skyDomeMat.dispose();
    sunCard.geometry.dispose();
    sunDiscMat.dispose();
    wallCardA.geometry.dispose();
    wallCardMat.dispose();
    pmrem.dispose();

    // High-detail procedural volumetric multi-layer sky & animated FBM cloud shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(PRESETS.afternoon.skyTop) },
        uHorizon: { value: new THREE.Color(PRESETS.afternoon.skyHorizon) },
        uSunDir: { value: new THREE.Vector3(0.6, 0.5, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(PRESETS.afternoon.sunColor) },
        uCloudLight: { value: new THREE.Color(PRESETS.afternoon.cloudLight) },
        uCloudShadow: { value: new THREE.Color(PRESETS.afternoon.cloudShadow) },
        uCloudOffset: { value: new THREE.Vector2(0, 0) },
        uTime: { value: 0 },
        uCloudCover: { value: 0.44 },
        uStormDark: { value: 0.0 },
        uNightFactor: { value: 0.0 },
        uLightning: { value: 0.0 },
        uRainHaze: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudLight;
        uniform vec3 uCloudShadow;
        uniform vec2 uCloudOffset;
        uniform float uTime;
        uniform float uCloudCover;
        uniform float uStormDark;
        uniform float uNightFactor;
        uniform float uLightning;
        uniform float uRainHaze;
        varying vec3 vWorldDir;

        // Fast high-quality 2D hash & gradient value noise
        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.53);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

        float fbm6(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          for (int i = 0; i < 6; i++) {
            v += amp * noise2(p);
            p = ROT * p * 2.04 + vec2(13.7, 9.2);
            amp *= 0.49;
          }
          return v;
        }

        float fbm4(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          for (int i = 0; i < 4; i++) {
            v += amp * noise2(p);
            p = ROT * p * 2.08 + vec2(7.1, 19.3);
            amp *= 0.5;
          }
          return v;
        }

        float sampleCumulus(vec2 uv, float cover) {
          // Domain warp for organic billowing silhouettes
          vec2 warp = vec2(
            fbm4(uv * 0.65 + uTime * 0.008),
            fbm4(uv * 0.65 - uTime * 0.006 + vec2(4.2, 8.7))
          );
          float base = fbm6(uv + (warp - 0.5) * 0.88);
          float detail = fbm4(uv * 3.1 - uCloudOffset * 0.35 + vec2(1.7, 6.4));
          float combined = base * 0.82 + detail * 0.24;
          float thresh = mix(0.68, 0.22, clamp(cover, 0.0, 1.0));
          float softness = mix(0.18, 0.28, uStormDark);
          return smoothstep(thresh, thresh + softness, combined);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          vec3 sunDir = normalize(uSunDir);
          float elev = max(dir.y, 0.0);

          // Rayleigh sky gradient + warm horizon scattering band
          float skyGrad = pow(elev, 0.46);
          vec3 sky = mix(uHorizon, uTop, skyGrad);
          // Subtle sunlit dusty sky gradient matching golden-hour desert photography
          float azureBand = smoothstep(0.12, 0.42, elev) * (1.0 - smoothstep(0.62, 0.96, elev));
          sky = mix(sky, mix(uTop, vec3(0.56, 0.70, 0.82), 0.3), azureBand * 0.14 * (1.0 - uStormDark) * (1.0 - uNightFactor));
          float sunDot = max(dot(dir, sunDir), 0.0);

          // Mie atmospheric glow around sun & low horizon belt
          float mieWide = pow(sunDot, 7.0) * (1.0 - uStormDark * 0.82) * 0.28;
          float mieTight = pow(sunDot, 52.0) * (1.0 - uStormDark * 0.88) * 0.54;
          float sunDisc = smoothstep(0.9990, 0.99968, sunDot) * (1.0 - uCloudCover * 0.5) * (1.0 - uStormDark * 0.92);
          sky += uSunColor * (mieWide + mieTight + sunDisc * 2.8);

          // Crisp twinkling night starfield fading behind clouds & daylight
          if (uNightFactor > 0.05 && elev > 0.04) {
            vec2 starUv = dir.xz / (elev + 0.16) * 68.0;
            vec2 cell = floor(starUv);
            vec2 f = fract(starUv) - 0.5;
            float rnd = hash21(cell);
            if (rnd > 0.986) {
              float d = length(f);
              float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + rnd * 6.0) + rnd * 91.3);
              float star = smoothstep(0.14, 0.0, d) * twinkle;
              sky += vec3(0.84, 0.91, 1.0) * star * uNightFactor * (1.0 - uCloudCover * 0.85) * smoothstep(0.04, 0.22, elev);
            }
          }

          // Project view ray onto atmospheric cloud domes (smooth horizon fade prevents stretching seams)
          if (dir.y > 0.008) {
            float invY = 1.0 / (dir.y + 0.15);
            float horizonFade = smoothstep(0.012, 0.18, dir.y);

            // Distant towering desert horizon cumulus banks
            if (uStormDark < 0.7 && dir.y < 0.36) {
              float az = atan(dir.z, dir.x);
              float towerNoise = fbm4(vec2(az * 3.8 + uCloudOffset.x * 0.12, dir.y * 5.2));
              float towerBase = smoothstep(0.015, 0.06, dir.y);
              float towerHeight = 0.12 + 0.17 * smoothstep(0.36, 0.72, towerNoise);
              float towerMask = towerBase * (1.0 - smoothstep(towerHeight - 0.06, towerHeight, dir.y));
              float towerLight = smoothstep(0.03, towerHeight, dir.y) * 0.65 + 0.35 * pow(sunDot, 2.0);
              vec3 towerCol = mix(uCloudShadow, uCloudLight, clamp(towerLight, 0.2, 1.0));
              sky = mix(sky, towerCol, towerMask * 0.72 * (1.0 - uStormDark * 0.75) * (1.0 - uNightFactor * 0.7));
            }

            // LAYER 1: High-altitude wispy cirrus streaks
            vec2 cirrusUv = dir.xz * (invY * 0.72) + uCloudOffset * 0.48;
            cirrusUv.x *= 0.58;
            float cirrusWarp = fbm4(cirrusUv * 0.8 + vec2(3.1, 7.2));
            float cirrus = fbm4(cirrusUv * 2.1 + cirrusWarp * 0.9);
            float cirrusAlpha = smoothstep(0.54, 0.84, cirrus) * 0.36 * horizonFade * (1.0 - uStormDark * 0.65);
            vec3 cirrusCol = mix(uCloudLight, uSunColor, pow(sunDot, 5.0) * 0.55);
            sky = mix(sky, cirrusCol, cirrusAlpha);

            // LAYER 2: Multi-octave self-shadowed volumetric cumulus & stratocumulus
            vec2 cloudUv = dir.xz * (invY * 1.18) + uCloudOffset;
            float density = sampleCumulus(cloudUv, uCloudCover);

            // Directional shadow sample toward the sun for billowing 3D tops & dark undersides
            vec2 sunStep = sunDir.xz * 0.12;
            float sunDensity = sampleCumulus(cloudUv + sunStep, uCloudCover);
            float lightEnergy = clamp(1.0 - (sunDensity - density * 0.32) * 1.35, 0.0, 1.0);
            float thickness = smoothstep(0.16, 0.94, density);

            // Forward scattering silver lining around sun edge
            float silverLining = pow(sunDot, 8.0) * (1.0 - thickness * 0.6) * (1.0 - uStormDark * 0.55) * 0.9;
            vec3 litCol = mix(uCloudShadow, uCloudLight, lightEnergy * (1.0 - thickness * 0.24));
            litCol += uSunColor * silverLining;

            // Internal sheet lightning illumination deep inside storm cloud banks
            float sheetPatch = fbm4(cloudUv * 0.9 + vec2(uTime * 0.2, 0.0));
            litCol += vec3(0.76, 0.89, 1.0) * uLightning * (0.35 + sheetPatch * 0.95) * (0.45 + density * 0.55);

            // Layer blend with crisp wispy fringes
            float cumulusAlpha = clamp(density * mix(0.94, 0.99, uStormDark) * horizonFade, 0.0, 0.98);
            sky = mix(sky, litCol, cumulusAlpha);

            // LAYER 3: Fast low-altitude dark rain-bearing storm shelf clouds
            if (uStormDark > 0.12 || uRainHaze > 0.05) {
              vec2 lowUv = dir.xz * (invY * 1.65) + uCloudOffset * 1.68 + vec2(11.3, 4.7);
              float lowBase = fbm4(lowUv + vec2(uTime * 0.02, 0.0));
              float lowMask = smoothstep(0.36, 0.78, lowBase) * smoothstep(0.02, 0.3, dir.y);
              float lowStrength = clamp((uStormDark * 0.78 + uRainHaze * 0.32) * lowMask, 0.0, 0.72);
              vec3 lowCol = mix(uCloudShadow * 0.72, uCloudLight * 0.68, 0.25 + uLightning * 0.65);
              sky = mix(sky, lowCol, lowStrength);
            }
          }

          // Smooth horizon fog & rain veil fusion so sky joins terrain seamlessly
          float fogBand = pow(1.0 - elev, 5.2);
          vec3 hazeCol = uHorizon + vec3(0.55, 0.68, 0.86) * uLightning * 0.38;
          sky = mix(sky, hazeCol, clamp(fogBand * (0.42 + uRainHaze * 0.44), 0.0, 0.92));

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(290, 32, 20), this.skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // Horizon fog
    this.fog = new THREE.FogExp2(PRESETS.afternoon.fogColor, PRESETS.afternoon.fogDensity);
    scene.fog = this.fog;
    scene.background = new THREE.Color(PRESETS.afternoon.fogColor);

    // Cool sky / warm ground Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(
      PRESETS.afternoon.hemiSky,
      PRESETS.afternoon.hemiGround,
      PRESETS.afternoon.hemiIntensity
    );
    scene.add(this.hemiLight);

    // Primary shadow-casting directional sun/moon
    this.sunLight = new THREE.DirectionalLight(
      PRESETS.afternoon.sunColor,
      PRESETS.afternoon.sunIntensity
    );
    this.sunLight.position.set(...PRESETS.afternoon.sunPos);
    this.sunLight.castShadow = !isSoftwareGl && shadowSize > 0;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.camera.left = -68;
    this.sunLight.shadow.camera.right = 68;
    this.sunLight.shadow.camera.top = 56;
    this.sunLight.shadow.camera.bottom = -56;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Warm sandstone bounce rim/back fill light (non-shadow-casting) matching desert photography
    this.rimLight = new THREE.DirectionalLight(0xffdfb0, 0.48);
    this.rimLight.position.set(-55, 26, -42);
    scene.add(this.rimLight);

    // Drifting desert dust particles (soft radial sprites)
    const count = 240;
    this.dustPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.dustPositions[i * 3] = (Math.random() - 0.5) * 120;
      this.dustPositions[i * 3 + 1] = 0.4 + Math.random() * 14;
      this.dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 64;
    dustCanvas.height = 64;
    const dctx = dustCanvas.getContext('2d')!;
    const dgrad = dctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    dgrad.addColorStop(0, 'rgba(255, 240, 214, 0.95)');
    dgrad.addColorStop(0.45, 'rgba(216, 195, 163, 0.45)');
    dgrad.addColorStop(1, 'rgba(216, 195, 163, 0)');
    dctx.fillStyle = dgrad;
    dctx.fillRect(0, 0, 64, 64);
    this.dustTex = new THREE.CanvasTexture(dustCanvas);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: this.dustTex,
      color: 0xd8c3a3,
      size: 0.62,
      transparent: true,
      opacity: PRESETS.afternoon.dustOpacity,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    scene.add(this.dustPoints);

    // Night & storm searchlight beams on tower corners
    const beamCoords: [number, number, number][] = [
      [-52, 9, -38],
      [52, 9, -38],
      [-52, 9, 38],
      [52, 9, 38],
    ];
    const coneGeo = new THREE.ConeGeometry(7.5, 58, 12, 1, true);
    coneGeo.translate(0, -29, 0);
    for (let i = 0; i < beamCoords.length; i++) {
      const [bx, by, bz] = beamCoords[i];
      const pivot = new THREE.Group();
      pivot.position.set(bx, by, bz);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xcce8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(coneGeo, mat);
      beam.rotation.x = Math.PI * 0.72;
      pivot.add(beam);
      scene.add(pivot);
      this.searchlights.push({ pivot, mat, phase: i * 1.57 });
    }
  }

  public setLightingState(name: LightingState, seconds = 2.0): void {
    if (name === this.currentState && seconds > 0) return;
    this.fromPreset = this.snapshotCurrent();
    this.toPreset = PRESETS[name];
    this.currentState = name;
    this.blendDuration = Math.max(0.05, seconds);
    this.blendT = seconds <= 0 ? 1 : 0;
  }

  private snapshotCurrent(): LightingPreset {
    return {
      skyTop: (this.skyMat.uniforms.uTop.value as THREE.Color).getHex(),
      skyHorizon: (this.skyMat.uniforms.uHorizon.value as THREE.Color).getHex(),
      fogColor: this.fog.color.getHex(),
      fogDensity: this.fog.density,
      sunColor: this.sunLight.color.getHex(),
      sunIntensity: this.sunLight.intensity,
      sunPos: [this.sunLight.position.x, this.sunLight.position.y, this.sunLight.position.z],
      hemiSky: this.hemiLight.color.getHex(),
      hemiGround: this.hemiLight.groundColor.getHex(),
      hemiIntensity: this.hemiLight.intensity,
      exposure: this.currentExposure,
      dustOpacity: this.dustMat.opacity,
      searchlightsOn: this.searchlights[0]?.mat.opacity ? this.searchlights[0].mat.opacity / 0.14 : 0,
      nightFactor: this.currentNight,
      cloudLight: (this.skyMat.uniforms.uCloudLight.value as THREE.Color).getHex(),
      cloudShadow: (this.skyMat.uniforms.uCloudShadow.value as THREE.Color).getHex(),
    };
  }

  private lerpColor(hexA: number, hexB: number, t: number, target: THREE.Color): void {
    this._cA.setHex(hexA);
    this._cB.setHex(hexB);
    target.copy(this._cA).lerp(this._cB, t);
  }

  public update(
    dt: number,
    elapsed: number,
    renderer: THREE.WebGLRenderer,
    weather?: WeatherSystem,
    camX = 0,
    camZ = 0
  ): void {
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / this.blendDuration);
    }
    const t = this.blendT * this.blendT * (3 - 2 * this.blendT);
    const a = this.fromPreset;
    const b = this.toPreset;

    const stormDark = weather?.stormDark ?? 0;
    const rainHaze = weather?.rainIntensity ?? 0;
    const cloudCover = weather?.cloudCover ?? 0.45;
    const cloudSpeed = weather?.cloudSpeed ?? 0.025;
    const windX = weather?.windDirX ?? 0.86;
    const windZ = weather?.windDirZ ?? 0.51;
    const lightning = weather?.lightningFlash ?? 0;

    // Keep sky dome anchored around camera XZ so player never approaches horizon boundary
    this.skyMesh.position.set(camX, 0, camZ);

    // Integrate wind-driven cloud drift seamlessly
    this.cloudOffsetX += windX * cloudSpeed * dt;
    this.cloudOffsetZ += windZ * cloudSpeed * dt;
    this.skyMat.uniforms.uTime.value = elapsed;
    (this.skyMat.uniforms.uCloudOffset.value as THREE.Vector2).set(this.cloudOffsetX, this.cloudOffsetZ);
    this.skyMat.uniforms.uCloudCover.value = cloudCover;
    this.skyMat.uniforms.uStormDark.value = stormDark;
    this.skyMat.uniforms.uRainHaze.value = rainHaze;
    this.skyMat.uniforms.uLightning.value = lightning;

    this.lerpColor(a.skyTop, b.skyTop, t, this._cOut);
    this._cOut.lerp(this._cStormSky, stormDark * 0.78);
    if (lightning > 0.01) this._cOut.lerp(this._cFlashTint, lightning * 0.35);
    (this.skyMat.uniforms.uTop.value as THREE.Color).copy(this._cOut);

    this.lerpColor(a.skyHorizon, b.skyHorizon, t, this._cOut);
    this._cOut.lerp(this._cStormHorizon, stormDark * 0.72);
    if (lightning > 0.01) this._cOut.lerp(this._cFlashTint, lightning * 0.42);
    (this.skyMat.uniforms.uHorizon.value as THREE.Color).copy(this._cOut);

    this.lerpColor(a.cloudLight, b.cloudLight, t, this._cCloudLight);
    this._cCloudLight.lerp(this._cStormCloudLight, stormDark * 0.78);
    (this.skyMat.uniforms.uCloudLight.value as THREE.Color).copy(this._cCloudLight);

    this.lerpColor(a.cloudShadow, b.cloudShadow, t, this._cCloudShadow);
    this._cCloudShadow.lerp(this._cStormCloudShadow, stormDark * 0.85);
    (this.skyMat.uniforms.uCloudShadow.value as THREE.Color).copy(this._cCloudShadow);

    this.lerpColor(a.sunColor, b.sunColor, t, this.skyMat.uniforms.uSunColor.value);
    this.lerpColor(a.fogColor, b.fogColor, t, this._cOut);
    this._cOut.lerp(this._cStormFog, stormDark * 0.74);
    if (lightning > 0.01) this._cOut.lerp(this._cFlashTint, lightning * 0.25);
    this.fog.color.copy(this._cOut);
    if (this.sceneRef.background instanceof THREE.Color) {
      this.sceneRef.background.copy(this._cOut);
    }
    this.fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t) + (weather?.fogBoost ?? 0);

    this.currentExposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
    renderer.toneMappingExposure = this.currentExposure + lightning * 0.14;

    this.currentNight = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, t);
    this.skyMat.uniforms.uNightFactor.value = this.currentNight;

    // Modulate sun light during heavy overcast/storm & spike on lightning strikes
    this.lerpColor(a.sunColor, b.sunColor, t, this.sunLight.color);
    if (lightning > 0.05) this.sunLight.color.lerp(this._cFlashTint, lightning * 0.7);
    const sunBase = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
    this.sunLight.intensity = sunBase * THREE.MathUtils.lerp(1.0, 0.48, stormDark) + lightning * 2.2;
    this.sunLight.position.set(
      THREE.MathUtils.lerp(a.sunPos[0], b.sunPos[0], t),
      THREE.MathUtils.lerp(a.sunPos[1], b.sunPos[1], t),
      THREE.MathUtils.lerp(a.sunPos[2], b.sunPos[2], t)
    );
    this._vPos.copy(this.sunLight.position).normalize();
    (this.skyMat.uniforms.uSunDir.value as THREE.Vector3).copy(this._vPos);

    this.lerpColor(a.hemiSky, b.hemiSky, t, this._cOut);
    if (lightning > 0.05) this._cOut.lerp(this._cFlashTint, lightning * 0.45);
    this.hemiLight.color.copy(this._cOut);
    this.lerpColor(a.hemiGround, b.hemiGround, t, this._cOut);
    this.hemiLight.groundColor.copy(this._cOut);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t) * THREE.MathUtils.lerp(1.0, 0.76, stormDark) +
      lightning * 0.65;

    // Drifting desert dust slows down and settles during rainstorms
    const baseDust = THREE.MathUtils.lerp(a.dustOpacity, b.dustOpacity, t);
    this.dustMat.opacity = baseDust * (weather?.dustBoost ?? 1);
    const dustSpeed = (this.currentState === 'storm' ? 14 : 3.2) * (1 + (weather?.windStrength ?? 0) * 1.8);
    const arr = this.dustPositions;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += windX * dustSpeed * dt;
      arr[i + 2] += windZ * dustSpeed * dt;
      if (arr[i] > 60) arr[i] = -60;
      else if (arr[i] < -60) arr[i] = 60;
      if (arr[i + 2] > 45) arr[i + 2] = -45;
      else if (arr[i + 2] < -45) arr[i + 2] = 45;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;

    // Turn on watchtower searchlights automatically during night OR heavy overcast/storms
    const beamStrength = Math.max(
      THREE.MathUtils.lerp(a.searchlightsOn, b.searchlightsOn, t),
      stormDark * 0.85
    );
    for (let i = 0; i < this.searchlights.length; i++) {
      const s = this.searchlights[i];
      s.mat.opacity = beamStrength * (0.14 + rainHaze * 0.06);
      s.pivot.visible = beamStrength > 0.02;
      if (s.pivot.visible) {
        s.pivot.rotation.y = Math.sin(elapsed * 0.42 + s.phase) * 0.75 + s.phase * 0.5;
        s.pivot.rotation.z = Math.sin(elapsed * 0.28 + s.phase) * 0.18;
      }
    }
  }

  public dispose(): void {
    this.envTex?.dispose();
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.dustPoints.geometry.dispose();
    this.dustMat.dispose();
    this.dustTex.dispose();
  }
}
