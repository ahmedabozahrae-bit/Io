import type { FpDebugStateSnapshot } from '../combat/fpArmsController';
import type { HangarDebugSnapshot } from '../world/hangarShowcase';

export type GameMode = 'assault' | 'endless' | 'online';
export type LobbyQueueMode = 'solo' | 'duo' | 'squad';
export type MapId = 'iron_bastion' | 'redline_oasis' | 'blackout_docks';
export type LobbyTabId = 'lobby' | 'inventory' | 'shop' | 'missions' | 'profile';
export type MatchmakingPhase = 'idle' | 'searching' | 'loading';
export type TeamId = 'blue' | 'red';
export type Difficulty = 'recruit' | 'veteran' | 'elite';
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type LightingState = 'afternoon' | 'dusk' | 'night' | 'storm';
export type Language = 'en' | 'ar';
export type WeaponId = 'vx9' | 'breaker12' | 'skylance' | 'sparrow' | 'longbow';
export type WeaponFinishId =
  | 'standard'
  | 'slate'
  | 'arctic'
  | 'dune_viper'
  | 'cyan_ops'
  | 'crimson'
  | 'neon_phantom'
  | 'obsidian_chrome'
  | 'solar_gold'
  | 'frost_core'
  | 'inferno_magma'
  | 'void_eclipse'
  | 'plasma_vortex'
  | 'royal_onyx'
  | 'nova_hyper'
  | 'celestial_prism'
  | 'bio_reactor'
  | 'crimson_overlord'
  | 'quantum_obsidian'
  | 'phoenix_ember'
  | 'omega_prism'
  | 'astral_nova'
  | 'void_monarch'
  | 'solar_titan';
export type GloveStyleId = 'charcoal' | 'desert' | 'ranger' | 'signal';
export type ScreenId =
  | 'loading'
  | 'title'
  | 'mode'
  | 'online_lobby'
  | 'shop'
  | 'armoury'
  | 'controls'
  | 'settings'
  | 'touch_editor'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'results';

export interface BRMapDef {
  id: MapId;
  nameEn: string;
  nameAr: string;
  regionEn: string;
  regionAr: string;
  sizeLabel: string;
  playersLabel: string;
  descEn: string;
  descAr: string;
  lighting: LightingState;
  weather: 'clear' | 'drizzle' | 'storm';
}

export const BR_MAPS: Record<MapId, BRMapDef> = {
  iron_bastion: {
    id: 'iron_bastion',
    nameEn: 'IRON BASTION',
    nameAr: 'الحصن الحديدي',
    regionEn: 'Airfield & Sandstone Hangars',
    regionAr: 'المطار العسكري والحظائر الرملية',
    sizeLabel: '4×4 KM',
    playersLabel: '100 SIM',
    descEn: 'Central military airfield, reinforced hangar bays, and open runway sightlines.',
    descAr: 'قاعدة جوية مركزية مع حظائر محصنة ومدرج مفتوح للاشتباك.',
    lighting: 'afternoon',
    weather: 'clear',
  },
  redline_oasis: {
    id: 'redline_oasis',
    nameEn: 'REDLINE OASIS',
    nameAr: 'واحة خط النار',
    regionEn: 'Arid Canyon & Helipad Compound',
    regionAr: 'وادي الصحراء ومجمع المروحيات',
    sizeLabel: '6×6 KM',
    playersLabel: '100 SIM',
    descEn: 'High-heat desert compound framed by canyon ridges, palm groves, and bunker walls.',
    descAr: 'مجمع صحراوي محاط بتلال صخرية وواحة نخيل وتحصينات دفاعية.',
    lighting: 'dusk',
    weather: 'clear',
  },
  blackout_docks: {
    id: 'blackout_docks',
    nameEn: 'BLACKOUT DOCKS',
    nameAr: 'أرصفة التعتيم',
    regionEn: 'Storm Cargo Port & Cranes',
    regionAr: 'ميناء الشحن العاصف والرافعات',
    sizeLabel: '4×4 KM',
    playersLabel: '64 SIM',
    descEn: 'Wet coastal container yard under floodlights, sea mist, and gantry crane corridors.',
    descAr: 'ساحة حاويات ساحلية تحت الأضواء الكاشفة وضباب البحر والعواصف.',
    lighting: 'storm',
    weather: 'storm',
  },
};

export interface MockFriendDef {
  id: string;
  callsign: string;
  level: number;
  operator: OperatorId;
  weapon: WeaponId;
  skin: WeaponFinishId;
  roleEn: string;
  roleAr: string;
}

export const MOCK_FRIENDS: MockFriendDef[] = [
  {
    id: 'mock_kestrel',
    callsign: 'KESTREL-04',
    level: 14,
    operator: 'shadow',
    weapon: 'longbow',
    skin: 'cyan_ops',
    roleEn: 'Recon Sniper',
    roleAr: 'قناص استطلاع',
  },
  {
    id: 'mock_tarik',
    callsign: 'TARIK_EG',
    level: 19,
    operator: 'ironwall',
    weapon: 'breaker12',
    skin: 'slate',
    roleEn: 'Breacher',
    roleAr: 'مقتحم مدرع',
  },
  {
    id: 'mock_nadia',
    callsign: 'VALKYRIE_9',
    level: 22,
    operator: 'valkyrie',
    weapon: 'vx9',
    skin: 'crimson',
    roleEn: 'Assault Lead',
    roleAr: 'قائدة هجوم',
  },
  {
    id: 'mock_rashid',
    callsign: 'RASHID-X',
    level: 11,
    operator: 'striker',
    weapon: 'sparrow',
    skin: 'dune_viper',
    roleEn: 'Flanker',
    roleAr: 'هجوم جانبي',
  },
  {
    id: 'mock_sara',
    callsign: 'NOVA_77',
    level: 26,
    operator: 'aegis',
    weapon: 'vx9',
    skin: 'solar_gold',
    roleEn: 'Support Tech',
    roleAr: 'دعم تكتيكي',
  },
];

export interface SquadSlotMember {
  id: string;
  callsign: string;
  level: number;
  operator: OperatorId;
  weapon: WeaponId;
  skin: WeaponFinishId;
  ready: boolean;
  isMock: true;
}

export interface DailyMissionState {
  id: string;
  titleEn: string;
  titleAr: string;
  progress: number;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface PlayerStats {
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  topTen: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  bestScore: number;
}

export type SkinTier = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type OperatorId =
  | 'vex'
  | 'shadow'
  | 'ironwall'
  | 'striker'
  | 'aegis'
  | 'apex0'
  | 'valkyrie'
  | 'titan'
  | 'omega'
  | 'seraph'
  | 'wraith_x'
  | 'chronos'
  | 'archon'
  | 'nemesis'
  | 'eternity'
  | 'valour_prime'
  | 'obsidian_god'
  | 'solaris_zero';

export interface OperatorDef {
  id: OperatorId;
  name: string;
  titleEn: string;
  titleAr: string;
  powerEn: string;
  powerAr: string;
  price: number;
  tier: SkinTier;
  suitColor: number;
  armourColor: number;
  visorColor: number;
  accentColor: number;
  emissive?: number;
  sleeve: number;
  glove: number;
  knuckle: number;
  helmetStyle:
    | 'tactical'
    | 'recon'
    | 'heavy'
    | 'visor'
    | 'wing'
    | 'apex'
    | 'crown'
    | 'juggernaut'
    | 'halo'
    | 'wings_halo'
    | 'reaper'
    | 'sovereign'
    | 'astralis'
    | 'phoenix'
    | 'celestial'
    | 'crown_prime'
    | 'void_crown'
    | 'solaris_halo';
  // Real combat passives
  bonusHp: number;
  bonusArmour: number;
  regenDelayDelta: number; // negative = faster
  dmgMult: number;
  fireRateMult: number;
  reloadMult: number;
  critMult: number;
  speedMult: number;
  bonusGrenades: number;
  blastMult: number;
}

export interface WeaponSkinDef {
  id: WeaponFinishId;
  name: string;
  tier: SkinTier;
  price: number;
  primary: number;
  secondary: number;
  accent: number;
  emissive?: number;
  emissiveIntensity?: number;
  metalness: number;
  roughness: number;
  // Real power bonuses
  dmgMult: number;
  fireRateMult: number;
  reloadMult: number;
  critMult: number;
  magMult: number;
  statEn: string;
  statAr: string;
}

export const TIER_META: Record<SkinTier, { labelEn: string; labelAr: string; color: string }> = {
  common: { labelEn: 'COMMON', labelAr: 'عادي', color: '#93a3b5' },
  rare: { labelEn: 'RARE', labelAr: 'نادر', color: '#22d3ee' },
  epic: { labelEn: 'EPIC', labelAr: 'ملحمي', color: '#c084fc' },
  legendary: { labelEn: 'LEGENDARY', labelAr: 'أسطوري', color: '#e52d3c' },
  mythic: { labelEn: 'MYTHIC', labelAr: 'خرافي', color: '#ffbe0b' },
};

export const OPERATORS: Record<OperatorId, OperatorDef> = {
  vex: {
    id: 'vex',
    name: 'VEX',
    titleEn: 'Airbase Defender',
    titleAr: 'حارس القاعدة',
    powerEn: '+5% Move Speed',
    powerAr: '+5% سرعة حركة',
    price: 0,
    tier: 'common',
    suitColor: 0x243046,
    armourColor: 0x4d563c,
    visorColor: 0x22d3ee,
    accentColor: 0xf4b400,
    sleeve: 0x243046,
    glove: 0x1c2026,
    knuckle: 0x262b31,
    helmetStyle: 'tactical',
    bonusHp: 0, bonusArmour: 0, regenDelayDelta: 0,
    dmgMult: 1, fireRateMult: 1, reloadMult: 1, critMult: 1,
    speedMult: 1.05, bonusGrenades: 0, blastMult: 1,
  },
  shadow: {
    id: 'shadow',
    name: 'SHADOW',
    titleEn: 'Recon Ghost',
    titleAr: 'شبح الاستطلاع',
    powerEn: '+18% Speed · +18% Crit',
    powerAr: '+18% سرعة · +18% إصابة حرجة',
    price: 800,
    tier: 'rare',
    suitColor: 0x1c222a,
    armourColor: 0x12161c,
    visorColor: 0x38bdf8,
    accentColor: 0x38bdf8,
    emissive: 0x0ea5e9,
    sleeve: 0x202730,
    glove: 0x11151a,
    knuckle: 0x38bdf8,
    helmetStyle: 'recon',
    bonusHp: 0, bonusArmour: 0, regenDelayDelta: 0,
    dmgMult: 1, fireRateMult: 1.04, reloadMult: 1.05, critMult: 1.18,
    speedMult: 1.18, bonusGrenades: 0, blastMult: 1,
  },
  ironwall: {
    id: 'ironwall',
    name: 'IRONWALL',
    titleEn: 'Heavy Breacher',
    titleAr: 'مدرّع الاقتحام',
    powerEn: '+35 Armour · Fast Shield',
    powerAr: '+35 درع · شحن درع أسرع',
    price: 1200,
    tier: 'rare',
    suitColor: 0x434d59,
    armourColor: 0x28313b,
    visorColor: 0x2dd4bf,
    accentColor: 0x2dd4bf,
    sleeve: 0x434d59,
    glove: 0x1e242b,
    knuckle: 0x64748b,
    helmetStyle: 'heavy',
    bonusHp: 10, bonusArmour: 35, regenDelayDelta: -1.0,
    dmgMult: 1.02, fireRateMult: 1, reloadMult: 1, critMult: 1,
    speedMult: 0.98, bonusGrenades: 0, blastMult: 1,
  },
  striker: {
    id: 'striker',
    name: 'STRIKER',
    titleEn: 'Assault Lead',
    titleAr: 'قائد الهجوم',
    powerEn: '+14% DMG · +20% Reload',
    powerAr: '+14% ضرر · +20% سرعة تعمير',
    price: 1600,
    tier: 'epic',
    suitColor: 0x2b2d34,
    armourColor: 0x1b1d22,
    visorColor: 0xe52d3c,
    accentColor: 0xe52d3c,
    emissive: 0xe52d3c,
    sleeve: 0x2f3138,
    glove: 0x15171c,
    knuckle: 0xe52d3c,
    helmetStyle: 'visor',
    bonusHp: 0, bonusArmour: 15, regenDelayDelta: 0,
    dmgMult: 1.14, fireRateMult: 1.08, reloadMult: 1.2, critMult: 1.05,
    speedMult: 1.06, bonusGrenades: 0, blastMult: 1,
  },
  aegis: {
    id: 'aegis',
    name: 'AEGIS',
    titleEn: 'Ordnance Chief',
    titleAr: 'خبير المتفجرات',
    powerEn: '+25 HP · +2 Frag · +15% Blast',
    powerAr: '+25 صحة · +2 قنبلة · +15% انفجار',
    price: 2200,
    tier: 'epic',
    suitColor: 0x8f9aa6,
    armourColor: 0x3b4450,
    visorColor: 0x22d3ee,
    accentColor: 0xeef4f8,
    emissive: 0x22d3ee,
    sleeve: 0x7b8794,
    glove: 0x262f3a,
    knuckle: 0x22d3ee,
    helmetStyle: 'wing',
    bonusHp: 25, bonusArmour: 20, regenDelayDelta: -0.4,
    dmgMult: 1.06, fireRateMult: 1, reloadMult: 1.1, critMult: 1,
    speedMult: 1.04, bonusGrenades: 2, blastMult: 1.15,
  },
  apex0: {
    id: 'apex0',
    name: 'APEX-0',
    titleEn: 'Legend Operative',
    titleAr: 'المقاتل الأسطوري',
    powerEn: '+18% DMG · +14% RoF · +25% Crit',
    powerAr: '+18% ضرر · +14% إطلاق · +25% حرج',
    price: 3500,
    tier: 'legendary',
    suitColor: 0x16191f,
    armourColor: 0x0e1116,
    visorColor: 0xe52d3c,
    accentColor: 0x22d3ee,
    emissive: 0xe52d3c,
    sleeve: 0x191d24,
    glove: 0x101318,
    knuckle: 0xe52d3c,
    helmetStyle: 'apex',
    bonusHp: 20, bonusArmour: 30, regenDelayDelta: -0.9,
    dmgMult: 1.18, fireRateMult: 1.14, reloadMult: 1.22, critMult: 1.25,
    speedMult: 1.12, bonusGrenades: 1, blastMult: 1.1,
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'VALKYRIE',
    titleEn: 'Aero Striker',
    titleAr: 'قائدة الغارة',
    powerEn: '+24% DMG · +22% Crit · +18% Speed',
    powerAr: '+24% ضرر · +22% حرج · +18% سرعة',
    price: 4200,
    tier: 'legendary',
    suitColor: 0xe2e8f0,
    armourColor: 0x1e2530,
    visorColor: 0xe52d3c,
    accentColor: 0xe52d3c,
    emissive: 0xe52d3c,
    sleeve: 0xd0d8e2,
    glove: 0x181d25,
    knuckle: 0xe52d3c,
    helmetStyle: 'crown',
    bonusHp: 30, bonusArmour: 35, regenDelayDelta: -1.1,
    dmgMult: 1.24, fireRateMult: 1.16, reloadMult: 1.24, critMult: 1.22,
    speedMult: 1.18, bonusGrenades: 1, blastMult: 1.12,
  },
  titan: {
    id: 'titan',
    name: 'TITAN-X',
    titleEn: 'Siege Juggernaut',
    titleAr: 'المدرع الخارق',
    powerEn: '+60 HP · +80 ARM · +26% DMG · +3 Frag',
    powerAr: '+60 صحة · +80 درع · +26% ضرر · +3 قنابل',
    price: 5800,
    tier: 'mythic',
    suitColor: 0x262930,
    armourColor: 0x15181e,
    visorColor: 0xffbe0b,
    accentColor: 0xffbe0b,
    emissive: 0xffbe0b,
    sleeve: 0x22252c,
    glove: 0x121419,
    knuckle: 0xffbe0b,
    helmetStyle: 'juggernaut',
    bonusHp: 60, bonusArmour: 80, regenDelayDelta: -1.6,
    dmgMult: 1.26, fireRateMult: 1.14, reloadMult: 1.2, critMult: 1.2,
    speedMult: 1.06, bonusGrenades: 3, blastMult: 1.3,
  },
  omega: {
    id: 'omega',
    name: 'OMEGA',
    titleEn: 'Eclipse Sovereign',
    titleAr: 'سيد الكسوف',
    powerEn: '+38% DMG · +25% RoF · +40% Crit · +45 HP',
    powerAr: '+38% ضرر · +25% إطلاق · +40% حرج · +45 صحة',
    price: 7500,
    tier: 'mythic',
    suitColor: 0x171128,
    armourColor: 0x0b0816,
    visorColor: 0xffbe0b,
    accentColor: 0xc084fc,
    emissive: 0xc084fc,
    sleeve: 0x171128,
    glove: 0x0c0916,
    knuckle: 0xffbe0b,
    helmetStyle: 'halo',
    bonusHp: 45, bonusArmour: 60, regenDelayDelta: -1.5,
    dmgMult: 1.38, fireRateMult: 1.25, reloadMult: 1.35, critMult: 1.4,
    speedMult: 1.2, bonusGrenades: 2, blastMult: 1.28,
  },
  seraph: {
    id: 'seraph',
    name: 'SERAPH',
    titleEn: 'Solar Ascendant',
    titleAr: 'الملاك الشمسي',
    powerEn: '+44% DMG · +30% RoF · +70 HP · +90 ARM',
    powerAr: '+44% ضرر · +30% إطلاق · +70 صحة · +90 درع',
    price: 8800,
    tier: 'mythic',
    suitColor: 0xf1f5f9,
    armourColor: 0x334155,
    visorColor: 0xffbe0b,
    accentColor: 0xffd166,
    emissive: 0xffbe0b,
    sleeve: 0xe2e8f0,
    glove: 0x1e293b,
    knuckle: 0xffd166,
    helmetStyle: 'wings_halo',
    bonusHp: 70, bonusArmour: 90, regenDelayDelta: -1.9,
    dmgMult: 1.44, fireRateMult: 1.3, reloadMult: 1.4, critMult: 1.42,
    speedMult: 1.24, bonusGrenades: 3, blastMult: 1.32,
  },
  wraith_x: {
    id: 'wraith_x',
    name: 'WRAITH-X',
    titleEn: 'Crimson Phantom',
    titleAr: 'الشبح القرمزي',
    powerEn: '+50% DMG · +55% Crit · +28% Speed',
    powerAr: '+50% ضرر · +55% حرج · +28% سرعة',
    price: 9500,
    tier: 'mythic',
    suitColor: 0x0b0c10,
    armourColor: 0x151014,
    visorColor: 0xe52d3c,
    accentColor: 0xe52d3c,
    emissive: 0xff2a44,
    sleeve: 0x0f1015,
    glove: 0x08080b,
    knuckle: 0xff2a44,
    helmetStyle: 'reaper',
    bonusHp: 55, bonusArmour: 75, regenDelayDelta: -1.8,
    dmgMult: 1.5, fireRateMult: 1.32, reloadMult: 1.42, critMult: 1.55,
    speedMult: 1.28, bonusGrenades: 3, blastMult: 1.35,
  },
  chronos: {
    id: 'chronos',
    name: 'CHRONOS',
    titleEn: 'Apex Sovereign',
    titleAr: 'سيّد الزمن',
    powerEn: '+58% DMG · +38% RoF · +100 HP · +110 ARM',
    powerAr: '+58% ضرر · +38% إطلاق · +100 صحة · +110 درع',
    price: 11000,
    tier: 'mythic',
    suitColor: 0x162238,
    armourColor: 0x0b1220,
    visorColor: 0x00f5d4,
    accentColor: 0x38bdf8,
    emissive: 0x00f5d4,
    sleeve: 0x182640,
    glove: 0x0a101d,
    knuckle: 0x00f5d4,
    helmetStyle: 'sovereign',
    bonusHp: 100, bonusArmour: 110, regenDelayDelta: -2.2,
    dmgMult: 1.58, fireRateMult: 1.38, reloadMult: 1.48, critMult: 1.6,
    speedMult: 1.3, bonusGrenades: 4, blastMult: 1.42,
  },
  archon: {
    id: 'archon',
    name: 'ARCHON',
    titleEn: 'Void Vanguard',
    titleAr: 'طليعة الفراغ',
    powerEn: '+64% DMG · +42% RoF · +115 HP · +130 ARM',
    powerAr: '+64% ضرر · +42% إطلاق · +115 صحة · +130 درع',
    price: 13500,
    tier: 'mythic',
    suitColor: 0x101830,
    armourColor: 0x090f20,
    visorColor: 0x38bdf8,
    accentColor: 0xffbe0b,
    emissive: 0x38bdf8,
    sleeve: 0x132042,
    glove: 0x091024,
    knuckle: 0xffbe0b,
    helmetStyle: 'astralis',
    bonusHp: 115, bonusArmour: 130, regenDelayDelta: -2.4,
    dmgMult: 1.64, fireRateMult: 1.42, reloadMult: 1.52, critMult: 1.66,
    speedMult: 1.32, bonusGrenades: 5, blastMult: 1.48,
  },
  nemesis: {
    id: 'nemesis',
    name: 'NEMESIS',
    titleEn: 'Inferno Executioner',
    titleAr: 'جلّاد الجحيم',
    powerEn: '+72% DMG · +45% RoF · +68% Crit · +125 HP',
    powerAr: '+72% ضرر · +45% إطلاق · +68% حرج · +125 صحة',
    price: 15200,
    tier: 'mythic',
    suitColor: 0x200d0b,
    armourColor: 0x140706,
    visorColor: 0xff6d00,
    accentColor: 0xff2a44,
    emissive: 0xff5400,
    sleeve: 0x260f0c,
    glove: 0x110605,
    knuckle: 0xff6d00,
    helmetStyle: 'phoenix',
    bonusHp: 125, bonusArmour: 135, regenDelayDelta: -2.5,
    dmgMult: 1.72, fireRateMult: 1.45, reloadMult: 1.55, critMult: 1.68,
    speedMult: 1.33, bonusGrenades: 5, blastMult: 1.55,
  },
  eternity: {
    id: 'eternity',
    name: 'ETERNITY',
    titleEn: 'Prime Immortal',
    titleAr: 'الخالد المطلق',
    powerEn: '+82% DMG · +52% RoF · +75% Crit · +140 HP · +150 ARM',
    powerAr: '+82% ضرر · +52% إطلاق · +75% حرج · +140 صحة · +150 درع',
    price: 17500,
    tier: 'mythic',
    suitColor: 0xf4f8fc,
    armourColor: 0x1e293b,
    visorColor: 0x00f5d4,
    accentColor: 0xffd166,
    emissive: 0x00f5d4,
    sleeve: 0xe6eef8,
    glove: 0x141d2e,
    knuckle: 0xffd166,
    helmetStyle: 'celestial',
    bonusHp: 140, bonusArmour: 150, regenDelayDelta: -2.6,
    dmgMult: 1.82, fireRateMult: 1.52, reloadMult: 1.62, critMult: 1.75,
    speedMult: 1.36, bonusGrenades: 6, blastMult: 1.62,
  },
  valour_prime: {
    id: 'valour_prime',
    name: 'VALOUR-X',
    titleEn: 'Crimson Warlord',
    titleAr: 'سيد الحرب القرمزي',
    powerEn: '+95% DMG · +60% RoF · +85% Crit · +160 HP · +175 ARM',
    powerAr: '+95% ضرر · +60% إطلاق · +85% حرج · +160 صحة · +175 درع',
    price: 20500,
    tier: 'mythic',
    suitColor: 0x1c0b12,
    armourColor: 0x12060a,
    visorColor: 0xff2a44,
    accentColor: 0xffbe0b,
    emissive: 0xff2a44,
    sleeve: 0x260d15,
    glove: 0x12070b,
    knuckle: 0xffbe0b,
    helmetStyle: 'crown_prime',
    bonusHp: 160, bonusArmour: 175, regenDelayDelta: -2.75,
    dmgMult: 1.95, fireRateMult: 1.6, reloadMult: 1.7, critMult: 1.85,
    speedMult: 1.38, bonusGrenades: 6, blastMult: 1.7,
  },
  obsidian_god: {
    id: 'obsidian_god',
    name: 'VOID KING',
    titleEn: 'Rift Sovereign',
    titleAr: 'ملك الفراغ',
    powerEn: '+108% DMG · +66% RoF · +95% Crit · +180 HP · +200 ARM',
    powerAr: '+108% ضرر · +66% إطلاق · +95% حرج · +180 صحة · +200 درع',
    price: 23500,
    tier: 'mythic',
    suitColor: 0x0b0b18,
    armourColor: 0x070612,
    visorColor: 0xc084fc,
    accentColor: 0x00f5d4,
    emissive: 0xc084fc,
    sleeve: 0x101024,
    glove: 0x090814,
    knuckle: 0x00f5d4,
    helmetStyle: 'void_crown',
    bonusHp: 180, bonusArmour: 200, regenDelayDelta: -2.9,
    dmgMult: 2.08, fireRateMult: 1.66, reloadMult: 1.78, critMult: 1.95,
    speedMult: 1.4, bonusGrenades: 7, blastMult: 1.78,
  },
  solaris_zero: {
    id: 'solaris_zero',
    name: 'SOLARIS-0',
    titleEn: 'God of Ashfall',
    titleAr: 'أسطورة آشفول',
    powerEn: '+125% DMG · +75% RoF · +110% Crit · +210 HP · +230 ARM',
    powerAr: '+125% ضرر · +75% إطلاق · +110% حرج · +210 صحة · +230 درع',
    price: 27500,
    tier: 'mythic',
    suitColor: 0xf8fafc,
    armourColor: 0x1e293b,
    visorColor: 0xffd166,
    accentColor: 0xff5400,
    emissive: 0xffd166,
    sleeve: 0xeef2f6,
    glove: 0x111827,
    knuckle: 0xffd166,
    helmetStyle: 'solaris_halo',
    bonusHp: 210, bonusArmour: 230, regenDelayDelta: -3.05,
    dmgMult: 2.25, fireRateMult: 1.75, reloadMult: 1.88, critMult: 2.1,
    speedMult: 1.44, bonusGrenades: 8, blastMult: 1.9,
  },
};

export interface RemotePlayerState {
  id: string;
  name: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weapon: string;
  operator?: string;
  skin?: string;
  hp: number;
  armour: number;
  alive: boolean;
  kills: number;
  deaths: number;
  crouching: boolean;
  sliding: boolean;
  ready: boolean;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'ended';
  scores: { blue: number; red: number };
  scoreLimit: number;
  matchTimeLeft: number;
  winner: TeamId | 'draw' | null;
  maxPerTeam: number;
  minPerTeam: number;
  players: RemotePlayerState[];
}

export interface KillFeedEvent {
  id: number;
  killerName: string;
  killerTeam: TeamId;
  victimName: string;
  victimTeam: TeamId;
  isCrit: boolean;
}

export type EnemyType =
  | 'trooper'
  | 'rusher'
  | 'gunner'
  | 'pinwheel'
  | 'bulwark'
  | 'lobber'
  | 'gnat'
  | 'vulture'
  | 'javelin'
  | 'mule'
  | 'skybreaker';

export type SalvageType = 'health' | 'armour' | 'ammo';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  unlockLevel: number;
  magSize: number;
  reserveStart: number;
  reserveMax: number;
  rpm: number;
  damage: number;
  pellets: number;
  critMultiplier: number;
  reloadTime: number; // seconds (per shell for shotgun)
  shellByShell?: boolean;
  automatic: boolean;
  spreadHip: number; // radians
  spreadAds: number;
  spreadMoveAdd: number;
  bloomPerShot: number;
  bloomMax: number;
  recoilPitch: number;
  recoilYaw: number;
  rangeFull: number;
  rangeZero: number;
  falloffMinMult: number;
  adsFov: number;
  isLauncher?: boolean;
  drawTime: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  vx9: {
    id: 'vx9',
    name: 'VX-9 CARBINE',
    role: 'Assault Rifle',
    unlockLevel: 1,
    magSize: 30,
    reserveStart: 150,
    reserveMax: 240,
    rpm: 660,
    damage: 22,
    pellets: 1,
    critMultiplier: 2.0,
    reloadTime: 1.75,
    automatic: true,
    spreadHip: 0.018,
    spreadAds: 0.004,
    spreadMoveAdd: 0.012,
    bloomPerShot: 0.0045,
    bloomMax: 0.045,
    recoilPitch: 0.013,
    recoilYaw: 0.0045,
    rangeFull: 42,
    rangeZero: 95,
    falloffMinMult: 0.55,
    adsFov: 56,
    drawTime: 0.34,
  },
  breaker12: {
    id: 'breaker12',
    name: 'BREAKER-12',
    role: 'Pump Shotgun',
    unlockLevel: 1,
    magSize: 7,
    reserveStart: 35,
    reserveMax: 56,
    rpm: 78,
    damage: 11,
    pellets: 9,
    critMultiplier: 1.65,
    reloadTime: 0.52,
    shellByShell: true,
    automatic: false,
    spreadHip: 0.068,
    spreadAds: 0.042,
    spreadMoveAdd: 0.014,
    bloomPerShot: 0.012,
    bloomMax: 0.036,
    recoilPitch: 0.046,
    recoilYaw: 0.014,
    rangeFull: 12,
    rangeZero: 28,
    falloffMinMult: 0.25,
    adsFov: 62,
    drawTime: 0.38,
  },
  sparrow: {
    id: 'sparrow',
    name: 'SPARROW SMG',
    role: 'Bullpup SMG',
    unlockLevel: 3,
    magSize: 40,
    reserveStart: 200,
    reserveMax: 320,
    rpm: 900,
    damage: 15,
    pellets: 1,
    critMultiplier: 1.85,
    reloadTime: 1.5,
    automatic: true,
    spreadHip: 0.016,
    spreadAds: 0.006,
    spreadMoveAdd: 0.004,
    bloomPerShot: 0.0035,
    bloomMax: 0.038,
    recoilPitch: 0.009,
    recoilYaw: 0.006,
    rangeFull: 24,
    rangeZero: 62,
    falloffMinMult: 0.45,
    adsFov: 58,
    drawTime: 0.28,
  },
  longbow: {
    id: 'longbow',
    name: 'LONGBOW DMR',
    role: 'Marksman Rifle',
    unlockLevel: 6,
    magSize: 12,
    reserveStart: 60,
    reserveMax: 96,
    rpm: 210,
    damage: 70,
    pellets: 1,
    critMultiplier: 2.5,
    reloadTime: 2.05,
    automatic: false,
    spreadHip: 0.026,
    spreadAds: 0.0012,
    spreadMoveAdd: 0.018,
    bloomPerShot: 0.01,
    bloomMax: 0.032,
    recoilPitch: 0.034,
    recoilYaw: 0.006,
    rangeFull: 75,
    rangeZero: 150,
    falloffMinMult: 0.78,
    adsFov: 36,
    drawTime: 0.42,
  },
  skylance: {
    id: 'skylance',
    name: 'SKYLANCE',
    role: 'Anti-Air Launcher',
    unlockLevel: 1,
    magSize: 1,
    reserveStart: 6,
    reserveMax: 10,
    rpm: 36,
    damage: 260,
    pellets: 1,
    critMultiplier: 1.5,
    reloadTime: 2.1,
    automatic: false,
    spreadHip: 0.006,
    spreadAds: 0.002,
    spreadMoveAdd: 0.002,
    bloomPerShot: 0,
    bloomMax: 0,
    recoilPitch: 0.055,
    recoilYaw: 0.008,
    rangeFull: 150,
    rangeZero: 220,
    falloffMinMult: 1,
    adsFov: 48,
    isLauncher: true,
    drawTime: 0.5,
  },
};

export const WEAPON_FINISHES: Record<WeaponFinishId, WeaponSkinDef> = {
  standard: {
    id: 'standard', name: 'Service Steel', tier: 'common', price: 0,
    primary: 0x3b3733, secondary: 0x22201e, accent: 0x625c54,
    metalness: 0.78, roughness: 0.36,
    dmgMult: 1, fireRateMult: 1, reloadMult: 1, critMult: 1, magMult: 1,
    statEn: 'Standard Issue', statAr: 'قياس أساسي',
  },
  slate: {
    id: 'slate', name: 'Storm Slate', tier: 'common', price: 300,
    primary: 0x424d5c, secondary: 0x1a1f26, accent: 0x8da0b5,
    metalness: 0.48, roughness: 0.44,
    dmgMult: 1.03, fireRateMult: 1, reloadMult: 1.06, critMult: 1, magMult: 1,
    statEn: '+3% DMG · +6% Reload', statAr: '+3% ضرر · +6% تعمير',
  },
  arctic: {
    id: 'arctic', name: 'High Steel', tier: 'rare', price: 650,
    primary: 0xb7c2cc, secondary: 0x27303a, accent: 0x475569,
    metalness: 0.72, roughness: 0.28,
    dmgMult: 1.07, fireRateMult: 1.03, reloadMult: 1, critMult: 1.08, magMult: 1,
    statEn: '+7% DMG · +8% Crit', statAr: '+7% ضرر · +8% حرج',
  },
  dune_viper: {
    id: 'dune_viper', name: 'Dune Viper', tier: 'rare', price: 750,
    primary: 0x6b7056, secondary: 0x242820, accent: 0x22c55e,
    metalness: 0.45, roughness: 0.42,
    dmgMult: 1.06, fireRateMult: 1.08, reloadMult: 1.08, critMult: 1, magMult: 1,
    statEn: '+6% DMG · +8% RoF', statAr: '+6% ضرر · +8% سرعة إطلاق',
  },
  cyan_ops: {
    id: 'cyan_ops', name: 'Kestrel Cyan', tier: 'epic', price: 1400,
    primary: 0x22303c, secondary: 0x151a20, accent: 0x22d3ee,
    emissive: 0x06b6d4, emissiveIntensity: 0.85,
    metalness: 0.65, roughness: 0.26,
    dmgMult: 1.12, fireRateMult: 1.05, reloadMult: 1.08, critMult: 1.08, magMult: 1.12,
    statEn: '+12% DMG · +12% Mag', statAr: '+12% ضرر · +12% مخزن',
  },
  crimson: {
    id: 'crimson', name: 'Signal Red', tier: 'epic', price: 1600,
    primary: 0x2a2d33, secondary: 0x16181c, accent: 0xe52d3c,
    emissive: 0xe52d3c, emissiveIntensity: 0.9,
    metalness: 0.68, roughness: 0.24,
    dmgMult: 1.15, fireRateMult: 1.1, reloadMult: 1.06, critMult: 1.1, magMult: 1,
    statEn: '+15% DMG · +10% RoF', statAr: '+15% ضرر · +10% سرعة إطلاق',
  },
  neon_phantom: {
    id: 'neon_phantom', name: 'Cyber Ghost', tier: 'legendary', price: 2800,
    primary: 0x151a24, secondary: 0x0c1016, accent: 0xc084fc,
    emissive: 0xc084fc, emissiveIntensity: 1.35,
    metalness: 0.82, roughness: 0.18,
    dmgMult: 1.22, fireRateMult: 1.16, reloadMult: 1.15, critMult: 1.2, magMult: 1.15,
    statEn: '+22% DMG · +16% RoF · +20% Crit', statAr: '+22% ضرر · +16% إطلاق · +20% حرج',
  },
  obsidian_chrome: {
    id: 'obsidian_chrome', name: 'Apex Chrome', tier: 'legendary', price: 3200,
    primary: 0xdbe5f0, secondary: 0x11151b, accent: 0xe52d3c,
    emissive: 0x22d3ee, emissiveIntensity: 1.25,
    metalness: 0.94, roughness: 0.14,
    dmgMult: 1.25, fireRateMult: 1.14, reloadMult: 1.22, critMult: 1.18, magMult: 1.25,
    statEn: '+25% DMG · +22% Reload · +25% Mag', statAr: '+25% ضرر · +22% تعمير · +25% مخزن',
  },
  solar_gold: {
    id: 'solar_gold', name: 'Solar Sovereign', tier: 'legendary', price: 3600,
    primary: 0xf4c430, secondary: 0x1b1610, accent: 0xff9f1c,
    emissive: 0xffbe0b, emissiveIntensity: 1.4,
    metalness: 0.96, roughness: 0.16,
    dmgMult: 1.28, fireRateMult: 1.18, reloadMult: 1.2, critMult: 1.24, magMult: 1.2,
    statEn: '+28% DMG · +18% RoF · +24% Crit · +20% Mag', statAr: '+28% ضرر · +18% إطلاق · +24% حرج · +20% مخزن',
  },
  frost_core: {
    id: 'frost_core', name: 'Glacier Zero', tier: 'mythic', price: 4800,
    primary: 0x8be9fd, secondary: 0x0d1b2a, accent: 0x38bdf8,
    emissive: 0x38bdf8, emissiveIntensity: 1.6,
    metalness: 0.88, roughness: 0.12,
    dmgMult: 1.34, fireRateMult: 1.22, reloadMult: 1.3, critMult: 1.26, magMult: 1.25,
    statEn: '+34% DMG · +22% RoF · +30% Reload · +25% Mag', statAr: '+34% ضرر · +22% إطلاق · +30% تعمير · +25% مخزن',
  },
  inferno_magma: {
    id: 'inferno_magma', name: 'Magma Core', tier: 'mythic', price: 5400,
    primary: 0x261412, secondary: 0x0f0a0a, accent: 0xff5400,
    emissive: 0xff6d00, emissiveIntensity: 1.75,
    metalness: 0.84, roughness: 0.18,
    dmgMult: 1.38, fireRateMult: 1.24, reloadMult: 1.26, critMult: 1.28, magMult: 1.25,
    statEn: '+38% DMG · +24% RoF · +28% Crit · +25% Mag', statAr: '+38% ضرر · +24% إطلاق · +28% حرج · +25% مخزن',
  },
  void_eclipse: {
    id: 'void_eclipse', name: 'Eclipse Prime', tier: 'mythic', price: 6200,
    primary: 0x161224, secondary: 0x090710, accent: 0xffbe0b,
    emissive: 0xffbe0b, emissiveIntensity: 1.85,
    metalness: 0.94, roughness: 0.1,
    dmgMult: 1.45, fireRateMult: 1.28, reloadMult: 1.35, critMult: 1.35, magMult: 1.35,
    statEn: '+45% DMG · +28% RoF · +35% Reload · +35% Crit · +35% Mag', statAr: '+45% ضرر · +28% إطلاق · +35% تعمير · +35% حرج · +35% مخزن',
  },
  plasma_vortex: {
    id: 'plasma_vortex', name: 'Plasma Vortex', tier: 'mythic', price: 6800,
    primary: 0x0a2e36, secondary: 0x061318, accent: 0x00f5d4,
    emissive: 0x00f5d4, emissiveIntensity: 1.9,
    metalness: 0.9, roughness: 0.1,
    dmgMult: 1.48, fireRateMult: 1.3, reloadMult: 1.35, critMult: 1.36, magMult: 1.35,
    statEn: '+48% DMG · +30% RoF · +35% Reload · +36% Crit · +35% Mag', statAr: '+48% ضرر · +30% إطلاق · +35% تعمير · +36% حرج · +35% مخزن',
  },
  royal_onyx: {
    id: 'royal_onyx', name: 'Royal Onyx', tier: 'mythic', price: 7400,
    primary: 0x0e0e12, secondary: 0x070709, accent: 0xffbe0b,
    emissive: 0xe52d3c, emissiveIntensity: 1.7,
    metalness: 0.96, roughness: 0.08,
    dmgMult: 1.52, fireRateMult: 1.32, reloadMult: 1.38, critMult: 1.4, magMult: 1.4,
    statEn: '+52% DMG · +32% RoF · +38% Reload · +40% Crit · +40% Mag', statAr: '+52% ضرر · +32% إطلاق · +38% تعمير · +40% حرج · +40% مخزن',
  },
  nova_hyper: {
    id: 'nova_hyper', name: 'Hypernova', tier: 'mythic', price: 8400,
    primary: 0xf4f0ff, secondary: 0x160a28, accent: 0xff3b9a,
    emissive: 0x38bdf8, emissiveIntensity: 2.0,
    metalness: 0.95, roughness: 0.06,
    dmgMult: 1.6, fireRateMult: 1.36, reloadMult: 1.42, critMult: 1.45, magMult: 1.45,
    statEn: '+60% DMG · +36% RoF · +42% Reload · +45% Crit · +45% Mag', statAr: '+60% ضرر · +36% إطلاق · +42% تعمير · +45% حرج · +45% مخزن',
  },
  celestial_prism: {
    id: 'celestial_prism', name: 'Celestial Prism', tier: 'mythic', price: 9200,
    primary: 0xe6f0ff, secondary: 0x121024, accent: 0x22d3ee,
    emissive: 0xc084fc, emissiveIntensity: 2.05,
    metalness: 0.98, roughness: 0.05,
    dmgMult: 1.65, fireRateMult: 1.38, reloadMult: 1.45, critMult: 1.5, magMult: 1.5,
    statEn: '+65% DMG · +38% RoF · +45% Reload · +50% Crit · +50% Mag', statAr: '+65% ضرر · +38% إطلاق · +45% تعمير · +50% حرج · +50% مخزن',
  },
  bio_reactor: {
    id: 'bio_reactor', name: 'Bio Reactor', tier: 'mythic', price: 9800,
    primary: 0x12261e, secondary: 0x070d0a, accent: 0x39ff14,
    emissive: 0x39ff14, emissiveIntensity: 2.1,
    metalness: 0.92, roughness: 0.09,
    dmgMult: 1.7, fireRateMult: 1.42, reloadMult: 1.46, critMult: 1.52, magMult: 1.55,
    statEn: '+70% DMG · +42% RoF · +46% Reload · +52% Crit · +55% Mag', statAr: '+70% ضرر · +42% إطلاق · +46% تعمير · +52% حرج · +55% مخزن',
  },
  crimson_overlord: {
    id: 'crimson_overlord', name: 'Crimson Overlord', tier: 'mythic', price: 11200,
    primary: 0x1b0b0e, secondary: 0x090507, accent: 0xffbe0b,
    emissive: 0xe52d3c, emissiveIntensity: 2.2,
    metalness: 0.97, roughness: 0.06,
    dmgMult: 1.8, fireRateMult: 1.46, reloadMult: 1.5, critMult: 1.62, magMult: 1.6,
    statEn: '+80% DMG · +46% RoF · +50% Reload · +62% Crit · +60% Mag', statAr: '+80% ضرر · +46% إطلاق · +50% تعمير · +62% حرج · +60% مخزن',
  },
  quantum_obsidian: {
    id: 'quantum_obsidian', name: 'Quantum Obsidian', tier: 'mythic', price: 13000,
    primary: 0x090b16, secondary: 0x04050b, accent: 0x38bdf8,
    emissive: 0x6366f1, emissiveIntensity: 2.3,
    metalness: 0.98, roughness: 0.05,
    dmgMult: 1.88, fireRateMult: 1.5, reloadMult: 1.55, critMult: 1.68, magMult: 1.65,
    statEn: '+88% DMG · +50% RoF · +55% Reload · +68% Crit · +65% Mag', statAr: '+88% ضرر · +50% إطلاق · +55% تعمير · +68% حرج · +65% مخزن',
  },
  phoenix_ember: {
    id: 'phoenix_ember', name: 'Phoenix Ember', tier: 'mythic', price: 14800,
    primary: 0x261108, secondary: 0x100603, accent: 0xffbe0b,
    emissive: 0xff5400, emissiveIntensity: 2.4,
    metalness: 0.96, roughness: 0.07,
    dmgMult: 1.96, fireRateMult: 1.54, reloadMult: 1.58, critMult: 1.72, magMult: 1.7,
    statEn: '+96% DMG · +54% RoF · +58% Reload · +72% Crit · +70% Mag', statAr: '+96% ضرر · +54% إطلاق · +58% تعمير · +72% حرج · +70% مخزن',
  },
  omega_prism: {
    id: 'omega_prism', name: 'Omega Prism', tier: 'mythic', price: 17200,
    primary: 0xf4f8ff, secondary: 0x101322, accent: 0xff3b9a,
    emissive: 0x00f5d4, emissiveIntensity: 2.5,
    metalness: 0.99, roughness: 0.04,
    dmgMult: 2.1, fireRateMult: 1.6, reloadMult: 1.65, critMult: 1.82, magMult: 1.8,
    statEn: '+110% DMG · +60% RoF · +65% Reload · +82% Crit · +80% Mag', statAr: '+110% ضرر · +60% إطلاق · +65% تعمير · +82% حرج · +80% مخزن',
  },
  astral_nova: {
    id: 'astral_nova', name: 'Astral Nova', tier: 'mythic', price: 19800,
    primary: 0x0b1636, secondary: 0x050918, accent: 0x38bdf8,
    emissive: 0x38bdf8, emissiveIntensity: 2.6,
    metalness: 0.99, roughness: 0.04,
    dmgMult: 2.28, fireRateMult: 1.68, reloadMult: 1.72, critMult: 1.92, magMult: 1.9,
    statEn: '+128% DMG · +68% RoF · +72% Reload · +92% Crit · +90% Mag', statAr: '+128% ضرر · +68% إطلاق · +72% تعمير · +92% حرج · +90% مخزن',
  },
  void_monarch: {
    id: 'void_monarch', name: 'Void Monarch', tier: 'mythic', price: 22800,
    primary: 0x160a24, secondary: 0x090410, accent: 0xc084fc,
    emissive: 0xff3b9a, emissiveIntensity: 2.7,
    metalness: 0.99, roughness: 0.04,
    dmgMult: 2.45, fireRateMult: 1.76, reloadMult: 1.8, critMult: 2.05, magMult: 2.0,
    statEn: '+145% DMG · +76% RoF · +80% Reload · +105% Crit · +100% Mag', statAr: '+145% ضرر · +76% إطلاق · +80% تعمير · +105% حرج · +100% مخزن',
  },
  solar_titan: {
    id: 'solar_titan', name: 'Solar Titan', tier: 'mythic', price: 26500,
    primary: 0xffd166, secondary: 0x1c0d04, accent: 0xff5400,
    emissive: 0xffbe0b, emissiveIntensity: 2.85,
    metalness: 1.0, roughness: 0.03,
    dmgMult: 2.65, fireRateMult: 1.85, reloadMult: 1.9, critMult: 2.2, magMult: 2.15,
    statEn: '+165% DMG · +85% RoF · +90% Reload · +120% Crit · +115% Mag', statAr: '+165% ضرر · +85% إطلاق · +90% تعمير · +120% حرج · +115% مخزن',
  },
};

export const GLOVE_STYLES: Record<
  GloveStyleId,
  { name: string; sleeve: number; glove: number; knuckle: number; unlockLevel: number }
> = {
  charcoal: { name: 'Charcoal', sleeve: 0x3b4048, glove: 0x1c2026, knuckle: 0x343c47, unlockLevel: 1 },
  desert: { name: 'Desert Khaki', sleeve: 0x84765e, glove: 0x2c2721, knuckle: 0x574c3b, unlockLevel: 2 },
  ranger: { name: 'Olive Drab', sleeve: 0x444e3c, glove: 0x1e221b, knuckle: 0x3a4332, unlockLevel: 4 },
  signal: { name: 'Apex Trim', sleeve: 0x272f38, glove: 0x14181e, knuckle: 0xe52d3c, unlockLevel: 6 },
};

export interface HeatTier {
  id: string;
  label: string;
  multiplier: number;
  threshold: number;
  color: string;
}

export const HEAT_TIERS: HeatTier[] = [
  { id: 'cold', label: 'COLD', multiplier: 1.0, threshold: 0, color: '#93a3b5' },
  { id: 'warm', label: 'WARM', multiplier: 1.5, threshold: 100, color: '#eef4f8' },
  { id: 'hot', label: 'HOT', multiplier: 2.0, threshold: 230, color: '#22d3ee' },
  { id: 'blazing', label: 'BLAZING', multiplier: 3.0, threshold: 400, color: '#38bdf8' },
  { id: 'inferno', label: 'INFERNO', multiplier: 4.0, threshold: 620, color: '#f43f5e' },
  { id: 'gundown', label: 'GUN DOWN', multiplier: 5.0, threshold: 880, color: '#e52d3c' },
];

export interface UpgradeDef {
  id: string;
  name: string;
  summary: string;
  category: 'weapon' | 'mobility' | 'defense' | 'ordnance' | 'heat';
  statDelta: string;
}

export const UPGRADE_POOL: UpgradeDef[] = [
  { id: 'hot_rounds', name: 'Hot-Load Rounds', summary: 'Higher bullet velocity and punch.', category: 'weapon', statDelta: '+15% Damage' },
  { id: 'extended_mags', name: 'Extended Mags', summary: 'Expanded magazine wells across all arms.', category: 'weapon', statDelta: '+25% Mag Size' },
  { id: 'fast_hands', name: 'Slick Reload', summary: 'Sharper magazine and shell swaps.', category: 'weapon', statDelta: '+25% Reload Speed' },
  { id: 'razor_optic', name: 'Precision Optic', summary: 'Tighter spreads and heavier weak-point hits.', category: 'weapon', statDelta: '+25% Crit Damage' },
  { id: 'rapid_bolt', name: 'Tuned Bolt', summary: 'Higher cyclic rate for primary weapons.', category: 'weapon', statDelta: '+15% Fire Rate' },
  { id: 'ceramic_plates', name: 'Ceramic Plates', summary: 'Reinforced vest capacity.', category: 'defense', statDelta: '+35 Max Armour' },
  { id: 'fast_capacitor', name: 'Quick Shield', summary: 'Armour starts regenerating sooner.', category: 'defense', statDelta: '-1.2s Regen Delay' },
  { id: 'field_medkit', name: 'Trauma Patch', summary: 'Immediate medical restoration.', category: 'defense', statDelta: '+50 HP & +25 Max' },
  { id: 'servo_boots', name: 'Light Boots', summary: 'Faster movement and slide burst.', category: 'mobility', statDelta: '+14% Move Speed' },
  { id: 'deep_satchel', name: 'Heavy Satchel', summary: 'Carry more grenades and refill immediately.', category: 'ordnance', statDelta: '+2 Max Grenades' },
  { id: 'blast_radius', name: 'Shaped Charge', summary: 'Wider frag and launcher detonations.', category: 'ordnance', statDelta: '+35% Blast Radius' },
  { id: 'wide_magnet', name: 'Salvage Magnet', summary: 'Pull drops from much farther away.', category: 'defense', statDelta: '+5m Pickup Pull' },
  { id: 'heat_sink', name: 'Overdrive Core', summary: 'HEAT decays slower and FURY charges faster.', category: 'heat', statDelta: '+30% Fury Gain' },
  { id: 'air_killer', name: 'Flak Tips', summary: 'Extra damage to aircraft and machines.', category: 'weapon', statDelta: '+30% Anti-Armour' },
];

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  spawnCountMult: number;
  scoreMult: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  recruit: { id: 'recruit', label: 'RECRUIT', enemyHpMult: 0.78, enemyDmgMult: 0.65, spawnCountMult: 0.85, scoreMult: 0.85 },
  veteran: { id: 'veteran', label: 'VETERAN', enemyHpMult: 1.0, enemyDmgMult: 1.0, spawnCountMult: 1.0, scoreMult: 1.0 },
  elite: { id: 'elite', label: 'ELITE', enemyHpMult: 1.32, enemyDmgMult: 1.35, spawnCountMult: 1.2, scoreMult: 1.45 },
};

export interface TouchButtonLayout {
  id: 'fire' | 'ads' | 'jump' | 'slide' | 'crouch' | 'reload' | 'swap' | 'grenade' | 'fury';
  x: number; // % from left (or right when mirrored)
  y: number; // % from top
  size: number; // px base diameter
}

export interface SettingsData {
  playerName: string;
  touchSensitivity: number;
  mouseSensitivity: number;
  gamepadSensitivity: number;
  lookSmoothing: number; // 0 (instant) .. 0.85 (ultra silky)
  gyroEnabled: boolean;
  gyroSensitivity: number;
  gyroAdsOnly: boolean;
  adsSensitivityMult: number;
  invertY: boolean;
  fov: number;
  qualityTier: QualityTier;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  reduceCameraMotion: boolean;
  aimAssistStrength: number; // 0..1
  autoFireOnTarget: boolean;
  leftHandedTouch: boolean;
  colorBlindSafe: boolean;
  buttonOpacity: number; // 0.35..1
  buttonScale: number; // 0.8..1.35
  batterySaver: boolean; // 30 fps cap
  language: Language;
  muted: boolean;
}

export interface LeaderboardEntry {
  mode: GameMode;
  difficulty: Difficulty;
  score: number;
  wave: number;
  kills: number;
  date: string;
}

export interface ProgressionData {
  xp: number;
  level: number;
  coins: number;
  selectedOperator: OperatorId;
  ownedOperators: OperatorId[];
  ownedSkins: WeaponFinishId[];
  redeemedCodes: string[];
  selectedPrimary: WeaponId;
  selectedFinish: WeaponFinishId;
  selectedGlove: GloveStyleId;
  selectedQueueMode: LobbyQueueMode;
  selectedMap: MapId;
  squadSlots: SquadSlotMember[];
  stats: PlayerStats;
  missions: DailyMissionState[];
  missionsDate: string;
  endlessBestWave: number;
  endlessBestScore: number;
  onboardingDone: boolean;
  leaderboard: LeaderboardEntry[];
}

export interface BonusFeedItem {
  id: number;
  label: string;
  points: number;
  color: string;
}

export interface OffscreenThreat {
  id: number;
  angle: number; // radians relative to player forward (0 = front, PI = back, + = right)
  isAir: boolean;
  urgent: boolean;
}

export interface DamageArc {
  id: number;
  angle: number; // radians relative to player forward
  life: number;
}

export interface HudSnapshot {
  screen: ScreenId;
  mode: GameMode;
  difficulty: Difficulty;
  wave: number;
  maxWaves: number;
  waveLabel: string;
  enemiesRemaining: number;
  waveTimer: number;
  waveState: 'fighting' | 'intermission' | 'victory' | 'defeat';
  intermissionTimer: number;
  health: number;
  maxHealth: number;
  armour: number;
  maxArmour: number;
  armourRegenDelay: number;
  score: number;
  kills: number;
  headshots: number;
  accuracy: number;
  heatPoints: number;
  heatTier: HeatTier;
  heatProgress: number; // 0..1 within tier
  furyCharge: number; // 0..1
  furyActive: boolean;
  furyTimeLeft: number;
  bonusFeed: BonusFeedItem[];
  activeWeapon: WeaponId;
  activeWeaponName: string;
  ammoInMag: number;
  magSize: number;
  ammoReserve: number;
  reloading: boolean;
  reloadProgress: number;
  skylanceUnlocked: boolean;
  grenades: number;
  maxGrenades: number;
  isAds: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  isCrouching: boolean;
  slideCooldown: number;
  hitMarker: 'none' | 'normal' | 'crit' | 'kill';
  lockState: 'none' | 'locking' | 'locked';
  lockProgress: number;
  lockScreenX: number;
  lockScreenY: number;
  bossActive: boolean;
  bossName: string;
  bossPhase: number;
  bossHp: number;
  bossMaxHp: number;
  offscreenThreats: OffscreenThreat[];
  damageArcs: DamageArc[];
  activeUpgrades: string[];
  upgradeChoices: UpgradeDef[];
  onboardingStep: number; // -1 inactive
  onboardingText: string;
  pointerLocked: boolean;
  isTouchDevice: boolean;
  isPortrait: boolean;
  lowHealth: boolean;
  damageFlash: number;
  grenadeWarning: boolean;
  debugMode: boolean;
  fps: number;
  drawCalls: number;
  triangles: number;
  lightingState: LightingState;
  xpGained: number;
  newLevel: number;
  lastRunSaved: boolean;
  muted: boolean;
  progress: number;
  loadLabel: string;
  contextLost: boolean;
  // Online 4v4 & Shop state
  onlineConnected: boolean;
  onlineError: string;
  onlineRoom: RoomSnapshot | null;
  localPlayerId: string;
  localTeam: TeamId;
  killFeed: KillFeedEvent[];
  respawning: boolean;
  adsBlend: number;
  gyroActive: boolean;
  coins: number;
  selectedOperator: OperatorId;
  selectedSkin: WeaponFinishId;
  handTier: number;
  fpRigDebug: FpDebugStateSnapshot;
  // Battle Royale Lobby & Matchmaking state
  lobbyTab: LobbyTabId;
  queueMode: LobbyQueueMode;
  selectedMap: MapId;
  squadSlots: SquadSlotMember[];
  matchmakingPhase: MatchmakingPhase;
  matchmakingElapsed: number;
  deployProgress: number;
  deployTip: string;
  hangarStats: HangarDebugSnapshot;
}

export const STRINGS: Record<Language, Record<string, string>> = {
  en: {
    play: 'DEPLOY',
    resume: 'RESUME',
    restart: 'RESTART',
    mode: 'MODES',
    armoury: 'ARMOURY',
    controls: 'CONTROLS',
    settings: 'SETTINGS',
    touchLayout: 'TOUCH LAYOUT',
    back: 'BACK',
    pause: 'PAUSED',
    quitTitle: 'MAIN MENU',
    assault: 'ASSAULT',
    endless: 'ENDLESS',
    assaultDesc: '10 escalating waves ending with the SKYBREAKER.',
    endlessDesc: 'Scaling waves with a boss every 10th wave.',
    recruit: 'RECRUIT',
    veteran: 'VETERAN',
    elite: 'ELITE',
    rotateTitle: 'ROTATE YOUR DEVICE',
    rotateDesc: 'ASHFALL: ZERO plays in landscape orientation.',
    victory: 'AIRBASE SECURED',
    defeat: 'OPERATOR DOWN',
    pickUpgrade: 'FIELD UPGRADE',
    pickOne: 'Select 1 of 3 tactical modifications',
    wave: 'WAVE',
    left: 'LEFT',
    score: 'SCORE',
    kills: 'KILLS',
    heat: 'HEAT',
    fury: 'FURY',
    health: 'HP',
    armour: 'ARM',
    locked: 'LOCKED',
    equipped: 'EQUIPPED',
    equip: 'EQUIP',
    resetLayout: 'RESET DEFAULT',
    done: 'SAVE & CLOSE',
    clickToResume: 'Click canvas or tap to lock aim',
    bestRuns: 'LOCAL LEADERBOARD',
    noRuns: 'No completed runs recorded yet.',
    onboardMove: 'Move around the tarmac',
    onboardLook: 'Look around & aim',
    onboardFire: 'Fire at targets',
    onboardSlide: 'Sprint + Slide to reposition',
    onboardCrit: 'Aim for red visors & vents (CRIT)',
    onboardHeat: 'Chain varied kills to raise HEAT',
    unlockLv: 'LVL',
    webglLost: 'WebGL context lost — restoring renderer...',
    online: 'ONLINE 4v4',
    onlineDesc: 'Private rooms · 2 teams · 1 to 4 players per team.',
    createRoom: 'CREATE PRIVATE ROOM',
    joinRoom: 'JOIN ROOM',
    roomCode: 'ROOM CODE',
    callsign: 'CALLSIGN',
    blueTeam: 'BLUE · ASHFALL',
    redTeam: 'RED · VANGUARD',
    startMatch: 'START MATCH',
    leaveRoom: 'LEAVE ROOM',
    needPlayers: 'Need at least 1 player on each team',
    copyInvite: 'COPY INVITE',
    copied: 'COPIED!',
    gyro: 'GYRO',
    gyroEnable: 'Gyroscope Aim',
    gyroSens: 'Gyro Sensitivity',
    gyroAdsOnly: 'Gyro ADS Only',
    respawning: 'RESPAWNING...',
    shop: 'SHOP',
    operators: 'OPERATORS',
    weaponSkins: 'WEAPON SKINS',
    coins: 'COINS',
    buy: 'BUY',
    redeemTitle: 'REDEEM CODE',
    redeemPlaceholder: 'Enter code...',
    redeemBtn: 'REDEEM',
    redeemOk: 'All operators & weapon skins unlocked!',
    redeemInvalid: 'Invalid code',
    crouch: 'CROUCH',
    smoothing: 'Look Smoothing',
    notEnoughCoins: 'Not enough coins',
    training: 'TRAINING',
    sensitivity: 'SENSITIVITY',
    // Battle Royale Lobby additions
    lobby: 'LOBBY',
    inventory: 'INVENTORY',
    missions: 'MISSIONS',
    profile: 'PROFILE',
    startMatchmaking: 'START',
    cancelMatchmaking: 'CANCEL',
    matching: 'MATCHMAKING',
    deploying: 'DEPLOYING TO ZONE',
    solo: 'SOLO',
    duo: 'DUO',
    squad: 'SQUAD',
    selectMap: 'SELECT MAP',
    invite: 'INVITE',
    mockSquadNote: 'Local mock squad (offline preview)',
    mockCurrencyNote: 'Mock credits only — no real payments',
    claim: 'CLAIM',
    claimed: 'CLAIMED',
    graphics: 'GRAPHICS',
    audio: 'AUDIO',
    language: 'LANGUAGE',
    low: 'LOW',
    medium: 'MEDIUM',
    high: 'HIGH',
    matchesLabel: 'MATCHES',
    winsLabel: 'WINS',
    kdLabel: 'K/D RATIO',
    top10Label: 'TOP 10',
    headshotLabel: 'HEADSHOTS',
    bestScoreLabel: 'BEST SCORE',
  },
  ar: {
    play: 'انطلاق',
    resume: 'متابعة',
    restart: 'إعادة',
    mode: 'الأطوار',
    armoury: 'الترسانة',
    controls: 'التحكم',
    settings: 'الإعدادات',
    touchLayout: 'تخصيص اللمس',
    back: 'رجوع',
    pause: 'إيقاف مؤقت',
    quitTitle: 'القائمة الرئيسية',
    assault: 'هجوم',
    endless: 'بلا نهاية',
    assaultDesc: '١٠ موجات متصاعدة تنتهي بزعيم SKYBREAKER.',
    endlessDesc: 'موجات متزايدة مع زعيم كل ١٠ موجات.',
    recruit: 'مجند',
    veteran: 'مخضرم',
    elite: 'نخبة',
    rotateTitle: 'أدر جهازك أفقياً',
    rotateDesc: 'تُلعب لعبة ASHFALL: ZERO بالوضع الأفقي.',
    victory: 'تم تأمين القاعدة',
    defeat: 'سقوط المشغّل',
    pickUpgrade: 'ترقية ميدانية',
    pickOne: 'اختر تعديلاً واحداً من ثلاثة',
    wave: 'الموجة',
    left: 'متبقي',
    score: 'النقاط',
    kills: 'الإصابات',
    heat: 'الحماس',
    fury: 'الغضب',
    health: 'الصحة',
    armour: 'الدرع',
    locked: 'مقفل',
    equipped: 'مجهّز',
    equip: 'تجهيز',
    resetLayout: 'إعادة الضبط',
    done: 'حفظ وإغلاق',
    clickToResume: 'انقر لتفعيل التصويب',
    bestRuns: 'أفضل النتائج المحلية',
    noRuns: 'لا توجد جولات مسجلة بعد.',
    onboardMove: 'تحرك في ساحة القاعدة',
    onboardLook: 'انظر حولك وصوّب',
    onboardFire: 'أطلق النار على الأهداف',
    onboardSlide: 'اركض وانزلق للمراوغة',
    onboardCrit: 'صوّب على الأقنعة الحمراء والمخارج',
    onboardHeat: 'نوّع القضاء لرفع مستوى HEAT',
    unlockLv: 'مستوى',
    webglLost: 'تم فقدان WebGL — جارٍ الاستعادة...',
    online: 'أونلاين 4×4',
    onlineDesc: 'غرف خاصة · فريقان · من ١ إلى ٤ لاعبين لكل فريق.',
    createRoom: 'إنشاء غرفة خاصة',
    joinRoom: 'انضمام لغرفة',
    roomCode: 'رمز الغرفة',
    callsign: 'الاسم',
    blueTeam: 'الأزرق · ASHFALL',
    redTeam: 'الأحمر · VANGUARD',
    startMatch: 'بدء المباراة',
    leaveRoom: 'مغادرة الغرفة',
    needPlayers: 'يلزم لاعب واحد على الأقل في كل فريق',
    copyInvite: 'نسخ الدعوة',
    copied: 'تم النسخ!',
    gyro: 'جيرو',
    gyroEnable: 'تصويب الجيروسكوب',
    gyroSens: 'حساسية الجيروسكوب',
    gyroAdsOnly: 'جيرو عند الزوم فقط',
    respawning: 'إعادة الانتشار...',
    shop: 'المتجر',
    operators: 'الشخصيات',
    weaponSkins: 'إسكنات الأسلحة',
    coins: 'رصيد',
    buy: 'شراء',
    redeemTitle: 'إدخال الكود',
    redeemPlaceholder: 'أدخل الكود هنا...',
    redeemBtn: 'تفعيل',
    redeemOk: 'تم فتح جميع الشخصيات وإسكنات الأسلحة!',
    redeemInvalid: 'كود غير صحيح',
    crouch: 'جلوس',
    smoothing: 'انسيابية التصويب',
    notEnoughCoins: 'الرصيد غير كافٍ',
    training: 'التدريب',
    sensitivity: 'الحساسية',
    // Battle Royale Lobby additions
    lobby: 'اللوبي',
    inventory: 'المخزون',
    missions: 'المهام اليومية',
    profile: 'الملف الشخصي',
    startMatchmaking: 'ابدأ',
    cancelMatchmaking: 'إلغاء',
    matching: 'جارٍ البحث عن مباراة',
    deploying: 'جارٍ التحميل والإنزال',
    solo: 'فردي',
    duo: 'ثنائي',
    squad: 'سكواد',
    selectMap: 'اختيار الخريطة',
    invite: 'دعوة',
    mockSquadNote: 'فريق تجريبي محلي (بدون سيرفر أونلاين)',
    mockCurrencyNote: 'عملة افتراضية تجريبية — لا يوجد دفع حقيقي',
    claim: 'استلام',
    claimed: 'تم الاستلام',
    graphics: 'الجرافيك',
    audio: 'الصوت',
    language: 'اللغة',
    low: 'منخفض',
    medium: 'متوسط',
    high: 'عالي',
    matchesLabel: 'المباريات',
    winsLabel: 'الانتصارات',
    kdLabel: 'معدل K/D',
    top10Label: 'أفضل 10',
    headshotLabel: 'إصابة الرأس',
    bestScoreLabel: 'أعلى نقاط',
  },
};
