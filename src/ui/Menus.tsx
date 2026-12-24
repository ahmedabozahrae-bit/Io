import React, { useEffect, useRef, useState } from 'react';
import lobbyMapThumb from '../assets/images/lobby_map_thumb_1798013796185.jpg';
import mapRedlineOasis from '../assets/images/map_redline_oasis_1798102215396.jpg';
import mapBlackoutDocks from '../assets/images/map_blackout_docks_1798102216756.jpg';
import { GameEngine } from '../core/engine';
import { DEFAULT_STATS, xpForLevel } from '../core/storage';
import type { CameraDebugView, RandomMicroAction } from '../world/hangarShowcase';
import type { WaitStanceId } from '../world/weaponSocketConfig';
import {
  BR_MAPS,
  Difficulty,
  GameMode,
  GLOVE_STYLES,
  GloveStyleId,
  HudSnapshot,
  LobbyQueueMode,
  LobbyTabId,
  MapId,
  MOCK_FRIENDS,
  OperatorId,
  OPERATORS,
  SettingsData,
  SkinTier,
  STRINGS,
  TIER_META,
  TouchButtonLayout,
  WEAPON_FINISHES,
  WeaponFinishId,
  WeaponId,
  WEAPONS,
} from '../core/types';
import {
  Award,
  Check,
  ChevronLeft,
  Clock,
  Coins,
  Copy,
  Crosshair,
  Eye,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  User,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface MenusProps {
  engine: GameEngine;
  hud: HudSnapshot;
  settings: SettingsData;
  layout: TouchButtonLayout[];
}

const MAP_IMAGES: Record<MapId, string> = {
  iron_bastion: lobbyMapThumb,
  redline_oasis: mapRedlineOasis,
  blackout_docks: mapBlackoutDocks,
};

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Menus({ engine, hud, settings, layout }: MenusProps) {
  const t = STRINGS[settings.language];
  const isRtl = settings.language === 'ar';
  const [selMode, setSelMode] = useState<GameMode>('assault');
  const [selDiff, setSelDiff] = useState<Difficulty>('veteran');
  const [dragId, setDragId] = useState<TouchButtonLayout['id'] | null>(null);
  const [draftLayout, setDraftLayout] = useState<TouchButtonLayout[]>(layout);
  const [joinCode, setJoinCode] = useState<string>(() => engine.getPendingInviteCode());
  const [copied, setCopied] = useState(false);

  // Lobby sub-modals & tabs
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [invTab, setInvTab] = useState<'outfits' | 'weapons' | 'finishes' | 'gloves'>('outfits');
  const [shopTab, setShopTab] = useState<'operators' | 'skins' | 'weapons'>('operators');
  const [previewOp, setPreviewOp] = useState<OperatorId>(engine.progression.selectedOperator);
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(engine.progression.selectedPrimary);
  const [previewSkin, setPreviewSkin] = useState<WeaponFinishId>(engine.progression.selectedFinish);
  const [redeemInput, setRedeemInput] = useState('');
  const [shopMsg, setShopMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [settingsTab, setSettingsTab] = useState<'graphics' | 'audio' | 'controls' | 'language'>('graphics');
  const [rigDebugOpen, setRigDebugOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const dragRotateRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });
  const prevScreenRef = useRef<string>(hud.screen);
  const prevTabRef = useRef<LobbyTabId>(hud.lobbyTab);
  const pendingShopJumpRef = useRef<{ tab: 'operators' | 'skins'; op?: OperatorId; skin?: WeaponFinishId } | null>(null);

  // Sync 3D preview only while actively browsing Shop screen or Shop tab
  useEffect(() => {
    const prevScr = prevScreenRef.current;
    const prevTab = prevTabRef.current;
    prevScreenRef.current = hud.screen;
    prevTabRef.current = hud.lobbyTab;

    const nowInShop = hud.screen === 'shop' || (hud.screen === 'title' && hud.lobbyTab === 'shop');
    const wasInShop = prevScr === 'shop' || (prevScr === 'title' && prevTab === 'shop');

    if (nowInShop && !wasInShop) {
      const jump = pendingShopJumpRef.current;
      pendingShopJumpRef.current = null;
      if (jump) {
        setShopTab(jump.tab);
      }
      setPreviewOp(jump?.op ?? engine.progression.selectedOperator);
      setPreviewWeapon(engine.progression.selectedPrimary);
      setPreviewSkin(jump?.skin ?? engine.progression.selectedFinish);
      setShopMsg(null);
    } else if (wasInShop && !nowInShop) {
      engine.clearShowcasePreview();
    }
  }, [hud.screen, hud.lobbyTab, engine]);

  useEffect(() => {
    const inShop = hud.screen === 'shop' || (hud.screen === 'title' && hud.lobbyTab === 'shop');
    if (!inShop) return;
    const focus: 'operator' | 'skin' = shopTab === 'operators' ? 'operator' : 'skin';
    engine.setShowcasePreview(previewOp, previewWeapon, previewSkin, focus);
  }, [hud.screen, hud.lobbyTab, shopTab, previewOp, previewWeapon, previewSkin, engine]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRotateRef.current = { active: true, x: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRotateRef.current.active) return;
    const dx = e.clientX - dragRotateRef.current.x;
    dragRotateRef.current.x = e.clientX;
    engine.rotateShowcase(dx * 0.009);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRotateRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (hud.screen === 'playing') return null;

  const prog = engine.progression;

  if (hud.screen === 'loading') {
    return (
      <div className="fixed inset-0 z-40 bg-[#0b0f14] flex flex-col items-center justify-center p-6">
        <div className="font-display font-extrabold text-5xl sm:text-6xl tracking-[0.06em]">
          <span className="text-[#eef4f8]">ASHFALL</span>
          <span className="text-[#e52d3c]">: ZERO</span>
        </div>
        <div className="w-64 h-1.5 bg-white/15 mt-6 overflow-hidden">
          <div className="h-full bg-[#f59e0b]" style={{ width: `${Math.round(hud.progress * 100)}%` }} />
        </div>
        <div className="text-xs font-mono-tab text-[#93a3b5] mt-3">{hud.loadLabel}</div>
      </div>
    );
  }

  if (hud.contextLost) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0b0f14]/95 flex items-center justify-center p-6">
        <div className="gd-panel p-6 text-center max-w-sm">
          <div className="font-display font-bold text-xl text-[#e52d3c]">{t.webglLost}</div>
        </div>
      </div>
    );
  }

  // BATTLE ROYALE MAIN LOBBY (3D Military Hangar Centerpiece + All Interactive Panels)
  if (hud.screen === 'title') {
    const playerName = settings.playerName || 'OPERATOR';
    const curLevelBase = xpForLevel(prog.level);
    const nextLevelXp = xpForLevel(prog.level + 1);
    const levelSpan = Math.max(100, nextLevelXp - curLevelBase);
    const xpPct = Math.min(100, Math.max(4, Math.round(((prog.xp - curLevelBase) / levelSpan) * 100)));
    const activeOp = OPERATORS[prog.selectedOperator] || OPERATORS.vex;
    const activeMap = BR_MAPS[hud.selectedMap] || BR_MAPS.iron_bastion;
    const queueMode = hud.queueMode || 'squad';
    const maxSquadMates = queueMode === 'solo' ? 0 : queueMode === 'duo' ? 1 : 3;
    const visibleSquad = (hud.squadSlots || []).slice(0, maxSquadMates);
    const unclaimedMissions = (prog.missions || []).filter((m) => !m.claimed && m.progress >= m.target).length;
    const tiers: SkinTier[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const allWeaponIds: WeaponId[] = ['vx9', 'breaker12', 'sparrow', 'longbow', 'skylance'];

    const navTabs: { id: LobbyTabId; label: string; icon: React.ReactNode; badge?: number }[] = [
      { id: 'lobby', label: t.lobby, icon: <Target size={14} /> },
      { id: 'inventory', label: t.inventory, icon: <Package size={14} /> },
      { id: 'shop', label: t.shop, icon: <ShoppingBag size={14} /> },
      { id: 'missions', label: t.missions, icon: <Award size={14} />, badge: unclaimedMissions },
      { id: 'profile', label: t.profile, icon: <User size={14} /> },
    ];

    const handleRedeem = () => {
      const res = engine.redeemCode(redeemInput);
      setShopMsg({ ok: res.ok, text: res.message });
      if (res.ok) setRedeemInput('');
    };

    const handleShopBuyOrEquipOp = (id: OperatorId) => {
      const res = engine.buyOrEquipOperator(id);
      if (!res.ok && res.reason) setShopMsg({ ok: false, text: res.reason });
      else {
        setPreviewOp(id);
        setShopMsg({ ok: true, text: isRtl ? `تم تجهيز ${OPERATORS[id].name}` : `${OPERATORS[id].name} equipped` });
      }
    };

    const handleShopBuyOrEquipSkin = (id: WeaponFinishId) => {
      const res = engine.buyOrEquipSkin(id);
      if (!res.ok && res.reason) setShopMsg({ ok: false, text: res.reason });
      else {
        setPreviewSkin(id);
        setShopMsg({ ok: true, text: isRtl ? `تم تجهيز ${WEAPON_FINISHES[id].name}` : `${WEAPON_FINISHES[id].name} equipped` });
      }
    };

    // Matchmaking Loading Transition Screen
    if (hud.matchmakingPhase === 'loading') {
      const pct = Math.round(hud.deployProgress * 100);
      return (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-[#0b0f14] flex flex-col justify-between p-6 sm:p-10 select-none overflow-hidden"
        >
          <img
            src={MAP_IMAGES[activeMap.id]}
            alt={isRtl ? activeMap.nameAr : activeMap.nameEn}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,15,20,0.85) 0%, rgba(11,15,20,0.28) 45%, rgba(11,15,20,0.95) 100%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <div className="text-xs font-mono-tab text-[#f59e0b] font-bold tracking-wider">
                {t[queueMode]} · {activeMap.sizeLabel} · {visibleSquad.length + 1}/4
              </div>
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#eef4f8] mt-1">
                {isRtl ? activeMap.nameAr : activeMap.nameEn}
              </h1>
              <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1">
                {isRtl ? activeMap.regionAr : activeMap.regionEn}
              </p>
            </div>
            <div className="text-end font-mono-tab">
              <div className="text-xs text-[#93a3b5]">{t.deploying}</div>
              <div className="text-2xl font-extrabold text-[#eef4f8]">{pct}%</div>
            </div>
          </div>

          <div className="relative z-10 space-y-3 max-w-3xl">
            <p className="text-xs sm:text-sm text-[#e2e8f0] bg-[#0b0f14]/80 border border-white/15 px-3.5 py-2.5 inline-block">
              {hud.deployTip}
            </p>
            <div className="w-full h-2 bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#f59e0b] transition-all duration-100"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      );
    }

    const selShopOp = OPERATORS[previewOp] || OPERATORS.vex;
    const selShopOpOwned = prog.ownedOperators.includes(previewOp);
    const selShopOpEquipped = prog.selectedOperator === previewOp;
    const selShopSkin = WEAPON_FINISHES[previewSkin] || WEAPON_FINISHES.standard;
    const selShopSkinOwned = prog.ownedSkins.includes(previewSkin);
    const selShopSkinEquipped = prog.selectedFinish === previewSkin;
    const selShopWep = WEAPONS[previewWeapon] || WEAPONS.vx9;
    const selShopWepUnlocked = prog.level >= selShopWep.unlockLevel;
    const selShopWepEquipped = prog.selectedPrimary === previewWeapon;
    const stats = prog.stats || DEFAULT_STATS;
    const kdRatio = stats.deaths > 0 ? (stats.kills / stats.deaths).toFixed(2) : stats.kills.toFixed(2);
    const hsRate = stats.kills > 0 ? Math.round((stats.headshots / stats.kills) * 100) : 0;

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="fixed inset-0 z-30 bg-transparent overflow-hidden select-none flex flex-col justify-between pointer-events-none"
      >
        {/* Drag-to-rotate 3D Hangar Stage Layer */}
        <div
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className="absolute inset-0 z-10 pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Subtle Top/Bottom Cinematic Scrims keeping center 3D character razor clear */}
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,14,19,0.82) 0%, rgba(10,14,19,0) 18%, rgba(10,14,19,0) 76%, rgba(10,14,19,0.88) 100%)',
          }}
        />

        {/* TOP BAR — Brand/Profile, Navigation Tabs, Mock Currency & Settings */}
        <header className="relative z-20 pointer-events-auto bg-[#0c1117]/82 border-b border-white/10 px-3 sm:px-6 py-2 flex items-center justify-between gap-2">
          {/* Player Identity & Level */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => engine.setLobbyTab('profile')}
              className="flex items-center gap-2.5 text-start cursor-pointer group"
            >
              <div className="w-9 h-9 bg-[#1b232e] border border-[#f59e0b]/60 flex items-center justify-center font-display font-extrabold text-base text-[#f59e0b] shrink-0 group-hover:border-[#f59e0b] transition">
                {playerName.slice(0, 1).toUpperCase()}
              </div>
              <div className="hidden sm:flex flex-col min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#eef4f8] truncate max-w-[120px]">{playerName}</span>
                  <span className="text-[10px] font-mono-tab font-bold text-[#f59e0b]">LV.{prog.level}</span>
                </div>
                <div className="w-24 h-1 bg-white/15 mt-1 overflow-hidden">
                  <div className="h-full bg-[#f59e0b]" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </button>
          </div>

          {/* Primary Single-Row Navigation Tabs */}
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
            {navTabs.map((tab) => {
              const active = hud.lobbyTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => engine.setLobbyTab(tab.id)}
                  className={`relative px-2.5 sm:px-3.5 py-1.5 flex items-center gap-1.5 text-xs sm:text-sm font-display font-bold tracking-wider transition cursor-pointer whitespace-nowrap border-b-2 ${
                    active
                      ? 'text-[#eef4f8] border-[#f59e0b] bg-white/[0.06]'
                      : 'text-[#93a3b5] border-transparent hover:text-[#eef4f8] hover:bg-white/[0.03]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge && tab.badge > 0 ? (
                    <span className="w-4 h-4 bg-[#f59e0b] text-[#0b0f14] text-[10px] font-mono-tab font-extrabold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Currency, Quick EN/AR Toggle, Audio & Settings */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => engine.setLobbyTab('shop')}
              dir="ltr"
              className="h-8 px-2.5 bg-[#151c25] hover:bg-[#1d2633] border border-white/15 flex items-center gap-1.5 text-xs font-mono-tab font-bold text-[#eef4f8] cursor-pointer transition"
              title={t.mockCurrencyNote}
            >
              <Coins size={13} className="text-[#f59e0b]" />
              <span>{prog.coins.toLocaleString()}</span>
            </button>

            <button
              type="button"
              onClick={() => engine.updateSettings({ language: isRtl ? 'en' : 'ar' })}
              className="h-8 px-2 bg-[#151c25] hover:bg-[#1d2633] border border-white/15 text-[11px] font-mono-tab font-bold text-[#eef4f8] flex items-center gap-1 cursor-pointer transition"
              aria-label={t.language}
            >
              <Globe size={12} className="text-[#22d3ee]" />
              <span>{isRtl ? 'EN' : 'AR'}</span>
            </button>

            <button
              type="button"
              onClick={() => engine.updateSettings({ muted: !settings.muted })}
              className="h-8 w-8 bg-[#151c25] hover:bg-[#1d2633] border border-white/15 text-[#eef4f8] hidden sm:flex items-center justify-center cursor-pointer transition"
              aria-label={t.audio}
            >
              {settings.muted ? <VolumeX size={14} className="text-[#e52d3c]" /> : <Volume2 size={14} />}
            </button>

            <button
              type="button"
              onClick={() => setRigDebugOpen((v) => !v)}
              className={`h-8 px-2 border text-[11px] font-mono-tab font-bold flex items-center gap-1 cursor-pointer transition ${
                rigDebugOpen
                  ? 'bg-[#22d3ee]/20 border-[#22d3ee] text-[#22d3ee]'
                  : 'bg-[#151c25] hover:bg-[#1d2633] border-white/15 text-[#cbd5e1]'
              }`}
              title="Rig, Stance & Weapon Socket Inspector"
            >
              <SlidersHorizontal size={12} />
              <span className="hidden md:inline">RIG</span>
            </button>

            <button
              type="button"
              onClick={() => engine.setScreen('settings')}
              className="h-8 w-8 bg-[#151c25] hover:bg-[#1d2633] border border-white/15 text-[#eef4f8] flex items-center justify-center cursor-pointer transition"
              aria-label={t.settings}
            >
              <Settings size={14} />
            </button>
          </div>
        </header>

        {/* MAIN STAGE & ACTIVE LOBBY TAB CONTENT */}
        <main className="relative z-20 pointer-events-none flex-1 min-h-0 flex items-stretch justify-between px-3 sm:px-6 py-2.5 sm:py-4 gap-3">
          {/* TAB 1: LOBBY (Team 4-Slots Left, Clear Hangar Character Center, Mode/Map/START Right) */}
          {hud.lobbyTab === 'lobby' && (
            <>
              {/* LEFT: 4-Slot Team Panel with Invite Buttons */}
              <aside className="pointer-events-auto self-end w-[210px] sm:w-[248px] bg-[#0e141c]/88 border border-white/15 shadow-2xl p-2.5 sm:p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#eef4f8]">
                    <Users size={13} className="text-[#f59e0b]" />
                    <span>{isRtl ? 'الفريق' : 'SQUAD'}</span>
                  </div>
                  <span className="text-[10px] font-mono-tab text-[#93a3b5]">
                    {visibleSquad.length + 1} / {queueMode === 'solo' ? 1 : queueMode === 'duo' ? 2 : 4}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {/* Slot 1: Local Player */}
                  <div className="px-2 py-1.5 bg-[#16202b] border border-[#f59e0b]/45 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#eef4f8] truncate">{playerName}</div>
                      <div className="text-[10px] font-mono-tab text-[#93a3b5] truncate">
                        {activeOp.name} · {WEAPONS[prog.selectedPrimary].name}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono-tab font-bold text-[#4ade80] shrink-0">
                      {isRtl ? 'جاهز' : 'READY'}
                    </span>
                  </div>

                  {/* Slots 2, 3, 4: Invitable Mock Squad Slots */}
                  {[0, 1, 2].map((slotIdx) => {
                    const mate = visibleSquad[slotIdx];
                    const slotLocked = slotIdx >= maxSquadMates;
                    if (mate) {
                      const mateOp = OPERATORS[mate.operator] || OPERATORS.vex;
                      return (
                        <div
                          key={mate.id}
                          className="px-2 py-1.5 bg-[#121922] border border-white/15 flex items-center justify-between gap-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => engine.toggleSquadMemberReady(mate.id)}
                            className="min-w-0 flex-1 text-start cursor-pointer"
                            title={isRtl ? 'تبديل الجاهزية' : 'Toggle ready state'}
                          >
                            <div className="text-xs font-bold text-[#eef4f8] truncate">{mate.callsign}</div>
                            <div className="text-[10px] font-mono-tab text-[#93a3b5] truncate">
                              {mateOp.name} ·{' '}
                              <span className={mate.ready ? 'text-[#4ade80]' : 'text-[#f59e0b]'}>
                                {mate.ready ? (isRtl ? 'جاهز' : 'READY') : isRtl ? 'انتظار' : 'WAIT'}
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => engine.removeSquadMember(mate.id)}
                            className="p-1 text-white/50 hover:text-[#e52d3c] cursor-pointer shrink-0"
                            aria-label={isRtl ? 'إزالة' : 'Remove'}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={`empty-${slotIdx}`}
                        type="button"
                        onClick={() => setInviteModalOpen(true)}
                        className={`w-full px-2 py-1.5 border border-dashed flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition ${
                          slotLocked
                            ? 'border-white/10 bg-white/[0.02] text-white/40 hover:border-white/30 hover:text-white/75'
                            : 'border-white/25 bg-white/[0.04] hover:bg-white/[0.1] hover:border-[#f59e0b]/70 text-[#cbd5e1]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <UserPlus size={12} className="text-[#f59e0b]" />
                          <span>{t.invite}</span>
                        </span>
                        <span className="text-[10px] font-mono-tab text-white/45">
                          {isRtl ? `خانة ${slotIdx + 2}` : `SLOT ${slotIdx + 2}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[10px] text-[#93a3b5] leading-tight pt-0.5 flex items-center justify-between gap-1">
                  <span>{t.mockSquadNote}</span>
                  <button
                    type="button"
                    onClick={() => engine.setScreen('online_lobby')}
                    className="text-[#22d3ee] hover:underline font-mono-tab cursor-pointer shrink-0"
                  >
                    4v4
                  </button>
                </div>
              </aside>

              {/* CENTER: Drag Hint & Rotate Reset */}
              <div className="flex-1 min-w-0 flex flex-col items-center justify-end pb-1 pointer-events-none">
                <button
                  type="button"
                  onClick={() => engine.clearShowcasePreview()}
                  className="pointer-events-auto bg-[#0e141c]/70 hover:bg-[#18212d] border border-white/15 px-3 py-1 text-[10px] font-mono-tab text-white/70 flex items-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw size={11} />
                  <span>{isRtl ? 'اسحب لتدوير الشخصية' : 'DRAG TO ROTATE'}</span>
                </button>
              </div>

              {/* RIGHT: Mode Selector (Solo/Duo/Squad), Map Selector, Large START Button */}
              <aside className="pointer-events-auto self-end w-[210px] sm:w-[270px] space-y-2">
                {/* Quick Operator & Weapon Summary Card */}
                <button
                  type="button"
                  onClick={() => engine.setLobbyTab('inventory')}
                  className="w-full bg-[#0e141c]/88 hover:bg-[#151e29] border border-white/15 px-3 py-2 flex items-center justify-between gap-2 text-start cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-tab text-[#93a3b5]">{t.inventory}</div>
                    <div className="font-display font-bold text-sm text-[#eef4f8] truncate">
                      {activeOp.name} · {WEAPONS[prog.selectedPrimary].name}
                    </div>
                  </div>
                  <Package size={15} className="text-[#22d3ee] shrink-0" />
                </button>

                {/* Queue Mode Selector: SOLO / DUO / SQUAD */}
                <div className="bg-[#0e141c]/90 border border-white/15 p-1.5 grid grid-cols-3 gap-1">
                  {(['solo', 'duo', 'squad'] as LobbyQueueMode[]).map((qm) => {
                    const active = queueMode === qm;
                    return (
                      <button
                        key={qm}
                        type="button"
                        onClick={() => engine.setQueueMode(qm)}
                        className={`py-1.5 text-xs font-display font-extrabold tracking-wider cursor-pointer transition ${
                          active
                            ? 'bg-[#f59e0b] text-[#0b0f14]'
                            : 'bg-white/[0.04] text-[#cbd5e1] hover:bg-white/[0.1]'
                        }`}
                      >
                        {t[qm]}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Map Card -> opens Map Picker */}
                <button
                  type="button"
                  onClick={() => setMapModalOpen(true)}
                  className="group relative w-full h-[64px] sm:h-[74px] border border-white/20 hover:border-[#f59e0b]/80 overflow-hidden bg-[#111720] cursor-pointer text-start transition"
                >
                  <img
                    src={MAP_IMAGES[activeMap.id]}
                    alt={isRtl ? activeMap.nameAr : activeMap.nameEn}
                    className="w-full h-full object-cover opacity-75 group-hover:scale-[1.03] transition duration-300"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background: isRtl
                        ? 'linear-gradient(270deg, rgba(11,15,20,0.92) 0%, rgba(11,15,20,0.45) 65%, rgba(11,15,20,0.18) 100%)'
                        : 'linear-gradient(90deg, rgba(11,15,20,0.92) 0%, rgba(11,15,20,0.45) 65%, rgba(11,15,20,0.18) 100%)',
                    }}
                  />
                  <div className="absolute inset-0 px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono-tab text-[#f59e0b] flex items-center gap-1">
                        <MapPin size={10} />
                        <span>{activeMap.sizeLabel} · {activeMap.playersLabel}</span>
                      </div>
                      <div className="font-display font-extrabold text-base sm:text-lg text-[#eef4f8] leading-tight truncate">
                        {isRtl ? activeMap.nameAr : activeMap.nameEn}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono-tab text-white/80 bg-black/50 px-2 py-0.5 border border-white/15 shrink-0">
                      {isRtl ? 'تغيير' : 'MAP'}
                    </span>
                  </div>
                </button>

                {/* Primary START Button / Active Matchmaking Queue Box */}
                {hud.matchmakingPhase === 'searching' ? (
                  <div className="bg-[#0e141c]/95 border border-[#f59e0b] p-3 space-y-2 shadow-2xl">
                    <div className="flex items-center justify-between text-xs font-mono-tab">
                      <span className="text-[#f59e0b] font-bold flex items-center gap-1.5">
                        <Clock size={13} />
                        {t.matching}
                      </span>
                      <span className="text-[#eef4f8] font-extrabold text-sm">
                        {formatClock(hud.matchmakingElapsed)}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono-tab text-[#93a3b5] truncate">
                      {t[queueMode]} · {isRtl ? activeMap.nameAr : activeMap.nameEn} (SIM)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => engine.cancelMatchmaking()}
                        className="gd-btn gd-btn-primary py-2 text-xs"
                      >
                        {t.cancelMatchmaking}
                      </button>
                      <button
                        type="button"
                        onClick={() => engine.skipMatchmakingToDeploy()}
                        className="gd-btn gd-btn-cyan py-2 text-xs"
                      >
                        {isRtl ? 'دخول فوري' : 'ENTER NOW'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => engine.startMatchmaking()}
                    className="w-full h-[50px] sm:h-[58px] bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-[0.99] text-[#0b0f14] font-display font-extrabold text-2xl sm:text-3xl tracking-[0.12em] uppercase shadow-[0_10px_26px_rgba(245,158,11,0.32)] cursor-pointer flex items-center justify-center transition"
                  >
                    {t.startMatchmaking}
                  </button>
                )}
              </aside>
            </>
          )}

          {/* TAB 2: INVENTORY — Immediate Outfit, Weapon, Finish & Glove Live Character Swap */}
          {hud.lobbyTab === 'inventory' && (
            <>
              <div className="pointer-events-auto w-full max-w-[330px] sm:max-w-[400px] max-h-full bg-[#0e141c]/92 border border-white/15 shadow-2xl flex flex-col p-3.5 overflow-hidden">
                <div className="flex items-center justify-between gap-2 mb-2.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <Package size={17} className="text-[#22d3ee]" />
                    <h2 className="font-display font-extrabold text-xl text-[#eef4f8] tracking-wide">
                      {t.inventory}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.setLobbyTab('lobby')}
                    className="gd-btn gd-btn-secondary px-2.5 py-1 text-[11px]"
                  >
                    <ChevronLeft size={13} className={isRtl ? 'rotate-180' : ''} /> {t.back}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1 mb-2.5 shrink-0">
                  {([
                    { id: 'outfits', label: isRtl ? 'الأزياء' : 'OUTFITS' },
                    { id: 'weapons', label: isRtl ? 'الأسلحة' : 'WEAPONS' },
                    { id: 'finishes', label: isRtl ? 'الطلاء' : 'FINISHES' },
                    { id: 'gloves', label: isRtl ? 'القفازات' : 'GLOVES' },
                  ] as const).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setInvTab(sub.id)}
                      className={`py-1.5 px-1 text-[10px] font-display font-bold border cursor-pointer transition ${
                        invTab === sub.id
                          ? 'border-[#22d3ee] bg-[#22d3ee]/16 text-[#eef4f8]'
                          : 'border-white/15 bg-white/[0.03] text-[#93a3b5] hover:text-white'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto pe-1 space-y-2">
                  {invTab === 'outfits' && (
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(OPERATORS) as OperatorId[]).map((opId) => {
                        const op = OPERATORS[opId];
                        const owned = prog.ownedOperators.includes(opId);
                        const equipped = prog.selectedOperator === opId;
                        const tier = TIER_META[op.tier];
                        return (
                          <button
                            key={opId}
                            type="button"
                            onClick={() => {
                              if (owned) {
                                engine.equipOperator(opId);
                              } else {
                                pendingShopJumpRef.current = { tab: 'operators', op: opId };
                                engine.setLobbyTab('shop');
                              }
                            }}
                            className={`p-2.5 text-start border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                              equipped
                                ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                                : owned
                                  ? 'border-white/15 bg-white/[0.04] hover:border-white/40'
                                  : 'border-white/10 bg-white/[0.02] opacity-65 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[9px] font-mono-tab font-bold" style={{ color: tier.color }}>
                                {isRtl ? tier.labelAr : tier.labelEn}
                              </span>
                              {equipped && <Check size={12} className="text-[#f59e0b]" />}
                              {!owned && <Lock size={11} className="text-white/50" />}
                            </div>
                            <div className="font-display font-extrabold text-base text-[#eef4f8] leading-tight">
                              {op.name}
                            </div>
                            <div className="text-[10px] text-[#93a3b5] truncate">
                              {isRtl ? op.titleAr : op.titleEn}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {invTab === 'weapons' && (
                    <div className="space-y-2">
                      {allWeaponIds.map((wid) => {
                        const w = WEAPONS[wid];
                        const equipped = prog.selectedPrimary === wid;
                        return (
                          <button
                            key={wid}
                            type="button"
                            onClick={() => engine.equipWeapon(wid)}
                            className={`w-full p-2.5 text-start border transition cursor-pointer flex items-center justify-between gap-2 ${
                              equipped
                                ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                                : 'border-white/15 bg-white/[0.04] hover:border-white/40'
                            }`}
                          >
                            <div>
                              <div className="font-display font-extrabold text-base text-[#eef4f8]">{w.name}</div>
                              <div className="text-[10px] font-mono-tab text-[#93a3b5]">
                                {w.role} · {w.damage} DMG · {w.rpm} RPM
                              </div>
                            </div>
                            <span className="text-[10px] font-mono-tab font-bold text-[#f59e0b]">
                              {equipped ? t.equipped : t.equip}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {invTab === 'finishes' && (
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(WEAPON_FINISHES) as WeaponFinishId[]).map((fid) => {
                        const sk = WEAPON_FINISHES[fid];
                        const owned = prog.ownedSkins.includes(fid);
                        const equipped = prog.selectedFinish === fid;
                        return (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => {
                              if (owned) {
                                engine.equipFinish(fid);
                              } else {
                                pendingShopJumpRef.current = { tab: 'skins', skin: fid };
                                engine.setLobbyTab('shop');
                              }
                            }}
                            className={`p-2 text-start border transition cursor-pointer flex flex-col gap-1.5 ${
                              equipped
                                ? 'border-[#22d3ee] bg-[#22d3ee]/14'
                                : owned
                                  ? 'border-white/15 bg-white/[0.04] hover:border-white/40'
                                  : 'border-white/10 bg-white/[0.02] opacity-65 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className="w-4 h-3 border border-white/40"
                                style={{
                                  background: `linear-gradient(120deg, #${sk.primary.toString(16).padStart(6, '0')} 50%, #${sk.accent.toString(16).padStart(6, '0')} 50%)`,
                                }}
                              />
                              {equipped ? (
                                <Check size={11} className="text-[#22d3ee]" />
                              ) : !owned ? (
                                <Lock size={11} className="text-white/50" />
                              ) : null}
                            </div>
                            <div className="font-display font-bold text-xs text-[#eef4f8] truncate">{sk.name}</div>
                            <div className="text-[9px] font-mono-tab text-[#93a3b5] truncate">
                              {isRtl ? sk.statAr : sk.statEn}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {invTab === 'gloves' && (
                    <div className="space-y-2">
                      {(Object.keys(GLOVE_STYLES) as GloveStyleId[]).map((gid) => {
                        const g = GLOVE_STYLES[gid];
                        const equipped = prog.selectedGlove === gid;
                        return (
                          <button
                            key={gid}
                            type="button"
                            onClick={() => engine.updateCosmetics(prog.selectedPrimary, prog.selectedFinish, gid)}
                            className={`w-full p-2.5 text-start border transition cursor-pointer flex items-center justify-between gap-2 ${
                              equipped
                                ? 'border-[#22d3ee] bg-[#22d3ee]/14'
                                : 'border-white/15 bg-white/[0.04] hover:border-white/40'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-4 h-4 border border-white/30"
                                style={{ backgroundColor: `#${g.sleeve.toString(16).padStart(6, '0')}` }}
                              />
                              <span className="font-display font-bold text-sm text-[#eef4f8]">{g.name}</span>
                            </div>
                            <span className="text-[10px] font-mono-tab text-[#22d3ee]">
                              {equipped ? t.equipped : t.equip}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-between items-end pointer-events-none">
                <button
                  type="button"
                  onClick={() => engine.clearShowcasePreview()}
                  className="pointer-events-auto bg-[#0e141c]/80 hover:bg-[#1a222d] border border-white/20 px-3 py-1.5 text-[10px] font-mono-tab text-white/80 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={11} />
                  <span>{isRtl ? 'اسحب للتدوير' : 'DRAG TO ROTATE'}</span>
                </button>
                <div className="pointer-events-auto bg-[#0e141c]/90 border border-white/15 px-3.5 py-2.5 text-end space-y-1">
                  <div className="text-[10px] font-mono-tab text-[#93a3b5]">{activeOp.name}</div>
                  <div className="font-display font-extrabold text-lg text-[#eef4f8]">
                    {WEAPONS[prog.selectedPrimary].name}
                  </div>
                  <div className="text-[10px] font-mono-tab text-[#22d3ee]">
                    {WEAPON_FINISHES[prog.selectedFinish].name}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: SHOP — Mock Currency Purchases & Live 3D Pre-Purchase Preview */}
          {hud.lobbyTab === 'shop' && (
            <>
              <div className="pointer-events-auto w-full max-w-[330px] sm:max-w-[420px] max-h-full bg-[#0e141c]/92 border border-white/15 shadow-2xl flex flex-col p-3.5 overflow-hidden">
                <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <ShoppingBag size={17} className="text-[#f59e0b]" />
                      <h2 className="font-display font-extrabold text-xl text-[#eef4f8]">{t.shop}</h2>
                    </div>
                    <div className="text-[10px] text-[#93a3b5]">{t.mockCurrencyNote}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.setLobbyTab('lobby')}
                    className="gd-btn gd-btn-secondary px-2.5 py-1 text-[11px]"
                  >
                    <ChevronLeft size={13} className={isRtl ? 'rotate-180' : ''} /> {t.back}
                  </button>
                </div>

                {/* Redeem Code */}
                <div className="bg-[#0b0f14]/85 border border-white/15 p-1.5 mb-2 flex items-center gap-1.5 shrink-0">
                  <KeyRound size={13} className="text-[#22d3ee] shrink-0 ms-1" />
                  <input
                    type="text"
                    value={redeemInput}
                    onChange={(e) => setRedeemInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRedeem()}
                    placeholder={t.redeemPlaceholder}
                    className="flex-1 min-w-0 bg-transparent px-1.5 py-1 text-[11px] font-mono-tab text-[#eef4f8] focus:outline-none"
                  />
                  <button type="button" onClick={handleRedeem} className="gd-btn gd-btn-cyan px-2.5 py-1 text-[10px]">
                    {t.redeemBtn}
                  </button>
                </div>

                {shopMsg && (
                  <div
                    className={`mb-2 px-2.5 py-1.5 text-[11px] font-mono-tab border shrink-0 ${
                      shopMsg.ok
                        ? 'border-[#4ade80]/60 bg-[#4ade80]/12 text-[#86efac]'
                        : 'border-[#e52d3c]/70 bg-[#e52d3c]/15 text-[#ff9ca4]'
                    }`}
                  >
                    {shopMsg.text}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5 mb-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShopTab('operators')}
                    className={`gd-btn py-1.5 px-2 text-[11px] ${shopTab === 'operators' ? 'gd-btn-primary' : 'gd-btn-secondary'}`}
                  >
                    <Users size={12} /> {t.operators}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('skins')}
                    className={`gd-btn py-1.5 px-2 text-[11px] ${shopTab === 'skins' ? 'gd-btn-primary' : 'gd-btn-secondary'}`}
                  >
                    <Sparkles size={12} /> {t.weaponSkins}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('weapons')}
                    className={`gd-btn py-1.5 px-2 text-[11px] ${shopTab === 'weapons' ? 'gd-btn-primary' : 'gd-btn-secondary'}`}
                  >
                    <Crosshair size={12} /> {isRtl ? 'الأسلحة' : 'Weapons'}
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto pe-1 space-y-2.5">
                  {shopTab === 'operators' && (
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(OPERATORS) as OperatorId[]).map((id) => {
                        const op = OPERATORS[id];
                        const owned = prog.ownedOperators.includes(id);
                        const equipped = prog.selectedOperator === id;
                        const active = previewOp === id;
                        const tier = TIER_META[op.tier];
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setPreviewOp(id);
                              setShopMsg(null);
                            }}
                            className={`p-2 text-start flex flex-col justify-between gap-1 border transition cursor-pointer ${
                              active
                                ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                                : equipped
                                  ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                                  : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                            }`}
                          >
                            <span className="text-[9px] font-mono-tab font-bold" style={{ color: tier.color }}>
                              {isRtl ? tier.labelAr : tier.labelEn}
                            </span>
                            <div className="font-display font-extrabold text-base text-[#eef4f8] leading-tight">
                              {op.name}
                            </div>
                            <div className="text-[10px] font-mono-tab">
                              {equipped ? (
                                <span className="text-[#22d3ee] font-bold">{t.equipped}</span>
                              ) : owned ? (
                                <span className="text-[#86efac] font-bold">{isRtl ? 'مملوك' : 'OWNED'}</span>
                              ) : (
                                <span className="text-[#f59e0b] font-bold flex items-center gap-1">
                                  <Coins size={10} /> {op.price.toLocaleString()}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {shopTab === 'skins' &&
                    tiers.map((tierKey) => {
                      const items = (Object.keys(WEAPON_FINISHES) as WeaponFinishId[]).filter(
                        (fid) => WEAPON_FINISHES[fid].tier === tierKey
                      );
                      if (items.length === 0) return null;
                      const meta = TIER_META[tierKey];
                      return (
                        <div key={tierKey}>
                          <div className="text-[10px] font-display font-extrabold tracking-widest mb-1" style={{ color: meta.color }}>
                            {isRtl ? meta.labelAr : meta.labelEn}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {items.map((fid) => {
                              const sk = WEAPON_FINISHES[fid];
                              const owned = prog.ownedSkins.includes(fid);
                              const equipped = prog.selectedFinish === fid;
                              const active = previewSkin === fid;
                              return (
                                <button
                                  key={fid}
                                  type="button"
                                  onClick={() => {
                                    setPreviewSkin(fid);
                                    setShopMsg(null);
                                  }}
                                  className={`p-2 text-start border transition cursor-pointer ${
                                    active
                                      ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                                      : equipped
                                        ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                                        : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <span
                                      className="w-4 h-3 border border-white/40 shrink-0"
                                      style={{
                                        background: `linear-gradient(120deg, #${sk.primary.toString(16).padStart(6, '0')} 50%, #${sk.accent.toString(16).padStart(6, '0')} 50%)`,
                                      }}
                                    />
                                    <span className="font-display font-bold text-xs text-[#eef4f8] truncate">{sk.name}</span>
                                  </div>
                                  <div className="text-[10px] font-mono-tab">
                                    {equipped ? (
                                      <span className="text-[#22d3ee] font-bold">{t.equipped}</span>
                                    ) : owned ? (
                                      <span className="text-[#86efac] font-bold">{isRtl ? 'مملوك' : 'OWNED'}</span>
                                    ) : (
                                      <span className="text-[#f59e0b] font-bold">{sk.price.toLocaleString()}</span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                  {shopTab === 'weapons' && (
                    <div className="space-y-2">
                      {allWeaponIds.map((wid) => {
                        const w = WEAPONS[wid];
                        const equipped = prog.selectedPrimary === wid;
                        const active = previewWeapon === wid;
                        return (
                          <button
                            key={wid}
                            type="button"
                            onClick={() => {
                              setPreviewWeapon(wid);
                              setShopMsg(null);
                            }}
                            className={`w-full p-2.5 text-start flex items-center justify-between gap-2 border cursor-pointer ${
                              active ? 'border-[#f59e0b] bg-[#f59e0b]/12' : 'border-white/15 bg-white/[0.03]'
                            }`}
                          >
                            <div>
                              <div className="font-display font-extrabold text-base text-[#eef4f8]">{w.name}</div>
                              <div className="text-[10px] text-[#93a3b5]">{w.damage} DMG · {w.rpm} RPM</div>
                            </div>
                            <span className="text-[10px] font-mono-tab text-[#22d3ee]">
                              {equipped ? t.equipped : isRtl ? 'معاينة' : 'VIEW'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-between items-end pointer-events-none">
                <button
                  type="button"
                  onClick={() => engine.clearShowcasePreview()}
                  className="pointer-events-auto bg-[#0e141c]/80 hover:bg-[#1a222d] border border-white/20 px-3 py-1.5 text-[10px] font-mono-tab text-white/80 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={11} />
                  <span>{isRtl ? 'اسحب للتدوير' : 'DRAG TO ROTATE'}</span>
                </button>

                <div className="pointer-events-auto w-full max-w-[300px] bg-[#0e141c]/92 border border-white/20 p-3.5 space-y-2.5">
                  {shopTab === 'operators' && (
                    <>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-display font-extrabold text-xl text-[#eef4f8]">{selShopOp.name}</div>
                          <div className="text-[11px] text-[#93a3b5]">{isRtl ? selShopOp.titleAr : selShopOp.titleEn}</div>
                        </div>
                        {!selShopOpOwned && (
                          <span className="text-[10px] font-mono-tab text-[#f59e0b] flex items-center gap-1">
                            <Eye size={11} /> {isRtl ? 'معاينة' : 'PREVIEW'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleShopBuyOrEquipOp(previewOp)}
                        className={`gd-btn w-full py-2 text-xs ${
                          selShopOpEquipped ? 'gd-btn-cyan' : selShopOpOwned ? 'gd-btn-secondary' : 'gd-btn-primary'
                        }`}
                      >
                        {selShopOpEquipped
                          ? t.equipped
                          : selShopOpOwned
                            ? t.equip
                            : `${t.buy} · ${selShopOp.price.toLocaleString()}`}
                      </button>
                    </>
                  )}
                  {shopTab === 'skins' && (
                    <>
                      <div>
                        <div className="font-display font-extrabold text-lg text-[#eef4f8]">{selShopSkin.name}</div>
                        <div className="text-[11px] font-mono-tab text-[#93a3b5]">
                          {isRtl ? selShopSkin.statAr : selShopSkin.statEn}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleShopBuyOrEquipSkin(previewSkin)}
                        className={`gd-btn w-full py-2 text-xs ${
                          selShopSkinEquipped ? 'gd-btn-cyan' : selShopSkinOwned ? 'gd-btn-secondary' : 'gd-btn-primary'
                        }`}
                      >
                        {selShopSkinEquipped
                          ? t.equipped
                          : selShopSkinOwned
                            ? t.equip
                            : `${t.buy} · ${selShopSkin.price.toLocaleString()}`}
                      </button>
                    </>
                  )}
                  {shopTab === 'weapons' && (
                    <>
                      <div>
                        <div className="font-display font-extrabold text-xl text-[#eef4f8]">{selShopWep.name}</div>
                        <div className="text-[11px] text-[#93a3b5]">{selShopWep.role}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!selShopWepUnlocked}
                        onClick={() => engine.equipWeapon(previewWeapon)}
                        className={`gd-btn w-full py-2 text-xs disabled:opacity-45 ${
                          selShopWepEquipped ? 'gd-btn-cyan' : 'gd-btn-primary'
                        }`}
                      >
                        {selShopWepEquipped ? t.equipped : selShopWepUnlocked ? t.equip : `${t.locked} LVL ${selShopWep.unlockLevel}`}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 4: DAILY MISSIONS */}
          {hud.lobbyTab === 'missions' && (
            <div className="pointer-events-auto w-full max-w-2xl mx-auto self-center bg-[#0e141c]/94 border border-white/15 shadow-2xl p-4 sm:p-6 max-h-full overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#eef4f8] flex items-center gap-2">
                    <Award size={20} className="text-[#f59e0b]" />
                    <span>{t.missions}</span>
                  </h2>
                  <p className="text-xs text-[#93a3b5]">{t.mockCurrencyNote}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => engine.simulateMissionStep()}
                    className="gd-btn gd-btn-cyan px-3 py-1.5 text-[11px]"
                  >
                    {isRtl ? 'إكمال المهام (تجريبي)' : 'COMPLETE MOCK'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.resetDailyMissions()}
                    className="gd-btn gd-btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    <RotateCcw size={12} /> {isRtl ? 'تحديث' : 'REFRESH'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.setLobbyTab('lobby')}
                    className="gd-btn gd-btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    {t.back}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {(prog.missions || []).map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                  const canClaim = !m.claimed && m.progress >= m.target;
                  return (
                    <div
                      key={m.id}
                      className="bg-[#131a24] border border-white/15 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-base text-[#eef4f8]">
                            {isRtl ? m.titleAr : m.titleEn}
                          </span>
                          <span className="font-mono-tab text-xs text-[#cbd5e1] shrink-0">
                            {m.progress} / {m.target}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#f59e0b] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-[11px] font-mono-tab text-[#93a3b5] flex items-center gap-3">
                          <span className="text-[#f59e0b] flex items-center gap-1">
                            <Coins size={11} /> +{m.rewardCoins}
                          </span>
                          <span className="text-[#22d3ee]">+{m.rewardXp} XP</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canClaim}
                        onClick={() => engine.claimMission(m.id)}
                        className={`gd-btn px-4 py-2 text-xs shrink-0 ${
                          m.claimed
                            ? 'gd-btn-secondary opacity-50'
                            : canClaim
                              ? 'bg-[#f59e0b] text-[#0b0f14] font-extrabold'
                              : 'gd-btn-secondary opacity-60'
                        }`}
                      >
                        {m.claimed ? t.claimed : t.claim}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: PROFILE & STATS */}
          {hud.lobbyTab === 'profile' && (
            <div className="pointer-events-auto w-full max-w-3xl mx-auto self-center bg-[#0e141c]/94 border border-white/15 shadow-2xl p-4 sm:p-6 max-h-full overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#1c2430] border border-[#f59e0b] flex items-center justify-center font-display font-extrabold text-2xl text-[#f59e0b]">
                    {playerName.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={14}
                        value={settings.playerName}
                        onChange={(e) => engine.updateSettings({ playerName: e.target.value })}
                        className="bg-[#0b0f14] border border-white/20 px-2.5 py-1 font-display font-extrabold text-lg text-[#eef4f8] w-44 focus:border-[#f59e0b] focus:outline-none"
                      />
                      <span className="text-xs font-mono-tab font-bold text-[#f59e0b]">LV.{prog.level}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="w-40 h-1.5 bg-white/15 overflow-hidden">
                        <div className="h-full bg-[#f59e0b]" style={{ width: `${xpPct}%` }} />
                      </div>
                      <span className="text-[10px] font-mono-tab text-[#93a3b5]">{prog.xp.toLocaleString()} XP</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engine.setLobbyTab('lobby')}
                  className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs"
                >
                  <ChevronLeft size={14} className={isRtl ? 'rotate-180' : ''} /> {t.back}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono-tab">
                {[
                  { label: t.matchesLabel, value: String(stats.matches) },
                  { label: t.winsLabel, value: String(stats.wins) },
                  { label: t.kdLabel, value: kdRatio },
                  { label: t.top10Label, value: String(stats.topTen) },
                  { label: t.headshotLabel, value: `${hsRate}%` },
                  { label: t.bestScoreLabel, value: stats.bestScore.toLocaleString() },
                ].map((stat) => (
                  <div key={stat.label} className="bg-[#131a24] border border-white/12 p-3">
                    <div className="text-[10px] text-[#93a3b5]">{stat.label}</div>
                    <div className="text-2xl font-extrabold text-[#eef4f8] mt-1">{stat.value}</div>
                  </div>
                ))}
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="flex items-center gap-2 text-xs font-display font-bold tracking-wider text-[#22d3ee] mb-2">
                  <Trophy size={13} /> {t.bestRuns}
                </div>
                {prog.leaderboard.length === 0 ? (
                  <div className="text-xs text-[#93a3b5]">{t.noRuns}</div>
                ) : (
                  <div className="space-y-1 text-xs font-mono-tab">
                    {prog.leaderboard.slice(0, 5).map((r, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white/[0.03] px-3 py-1.5">
                        <span>#{idx + 1} · {r.mode.toUpperCase()} · W{r.wave} · {r.kills} K</span>
                        <span className="text-[#f59e0b] font-bold">{r.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        {/* RIG / STANCE / WEAPON SOCKET DEBUG INSPECTOR */}
        {rigDebugOpen && (
          <div
            dir="ltr"
            className="fixed top-14 start-3 z-40 w-[300px] sm:w-[328px] max-h-[calc(100vh-5rem)] overflow-y-auto bg-[#0b1017]/95 border border-[#22d3ee]/40 shadow-2xl p-3 space-y-2.5 pointer-events-auto text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
              <div className="font-mono-tab font-bold text-[#22d3ee] tracking-wider">
                STANCE · WEAPON · IK INSPECTOR
              </div>
              <button
                type="button"
                onClick={() => {
                  setRigDebugOpen(false);
                  engine.setShowcaseCameraView('lobby');
                }}
                className="p-1 text-white/60 hover:text-white cursor-pointer"
                aria-label="Close inspector"
              >
                <X size={13} />
              </button>
            </div>

            {/* External GLB Weapon Status */}
            <div className="bg-[#121923] border border-white/10 p-2 space-y-1 text-[10px] font-mono-tab">
              <div className="text-[#93a3b5] flex justify-between">
                <span>CLIP: {hud.hangarStats.activeClip}</span>
                <span>FOOT Y: {hud.hangarStats.footContactY.toFixed(3)}m</span>
              </div>
              <div className="text-[#93a3b5] flex justify-between">
                <span>SOCKET: {hud.hangarStats.activeSocket}</span>
                <span>ACTORS: {hud.hangarStats.crewCount}</span>
              </div>
              <div className="flex gap-1.5 pt-0.5">
                {(['assault_rifle', 'sniper_rifle', 'pistol'] as const).map((k) => {
                  const ok = hud.hangarStats.loadedWeaponGlbs[k];
                  return (
                    <span
                      key={k}
                      className={`px-1.5 py-0.5 border text-[9px] ${
                        ok
                          ? 'border-[#4ade80]/50 text-[#4ade80] bg-[#4ade80]/10'
                          : 'border-[#f59e0b]/40 text-[#f59e0b] bg-[#f59e0b]/10'
                      }`}
                    >
                      {k.replace('_', ' ')}: {ok ? 'GLB' : 'FALLBACK'}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Camera View Presets */}
            <div className="space-y-1">
              <div className="text-[10px] font-mono-tab text-[#93a3b5]">CAMERA VIEW</div>
              <div className="grid grid-cols-6 gap-1">
                {(['lobby', 'front', 'side', 'back', 'face', 'hands'] as CameraDebugView[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => engine.setShowcaseCameraView(v)}
                    className={`py-1 text-[10px] font-mono-tab uppercase border cursor-pointer ${
                      hud.hangarStats.cameraView === v
                        ? 'bg-[#22d3ee]/20 border-[#22d3ee] text-[#22d3ee]'
                        : 'bg-white/[0.04] border-white/10 text-[#cbd5e1] hover:border-white/30'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* 6 Character Stances + Aim Toggle */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono-tab text-[#93a3b5]">
                <span>STANCE (6)</span>
                <button
                  type="button"
                  onClick={() => engine.setShowcaseAiming(!hud.hangarStats.aiming)}
                  className={`px-2 py-0.5 border cursor-pointer ${
                    hud.hangarStats.aiming
                      ? 'bg-[#e52d3c]/25 border-[#e52d3c] text-[#fca5a5]'
                      : 'bg-white/[0.04] border-white/15 text-[#cbd5e1]'
                  }`}
                >
                  {hud.hangarStats.aiming ? 'AIM: ON' : 'AIM: OFF'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['relaxed', 'low_ready', 'slung', 'leaning', 'sitting', 'chatting'] as WaitStanceId[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => engine.setShowcaseStance(s)}
                    className={`py-1 px-1.5 text-[10px] font-mono-tab border cursor-pointer ${
                      hud.hangarStats.stance === s
                        ? 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#f59e0b]'
                        : 'bg-white/[0.04] border-white/10 text-[#cbd5e1] hover:border-white/30'
                    }`}
                  >
                    {s.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Micro-actions & Bone/IK Gizmo Toggles */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  engine.setShowcaseDebugVisuals(!hud.hangarStats.showSkeleton, hud.hangarStats.showIkGizmos)
                }
                className={`py-1 text-[10px] font-mono-tab border cursor-pointer ${
                  hud.hangarStats.showSkeleton
                    ? 'bg-[#22d3ee]/20 border-[#22d3ee] text-[#22d3ee]'
                    : 'bg-white/[0.04] border-white/15 text-[#cbd5e1]'
                }`}
              >
                BONES: {hud.hangarStats.showSkeleton ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() =>
                  engine.setShowcaseDebugVisuals(hud.hangarStats.showSkeleton, !hud.hangarStats.showIkGizmos)
                }
                className={`py-1 text-[10px] font-mono-tab border cursor-pointer ${
                  hud.hangarStats.showIkGizmos
                    ? 'bg-[#4ade80]/20 border-[#4ade80] text-[#4ade80]'
                    : 'bg-white/[0.04] border-white/15 text-[#cbd5e1]'
                }`}
              >
                IK TARGETS: {hud.hangarStats.showIkGizmos ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-mono-tab text-[#93a3b5]">MICRO-ACTION</div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['look_around', 'Look'],
                    ['adjust_helmet', 'Helmet'],
                    ['check_mag', 'Check Mag'],
                    ['tighten_belt', 'Belt'],
                  ] as [RandomMicroAction, string][]
                ).map(([act, lbl]) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => engine.triggerShowcaseAction(act)}
                    className={`py-1 text-[10px] font-mono-tab border cursor-pointer ${
                      hud.hangarStats.microAction === act
                        ? 'bg-[#f59e0b]/20 border-[#f59e0b] text-[#f59e0b]'
                        : 'bg-white/[0.04] border-white/10 text-[#cbd5e1]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Socket Position / Rotation / Foregrip Sliders */}
            <div className="bg-[#121923] border border-white/10 p-2 space-y-2 text-[10px] font-mono-tab">
              <div className="text-[#eef4f8] font-bold">
                SOCKET OFFSET ({hud.activeWeapon.toUpperCase()} · {hud.hangarStats.aiming ? 'aim' : hud.hangarStats.stance})
              </div>
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={`pos-${axis}`} className="flex items-center justify-between gap-2 text-[#93a3b5]">
                  <span className="w-16">Pos {axis.toUpperCase()}</span>
                  <input
                    type="range"
                    min={-0.3}
                    max={0.3}
                    step={0.005}
                    value={hud.hangarStats.currentOffset.pos[axis]}
                    onChange={(e) =>
                      engine.updateShowcaseOffset(
                        { pos: { ...hud.hangarStats.currentOffset.pos, [axis]: parseFloat(e.target.value) } },
                        false
                      )
                    }
                    className="flex-1 accent-[#22d3ee]"
                  />
                  <span className="w-11 text-end text-[#eef4f8]">
                    {hud.hangarStats.currentOffset.pos[axis].toFixed(3)}
                  </span>
                </label>
              ))}
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={`rot-${axis}`} className="flex items-center justify-between gap-2 text-[#93a3b5]">
                  <span className="w-16">Rot {axis.toUpperCase()}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={hud.hangarStats.currentOffset.rotDeg[axis]}
                    onChange={(e) =>
                      engine.updateShowcaseOffset(
                        { rotDeg: { ...hud.hangarStats.currentOffset.rotDeg, [axis]: parseFloat(e.target.value) } },
                        false
                      )
                    }
                    className="flex-1 accent-[#f59e0b]"
                  />
                  <span className="w-11 text-end text-[#eef4f8]">
                    {Math.round(hud.hangarStats.currentOffset.rotDeg[axis])}°
                  </span>
                </label>
              ))}
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={`fg-${axis}`} className="flex items-center justify-between gap-2 text-[#93a3b5]">
                  <span className="w-16">Grip {axis.toUpperCase()}</span>
                  <input
                    type="range"
                    min={-0.2}
                    max={0.65}
                    step={0.01}
                    value={hud.hangarStats.currentOffset.foregripOffset[axis]}
                    onChange={(e) =>
                      engine.updateShowcaseOffset(
                        {
                          foregripOffset: {
                            ...hud.hangarStats.currentOffset.foregripOffset,
                            [axis]: parseFloat(e.target.value),
                          },
                        },
                        false
                      )
                    }
                    className="flex-1 accent-[#4ade80]"
                  />
                  <span className="w-11 text-end text-[#eef4f8]">
                    {hud.hangarStats.currentOffset.foregripOffset[axis].toFixed(2)}
                  </span>
                </label>
              ))}
              {(['x', 'y', 'z'] as const).map((axis) => (
                <label key={`el-${axis}`} className="flex items-center justify-between gap-2 text-[#93a3b5]">
                  <span className="w-16">Elbow {axis.toUpperCase()}</span>
                  <input
                    type="range"
                    min={-0.65}
                    max={1.45}
                    step={0.02}
                    value={hud.hangarStats.currentOffset.elbowPole[axis]}
                    onChange={(e) =>
                      engine.updateShowcaseOffset(
                        {
                          elbowPole: {
                            ...hud.hangarStats.currentOffset.elbowPole,
                            [axis]: parseFloat(e.target.value),
                          },
                        },
                        false
                      )
                    }
                    className="flex-1 accent-[#a78bfa]"
                  />
                  <span className="w-11 text-end text-[#eef4f8]">
                    {hud.hangarStats.currentOffset.elbowPole[axis].toFixed(2)}
                  </span>
                </label>
              ))}

              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    engine.updateShowcaseOffset({}, true);
                    setSavedNotice(true);
                    setTimeout(() => setSavedNotice(false), 1500);
                  }}
                  className="flex-1 py-1.5 bg-[#f59e0b] text-[#0b0f14] font-bold cursor-pointer"
                >
                  {savedNotice ? 'SAVED!' : 'SAVE OFFSET'}
                </button>
                <button
                  type="button"
                  onClick={() => engine.resetShowcaseOffsets()}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[#eef4f8] cursor-pointer"
                >
                  RESET
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INVITE SQUAD MODAL */}
        {inviteModalOpen && (
          <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4 pointer-events-auto">
            <div className="gd-panel w-full max-w-md p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div>
                  <h3 className="font-display font-extrabold text-xl text-[#eef4f8]">{t.invite}</h3>
                  <p className="text-[11px] text-[#93a3b5]">{t.mockSquadNote}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="p-1.5 bg-white/5 hover:bg-white/15 border border-white/15 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {MOCK_FRIENDS.map((fr) => {
                  const alreadyIn = (hud.squadSlots || []).some((m) => m.id === fr.id);
                  const squadFull = (hud.squadSlots || []).length >= 3;
                  return (
                    <div
                      key={fr.id}
                      className="bg-[#131a24] border border-white/15 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#eef4f8] truncate">
                          {fr.callsign} <span className="text-[10px] font-mono-tab text-[#f59e0b]">LV.{fr.level}</span>
                        </div>
                        <div className="text-[11px] text-[#93a3b5]">
                          {isRtl ? fr.roleAr : fr.roleEn} · {OPERATORS[fr.operator].name}
                        </div>
                      </div>
                      {alreadyIn ? (
                        <button
                          type="button"
                          onClick={() => engine.removeSquadMember(fr.id)}
                          className="gd-btn gd-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          {isRtl ? 'إزالة' : 'REMOVE'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={squadFull}
                          onClick={() => engine.inviteMockFriend(fr)}
                          className="gd-btn bg-[#f59e0b] text-[#0b0f14] px-3 py-1.5 text-[11px] disabled:opacity-40"
                        >
                          <Plus size={12} /> {t.invite}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SELECT MAP MODAL */}
        {mapModalOpen && (
          <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-4 pointer-events-auto">
            <div className="gd-panel w-full max-w-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <h3 className="font-display font-extrabold text-2xl text-[#eef4f8]">{t.selectMap}</h3>
                <button
                  type="button"
                  onClick={() => setMapModalOpen(false)}
                  className="p-1.5 bg-white/5 hover:bg-white/15 border border-white/15 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(Object.keys(BR_MAPS) as MapId[]).map((mid) => {
                  const m = BR_MAPS[mid];
                  const selected = hud.selectedMap === mid;
                  return (
                    <button
                      key={mid}
                      type="button"
                      onClick={() => {
                        engine.setSelectedMap(mid);
                        setMapModalOpen(false);
                      }}
                      className={`border text-start overflow-hidden flex flex-col cursor-pointer transition ${
                        selected
                          ? 'border-[#f59e0b] bg-[#f59e0b]/12'
                          : 'border-white/15 bg-[#121821] hover:border-white/45'
                      }`}
                    >
                      <div className="relative h-32 w-full overflow-hidden">
                        <img
                          src={MAP_IMAGES[mid]}
                          alt={isRtl ? m.nameAr : m.nameEn}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-1.5 start-2 bg-black/75 px-2 py-0.5 text-[10px] font-mono-tab text-[#f59e0b]">
                          {m.sizeLabel} · {m.playersLabel}
                        </div>
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="font-display font-extrabold text-lg text-[#eef4f8]">
                          {isRtl ? m.nameAr : m.nameEn}
                        </div>
                        <div className="text-[11px] font-bold text-[#22d3ee]">
                          {isRtl ? m.regionAr : m.regionEn}
                        </div>
                        <p className="text-[11px] text-[#93a3b5] leading-snug">
                          {isRtl ? m.descAr : m.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // MODE & DIFFICULTY SELECT (retained cleanly for direct Training / Arena access)
  if (hud.screen === 'mode') {
    const board = prog.leaderboard
      .filter((r) => r.mode === selMode && r.difficulty === selDiff)
      .slice(0, 5);
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/82 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-3xl p-5 sm:p-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-3xl tracking-wider text-[#eef4f8]">{t.mode}</h2>
            <button onClick={() => engine.setScreen('title')} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} className={isRtl ? 'rotate-180' : ''} /> {t.back}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {(['assault', 'endless'] as GameMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setSelMode(m)}
                className={`gd-panel-sm p-4 text-left cursor-pointer border ${
                  selMode === m ? 'border-[#e52d3c] bg-[#e52d3c]/12' : 'border-white/20 hover:border-white/40'
                }`}
              >
                <div className="font-display font-extrabold text-2xl text-[#eef4f8]">{t[m]}</div>
                <div className="text-xs text-[#93a3b5] mt-1">{m === 'assault' ? t.assaultDesc : t.endlessDesc}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-5">
            {(['recruit', 'veteran', 'elite'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => setSelDiff(d)}
                className={`gd-btn px-5 py-2 text-sm ${
                  selDiff === d ? 'gd-btn-cyan' : 'gd-btn-secondary'
                }`}
              >
                {t[d]}
              </button>
            ))}
          </div>

          <div className="border-t border-white/15 pt-3 mb-5">
            <div className="flex items-center gap-2 text-xs font-display font-bold tracking-wider text-[#22d3ee] mb-2">
              <Trophy size={13} /> {t.bestRuns}
            </div>
            {board.length === 0 ? (
              <div className="text-xs text-[#93a3b5]">{t.noRuns}</div>
            ) : (
              <div className="space-y-1 text-xs font-mono-tab">
                {board.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-[#eef4f8]/90">
                    <span>#{i + 1} · W{r.wave} · {r.kills} K</span>
                    <span className="text-[#22d3ee] font-bold">{r.score.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={() => engine.startRun(selMode, selDiff)}
              className="gd-btn gd-btn-primary w-full py-3 text-base"
            >
              {t.play} — {t[selMode]} ({t[selDiff]})
            </button>
            <button
              onClick={() => engine.setScreen('online_lobby')}
              className="gd-btn gd-btn-cyan w-full py-3 text-base"
            >
              <Users size={16} /> {t.online}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ONLINE 4v4 PRIVATE ROOM LOBBY
  if (hud.screen === 'online_lobby') {
    const room = hud.onlineRoom;
    const bluePlayers = room?.players.filter((p) => p.team === 'blue') || [];
    const redPlayers = room?.players.filter((p) => p.team === 'red') || [];
    const isHost = !!room && room.hostId === hud.localPlayerId;
    const canStart =
      isHost &&
      bluePlayers.length >= (room?.minPerTeam || 1) &&
      redPlayers.length >= (room?.minPerTeam || 1) &&
      bluePlayers.length <= (room?.maxPerTeam || 4) &&
      redPlayers.length <= (room?.maxPerTeam || 4);

    const copyInvite = async () => {
      if (!room) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
      try {
        if (navigator.share) {
          await navigator.share({
            title: `ASHFALL: ZERO — ${room.code}`,
            text: isRtl ? `انضم لغرفتي في ASHFALL: ZERO (${room.code})` : `Join my ASHFALL: ZERO match (${room.code})`,
            url,
          });
        } else {
          await navigator.clipboard?.writeText(url);
        }
      } catch {
        navigator.clipboard?.writeText(url).catch(() => {});
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    };

    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/86 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-4xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-extrabold text-3xl tracking-wider text-[#eef4f8]">{t.online}</h2>
              <div className="text-xs text-[#93a3b5]">{t.onlineDesc}</div>
            </div>
            <button
              onClick={() => (room ? engine.leaveOnlineRoom() : engine.setScreen('title'))}
              className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs"
            >
              <ChevronLeft size={14} className={isRtl ? 'rotate-180' : ''} /> {room ? t.leaveRoom : t.back}
            </button>
          </div>

          {hud.onlineError && (
            <div className="mb-3 px-3 py-2 border border-[#e52d3c] bg-[#e52d3c]/15 text-xs font-mono-tab text-[#ff9ca4]">
              {hud.onlineError}
            </div>
          )}

          {!room ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="gd-panel-sm p-4 space-y-3">
                <label className="block text-xs">
                  <span className="text-[#93a3b5] font-display font-bold tracking-wider">{t.callsign}</span>
                  <input
                    type="text"
                    maxLength={14}
                    value={settings.playerName}
                    onChange={(e) => engine.updateSettings({ playerName: e.target.value })}
                    className="mt-1.5 w-full bg-[#0b0f14] border border-white/25 px-3 py-2 text-sm font-mono-tab text-[#eef4f8] focus:border-[#22d3ee] focus:outline-none"
                    placeholder="OPERATOR"
                  />
                </label>
                <button
                  onClick={() => {
                    engine.clearPendingInviteCode();
                    engine.createOnlineRoom();
                  }}
                  className="gd-btn gd-btn-primary w-full py-3 text-sm"
                >
                  {t.createRoom}
                </button>
              </div>

              <div className="gd-panel-sm p-4 space-y-3">
                <label className="block text-xs">
                  <span className="text-[#93a3b5] font-display font-bold tracking-wider">{t.roomCode}</span>
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="mt-1.5 w-full bg-[#0b0f14] border border-white/25 px-3 py-2 text-lg tracking-[0.22em] font-mono-tab text-[#22d3ee] uppercase focus:border-[#22d3ee] focus:outline-none"
                    placeholder="ABC123"
                  />
                </label>
                <button
                  disabled={joinCode.trim().length < 4}
                  onClick={() => {
                    engine.clearPendingInviteCode();
                    engine.joinOnlineRoom(joinCode);
                  }}
                  className="gd-btn gd-btn-cyan w-full py-3 text-sm disabled:opacity-45"
                >
                  {t.joinRoom}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 gd-panel-sm px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#93a3b5] font-display font-bold tracking-wider">{t.roomCode}:</span>
                  <span className="font-mono-tab font-extrabold text-2xl tracking-[0.2em] text-[#22d3ee]">
                    {room.code}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={copyInvite} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
                    {copied ? <Check size={13} className="text-[#22d3ee]" /> : <Copy size={13} />}
                    {copied ? t.copied : t.copyInvite}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="gd-panel-sm p-4 border-t-2 border-t-[#22d3ee]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display font-extrabold text-lg text-[#22d3ee]">
                      {t.blueTeam} ({bluePlayers.length}/{room.maxPerTeam})
                    </span>
                    {hud.localTeam !== 'blue' && bluePlayers.length < room.maxPerTeam && (
                      <button onClick={() => engine.switchOnlineTeam('blue')} className="gd-btn gd-btn-cyan px-2.5 py-1 text-[10px]">
                        JOIN
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 min-h-[120px]">
                    {bluePlayers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-2.5 py-1.5 bg-white/5 text-xs font-mono-tab">
                        <span className={p.id === hud.localPlayerId ? 'text-[#22d3ee] font-bold' : 'text-[#eef4f8]'}>
                          {p.name} {p.id === room.hostId ? '★' : ''}
                        </span>
                        <span className="text-[#93a3b5] uppercase text-[10px]">{p.weapon}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="gd-panel-sm p-4 border-t-2 border-t-[#e52d3c]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display font-extrabold text-lg text-[#e52d3c]">
                      {t.redTeam} ({redPlayers.length}/{room.maxPerTeam})
                    </span>
                    {hud.localTeam !== 'red' && redPlayers.length < room.maxPerTeam && (
                      <button onClick={() => engine.switchOnlineTeam('red')} className="gd-btn gd-btn-primary px-2.5 py-1 text-[10px]">
                        JOIN
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 min-h-[120px]">
                    {redPlayers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-2.5 py-1.5 bg-white/5 text-xs font-mono-tab">
                        <span className={p.id === hud.localPlayerId ? 'text-[#ff8590] font-bold' : 'text-[#eef4f8]'}>
                          {p.name} {p.id === room.hostId ? '★' : ''}
                        </span>
                        <span className="text-[#93a3b5] uppercase text-[10px]">{p.weapon}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {isHost ? (
                <div className="space-y-1.5">
                  <button
                    disabled={!canStart}
                    onClick={() => engine.startOnlineMatch()}
                    className="gd-btn gd-btn-primary w-full py-3 text-base disabled:opacity-45"
                  >
                    {t.startMatch}
                  </button>
                  {!canStart && (
                    <div className="text-center text-xs text-[#93a3b5] font-mono-tab">{t.needPlayers}</div>
                  )}
                </div>
              ) : (
                <div className="text-center text-xs font-mono-tab text-[#22d3ee] py-2">
                  Waiting for room host to start match...
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // SHOP / ARMOURY SUBSCREEN FALLBACKS (redirect or handle smoothly)
  if (hud.screen === 'shop' || hud.screen === 'armoury') {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/84 flex items-center justify-center p-4">
        <div className="gd-panel p-6 text-center space-y-3">
          <div className="font-display font-bold text-xl text-[#eef4f8]">{t.shop}</div>
          <button
            type="button"
            onClick={() => {
              engine.setScreen('title');
              engine.setLobbyTab(hud.screen === 'shop' ? 'shop' : 'inventory');
            }}
            className="gd-btn gd-btn-primary px-5 py-2 text-xs"
          >
            {t.back}
          </button>
        </div>
      </div>
    );
  }

  // CONTROLS OVERVIEW
  if (hud.screen === 'controls') {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/84 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-3xl tracking-wider">{t.controls}</h2>
            <button onClick={() => engine.goBackFromSubmenu()} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} className={isRtl ? 'rotate-180' : ''} /> {t.back}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="gd-panel-sm p-4 space-y-1.5">
              <div className="font-display font-bold text-sm text-[#22d3ee] mb-1">DESKTOP</div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Move</span><span className="font-mono-tab">WASD</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Look / Fire / ADS</span><span className="font-mono-tab">Mouse / LMB / RMB</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Sprint / Jump / Slide</span><span className="font-mono-tab">Shift / Space / C</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Reload / Grenade / Fury</span><span className="font-mono-tab">R / G / F</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Swap / Skylance</span><span className="font-mono-tab">Tab / 1-3</span></div>
            </div>
            <div className="gd-panel-sm p-4 space-y-1.5">
              <div className="font-display font-bold text-sm text-[#22d3ee] mb-1">TOUCH & GAMEPAD</div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Move / Sprint</span><span className="font-mono-tab">Left Thumb / Push &gt;85%</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Look & Aim</span><span className="font-mono-tab">Right Side / Fire Drag</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Gamepad Fire / ADS</span><span className="font-mono-tab">RT / LT</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Jump / Slide / Reload</span><span className="font-mono-tab">A / B / X</span></div>
              <div className="flex justify-between"><span className="text-[#93a3b5]">Swap / Grenade / Fury</span><span className="font-mono-tab">Y / RB / LB</span></div>
            </div>
          </div>
          <button
            onClick={() => {
              setDraftLayout(layout.map((b) => ({ ...b })));
              engine.setScreen('touch_editor');
            }}
            className="gd-btn gd-btn-cyan mt-4 px-5 py-2 text-xs"
          >
            {t.touchLayout}
          </button>
        </div>
      </div>
    );
  }

  // SETTINGS — Graphics (Low/Med/High), Audio, Controls, Language (Arabic RTL / English LTR)
  if (hud.screen === 'settings') {
    const SliderRow = ({
      label,
      value,
      min,
      max,
      step,
      onChange,
      fmt,
    }: {
      label: string;
      value: number;
      min: number;
      max: number;
      step: number;
      onChange: (v: number) => void;
      fmt?: string;
    }) => (
      <label className="flex items-center justify-between gap-3 text-xs">
        <span className="text-[#93a3b5] whitespace-nowrap">{label}</span>
        <div className="flex items-center gap-2 w-44">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            className="gd-range flex-1"
          />
          <span className="font-mono-tab w-11 text-end text-[#eef4f8]">{fmt || value.toFixed(2)}</span>
        </div>
      </label>
    );

    const ToggleRow = ({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) => (
      <button type="button" onClick={onToggle} className="w-full flex items-center justify-between text-xs py-1.5 cursor-pointer">
        <span className="text-[#93a3b5]">{label}</span>
        <span className={`font-mono-tab font-bold ${checked ? 'text-[#22d3ee]' : 'text-white/40'}`}>
          {checked ? (isRtl ? 'مفعل' : 'ON') : isRtl ? 'معطل' : 'OFF'}
        </span>
      </button>
    );

    const activeQuality = settings.qualityTier === 'ultra' ? 'high' : settings.qualityTier;

    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/86 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-3xl p-5 sm:p-6 max-h-[92vh] overflow-auto space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-3xl tracking-wider">{t.settings}</h2>
            <button onClick={() => engine.goBackFromSubmenu()} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} className={isRtl ? 'rotate-180' : ''} /> {t.back}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 border-b border-white/10 pb-3">
            {([
              { id: 'graphics', label: t.graphics },
              { id: 'audio', label: t.audio },
              { id: 'controls', label: t.controls },
              { id: 'language', label: t.language },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsTab(tab.id)}
                className={`gd-btn py-2 text-xs ${settingsTab === tab.id ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {settingsTab === 'graphics' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-[#93a3b5]">{t.graphics}</span>
                <div className="flex gap-1.5">
                  {(['low', 'medium', 'high'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => engine.updateSettings({ qualityTier: q })}
                      className={`gd-btn px-3.5 py-1.5 text-xs ${activeQuality === q ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
                    >
                      {t[q]}
                    </button>
                  ))}
                </div>
              </div>
              <SliderRow
                label="FOV"
                value={settings.fov}
                min={60}
                max={105}
                step={1}
                fmt={`${Math.round(settings.fov)}°`}
                onChange={(v) => engine.updateSettings({ fov: v })}
              />
              <ToggleRow
                label={isRtl ? 'تقليل حركة الكاميرا' : 'Reduce Camera Motion'}
                checked={settings.reduceCameraMotion}
                onToggle={() => engine.updateSettings({ reduceCameraMotion: !settings.reduceCameraMotion })}
              />
              <ToggleRow
                label={isRtl ? 'توفير البطارية (30fps)' : 'Battery Saver (30fps)'}
                checked={settings.batterySaver}
                onToggle={() => engine.updateSettings({ batterySaver: !settings.batterySaver })}
              />
              <ToggleRow
                label={isRtl ? 'ألوان متوافقة لعمى الألوان' : 'Colour-Blind Safe'}
                checked={settings.colorBlindSafe}
                onToggle={() => engine.updateSettings({ colorBlindSafe: !settings.colorBlindSafe })}
              />
            </div>
          )}

          {settingsTab === 'audio' && (
            <div className="space-y-3">
              <ToggleRow
                label={isRtl ? 'كتم كل الأصوات' : 'Mute All Audio'}
                checked={settings.muted}
                onToggle={() => engine.updateSettings({ muted: !settings.muted })}
              />
              <SliderRow
                label={isRtl ? 'الصوت الرئيسي' : 'Master Volume'}
                value={settings.masterVolume}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => engine.updateSettings({ masterVolume: v })}
              />
              <SliderRow
                label={isRtl ? 'المؤثرات الصوتية' : 'SFX Volume'}
                value={settings.sfxVolume}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => engine.updateSettings({ sfxVolume: v })}
              />
              <SliderRow
                label={isRtl ? 'الموسيقى' : 'Music Volume'}
                value={settings.musicVolume}
                min={0}
                max={1}
                step={0.02}
                onChange={(v) => engine.updateSettings({ musicVolume: v })}
              />
            </div>
          )}

          {settingsTab === 'controls' && (
            <div className="space-y-2.5">
              <SliderRow
                label={isRtl ? 'حساسية الماوس' : 'Mouse Sensitivity'}
                value={settings.mouseSensitivity}
                min={0.15}
                max={2.5}
                step={0.01}
                onChange={(v) => engine.updateSettings({ mouseSensitivity: v })}
              />
              <SliderRow
                label={isRtl ? 'حساسية اللمس' : 'Touch Sensitivity'}
                value={settings.touchSensitivity}
                min={0.2}
                max={2.5}
                step={0.01}
                onChange={(v) => engine.updateSettings({ touchSensitivity: v })}
              />
              <SliderRow
                label={t.smoothing}
                value={settings.lookSmoothing ?? 0.25}
                min={0}
                max={0.85}
                step={0.01}
                onChange={(v) => engine.updateSettings({ lookSmoothing: v })}
              />
              <SliderRow
                label={isRtl ? 'حساسية التصويب (ADS)' : 'ADS Multiplier'}
                value={settings.adsSensitivityMult}
                min={0.2}
                max={1.0}
                step={0.01}
                onChange={(v) => engine.updateSettings({ adsSensitivityMult: v })}
              />
              <SliderRow
                label={isRtl ? 'مساعدة التصويب' : 'Aim Assist'}
                value={settings.aimAssistStrength}
                min={0}
                max={1}
                step={0.01}
                onChange={(v) => engine.updateSettings({ aimAssistStrength: v })}
              />
              <ToggleRow
                label={isRtl ? 'عكس المحور الرأسي (Y)' : 'Invert Y'}
                checked={settings.invertY}
                onToggle={() => engine.updateSettings({ invertY: !settings.invertY })}
              />
              <ToggleRow
                label={t.gyroEnable}
                checked={settings.gyroEnabled}
                onToggle={() => {
                  void engine.toggleGyro();
                }}
              />
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftLayout(layout.map((b) => ({ ...b })));
                    engine.setScreen('touch_editor');
                  }}
                  className="gd-btn gd-btn-cyan px-4 py-2 text-xs"
                >
                  {t.touchLayout}
                </button>
                <button
                  type="button"
                  onClick={() => engine.setScreen('controls')}
                  className="gd-btn gd-btn-secondary px-4 py-2 text-xs"
                >
                  {t.controls}
                </button>
              </div>
            </div>
          )}

          {settingsTab === 'language' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs py-2">
                <span className="text-[#93a3b5]">{t.language}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => engine.updateSettings({ language: 'en' })}
                    className={`gd-btn px-4 py-2 text-xs ${settings.language === 'en' ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
                  >
                    English (LTR)
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.updateSettings({ language: 'ar' })}
                    className={`gd-btn px-4 py-2 text-xs ${settings.language === 'ar' ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
                  >
                    العربية (RTL)
                  </button>
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-white/10">
                <span className="text-[#93a3b5]">{t.callsign}</span>
                <input
                  type="text"
                  maxLength={14}
                  value={settings.playerName}
                  onChange={(e) => engine.updateSettings({ playerName: e.target.value })}
                  className="w-48 bg-[#0b0f14] border border-white/25 px-2.5 py-1.5 text-xs font-mono-tab text-[#eef4f8]"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    );
  }

  // TOUCH LAYOUT EDITOR
  if (hud.screen === 'touch_editor') {
    const moveBtn = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragId) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const fromRightPct = ((w - e.clientX) / w) * 100 - 4;
      const fromBottomPct = ((h - e.clientY) / h) * 100 - 6;
      setDraftLayout((prev) =>
        prev.map((b) =>
          b.id === dragId
            ? { ...b, x: Math.max(2, Math.min(60, fromRightPct)), y: Math.max(2, Math.min(72, fromBottomPct)) }
            : b
        )
      );
    };

    return (
      <div
        className="fixed inset-0 z-40 bg-[#0b0f14]/90 safe-pad"
        onPointerMove={moveBtn}
        onPointerUp={() => setDragId(null)}
      >
        <div className="absolute top-3 left-1/2 -translate-x-1/2 gd-panel-sm px-4 py-2 flex items-center gap-3 z-10">
          <span className="font-display font-bold text-sm text-[#22d3ee]">DRAG BUTTONS TO REPOSITION</span>
          <button
            onClick={() => {
              engine.resetTouchLayout();
              setDraftLayout(engine.touchLayout.map((b) => ({ ...b })));
            }}
            className="gd-btn gd-btn-secondary px-3 py-1 text-xs"
          >
            <RotateCcw size={12} /> {t.resetLayout}
          </button>
          <button
            onClick={() => {
              engine.saveTouchLayout(draftLayout);
              engine.goBackFromSubmenu();
            }}
            className="gd-btn gd-btn-primary px-4 py-1 text-xs"
          >
            {t.done}
          </button>
        </div>

        {draftLayout.map((btn) => (
          <div
            key={btn.id}
            onPointerDown={() => setDragId(btn.id)}
            style={{
              width: Math.max(56, Math.round(btn.size * settings.buttonScale)),
              height: Math.max(56, Math.round(btn.size * settings.buttonScale)),
              right: `${btn.x}%`,
              bottom: `${btn.y}%`,
              opacity: settings.buttonOpacity,
            }}
            className={`fixed rounded-full border-2 flex items-center justify-center font-display font-bold text-xs cursor-move ${
              dragId === btn.id ? 'border-[#e52d3c] bg-[#e52d3c]/40' : 'border-[#22d3ee] bg-[#0b0f14]/70'
            }`}
          >
            {btn.id.toUpperCase()}
          </div>
        ))}
      </div>
    );
  }

  // PAUSE
  if (hud.screen === 'paused') {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-40 bg-[#0b0f14]/72 flex items-center justify-center p-4 safe-pad">
        <div className="gd-panel w-full max-w-sm p-6 text-center space-y-3">
          <h2 className="font-display font-extrabold text-4xl tracking-wider text-[#eef4f8]">{t.pause}</h2>
          <div className="text-xs font-mono-tab text-[#93a3b5]">
            {hud.onlineRoom ? `${t.roomCode} ${hud.onlineRoom.code}` : `${t.wave} ${hud.wave} · ${t.score} ${hud.score.toLocaleString()}`}
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button onClick={() => engine.setScreen('playing')} className="gd-btn gd-btn-primary py-2.5 text-base">
              {t.resume}
            </button>
            {!hud.onlineRoom && (
              <button onClick={() => engine.startRun(hud.mode, hud.difficulty)} className="gd-btn gd-btn-secondary py-2 text-sm">
                {t.restart}
              </button>
            )}
            <button onClick={() => engine.setScreen('settings')} className="gd-btn gd-btn-secondary py-2 text-sm">
              {t.settings}
            </button>
            <button onClick={() => (hud.onlineRoom ? engine.leaveOnlineRoom() : engine.setScreen('title'))} className="gd-btn gd-btn-secondary py-2 text-sm">
              {hud.onlineRoom ? t.leaveRoom : t.quitTitle}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // WAVE FIELD UPGRADE PICKER (1 of 3 cards)
  if (hud.screen === 'upgrade') {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-40 bg-[#0b0f14]/82 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="w-full max-w-3xl text-center">
          <div className="text-xs font-display font-bold tracking-[0.22em] text-[#22d3ee]">
            {t.wave} {hud.wave} CLEARED
          </div>
          <h2 className="font-display font-extrabold text-4xl tracking-wider text-[#eef4f8] mt-1">{t.pickUpgrade}</h2>
          <p className="text-xs text-[#93a3b5] mb-5">{t.pickOne}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {hud.upgradeChoices.map((u) => (
              <button
                key={u.id}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  engine.pickUpgrade(u.id);
                }}
                className="gd-panel p-5 text-left flex flex-col justify-between min-h-[146px] cursor-pointer hover:border-[#22d3ee]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] font-display font-bold tracking-widest text-[#22d3ee]">
                    <span>{u.category.toUpperCase()}</span>
                    <Shield size={13} />
                  </div>
                  <div className="font-display font-extrabold text-2xl text-[#eef4f8] mt-2 leading-tight">{u.name}</div>
                  <div className="text-xs text-[#93a3b5] mt-1.5">{u.summary}</div>
                </div>
                <div className="font-mono-tab text-xs font-bold text-[#e52d3c] mt-4">{u.statDelta}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // RESULTS
  if (hud.screen === 'results') {
    if (hud.onlineRoom) {
      const room = hud.onlineRoom;
      const isHost = room.hostId === hud.localPlayerId;
      const winnerLabel =
        room.winner === 'draw'
          ? 'DRAW'
          : room.winner === 'blue'
            ? t.blueTeam
            : t.redTeam;
      const sorted = [...room.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      return (
        <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-40 bg-[#0b0f14]/88 flex items-center justify-center p-4 safe-pad overflow-auto">
          <div className="gd-panel w-full max-w-lg p-6 text-center">
            <div
              className="font-display font-extrabold text-4xl tracking-wider"
              style={{ color: room.winner === 'blue' ? '#22d3ee' : room.winner === 'red' ? '#e52d3c' : '#eef4f8' }}
            >
              {winnerLabel}
            </div>
            <div className="flex items-center justify-center gap-6 my-4 font-mono-tab">
              <div className="text-3xl font-extrabold text-[#22d3ee]">{room.scores.blue}</div>
              <div className="text-xs text-[#93a3b5]">VS</div>
              <div className="text-3xl font-extrabold text-[#e52d3c]">{room.scores.red}</div>
            </div>
            <div className="space-y-1 mb-5 text-xs font-mono-tab text-left">
              {sorted.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-3 py-1.5 bg-white/5">
                  <span style={{ color: p.team === 'blue' ? '#22d3ee' : '#ff6b77' }} className="font-bold">
                    {p.name}
                  </span>
                  <span className="text-[#eef4f8]">
                    {p.kills} K / {p.deaths} D
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {isHost && (
                <button onClick={() => engine.returnOnlineLobby()} className="gd-btn gd-btn-primary py-2.5 text-base">
                  {t.online} LOBBY
                </button>
              )}
              <button onClick={() => engine.leaveOnlineRoom()} className="gd-btn gd-btn-secondary py-2 text-sm">
                {t.leaveRoom}
              </button>
            </div>
          </div>
        </div>
      );
    }

    const victory = hud.waveState === 'victory';
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-40 bg-[#0b0f14]/88 flex items-center justify-center p-4 safe-pad">
        <div className="gd-panel w-full max-w-md p-6 text-center">
          <div className={`font-display font-extrabold text-4xl tracking-wider ${victory ? 'text-[#22d3ee]' : 'text-[#e52d3c]'}`}>
            {victory ? t.victory : t.defeat}
          </div>
          <div className="grid grid-cols-2 gap-3 my-5 text-sm font-mono-tab">
            <div className="gd-panel-sm p-2.5">
              <div className="text-[10px] text-[#93a3b5]">{t.score}</div>
              <div className="font-bold text-xl text-[#eef4f8]">{hud.score.toLocaleString()}</div>
            </div>
            <div className="gd-panel-sm p-2.5">
              <div className="text-[10px] text-[#93a3b5]">{t.wave}</div>
              <div className="font-bold text-xl text-[#22d3ee]">{hud.wave}</div>
            </div>
            <div className="gd-panel-sm p-2.5">
              <div className="text-[10px] text-[#93a3b5]">{t.kills}</div>
              <div className="font-bold text-xl text-[#eef4f8]">{hud.kills}</div>
            </div>
            <div className="gd-panel-sm p-2.5">
              <div className="text-[10px] text-[#93a3b5]">ACCURACY</div>
              <div className="font-bold text-xl text-[#eef4f8]">{hud.accuracy}%</div>
            </div>
          </div>
          <div className="text-xs font-mono-tab text-[#22d3ee] mb-4">
            +{hud.xpGained} XP · LVL {hud.newLevel}
          </div>
          <div className="flex flex-col gap-2">
            <button onClick={() => engine.startRun(hud.mode, hud.difficulty)} className="gd-btn gd-btn-primary py-2.5 text-base">
              {t.restart}
            </button>
            <button onClick={() => engine.setScreen('title')} className="gd-btn gd-btn-secondary py-2 text-sm">
              {t.quitTitle}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
