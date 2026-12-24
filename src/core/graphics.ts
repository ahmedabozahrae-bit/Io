import { QualityTier } from './types';

export interface GraphicsProfile {
  isSoftwareGl: boolean;
  gpuName: string;
  tier: QualityTier;
  ultra: boolean;
  maxDpr: number;
  shadowSize: number;
  texSize: number;
  antialias: boolean;
  exposure: number;
}

export function detectGraphicsProfile(): GraphicsProfile {
  let isSoftwareGl = false;
  let gpuName = 'Unknown GPU';
  let maxTexSize = 4096;

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      isSoftwareGl = true;
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuName = String(gl.getParameter(param) || '');
      maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    isSoftwareGl = true;
  }

  if (isSoftwareGl) {
    return {
      isSoftwareGl: true,
      gpuName,
      tier: 'high',
      ultra: false,
      maxDpr: 1,
      shadowSize: 0,
      texSize: 512,
      antialias: false,
      exposure: 1.08,
    };
  }

  const isMobile =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 6;

  const isUltraGpu =
    /RTX|GTX\s*1[06789]|GTX\s*980|Radeon\s*RX\s*[56789]|Apple\s*M[1-9]|Adreno\s*\(TM\)\s*7\d\d|Adreno\s*7\d\d|Immortalis|Xclipse/i.test(
      gpuName
    );
  const isStrongGpu =
    isUltraGpu ||
    /GTX|Radeon|Intel.*Iris|Arc\s*A|Apple\s*GPU|Adreno\s*6[456]\d|Mali-G7[6789]|Mali-G71\d/i.test(gpuName);
  const isWeakGpu = /Adreno\s*[345]\d\d|Mali-G5\d|Mali-T|PowerVR|HD\s*Graphics\s*[345]/i.test(gpuName);

  const dpr = window.devicePixelRatio || 1;

  if (isUltraGpu && !isMobile) {
    return {
      isSoftwareGl: false,
      gpuName,
      tier: 'ultra',
      ultra: true,
      maxDpr: Math.min(dpr, 2.0),
      shadowSize: Math.min(4096, maxTexSize >= 4096 ? 4096 : 2048),
      texSize: maxTexSize >= 2048 ? 1024 : 512,
      antialias: true,
      exposure: 1.1,
    };
  }

  if (isStrongGpu && mem >= 4 && cores >= 4 && !isWeakGpu) {
    const isDesktopUltra = !isMobile && cores >= 8 && mem >= 8;
    return {
      isSoftwareGl: false,
      gpuName,
      tier: isDesktopUltra ? 'ultra' : 'high',
      ultra: isDesktopUltra,
      maxDpr: Math.min(dpr, isMobile ? 1.75 : 2.0),
      shadowSize: 2048,
      texSize: 512,
      antialias: true,
      exposure: 1.09,
    };
  }

  if (isWeakGpu || mem <= 2 || cores <= 2) {
    return {
      isSoftwareGl: false,
      gpuName,
      tier: 'low',
      ultra: false,
      maxDpr: Math.min(dpr, 1.0),
      shadowSize: 0,
      texSize: 256,
      antialias: false,
      exposure: 1.06,
    };
  }

  return {
    isSoftwareGl: false,
    gpuName,
    tier: 'medium',
    ultra: false,
    maxDpr: Math.min(dpr, isMobile ? 1.4 : 1.65),
    shadowSize: isMobile ? 1024 : 2048,
    texSize: 512,
    antialias: true,
    exposure: 1.08,
  };
}

/**
 * Dynamically tunes pixel ratio up toward the device maximum when FPS is strong,
 * and eases down smoothly if a heavy combat wave drops framerate below 40 FPS.
 */
export class AdaptiveResolution {
  private scale = 1.0;
  private sampleTimer = 0;
  private minScale = 0.72;
  private maxScale = 1.0;
  private baseMaxDpr = 1.5;

  public configure(baseMaxDpr: number, isSoftwareGl: boolean): void {
    this.baseMaxDpr = baseMaxDpr;
    this.minScale = isSoftwareGl ? 1.0 : 0.75;
    this.maxScale = 1.0;
    this.scale = isSoftwareGl ? 1.0 : 1.0;
  }

  public update(dt: number, fps: number, isSoftwareGl: boolean): number | null {
    if (isSoftwareGl || fps <= 0) return null;
    this.sampleTimer += dt;
    if (this.sampleTimer < 2.0) return null;
    this.sampleTimer = 0;

    let next = this.scale;
    if (fps < 36 && this.scale > this.minScale) {
      next = Math.max(this.minScale, this.scale - 0.12);
    } else if (fps >= 54 && this.scale < this.maxScale) {
      next = Math.min(this.maxScale, this.scale + 0.08);
    }
    if (Math.abs(next - this.scale) > 0.01) {
      this.scale = next;
      return Math.max(0.85, Math.min(this.baseMaxDpr, this.baseMaxDpr * this.scale));
    }
    return null;
  }

  public getCurrentDpr(): number {
    return Math.max(0.85, Math.min(this.baseMaxDpr, (window.devicePixelRatio || 1) * this.scale));
  }
}
