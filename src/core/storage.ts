import { detectGraphicsProfile } from './graphics';
import {
  DailyMissionState,
  Difficulty,
  GameMode,
  LeaderboardEntry,
  PlayerStats,
  ProgressionData,
  QualityTier,
  SettingsData,
  TouchButtonLayout,
} from './types';

const KEYS = {
  settings: 'gd_settings_v1',
  progression: 'gd_progression_v1',
  touchLayout: 'gd_touch_layout_v1',
};

export function detectQualityTier(): QualityTier {
  return detectGraphicsProfile().tier;
}

export const DEFAULT_STATS: PlayerStats = {
  matches: 0,
  wins: 0,
  kills: 0,
  deaths: 0,
  topTen: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  bestScore: 0,
};

export function buildDailyMissions(): DailyMissionState[] {
  return [
    {
      id: 'm_deploy',
      titleEn: 'Complete 1 Match Deployment',
      titleAr: 'أكمل مباراة واحدة',
      progress: 0,
      target: 1,
      rewardCoins: 350,
      rewardXp: 220,
      claimed: false,
    },
    {
      id: 'm_elims',
      titleEn: 'Eliminate 12 Hostiles',
      titleAr: 'اقضِ على ١٢ هدفاً معادياً',
      progress: 0,
      target: 12,
      rewardCoins: 500,
      rewardXp: 320,
      claimed: false,
    },
    {
      id: 'm_headshots',
      titleEn: 'Score 4 Precision Headshots',
      titleAr: 'حقق ٤ إصابات رأس دقيقة',
      progress: 0,
      target: 4,
      rewardCoins: 600,
      rewardXp: 400,
      claimed: false,
    },
    {
      id: 'm_loadout',
      titleEn: 'Equip an Outfit or Weapon Finish',
      titleAr: 'جهّز زياً أو طلاء سلاح من المخزون',
      progress: 0,
      target: 1,
      rewardCoins: 300,
      rewardXp: 180,
      claimed: false,
    },
  ];
}

export const DEFAULT_SETTINGS: SettingsData = {
  playerName: 'OP-' + Math.floor(100 + Math.random() * 899),
  touchSensitivity: 1.0,
  mouseSensitivity: 1.0,
  gamepadSensitivity: 1.0,
  lookSmoothing: 0.25,
  gyroEnabled: false,
  gyroSensitivity: 1.15,
  gyroAdsOnly: false,
  adsSensitivityMult: 0.6,
  invertY: false,
  fov: 76,
  qualityTier: detectQualityTier(),
  masterVolume: 0.78,
  sfxVolume: 0.88,
  musicVolume: 0.42,
  reduceCameraMotion: false,
  aimAssistStrength: 0.75,
  autoFireOnTarget: false,
  leftHandedTouch: false,
  colorBlindSafe: false,
  buttonOpacity: 0.82,
  buttonScale: 1.0,
  batterySaver: false,
  language: 'en',
  muted: false,
};

export const DEFAULT_PROGRESSION: ProgressionData = {
  xp: 220,
  level: 1,
  coins: 2400,
  selectedOperator: 'vex',
  ownedOperators: ['vex'],
  ownedSkins: ['standard'],
  redeemedCodes: [],
  selectedPrimary: 'vx9',
  selectedFinish: 'standard',
  selectedGlove: 'charcoal',
  selectedQueueMode: 'squad',
  selectedMap: 'iron_bastion',
  squadSlots: [],
  stats: { ...DEFAULT_STATS },
  missions: buildDailyMissions(),
  missionsDate: new Date().toISOString().slice(0, 10),
  endlessBestWave: 0,
  endlessBestScore: 0,
  onboardingDone: false,
  leaderboard: [],
};

// Positions are percentage offsets from right (for right-side buttons) and bottom
export const DEFAULT_TOUCH_LAYOUT: TouchButtonLayout[] = [
  { id: 'fire', x: 10, y: 20, size: 84 },
  { id: 'ads', x: 22, y: 31, size: 58 },
  { id: 'jump', x: 22, y: 12, size: 58 },
  { id: 'slide', x: 10, y: 4, size: 56 },
  { id: 'crouch', x: 32, y: 4, size: 54 },
  { id: 'reload', x: 31, y: 18, size: 56 },
  { id: 'grenade', x: 29, y: 38, size: 56 },
  { id: 'swap', x: 11, y: 45, size: 56 },
  { id: 'fury', x: 42, y: 12, size: 58 },
];

export function xpForLevel(level: number): number {
  return Math.max(0, (level - 1) * (level - 1) * 350 + (level - 1) * 450);
}

export function levelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < 50 && xp >= xpForLevel(lvl + 1)) {
    lvl++;
  }
  return lvl;
}

export function loadSettings(): SettingsData {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: SettingsData): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(s));
  } catch {
    // ignore storage quota errors
  }
}

export function loadProgression(): ProgressionData {
  try {
    const raw = localStorage.getItem(KEYS.progression);
    if (!raw) return { ...DEFAULT_PROGRESSION, missions: buildDailyMissions(), stats: { ...DEFAULT_STATS } };
    const parsed = JSON.parse(raw);
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = parsed.missionsDate === today && Array.isArray(parsed.missions) && parsed.missions.length > 0;
    const merged: ProgressionData = {
      ...DEFAULT_PROGRESSION,
      ...parsed,
      ownedOperators: Array.isArray(parsed.ownedOperators) && parsed.ownedOperators.length > 0 ? parsed.ownedOperators : ['vex'],
      ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0 ? parsed.ownedSkins : ['standard'],
      redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
      coins: typeof parsed.coins === 'number' ? parsed.coins : DEFAULT_PROGRESSION.coins,
      selectedQueueMode:
        parsed.selectedQueueMode === 'solo' || parsed.selectedQueueMode === 'duo' || parsed.selectedQueueMode === 'squad'
          ? parsed.selectedQueueMode
          : 'squad',
      selectedMap:
        parsed.selectedMap === 'iron_bastion' || parsed.selectedMap === 'redline_oasis' || parsed.selectedMap === 'blackout_docks'
          ? parsed.selectedMap
          : 'iron_bastion',
      squadSlots: Array.isArray(parsed.squadSlots) ? parsed.squadSlots.slice(0, 3) : [],
      stats: { ...DEFAULT_STATS, ...(parsed.stats || {}) },
      missions: sameDay ? parsed.missions : buildDailyMissions(),
      missionsDate: today,
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
    };
    merged.level = levelFromXp(merged.xp);
    return merged;
  } catch {
    return { ...DEFAULT_PROGRESSION, missions: buildDailyMissions(), stats: { ...DEFAULT_STATS } };
  }
}

export function saveProgression(p: ProgressionData): void {
  try {
    localStorage.setItem(KEYS.progression, JSON.stringify(p));
  } catch {
    // ignore
  }
}

export function recordRun(
  prog: ProgressionData,
  mode: GameMode,
  difficulty: Difficulty,
  score: number,
  wave: number,
  kills: number,
  headshots = 0,
  won = false,
  shotsFired = 0,
  shotsHit = 0
): { updated: ProgressionData; xpGained: number } {
  const xpGained = Math.max(120, Math.round(score * 0.14 + kills * 22 + wave * 80));
  const coinsEarned = Math.max(25, Math.round(score * 0.02 + kills * 5 + wave * 14));
  const nextXp = prog.xp + xpGained;
  const nextLevel = levelFromXp(nextXp);
  const entry: LeaderboardEntry = {
    mode,
    difficulty,
    score: Math.round(score),
    wave,
    kills,
    date: new Date().toISOString().slice(0, 10),
  };

  // Keep top 10 per (mode, difficulty)
  const bucketKey = `${mode}:${difficulty}`;
  const groups = new Map<string, LeaderboardEntry[]>();
  for (const e of [...prog.leaderboard, entry]) {
    const k = `${e.mode}:${e.difficulty}`;
    const arr = groups.get(k) || [];
    arr.push(e);
    groups.set(k, arr);
  }
  const nextBoard: LeaderboardEntry[] = [];
  for (const [k, arr] of groups.entries()) {
    arr.sort((a, b) => b.score - a.score);
    nextBoard.push(...arr.slice(0, k === bucketKey ? 10 : 10));
  }

  const prevStats = prog.stats || DEFAULT_STATS;
  const nextStats: PlayerStats = {
    matches: prevStats.matches + 1,
    wins: prevStats.wins + (won ? 1 : 0),
    kills: prevStats.kills + kills,
    deaths: prevStats.deaths + (won ? 0 : 1),
    topTen: prevStats.topTen + (won || wave >= 4 ? 1 : 0),
    headshots: prevStats.headshots + headshots,
    shotsFired: prevStats.shotsFired + shotsFired,
    shotsHit: prevStats.shotsHit + shotsHit,
    bestScore: Math.max(prevStats.bestScore, Math.round(score)),
  };

  const nextMissions = (prog.missions || buildDailyMissions()).map((m) => {
    if (m.id === 'm_deploy') return { ...m, progress: Math.min(m.target, m.progress + 1) };
    if (m.id === 'm_elims') return { ...m, progress: Math.min(m.target, m.progress + kills) };
    if (m.id === 'm_headshots') return { ...m, progress: Math.min(m.target, m.progress + headshots) };
    return m;
  });

  const updated: ProgressionData = {
    ...prog,
    xp: nextXp,
    level: nextLevel,
    coins: (prog.coins || 0) + coinsEarned,
    stats: nextStats,
    missions: nextMissions,
    endlessBestWave: mode === 'endless' ? Math.max(prog.endlessBestWave, wave) : prog.endlessBestWave,
    endlessBestScore: mode === 'endless' ? Math.max(prog.endlessBestScore, Math.round(score)) : prog.endlessBestScore,
    leaderboard: nextBoard,
  };
  saveProgression(updated);
  return { updated, xpGained };
}

export function loadTouchLayout(): TouchButtonLayout[] {
  try {
    const raw = localStorage.getItem(KEYS.touchLayout);
    if (!raw) return DEFAULT_TOUCH_LAYOUT.map((b) => ({ ...b }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_TOUCH_LAYOUT.map((b) => ({ ...b }));
    }
    return DEFAULT_TOUCH_LAYOUT.map((def) => {
      const found = parsed.find((x: TouchButtonLayout) => x.id === def.id);
      return found ? { ...def, ...found } : { ...def };
    });
  } catch {
    return DEFAULT_TOUCH_LAYOUT.map((b) => ({ ...b }));
  }
}

export function saveTouchLayout(layout: TouchButtonLayout[]): void {
  try {
    localStorage.setItem(KEYS.touchLayout, JSON.stringify(layout));
  } catch {
    // ignore
  }
}
