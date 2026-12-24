import * as THREE from 'three';

export interface InputFrame {
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 back .. +1 forward
  lookDX: number; // radians yaw delta (right positive)
  lookDY: number; // radians pitch delta (up positive)
  fire: boolean;
  fireJustPressed: boolean;
  ads: boolean;
  sprint: boolean;
  crouch: boolean;
  jumpJustPressed: boolean;
  slideJustPressed: boolean;
  reloadJustPressed: boolean;
  grenadeJustPressed: boolean;
  furyJustPressed: boolean;
  swapJustPressed: boolean;
  weaponSlotJustPressed: number; // 0 none, 1..3
  pauseJustPressed: boolean;
  handFlexJustPressed: boolean;
  handTierJustPressed: boolean;
  fpRigToggleJustPressed: boolean;
  activeDevice: 'desktop' | 'touch' | 'gamepad';
}

export class InputLayer {
  public keys = new Set<string>();
  public pointerLocked = false;
  public activeDevice: 'desktop' | 'touch' | 'gamepad' = 'desktop';
  public isTouchDevice = false;

  // Settings injected by engine
  public mouseSens = 1.0;
  public touchSens = 1.0;
  public gamepadSens = 1.0;
  public lookSmoothing = 0.25;
  public gyroEnabled = false;
  public gyroSens = 1.15;
  public gyroAdsOnly = false;
  public gyroSupported = false;
  public adsMult = 0.6;
  public invertY = false;

  // Smooth look accumulator
  private smoothLookX = 0;
  private smoothLookY = 0;

  // Gyro quaternion & delta state (exact W3C orientation compensation)
  private gyroLastYaw: number | null = null;
  private gyroLastPitch: number | null = null;
  private gyroLastBeta: number | null = null;
  private gyroLastGamma: number | null = null;
  private gyroLookX = 0;
  private gyroLookY = 0;
  private gyroListenerBound = false;
  private _gyroEuler = new THREE.Euler();
  private _gyroQuat = new THREE.Quaternion();
  private _gyroQ0 = new THREE.Quaternion();
  private _gyroQ1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 around X
  private _gyroZee = new THREE.Vector3(0, 0, 1);
  private _gyroFwd = new THREE.Vector3();

  // Mouse state
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private mouseDragActive = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private accumLookX = 0;
  private accumLookY = 0;

  // Touch state
  public touchMoveX = 0;
  public touchMoveY = 0;
  public touchSprint = false;
  public touchFire = false;
  public touchAds = false;
  public touchCrouch = false;
  private touchLookX = 0;
  private touchLookY = 0;

  // Edge triggers
  private edgeFire = false;
  private edgeJump = false;
  private edgeSlide = false;
  private edgeReload = false;
  private edgeGrenade = false;
  private edgeFury = false;
  private edgeSwap = false;
  private edgePause = false;
  private edgeHandFlex = false;
  private edgeHandTier = false;
  private edgeFpRigToggle = false;
  private edgeSlot = 0;

  // Injected debug actions
  private injectedHolds = new Map<string, boolean>();
  private injectedLookX = 0;
  private injectedLookY = 0;

  // Gamepad previous button states
  private prevPadButtons: boolean[] = [];

  private canvas: HTMLElement | null = null;
  private boundHandlers = false;
  public onFirstGesture?: () => void;

  constructor() {
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches);
    this.gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    if (this.isTouchDevice) {
      this.activeDevice = 'touch';
    }
  }

  public async requestGyroPermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    try {
      if (typeof DOE.requestPermission === 'function') {
        const res = await DOE.requestPermission();
        if (res !== 'granted') return false;
      }
      this.bindGyro();
      return true;
    } catch {
      return false;
    }
  }

  public bindGyro(): void {
    if (this.gyroListenerBound || typeof window === 'undefined') return;
    this.gyroListenerBound = true;
    window.addEventListener('deviceorientation', this.handleDeviceOrientation);
  }

  public resetGyroBaseline(): void {
    this.gyroLastYaw = null;
    this.gyroLastPitch = null;
    this.gyroLastBeta = null;
    this.gyroLastGamma = null;
    this.gyroLookX = 0;
    this.gyroLookY = 0;
  }

  private getScreenAngleDeg(): number {
    if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
      return screen.orientation.angle;
    }
    const legacy = (window as unknown as { orientation?: number }).orientation;
    return typeof legacy === 'number' ? legacy : 90;
  }

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.gyroEnabled || e.beta === null || e.gamma === null) {
      this.resetGyroBaseline();
      return;
    }

    const angleDeg = this.getScreenAngleDeg();
    // Preferred exact path: W3C alpha/beta/gamma -> 3D quaternion -> screen-aligned look vector
    if (e.alpha !== null) {
      const alpha = THREE.MathUtils.degToRad(e.alpha);
      const beta = THREE.MathUtils.degToRad(e.beta);
      const gamma = THREE.MathUtils.degToRad(e.gamma);
      const orient = THREE.MathUtils.degToRad(angleDeg);

      // Standard Z-X'-Y'' -> Three.js YXZ orientation compensation
      this._gyroEuler.set(beta, alpha, -gamma, 'YXZ');
      this._gyroQuat.setFromEuler(this._gyroEuler);
      this._gyroQuat.multiply(this._gyroQ1);
      this._gyroQ0.setFromAxisAngle(this._gyroZee, -orient);
      this._gyroQuat.multiply(this._gyroQ0);

      // Forward look vector pointing out the back of the device
      this._gyroFwd.set(0, 0, -1).applyQuaternion(this._gyroQuat);
      const currYaw = Math.atan2(-this._gyroFwd.x, -this._gyroFwd.z);
      const currPitch = Math.asin(THREE.MathUtils.clamp(this._gyroFwd.y, -0.999, 0.999));

      if (this.gyroLastYaw === null || this.gyroLastPitch === null) {
        this.gyroLastYaw = currYaw;
        this.gyroLastPitch = currPitch;
        return;
      }

      let dYaw = currYaw - this.gyroLastYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const dPitch = currPitch - this.gyroLastPitch;

      this.gyroLastYaw = currYaw;
      this.gyroLastPitch = currPitch;

      // Ignore orientation wrap/recalibration spikes
      if (Math.abs(dYaw) > 0.35 || Math.abs(dPitch) > 0.35) return;

      // engine: yaw -= lookDX (positive turns RIGHT), pitch += lookDY (positive looks UP)
      // Turning phone RIGHT decreases currYaw -> dYaw < 0 -> -dYaw > 0 -> turns RIGHT!
      // Tilting phone UP increases currPitch -> dPitch > 0 -> looks UP!
      this.gyroLookX += -dYaw * this.gyroSens;
      this.gyroLookY += dPitch * this.gyroSens * (this.invertY ? -1 : 1);
      return;
    }

    // Fallback path when alpha is unavailable
    if (this.gyroLastBeta === null || this.gyroLastGamma === null) {
      this.gyroLastBeta = e.beta;
      this.gyroLastGamma = e.gamma;
      return;
    }
    const dBeta = e.beta - this.gyroLastBeta;
    const dGamma = e.gamma - this.gyroLastGamma;
    this.gyroLastBeta = e.beta;
    this.gyroLastGamma = e.gamma;
    if (Math.abs(dBeta) > 25 || Math.abs(dGamma) > 25) return;

    const sign = angleDeg === 270 || angleDeg === -90 ? -1 : 1;
    const radScale = 0.02 * this.gyroSens;
    this.gyroLookX += dBeta * sign * radScale;
    this.gyroLookY += -dGamma * sign * radScale * (this.invertY ? -1 : 1);
  };

  public attach(canvas: HTMLElement): void {
    this.canvas = canvas;
    if (this.boundHandlers) return;
    this.boundHandlers = true;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  public detach(): void {
    if (!this.boundHandlers) return;
    this.boundHandlers = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  public requestPointerLock(): void {
    if (this.isTouchDevice || !this.canvas) return;
    try {
      this.canvas.requestPointerLock?.();
    } catch {
      // ignore if blocked by iframe sandbox
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  public clearAll(): void {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseDragActive = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchFire = false;
    this.touchAds = false;
    this.touchCrouch = false;
    this.accumLookX = 0;
    this.accumLookY = 0;
    this.touchLookX = 0;
    this.touchLookY = 0;
    this.gyroLookX = 0;
    this.gyroLookY = 0;
    this.injectedLookX = 0;
    this.injectedLookY = 0;
    this.smoothLookX = 0;
    this.smoothLookY = 0;
    this.edgeFire = false;
    this.edgeJump = false;
    this.edgeSlide = false;
    this.edgeReload = false;
    this.edgeGrenade = false;
    this.edgeFury = false;
    this.edgeSwap = false;
    this.edgePause = false;
    this.edgeHandFlex = false;
    this.edgeHandTier = false;
    this.edgeFpRigToggle = false;
    this.edgeSlot = 0;
    this.injectedHolds.clear();
    this.resetGyroBaseline();
  }

  // Touch helpers called by TouchControls.tsx
  public setTouchMove(x: number, y: number, sprint: boolean): void {
    this.activeDevice = 'touch';
    this.touchMoveX = x;
    this.touchMoveY = y;
    this.touchSprint = sprint;
  }

  public addTouchLook(dxPx: number, dyPx: number): void {
    this.activeDevice = 'touch';
    const scale = 0.0052 * this.touchSens;
    this.touchLookX += dxPx * scale;
    this.touchLookY += -dyPx * scale * (this.invertY ? -1 : 1);
  }

  public setTouchFire(down: boolean): void {
    this.activeDevice = 'touch';
    if (down && !this.touchFire) this.edgeFire = true;
    this.touchFire = down;
    this.onFirstGesture?.();
  }

  public toggleTouchAds(): void {
    this.activeDevice = 'touch';
    this.touchAds = !this.touchAds;
  }

  public setTouchAds(down: boolean): void {
    this.activeDevice = 'touch';
    this.touchAds = down;
  }

  public toggleTouchCrouch(): void {
    this.activeDevice = 'touch';
    this.touchCrouch = !this.touchCrouch;
  }

  public triggerAction(
    action: 'jump' | 'slide' | 'crouch' | 'reload' | 'grenade' | 'fury' | 'swap' | 'pause' | 'fire' | 'weapon1' | 'weapon2' | 'weapon3'
  ): void {
    this.onFirstGesture?.();
    switch (action) {
      case 'jump': this.edgeJump = true; break;
      case 'slide':
        this.touchCrouch = false;
        this.edgeSlide = true;
        break;
      case 'crouch': this.touchCrouch = !this.touchCrouch; break;
      case 'reload': this.edgeReload = true; break;
      case 'grenade': this.edgeGrenade = true; break;
      case 'fury': this.edgeFury = true; break;
      case 'swap': this.edgeSwap = true; break;
      case 'pause': this.edgePause = true; break;
      case 'fire': this.edgeFire = true; break;
      case 'weapon1': this.edgeSlot = 1; break;
      case 'weapon2': this.edgeSlot = 2; break;
      case 'weapon3': this.edgeSlot = 3; break;
    }
  }

  public setInjectedHold(action: string, held: boolean): void {
    this.injectedHolds.set(action, held);
    if (held && action === 'fire') this.edgeFire = true;
  }

  public injectLook(yawRad: number, pitchRad: number): void {
    this.injectedLookX += yawRad;
    this.injectedLookY += pitchRad;
  }

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (e.target === this.canvas) e.preventDefault();
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.mouseDragActive = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.pointerLocked) return;
    if (Math.abs(e.deltaY) > 4) this.edgeSwap = true;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
    ) {
      e.preventDefault();
    }
    this.activeDevice = 'desktop';
    this.onFirstGesture?.();
    const fresh = !this.keys.has(code);
    this.keys.add(code);
    if (!fresh) return;

    if (code === 'Space') this.edgeJump = true;
    else if (code === 'KeyC' || code === 'ControlLeft') this.edgeSlide = true;
    else if (code === 'KeyR') this.edgeReload = true;
    else if (code === 'KeyG' || code === 'KeyE') this.edgeGrenade = true;
    else if (code === 'KeyF' || code === 'KeyQ') this.edgeFury = true;
    else if (code === 'Tab' || code === 'KeyX') {
      e.preventDefault();
      this.edgeSwap = true;
    } else if (code === 'Digit1') this.edgeSlot = 1;
    else if (code === 'Digit2') this.edgeSlot = 2;
    else if (code === 'Digit3') this.edgeSlot = 3;
    else if (code === 'KeyV') this.edgeHandFlex = true;
    else if (code === 'KeyU') this.edgeHandTier = true;
    else if (code === 'F9') {
      e.preventDefault();
      this.edgeFpRigToggle = true;
    }
    else if (code === 'Escape' || code === 'KeyP') this.edgePause = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.target !== this.canvas) return;
    this.activeDevice = 'desktop';
    this.onFirstGesture?.();
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.edgeFire = true;
      if (!this.pointerLocked) {
        this.mouseDragActive = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    } else if (e.button === 2) {
      this.mouseDownRight = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.mouseDragActive = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const scale = 0.0023 * this.mouseSens;
    if (this.pointerLocked) {
      this.accumLookX += e.movementX * scale;
      this.accumLookY += -e.movementY * scale * (this.invertY ? -1 : 1);
    } else if (this.mouseDragActive) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.accumLookX += dx * scale * 1.4;
      this.accumLookY += -dy * scale * 1.4 * (this.invertY ? -1 : 1);
    }
  };

  public sample(dt: number, isAdsNow: boolean, out: InputFrame): InputFrame {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.injectedHolds.get('left')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.injectedHolds.get('right')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.injectedHolds.get('forward')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.injectedHolds.get('back')) moveY -= 1;

    // Touch move overrides if active
    if (Math.abs(this.touchMoveX) > 0.02 || Math.abs(this.touchMoveY) > 0.02) {
      moveX = this.touchMoveX;
      moveY = this.touchMoveY;
    }

    let lookDX = this.accumLookX + this.touchLookX + this.injectedLookX;
    let lookDY = this.accumLookY + this.touchLookY + this.injectedLookY;
    if (this.gyroEnabled && (!this.gyroAdsOnly || isAdsNow)) {
      lookDX += this.gyroLookX;
      lookDY += this.gyroLookY;
    }
    this.accumLookX = 0;
    this.accumLookY = 0;
    this.touchLookX = 0;
    this.touchLookY = 0;
    this.gyroLookX = 0;
    this.gyroLookY = 0;
    this.injectedLookX = 0;
    this.injectedLookY = 0;

    let padFire = false;
    let padAds = false;
    let padSprint = false;
    let padCrouch = false;

    // Poll Gamepad
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads && (pads[0] || pads[1] || pads[2] || pads[3]);
      if (pad && pad.connected) {
        const dz = 0.14;
        const lx = Math.abs(pad.axes[0] || 0) > dz ? pad.axes[0] : 0;
        const ly = Math.abs(pad.axes[1] || 0) > dz ? -(pad.axes[1] || 0) : 0;
        const rx = Math.abs(pad.axes[2] || 0) > dz ? pad.axes[2] : 0;
        const ry = Math.abs(pad.axes[3] || 0) > dz ? -(pad.axes[3] || 0) : 0;
        if (Math.abs(lx) > 0 || Math.abs(ly) > 0 || Math.abs(rx) > 0 || Math.abs(ry) > 0) {
          this.activeDevice = 'gamepad';
        }
        if (Math.abs(lx) > 0.01) moveX = lx;
        if (Math.abs(ly) > 0.01) moveY = ly;
        const ps = 2.6 * this.gamepadSens * dt;
        lookDX += rx * ps;
        lookDY += ry * ps * (this.invertY ? -1 : 1);

        const pressed = (i: number) => !!pad.buttons[i]?.pressed;
        const just = (i: number) => pressed(i) && !this.prevPadButtons[i];

        padFire = pressed(7) || (pad.buttons[7]?.value || 0) > 0.35;
        padAds = pressed(6) || (pad.buttons[6]?.value || 0) > 0.35;
        padSprint = pressed(10); // L3
        padCrouch = pressed(1); // B
        if (just(7)) this.edgeFire = true;
        if (just(0)) this.edgeJump = true; // A
        if (just(1)) this.edgeSlide = true; // B
        if (just(2)) this.edgeReload = true; // X
        if (just(3)) this.edgeSwap = true; // Y
        if (just(5)) this.edgeGrenade = true; // RB
        if (just(4)) this.edgeFury = true; // LB
        if (just(9)) this.edgePause = true; // Start

        this.prevPadButtons = pad.buttons.map((b) => !!b?.pressed);
      }
    }

    const adsScale = isAdsNow ? this.adsMult : 1.0;
    lookDX *= adsScale;
    lookDY *= adsScale;

    // Silky smooth exponential look filtering (0 = instant raw, up to 0.85 = ultra fluid)
    if (this.lookSmoothing > 0.01) {
      const alpha = Math.max(0.14, 1 - this.lookSmoothing * 0.84);
      this.smoothLookX = this.smoothLookX * (1 - alpha) + lookDX * alpha;
      this.smoothLookY = this.smoothLookY * (1 - alpha) + lookDY * alpha;
      if (Math.abs(this.smoothLookX) < 1e-5) this.smoothLookX = 0;
      if (Math.abs(this.smoothLookY) < 1e-5) this.smoothLookY = 0;
      lookDX = this.smoothLookX;
      lookDY = this.smoothLookY;
    }

    // Normalize move vector length <= 1
    const len = Math.sqrt(moveX * moveX + moveY * moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    out.moveX = moveX;
    out.moveY = moveY;
    out.lookDX = lookDX;
    out.lookDY = lookDY;
    out.fire =
      this.mouseDownLeft ||
      this.touchFire ||
      padFire ||
      !!this.injectedHolds.get('fire');
    out.fireJustPressed = this.edgeFire;
    out.ads =
      this.mouseDownRight ||
      this.touchAds ||
      padAds ||
      !!this.injectedHolds.get('ads');
    out.sprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchSprint ||
      padSprint ||
      !!this.injectedHolds.get('sprint');
    out.crouch =
      this.keys.has('KeyC') ||
      this.keys.has('ControlLeft') ||
      this.touchCrouch ||
      padCrouch ||
      !!this.injectedHolds.get('crouch');
    out.jumpJustPressed = this.edgeJump;
    out.slideJustPressed = this.edgeSlide;
    out.reloadJustPressed = this.edgeReload;
    out.grenadeJustPressed = this.edgeGrenade;
    out.furyJustPressed = this.edgeFury;
    out.swapJustPressed = this.edgeSwap;
    out.weaponSlotJustPressed = this.edgeSlot;
    out.pauseJustPressed = this.edgePause;
    out.handFlexJustPressed = this.edgeHandFlex;
    out.handTierJustPressed = this.edgeHandTier;
    out.fpRigToggleJustPressed = this.edgeFpRigToggle;
    out.activeDevice = this.activeDevice;

    // Consume edge triggers
    this.edgeFire = false;
    this.edgeJump = false;
    this.edgeSlide = false;
    this.edgeReload = false;
    this.edgeGrenade = false;
    this.edgeFury = false;
    this.edgeSwap = false;
    this.edgePause = false;
    this.edgeHandFlex = false;
    this.edgeHandTier = false;
    this.edgeFpRigToggle = false;
    this.edgeSlot = 0;

    return out;
  }
}
