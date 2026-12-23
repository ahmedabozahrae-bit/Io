import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './core/engine';
import { DEFAULT_SETTINGS, DEFAULT_TOUCH_LAYOUT } from './core/storage';
import { HEAT_TIERS, HudSnapshot } from './core/types';
import { AuthGate } from './ui/AuthGate';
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
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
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
          <AuthGate
            engine={engine}
            language={settings.language}
            screen={hud.screen}
            coins={hud.coins}
          />
        </>
      )}
    </div>
  );
}
