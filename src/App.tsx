import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './core/engine';
import { unlinkGoogleAccount } from './core/firebase';
import { DEFAULT_SETTINGS, DEFAULT_TOUCH_LAYOUT } from './core/storage';
import { DEFAULT_FP_DEBUG_SNAPSHOT } from './combat/fpArmsController';
import { DEFAULT_WEAPON_CONFIGS } from './world/weaponSocketConfig';
import { HEAT_TIERS, HudSnapshot } from './core/types';
import { HudOverlay } from './ui/HudOverlay';
import { Menus } from './ui/Menus';
import { TouchControls } from './ui/TouchControls';

const INITIAL_HUD: HudSnapshot = {
  screen: 'loading',
  mode: 'assault',
  difficulty: 'veteran',
  wave: 1,
  maxWaves: 10,
  waveLabel: 'FIRST CONTACT',
  enemiesRemaining: 0,
  waveTimer: 0,
  waveState: 'fighting',
  intermissionTimer: 0,
  health: 100,
  maxHealth: 100,
  armour: 100,
  maxArmour: 100,
  armourRegenDelay: 4,
  score: 0,
  kills: 0,
  headshots: 0,
  accuracy: 0,
  heatPoints: 0,
  heatTier: HEAT_TIERS[0],
  heatProgress: 0,
  furyCharge: 0,
  furyActive: false,
  furyTimeLeft: 0,
  bonusFeed: [],
  activeWeapon: 'vx9',
  activeWeaponName: 'VX-9 CARBINE',
  ammoInMag: 30,
  magSize: 30,
  ammoReserve: 150,
  reloading: false,
  reloadProgress: 0,
  skylanceUnlocked: false,
  grenades: 2,
  maxGrenades: 2,
  isAds: false,
  isSprinting: false,
  isSliding: false,
  isCrouching: false,
  slideCooldown: 0,
  hitMarker: 'none',
  lockState: 'none',
  lockProgress: 0,
  lockScreenX: 0.5,
  lockScreenY: 0.5,
  bossActive: false,
  bossName: 'SKYBREAKER',
  bossPhase: 1,
  bossHp: 0,
  bossMaxHp: 1,
  offscreenThreats: [],
  damageArcs: [],
  activeUpgrades: [],
  upgradeChoices: [],
  onboardingStep: -1,
  onboardingText: '',
  pointerLocked: false,
  isTouchDevice: false,
  isPortrait: false,
  lowHealth: false,
  damageFlash: 0,
  grenadeWarning: false,
  debugMode: false,
  fps: 60,
  drawCalls: 0,
  triangles: 0,
  lightingState: 'afternoon',
  xpGained: 0,
  newLevel: 1,
  lastRunSaved: false,
  muted: false,
  progress: 0,
  loadLabel: 'Booting ASHFALL: ZERO...',
  contextLost: false,
  onlineConnected: false,
  onlineError: '',
  onlineRoom: null,
  localPlayerId: '',
  localTeam: 'blue',
  killFeed: [],
  respawning: false,
  adsBlend: 0,
  gyroActive: false,
  coins: 500,
  selectedOperator: 'vex',
  selectedSkin: 'standard',
  handTier: 1,
  fpRigDebug: DEFAULT_FP_DEBUG_SNAPSHOT,
  lobbyTab: 'lobby',
  queueMode: 'squad',
  selectedMap: 'iron_bastion',
  squadSlots: [],
  matchmakingPhase: 'idle',
  matchmakingElapsed: 0,
  deployProgress: 0,
  deployTip: '',
  hangarStats: {
    activeModelUrl: '/assets/models/npc/soldier_base.glb',
    hasIk: true,
    activeClip: 'idle',
    stance: 'low_ready',
    aiming: false,
    activeSocket: 'rightHand',
    microAction: 'none',
    footContactY: 0,
    crewCount: 1,
    cameraView: 'lobby',
    showSkeleton: false,
    showIkGizmos: false,
    loadedWeaponGlbs: { assault_rifle: false, sniper_rifle: false, pistol: false },
    currentOffset: DEFAULT_WEAPON_CONFIGS.vx9.poses.low_ready,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    void unlinkGoogleAccount();
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;
  const settings = engine?.settings || DEFAULT_SETTINGS;
  const layout = engine?.touchLayout || DEFAULT_TOUCH_LAYOUT;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0f14]">
      {/* Isolated WebGL canvas container so React state updates never recreate the canvas */}
      <div ref={mountRef} className="absolute inset-0" />

      {engine && (
        <>
          <HudOverlay
            hud={hud}
            language={settings.language}
            colorBlindSafe={settings.colorBlindSafe}
            onPause={() => engine.setScreen('paused')}
            onToggleMute={() => engine.updateSettings({ muted: !settings.muted })}
            onLockAim={() => engine.input.requestPointerLock()}
            onHandFlex={() => engine.triggerHandFlex()}
            onCycleHandTier={() => engine.cycleHandTier()}
            onToggleFpRigDebug={() => engine.toggleFpRigDebug()}
            onSelectFpClip={(clipId) => engine.setFpRigClip(clipId)}
            onSelectFpTimeScale={(scale) => engine.setFpRigTimeScale(scale)}
            onToggleFpPaused={(paused) => engine.setFpRigPaused(paused)}
            onStepFpFrame={() => engine.stepFpRigFrame()}
            onToggleFpSkeleton={(show) => engine.setFpRigShowSkeleton(show)}
            onToggleFpIkBlend={(blend) => engine.setFpRigIkBlend(blend)}
          />
          <TouchControls
            engine={engine}
            hud={hud}
            layout={layout}
            language={settings.language}
            opacity={settings.buttonOpacity}
            scale={settings.buttonScale}
            leftHanded={settings.leftHandedTouch}
          />
          <Menus engine={engine} hud={hud} settings={settings} layout={layout} />
        </>
      )}
    </div>
  );
}
