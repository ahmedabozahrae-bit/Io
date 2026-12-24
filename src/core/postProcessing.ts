import * as THREE from 'three';

/**
 * Mobile-optimized single-pass cinematic post-processing shader:
 * - Contrast-adaptive edge sharpening (CAS-style) for crisp PBR normals & weapon markings
 * - Subtle optical vignette + fine temporal film grain
 * - Tasteful dynamic chromatic aberration scaled by damage/sprint/ADS intensity
 * - Filmic split-tone shadow-cool / highlight-warm grade (runs before OutputPass ACES)
 */
export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uTime: { value: 0 },
    uSharpen: { value: 0.28 },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.016 },
    uChromatic: { value: 0.0012 },
    uSaturation: { value: 1.07 },
    uContrast: { value: 1.04 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uTime;
    uniform float uSharpen;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uChromatic;
    uniform float uSaturation;
    uniform float uContrast;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Edge-weighted radial chromatic shift (negligible at center reticle, stronger on damage)
      vec2 caOffset = centered * (uChromatic * (0.35 + r2 * 2.4));
      vec3 col;
      if (uChromatic > 0.0001) {
        col.r = texture2D(tDiffuse, vUv + caOffset).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - caOffset).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Lightweight 4-tap CAS-style unsharp mask clamped against halo ringing
      if (uSharpen > 0.001) {
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uTexelSize.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, uTexelSize.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(uTexelSize.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(uTexelSize.x, 0.0)).rgb;
        vec3 avg = (n + s + e + w) * 0.25;
        vec3 mn = min(col, min(min(n, s), min(e, w)));
        vec3 mx = max(col, max(max(n, s), max(e, w)));
        vec3 sharp = col + (col - avg) * uSharpen;
        col = clamp(sharp, mn * 0.96, mx * 1.04);
      }

      // Filmic saturation + subtle warm highlight / cool shadow split-tone
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      float shadowWeight = 1.0 - smoothstep(0.0, 0.45, luma);
      float highWeight = smoothstep(0.55, 1.0, luma);
      col += vec3(-0.006, 0.002, 0.012) * shadowWeight;
      col += vec3(0.014, 0.008, -0.006) * highWeight;

      // Subtle mid-tone contrast pivot
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

      // Tasteful optical vignette
      float vig = 1.0 - r2 * uVignette * 2.1;
      col *= clamp(vig, 0.52, 1.0);

      // Fine temporal sensor grain (attenuated in bright highlights)
      if (uGrain > 0.0001) {
        float g = hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.3) * 100.0) - 0.5;
        col += g * uGrain * (1.0 - smoothstep(0.3, 1.0, luma) * 0.6);
      }

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};
