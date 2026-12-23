import { WeaponId } from '../core/types';

export type MusicIntensity = 'calm' | 'combat' | 'fury' | 'boss';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private weaponsGain: GainNode | null = null;
  private enemiesGain: GainNode | null = null;
  private worldGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVol = 0.78;
  private sfxVol = 0.88;
  private musicVol = 0.42;
  private muted = false;

  private intensity: MusicIntensity = 'calm';
  private musicTimer = 0;
  private beatStep = 0;
  private duckAmount = 0;

  // Dynamic ambient weather loops (wind, light rain, heavy storm downpour)
  private ambientGain: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainLightGain: GainNode | null = null;
  private rainHeavyGain: GainNode | null = null;
  private windLfoOsc: OscillatorNode | null = null;
  private ambientStarted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.weaponsGain = this.ctx.createGain();
        this.enemiesGain = this.ctx.createGain();
        this.worldGain = this.ctx.createGain();
        this.uiGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();

        this.weaponsGain.connect(this.sfxGain);
        this.enemiesGain.connect(this.sfxGain);
        this.worldGain.connect(this.sfxGain);
        this.uiGain.connect(this.sfxGain);
        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = 1.0;
        this.ambientGain.connect(this.sfxGain);
        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Create shared white noise buffer (1.2 s)
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 1.2);
        this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        // Create seamless 4-second pink noise buffer for organic wind, rain & rolling thunder
        const pLen = Math.floor(sr * 4.0);
        this.pinkNoiseBuffer = this.ctx.createBuffer(1, pLen, sr);
        const pData = this.pinkNoiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < pLen; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }

        this.startAmbientLoops();
        this.applyVolumes();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolumes(master: number, sfx: number, music: number, muted: boolean): void {
    this.masterVol = master;
    this.sfxVol = sfx;
    this.musicVol = music;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const eff = this.muted ? 0 : this.masterVol;
    this.masterGain.gain.setTargetAtTime(eff, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
    const duckMult = 1 - this.duckAmount * 0.6;
    this.musicGain.gain.setTargetAtTime(this.musicVol * duckMult, now, 0.06);
  }

  public setMusicIntensity(m: MusicIntensity): void {
    this.intensity = m;
  }

  public tick(dt: number, playing: boolean): void {
    if (this.duckAmount > 0) {
      this.duckAmount = Math.max(0, this.duckAmount - dt * 1.4);
      this.applyVolumes();
    }
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !playing) return;
    if (this.musicVol < 0.02) return;

    const bpm =
      this.intensity === 'fury' ? 142 : this.intensity === 'boss' ? 132 : this.intensity === 'combat' ? 120 : 88;
    const stepDur = 60 / bpm / 2; // 8th notes
    this.musicTimer += dt;
    if (this.musicTimer >= stepDur) {
      this.musicTimer -= stepDur;
      this.playMusicStep(this.beatStep++);
    }
  }

  private playMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const barStep = step % 16;

    // Low bass pulse (D minor industrial tactical feel)
    const bassNotes = [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 73.42];
    if (this.intensity === 'calm') {
      if (barStep === 0 || barStep === 8) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassNotes[(step >> 3) % bassNotes.length], now);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.8);
      }
      return;
    }

    // Driving bassline in combat / boss / fury
    if (barStep % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = this.intensity === 'fury' || this.intensity === 'boss' ? 'sawtooth' : 'triangle';
      const note = bassNotes[(step >> 1) % bassNotes.length] * (this.intensity === 'fury' && barStep % 4 === 2 ? 2 : 1);
      osc.frequency.setValueAtTime(note, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.intensity === 'fury' ? 680 : 380, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    // Kick on 0, 4, 8, 12
    if (barStep % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      g.gain.setValueAtTime(this.intensity === 'boss' ? 0.22 : 0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Crisp hi-hat tick
    if (this.noiseBuffer && (barStep % 2 === 1 || this.intensity === 'fury')) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6500, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.intensity === 'fury' ? 0.045 : 0.025, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.04);
    }

    // Boss / Fury sharp staccato lead stab
    if ((this.intensity === 'boss' || this.intensity === 'fury') && (barStep === 0 || barStep === 6 || barStep === 12)) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      const f = barStep === 6 ? 220 : 293.66;
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, now);
      g.gain.setValueAtTime(0.038, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  public playWeaponShot(weapon: WeaponId, fury: boolean): void {
    if (!this.ctx || !this.weaponsGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const pitchBoost = fury ? 1.12 : 1.0;

    // Noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    if (weapon === 'breaker12') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600 * pitchBoost, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      this.playTone(95, 32, 0.18, 0.38, 'triangle', this.weaponsGain);
    } else if (weapon === 'longbow') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200 * pitchBoost, now);
      filter.Q.setValueAtTime(0.7, now);
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      this.playTone(165, 42, 0.16, 0.32, 'sawtooth', this.weaponsGain);
    } else if (weapon === 'skylance') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      this.playTone(190, 58, 0.34, 0.24, 'sawtooth', this.weaponsGain);
    } else if (weapon === 'sparrow') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 * pitchBoost, now);
      filter.Q.setValueAtTime(1.1, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      this.playTone(230 * pitchBoost, 95, 0.055, 0.12, 'triangle', this.weaponsGain);
    } else {
      // VX-9 Carbine
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800 * pitchBoost, now);
      filter.Q.setValueAtTime(0.85, now);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      this.playTone(155 * pitchBoost, 55, 0.08, 0.2, 'triangle', this.weaponsGain);
    }

    src.connect(filter);
    filter.connect(g);
    g.connect(this.weaponsGain);
    src.start(now);
    src.stop(now + 0.5);
  }

  public playReloadClick(stage: 'out' | 'in' | 'bolt' | 'shell'): void {
    if (!this.ctx || !this.weaponsGain || this.muted) return;
    if (stage === 'out') this.playTone(420, 220, 0.06, 0.12, 'square', this.weaponsGain);
    else if (stage === 'in') this.playTone(280, 520, 0.07, 0.14, 'square', this.weaponsGain);
    else if (stage === 'shell') this.playTone(620, 340, 0.05, 0.12, 'triangle', this.weaponsGain);
    else this.playTone(540, 880, 0.09, 0.15, 'sawtooth', this.weaponsGain);
  }

  public playHit(type: 'normal' | 'crit' | 'kill'): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    if (type === 'normal') {
      this.playTone(1150, 720, 0.04, 0.1, 'triangle', this.uiGain);
    } else if (type === 'crit') {
      this.playTone(1880, 1240, 0.07, 0.16, 'sine', this.uiGain);
      this.playTone(2480, 2100, 0.05, 0.1, 'triangle', this.uiGain);
    } else {
      this.playTone(540, 980, 0.09, 0.18, 'triangle', this.uiGain);
      this.playTone(1320, 880, 0.12, 0.14, 'sine', this.uiGain);
    }
  }

  public playExplosion(distance = 0): void {
    if (!this.ctx || !this.worldGain || !this.noiseBuffer || this.muted) return;
    const atten = Math.max(0.18, 1 - distance / 75);
    if (distance < 35) {
      this.duckAmount = Math.max(this.duckAmount, 0.85 * atten);
      this.applyVolumes();
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(750, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 0.72);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.worldGain);
    src.start(now);
    src.stop(now + 0.9);
    this.playTone(88, 24, 0.5, 0.42 * atten, 'sine', this.worldGain);
  }

  public playEnemyShot(distance = 12): void {
    if (!this.ctx || !this.enemiesGain || !this.noiseBuffer || this.muted) return;
    const atten = Math.max(0.08, 1 - distance / 68);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.enemiesGain);
    src.start(now);
    src.stop(now + 0.09);
  }

  public playPickup(kind: 'health' | 'armour' | 'ammo'): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    const f1 = kind === 'health' ? 520 : kind === 'armour' ? 660 : 440;
    this.playTone(f1, f1 * 1.4, 0.11, 0.14, 'triangle', this.uiGain);
  }

  public playSlide(): void {
    if (!this.ctx || !this.worldGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(700, now);
    bp.frequency.exponentialRampToValueAtTime(300, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.worldGain);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    this.playTone(130, 52, 0.14, 0.28, 'sawtooth', this.uiGain);
  }

  public playHeatUp(): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    this.playTone(440, 880, 0.14, 0.12, 'triangle', this.uiGain);
    setTimeout(() => this.playTone(660, 1100, 0.14, 0.12, 'triangle', this.uiGain!), 75);
  }

  public playFuryActivate(): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    this.playTone(160, 640, 0.36, 0.24, 'sawtooth', this.uiGain);
    this.playTone(320, 960, 0.38, 0.18, 'triangle', this.uiGain);
  }

  public playBossHorn(): void {
    if (!this.ctx || !this.worldGain || this.muted) return;
    this.playTone(73.42, 69.3, 1.35, 0.36, 'sawtooth', this.worldGain);
    this.playTone(110, 103.8, 1.25, 0.22, 'sawtooth', this.worldGain);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    this.playTone(720, 920, 0.04, 0.07, 'triangle', this.uiGain);
  }

  public playLockBeep(locked: boolean): void {
    if (!this.ctx || !this.uiGain || this.muted) return;
    this.playTone(locked ? 1760 : 1040, locked ? 1760 : 1120, locked ? 0.09 : 0.04, 0.08, 'sine', this.uiGain);
  }

  private startAmbientLoops(): void {
    if (!this.ctx || !this.ambientGain || !this.pinkNoiseBuffer || !this.noiseBuffer || this.ambientStarted) {
      return;
    }
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    // 1. Desert & Storm Wind loop (sweeping bandpass pink noise with slow LFO gust modulation)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.pinkNoiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.setValueAtTime(280, now);
    this.windFilter.Q.setValueAtTime(2.6, now);
    this.windGain = this.ctx.createGain();
    this.windGain.gain.setValueAtTime(0.06, now);

    this.windLfoOsc = this.ctx.createOscillator();
    this.windLfoOsc.type = 'sine';
    this.windLfoOsc.frequency.setValueAtTime(0.14, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(140, now);
    this.windLfoOsc.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambientGain);
    windSrc.start(now);
    this.windLfoOsc.start(now);

    // 2. Light rain patter loop (high crisp sparkle simulating fine drops on concrete/metal)
    const lightSrc = this.ctx.createBufferSource();
    lightSrc.buffer = this.noiseBuffer;
    lightSrc.loop = true;
    const lightHp = this.ctx.createBiquadFilter();
    lightHp.type = 'bandpass';
    lightHp.frequency.setValueAtTime(2400, now);
    lightHp.Q.setValueAtTime(0.55, now);
    this.rainLightGain = this.ctx.createGain();
    this.rainLightGain.gain.setValueAtTime(0.0, now);
    lightSrc.connect(lightHp);
    lightHp.connect(this.rainLightGain);
    this.rainLightGain.connect(this.ambientGain);
    lightSrc.start(now);

    // 3. Heavy storm downpour loop (full rushing mid-low sheet rain roar)
    const heavySrc = this.ctx.createBufferSource();
    heavySrc.buffer = this.pinkNoiseBuffer;
    heavySrc.loop = true;
    const heavyLp = this.ctx.createBiquadFilter();
    heavyLp.type = 'lowpass';
    heavyLp.frequency.setValueAtTime(1150, now);
    this.rainHeavyGain = this.ctx.createGain();
    this.rainHeavyGain.gain.setValueAtTime(0.0, now);
    heavySrc.connect(heavyLp);
    heavyLp.connect(this.rainHeavyGain);
    this.rainHeavyGain.connect(this.ambientGain);
    heavySrc.start(now);
  }

  public setWeatherAmbience(windStrength: number, rainIntensity: number): void {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.rainLightGain || !this.rainHeavyGain) return;
    const now = this.ctx.currentTime;
    const w = Math.max(0, Math.min(1, windStrength));
    const r = Math.max(0, Math.min(1, rainIntensity));

    // Wind swells strongly on breeze/overcast/storm
    this.windGain.gain.setTargetAtTime(0.05 + w * 0.34, now, 0.25);
    this.windFilter.frequency.setTargetAtTime(240 + w * 420, now, 0.35);

    // Light patter rises first in drizzle; heavy sheet roar dominates in full storm
    this.rainLightGain.gain.setTargetAtTime(Math.min(1, r * 1.4) * 0.085, now, 0.3);
    this.rainHeavyGain.gain.setTargetAtTime(Math.pow(r, 1.3) * 0.42, now, 0.35);
  }

  public playThunder(distanceNorm: number, closeStrike: boolean): void {
    if (!this.ctx || !this.worldGain || !this.pinkNoiseBuffer || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = 0.28 + (1 - distanceNorm) * 0.56;

    // Sharp electric crackle snap for nearby strikes
    if (closeStrike) {
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2200, now);
      hp.Q.setValueAtTime(0.8, now);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.32 * vol, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      snap.connect(hp);
      hp.connect(sg);
      sg.connect(this.worldGain);
      snap.start(now);
      snap.stop(now + 0.28);
    }

    // Primary deep rolling thunder boom (pink noise swept down)
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.pinkNoiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const startCut = closeStrike ? 620 : 340;
    lp.frequency.setValueAtTime(startCut, now);
    lp.frequency.exponentialRampToValueAtTime(68, now + 3.2);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.01, now);
    rg.gain.linearRampToValueAtTime(1.25 * vol, now + (closeStrike ? 0.06 : 0.28));
    rg.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(this.worldGain);
    rumble.start(now);
    rumble.stop(now + 3.7);

    // Secondary delayed canyon/hangar rolling echo
    const echo = this.ctx.createBufferSource();
    echo.buffer = this.pinkNoiseBuffer;
    const eLp = this.ctx.createBiquadFilter();
    eLp.type = 'lowpass';
    eLp.frequency.setValueAtTime(210, now + 0.55);
    eLp.frequency.exponentialRampToValueAtTime(52, now + 4.1);
    const eg = this.ctx.createGain();
    eg.gain.setValueAtTime(0.0001, now);
    eg.gain.setValueAtTime(0.0001, now + 0.5);
    eg.gain.linearRampToValueAtTime(0.62 * vol, now + 1.05);
    eg.gain.exponentialRampToValueAtTime(0.001, now + 4.2);
    echo.connect(eLp);
    eLp.connect(eg);
    eg.connect(this.worldGain);
    echo.start(now);
    echo.stop(now + 4.3);
  }

  public playWindGust(strength: number): void {
    if (!this.ctx || !this.ambientGain || !this.pinkNoiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320 + Math.random() * 140, now);
    bp.frequency.exponentialRampToValueAtTime(680 + strength * 320, now + 1.1);
    bp.frequency.exponentialRampToValueAtTime(240, now + 2.8);
    bp.Q.setValueAtTime(4.2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 * strength, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ambientGain);
    src.start(now);
    src.stop(now + 3.1);
  }

  public playMetalDrip(): void {
    if (!this.ctx || !this.ambientGain || this.muted) return;
    const base = 1180 + Math.random() * 1100;
    this.playTone(base, base * 0.62, 0.055, 0.024, 'sine', this.ambientGain);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
