import React, { useEffect, useRef, useState } from 'react';
import lobbyPassBanner from '../assets/images/lobby_pass_banner_1798013796594.jpg';
import lobbyShopBanner from '../assets/images/lobby_shop_banner_1798013796699.jpg';
import lobbyMapThumb from '../assets/images/lobby_map_thumb_1798013796185.jpg';
import { LobbySocialState } from './AuthGate';
import { GameEngine } from '../core/engine';
import {
  Difficulty,
  GameMode,
  GLOVE_STYLES,
  GloveStyleId,
  HudSnapshot,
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
  Check,
  ChevronLeft,
  Coins,
  Copy,
  Crosshair,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Settings,
  Share2,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';

interface MenusProps {
  engine: GameEngine;
  hud: HudSnapshot;
  settings: SettingsData;
  layout: TouchButtonLayout[];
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
  const [shopTab, setShopTab] = useState<'operators' | 'skins' | 'weapons'>('operators');
  const [previewOp, setPreviewOp] = useState<OperatorId>(engine.progression.selectedOperator);
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(engine.progression.selectedPrimary);
  const [previewSkin, setPreviewSkin] = useState<WeaponFinishId>(engine.progression.selectedFinish);
  const [redeemInput, setRedeemInput] = useState('');
  const [shopMsg, setShopMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sharedLink, setSharedLink] = useState(false);
  const [copiedLobbyId, setCopiedLobbyId] = useState(false);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);
  const dragRotateRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });
  const prevScreenRef = useRef<string>(hud.screen);
  const [socialState, setSocialState] = useState<LobbySocialState>({
    signedIn: false,
    displayName: '',
    photoURL: '',
    playerId: '',
    friends: [],
    incomingCount: 0,
    inviteCount: 0,
    badgeCount: 0,
    syncState: 'idle',
  });

  useEffect(() => {
    const onSocial = (e: Event) => {
      const custom = e as CustomEvent<LobbySocialState>;
      if (custom.detail) setSocialState(custom.detail);
    };
    window.addEventListener('ashfall:social-state', onSocial);
    window.dispatchEvent(new CustomEvent('ashfall:request-social-state'));
    return () => window.removeEventListener('ashfall:social-state', onSocial);
  }, []);

  // Reset Shop preview state cleanly whenever entering Shop
  useEffect(() => {
    const prev = prevScreenRef.current;
    prevScreenRef.current = hud.screen;
    if (hud.screen === 'shop' && prev !== 'shop') {
      setPreviewOp(engine.progression.selectedOperator);
      setPreviewWeapon(engine.progression.selectedPrimary);
      setPreviewSkin(engine.progression.selectedFinish);
      setShopMsg(null);
    } else if (prev === 'shop' && hud.screen !== 'shop') {
      engine.clearShowcasePreview();
    }
  }, [hud.screen, engine]);

  // Keep live 3D showcase synchronized with the currently previewed Shop item
  useEffect(() => {
    if (hud.screen !== 'shop') return;
    const focus: 'operator' | 'skin' = shopTab === 'operators' ? 'operator' : 'skin';
    engine.setShowcasePreview(previewOp, previewWeapon, previewSkin, focus);
  }, [hud.screen, shopTab, previewOp, previewWeapon, previewSkin, engine]);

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
          <div className="h-full bg-[#22d3ee]" style={{ width: `${Math.round(hud.progress * 100)}%` }} />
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

  // TITLE SCREEN — 5-Operator Tactical Squad Lobby with real profile, friends, shop, mode & play wiring
  if (hud.screen === 'title') {
    const playerName = socialState.displayName || settings.playerName || 'Player1';
    const xpPerLevel = 500;
    const xpPct = Math.min(100, Math.round(((prog.xp % xpPerLevel) / xpPerLevel) * 100));
    const displayCoins = prog.coins.toLocaleString();
    const activeOp = OPERATORS[prog.selectedOperator] || OPERATORS.vex;

    const handleShareGame = async () => {
      const shareUrl = window.location.origin;
      const shareText = isRtl
        ? 'جرّب لعبة ASHFALL: ZERO — شوتر تكتيكي ثلاثي الأبعاد مع لعب جماعي أونلاين!'
        : 'Play ASHFALL: ZERO — 3D Tactical Desert FPS with 4v4 Online Multiplayer!';
      try {
        if (navigator.share) {
          await navigator.share({ title: 'ASHFALL: ZERO', text: shareText, url: shareUrl });
        } else {
          await navigator.clipboard?.writeText(shareUrl);
        }
      } catch {
        await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      }
      setSharedLink(true);
      window.setTimeout(() => setSharedLink(false), 1800);
    };

    const handleCopyPlayerId = async () => {
      if (!socialState.playerId) return;
      try {
        await navigator.clipboard.writeText(socialState.playerId);
        setCopiedLobbyId(true);
        window.setTimeout(() => setCopiedLobbyId(false), 1600);
      } catch {
        // ignore
      }
    };

    const activeRoom = hud.onlineRoom;
    const squadMates = activeRoom
      ? activeRoom.players.filter((p) => p.id !== hud.localPlayerId).slice(0, 4)
      : [];
    const isRoomHost = Boolean(activeRoom && activeRoom.hostId === hud.localPlayerId);
    const blueCount = activeRoom ? activeRoom.players.filter((p) => p.team === 'blue').length : 0;
    const redCount = activeRoom ? activeRoom.players.filter((p) => p.team === 'red').length : 0;
    const canStartRoom =
      isRoomHost &&
      blueCount >= (activeRoom?.minPerTeam || 1) &&
      redCount >= (activeRoom?.minPerTeam || 1);

    const handleCopyRoomCode = async () => {
      if (!activeRoom) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${activeRoom.code}`;
      try {
        await navigator.clipboard?.writeText(url);
      } catch {
        // ignore
      }
      setCopiedRoomCode(true);
      window.setTimeout(() => setCopiedRoomCode(false), 1600);
    };

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="fixed inset-0 z-30 bg-transparent overflow-hidden select-none flex flex-col justify-between pointer-events-none"
      >
        {/* Interactive transparent backdrop so player can drag-rotate the live 3D operator */}
        <div
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className="absolute inset-0 z-10 pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Subtle edge-only vignette scrims keeping the center live 3D desert stage crisp */}
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,19,24,0.74) 0%, rgba(16,19,24,0) 19%, rgba(16,19,24,0) 76%, rgba(12,15,19,0.88) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background: isRtl
              ? 'linear-gradient(270deg, rgba(14,17,21,0.44) 0%, rgba(14,17,21,0) 24%, rgba(14,17,21,0) 74%, rgba(14,17,21,0.52) 100%)'
              : 'linear-gradient(90deg, rgba(14,17,21,0.44) 0%, rgba(14,17,21,0) 24%, rgba(14,17,21,0) 74%, rgba(14,17,21,0.52) 100%)',
          }}
        />

        {/* TOP BAR — Player Profile/Level on start side, Live Room Bar center, Coins & Quick Actions on end side */}
        <header className="relative z-20 pointer-events-auto flex items-center justify-between gap-2 px-2.5 sm:px-5 pt-2 pb-1.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() =>
                socialState.signedIn
                  ? void handleCopyPlayerId()
                  : window.dispatchEvent(new CustomEvent('ashfall:open-auth'))
              }
              className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-[2px] border border-white/30 bg-[#2a313a] overflow-hidden cursor-pointer hover:border-white/60 transition flex items-center justify-center"
              aria-label={isRtl ? 'حساب اللاعب' : 'Player account'}
            >
              {socialState.photoURL ? (
                <img
                  src={socialState.photoURL}
                  alt={playerName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display font-extrabold text-base sm:text-lg text-[#f5c542]">
                  {playerName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </button>

            <div className="flex flex-col min-w-0 leading-tight">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    !socialState.signedIn &&
                    window.dispatchEvent(new CustomEvent('ashfall:open-auth'))
                  }
                  className="text-xs sm:text-sm font-bold text-[#eef4f8] truncate max-w-[130px] sm:max-w-[200px] hover:text-white cursor-pointer text-start"
                >
                  {playerName}
                </button>
                {socialState.signedIn ? (
                  <button
                    type="button"
                    onClick={() => void handleCopyPlayerId()}
                    dir="ltr"
                    className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono-tab text-[#93a3b5] hover:text-[#eef4f8] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{copiedLobbyId ? (isRtl ? 'تم النسخ' : 'COPIED') : socialState.playerId}</span>
                    {copiedLobbyId ? <Check size={10} className="text-[#4ade80]" /> : <Copy size={10} />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-auth'))}
                    className="hidden sm:inline-flex text-[10px] font-bold text-[#22d3ee] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isRtl ? 'تسجيل الدخول' : 'Sign in'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 mt-0.5">
                <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border border-white/50 text-[9px] sm:text-[10px] font-mono-tab font-bold text-white flex items-center justify-center shrink-0">
                  {prog.level}
                </span>
                <div className="w-20 sm:w-28 h-[3px] bg-white/20 overflow-hidden">
                  <div className="h-full bg-[#eef4f8]" style={{ width: `${xpPct}%` }} />
                </div>
                <span className="hidden md:inline text-[10px] font-mono-tab text-white/60 whitespace-nowrap">
                  {activeOp.name}
                </span>
              </div>
            </div>
          </div>

          {activeRoom && (
            <div className="hidden md:flex items-center gap-1.5 bg-[#12171e]/88 border border-[#22d3ee]/45 px-2.5 py-1 text-[11px] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
              <span dir="ltr" className="font-mono-tab font-extrabold text-[#22d3ee] tracking-wider">
                {activeRoom.code}
              </span>
              <span className="text-white/55 font-mono-tab">
                {activeRoom.players.length}/{activeRoom.maxPerTeam * 2}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyRoomCode()}
                className="px-1.5 py-0.5 bg-white/10 hover:bg-white/20 text-[#eef4f8] flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                title={isRtl ? 'نسخ رابط الدعوة' : 'Copy invite link'}
              >
                {copiedRoomCode ? <Check size={10} className="text-[#4ade80]" /> : <Copy size={10} />}
                <span>{copiedRoomCode ? (isRtl ? 'تم' : 'OK') : isRtl ? 'نسخ' : 'COPY'}</span>
              </button>
              <button
                type="button"
                onClick={() => engine.setScreen('online_lobby')}
                className="px-1.5 py-0.5 bg-white/10 hover:bg-white/20 text-[#eef4f8] text-[10px] font-bold cursor-pointer"
              >
                {isRtl ? 'الفرق' : 'TEAMS'}
              </button>
              {isRoomHost && (
                <button
                  type="button"
                  disabled={!canStartRoom}
                  onClick={() => engine.startOnlineMatch()}
                  className="px-2 py-0.5 bg-[#529e3b] hover:bg-[#5eb344] disabled:opacity-40 text-white text-[10px] font-extrabold cursor-pointer"
                >
                  {isRtl ? 'ابدأ' : 'START'}
                </button>
              )}
              <button
                type="button"
                onClick={() => engine.leaveOnlineRoom()}
                className="px-1.5 py-0.5 bg-[#e52d3c]/25 hover:bg-[#e52d3c]/45 text-[#ff9ca4] text-[10px] font-bold cursor-pointer"
              >
                {isRtl ? 'خروج' : 'LEAVE'}
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-friends'))}
              className="sm:hidden relative h-8 px-2 bg-[#161a20]/80 border border-white/20 text-[#eef4f8] flex items-center gap-1 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
              aria-label={isRtl ? 'الأصدقاء' : 'Friends'}
            >
              <Users size={13} className="text-[#e2e8f0]" />
              {socialState.badgeCount > 0 && (
                <span className="min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#e52d3c] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {socialState.badgeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => engine.setScreen('shop')}
              dir="ltr"
              className="h-8 px-2.5 sm:px-3 bg-[#161a20]/70 hover:bg-[#1f252d]/90 border border-white/15 flex items-center gap-1.5 text-xs sm:text-sm font-mono-tab font-bold text-[#eef4f8] cursor-pointer whitespace-nowrap shrink-0 transition"
              aria-label={t.shop}
            >
              <Coins size={14} className="text-[#f5c542]" />
              <span>{displayCoins}</span>
              <Plus size={12} className="text-white/60" />
            </button>

            <button
              type="button"
              onClick={() => void handleShareGame()}
              className="h-8 w-8 bg-[#161a20]/70 hover:bg-[#1f252d]/90 border border-white/15 text-[#eef4f8] flex items-center justify-center cursor-pointer shrink-0 transition"
              aria-label={isRtl ? 'مشاركة اللعبة' : 'Share game'}
            >
              {sharedLink ? <Check size={14} className="text-[#4ade80]" /> : <Share2 size={14} />}
            </button>

            <button
              type="button"
              onClick={() => engine.setScreen('settings')}
              className="h-8 w-8 bg-[#161a20]/70 hover:bg-[#1f252d]/90 border border-white/15 text-[#eef4f8] flex items-center justify-center cursor-pointer shrink-0 transition"
              aria-label={t.sensitivity}
            >
              <Settings size={14} />
            </button>

            {socialState.signedIn && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('ashfall:sign-out'))}
                className="hidden sm:flex h-8 w-8 bg-[#161a20]/70 hover:bg-[#3f1c20]/90 border border-white/15 text-white/70 hover:text-[#ff8a94] items-center justify-center cursor-pointer shrink-0 transition"
                aria-label={isRtl ? 'تسجيل الخروج' : 'Sign out'}
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </header>

        {/* MIDDLE 3-COLUMN ARENA — Friends Panel | Live 3D Operator & Squad Center | Action Banners & PLAY */}
        <main className="relative z-20 pointer-events-none flex-1 min-h-0 flex items-stretch justify-between px-2.5 sm:px-5 py-1.5 sm:py-2.5 gap-2">
          {/* LEFT: Friends Panel matching reference translucent slate sidebar (no backdrop-blur over WebGL) */}
          <aside className="pointer-events-auto hidden sm:flex flex-col w-[166px] md:w-[205px] lg:w-[235px] max-h-[420px] self-center bg-[#14181d]/82 border border-white/15 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-2 border-b border-white/15 bg-black/25">
              <div className="flex items-center gap-1.5 text-[11px] md:text-xs font-bold text-[#eef4f8]">
                <Users size={13} className="text-white/80" />
                <span>{isRtl ? 'الأصدقاء' : 'Friends'}</span>
              </div>
              {socialState.badgeCount > 0 ? (
                <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#e52d3c] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {socialState.badgeCount}
                </span>
              ) : (
                <span className="text-[10px] font-mono-tab text-white/50">
                  {socialState.friends.length}
                </span>
              )}
            </div>

            {socialState.inviteCount > 0 && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-friends'))}
                className="w-full px-2.5 py-2 bg-[#f5c542]/18 hover:bg-[#f5c542]/28 border-b border-[#f5c542]/45 text-start flex items-center justify-between gap-2 cursor-pointer transition"
              >
                <span className="text-[10px] md:text-[11px] font-bold text-[#fde68a] truncate">
                  {isRtl
                    ? `${socialState.inviteCount} دعوة انضمام!`
                    : `${socialState.inviteCount} match invite${socialState.inviteCount > 1 ? 's' : ''}!`}
                </span>
                <span className="px-1.5 py-0.5 bg-[#529e3b] text-white text-[9px] font-extrabold shrink-0">
                  {isRtl ? 'قبول' : 'JOIN'}
                </span>
              </button>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/10">
              {socialState.friends.length > 0 ? (
                socialState.friends.slice(0, 6).map((f) => {
                  const inRoom = squadMates.some((m) => m.name === f.name);
                  return (
                    <button
                      key={f.uid}
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-friends'))}
                      className="w-full px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-white/10 transition cursor-pointer text-start"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 shrink-0 rounded-[2px] bg-[#262d36] border border-white/20 flex items-center justify-center font-display font-bold text-xs text-[#f5c542]">
                          {f.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="text-[11px] font-bold text-[#eef4f8] truncate">{f.name}</div>
                          <div dir="ltr" className="text-[9px] font-mono-tab text-white/50 truncate">
                            {inRoom ? (isRtl ? 'في الغرفة' : 'In squad') : f.playerId}
                          </div>
                        </div>
                      </div>
                      {inRoom ? (
                        <span className="w-2 h-2 rounded-full bg-[#4ade80] shrink-0" />
                      ) : (
                        <span className="text-[9px] font-bold text-[#f5c542] shrink-0">
                          {isRtl ? 'دعوة' : 'INV'}
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-4 flex flex-col items-center justify-center text-center gap-2">
                  <UserPlus size={20} className="text-white/35" />
                  <p className="text-[10px] md:text-[11px] leading-snug text-white/65">
                    {socialState.signedIn
                      ? isRtl
                        ? 'أضف أصدقاءك عبر الأيدي للعب معهم أونلاين'
                        : 'Add friends by Player ID to squad up'
                      : isRtl
                        ? 'سجّل الدخول بحساب Google لإضافة الأصدقاء'
                        : 'Sign in with Google to add friends'}
                  </p>
                  {!socialState.signedIn && (
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-auth'))}
                      className="text-[10px] font-bold text-[#22d3ee] hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      {isRtl ? 'تسجيل الدخول الآن' : 'Sign in now'}
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-friends'))}
              className="w-full px-2.5 py-2 bg-white/[0.08] hover:bg-white/[0.15] border-t border-white/15 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#eef4f8] cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <UserPlus size={12} />
              <span>{isRtl ? 'إضافة أصدقاء' : 'Find friends'}</span>
            </button>
          </aside>

          {/* CENTER: Uncluttered viewport revealing the live animated 3D operator & squadmates */}
          <div className="flex-1 min-w-0 pointer-events-none flex flex-col justify-between items-center py-1">
            {activeRoom && (
              <div className="md:hidden pointer-events-auto flex items-center gap-1.5 bg-[#12171e]/90 border border-[#22d3ee]/45 px-2 py-1 text-[10px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                <span dir="ltr" className="font-mono-tab font-extrabold text-[#22d3ee]">
                  {activeRoom.code}
                </span>
                <button
                  type="button"
                  onClick={() => engine.setScreen('online_lobby')}
                  className="px-1.5 py-0.5 bg-white/10 text-white font-bold cursor-pointer"
                >
                  {isRtl ? 'الفرق' : 'TEAMS'}
                </button>
                {isRoomHost && canStartRoom && (
                  <button
                    type="button"
                    onClick={() => engine.startOnlineMatch()}
                    className="px-1.5 py-0.5 bg-[#529e3b] text-white font-extrabold cursor-pointer"
                  >
                    {isRtl ? 'ابدأ' : 'START'}
                  </button>
                )}
              </div>
            )}
            <div className="text-[10px] font-mono-tab text-white/55 tracking-wide hidden sm:block">
              {isRtl ? 'اسحب لتدوير الشخصية' : 'DRAG TO ROTATE'}
            </div>
          </div>

          {/* RIGHT: Stacked Event/Online, Training, Visit Shop, Mode Card & Emerald PLAY CTA */}
          <aside className="pointer-events-auto flex flex-col justify-end gap-1.5 sm:gap-2 w-[172px] sm:w-[196px] md:w-[228px] lg:w-[260px] shrink-0 self-end">
            {/* Banner 1: Tactical Gloves Blue Mist -> 4v4 Online Rooms */}
            <button
              type="button"
              onClick={() => engine.setScreen('online_lobby')}
              className="group relative h-[52px] sm:h-[62px] lg:h-[86px] w-full overflow-hidden border border-[#4f86c6]/45 hover:border-[#7fb3f0]/80 bg-[#0d1c33] cursor-pointer text-start transition"
            >
              <img
                src={lobbyPassBanner}
                alt={isRtl ? 'اللعب الجماعي أونلاين' : 'Online 4v4 tactical rooms'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-left group-hover:scale-[1.03] transition duration-300"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: isRtl
                    ? 'linear-gradient(90deg, rgba(10,24,48,0.88) 0%, rgba(10,24,48,0.35) 58%, rgba(10,24,48,0.12) 100%)'
                    : 'linear-gradient(270deg, rgba(10,24,48,0.88) 0%, rgba(10,24,48,0.35) 58%, rgba(10,24,48,0.12) 100%)',
                }}
              />
              <div className="absolute inset-0 px-2.5 py-1.5 flex flex-col justify-between items-end">
                <span className="font-display font-extrabold text-sm sm:text-base lg:text-xl tracking-wide text-white leading-none drop-shadow">
                  {isRtl ? 'أونلاين 4×4' : '4V4 ONLINE'}
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold tracking-wider uppercase text-[#bfdbfe] whitespace-nowrap">
                  {isRtl ? 'غرف الفريق' : 'SQUAD ROOMS'}
                </span>
              </div>
            </button>

            {/* Compact Middle Utility Strip -> Instant Training / Sensitivity */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => engine.startRun('assault', selDiff)}
                className="h-[30px] sm:h-[34px] lg:h-[40px] bg-[#161a20]/82 hover:bg-[#222831] border border-white/15 px-2 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-[#eef4f8] cursor-pointer whitespace-nowrap shrink-0 transition"
              >
                <Crosshair size={12} className="text-[#e2e8f0]" />
                <span>{t.training}</span>
              </button>
              <button
                type="button"
                onClick={() => engine.setScreen('settings')}
                className="h-[30px] sm:h-[34px] lg:h-[40px] bg-[#161a20]/82 hover:bg-[#222831] border border-white/15 px-2 flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-[#eef4f8] cursor-pointer whitespace-nowrap shrink-0 transition"
              >
                <Sliders size={12} className="text-[#e2e8f0]" />
                <span>{t.sensitivity}</span>
              </button>
            </div>

            {/* Banner 2: Gold Bullion Purple Vault -> Visit Shop */}
            <button
              type="button"
              onClick={() => engine.setScreen('shop')}
              className="group relative h-[48px] sm:h-[58px] lg:h-[78px] w-full overflow-hidden border border-[#8b5cf6]/35 hover:border-[#f5c542]/70 bg-[#1c1329] cursor-pointer text-start transition"
            >
              <img
                src={lobbyShopBanner}
                alt={isRtl ? 'متجر الأسلحة والشخصيات' : 'Visit Shop vault'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition duration-300"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(20,12,32,0.08) 0%, rgba(16,10,26,0.82) 100%)',
                }}
              />
              <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-tab text-[#fde68a] flex items-center gap-1">
                  <ShoppingBag size={11} />
                  {WEAPONS[prog.selectedPrimary].name}
                </span>
                <span className="text-[11px] sm:text-xs font-extrabold tracking-wide text-white whitespace-nowrap">
                  {isRtl ? 'المتجر' : 'Visit Shop'}
                </span>
              </div>
            </button>

            {/* Change Mode Card with Desert Courtyard Thumbnail */}
            <button
              type="button"
              onClick={() => engine.setScreen('mode')}
              className="group relative h-[44px] sm:h-[50px] lg:h-[58px] w-full flex overflow-hidden border border-white/20 hover:border-white/50 bg-[#161a20] cursor-pointer text-start transition"
            >
              <div className="w-[54px] sm:w-[62px] shrink-0 bg-[#12161b]/95 border-e border-white/15 px-1.5 flex items-center justify-center text-center leading-[1.1] text-[9px] sm:text-[10px] font-bold uppercase text-white/85">
                {isRtl ? 'تغيير الوضع' : 'CHANGE MODE'}
              </div>
              <div className="relative flex-1 min-w-0 overflow-hidden">
                <img
                  src={lobbyMapThumb}
                  alt={isRtl ? 'خريطة قاعدة الجو' : 'Desert sandstone courtyard map'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center group-hover:scale-[1.04] transition duration-300"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: isRtl
                      ? 'linear-gradient(270deg, rgba(16,19,24,0.9) 0%, rgba(16,19,24,0.58) 55%, rgba(16,19,24,0.22) 100%)'
                      : 'linear-gradient(90deg, rgba(16,19,24,0.9) 0%, rgba(16,19,24,0.58) 55%, rgba(16,19,24,0.22) 100%)',
                  }}
                />
                <div className="absolute inset-0 px-2 flex flex-col justify-center leading-tight">
                  <div className="font-display font-extrabold text-xs sm:text-sm tracking-wide text-white uppercase truncate">
                    {t[selMode]}
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-[#e2e8f0]/80 truncate">
                    {isRtl ? `القاعدة · ${t[selDiff]}` : `Airbase · ${t[selDiff]}`}
                  </div>
                </div>
              </div>
            </button>

            {/* Primary Emerald Green PLAY Button matching reference */}
            <button
              type="button"
              onClick={() => engine.startRun(selMode, selDiff)}
              className="w-full h-[42px] sm:h-[48px] lg:h-[56px] bg-[#529e3b] hover:bg-[#5eb344] active:scale-[0.99] border-t border-[#91df77]/70 border-b-2 border-[#2f661f] text-white font-display font-extrabold text-xl sm:text-2xl tracking-[0.12em] uppercase shadow-[0_6px_18px_rgba(0,0,0,0.45)] cursor-pointer flex items-center justify-center whitespace-nowrap shrink-0 transition"
            >
              {isRtl ? 'العب' : 'PLAY'}
            </button>
          </aside>
        </main>

        {/* BOTTOM FOOTER BAR — Live Joined Squad Slots & Invite Callout */}
        <footer className="relative z-20 pointer-events-auto bg-[#0f1216]/85 border-t border-white/10 px-3 sm:px-6 py-1.5 sm:py-2 flex flex-col items-center justify-center gap-1">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 4 }).map((_, idx) => {
              const mate = squadMates[idx];
              const mateOp =
                mate && mate.operator && Object.prototype.hasOwnProperty.call(OPERATORS, mate.operator)
                  ? OPERATORS[mate.operator as OperatorId]
                  : null;
              return (
                <button
                  key={mate ? mate.id : `slot-${idx}`}
                  type="button"
                  onClick={() =>
                    mate
                      ? engine.setScreen('online_lobby')
                      : window.dispatchEvent(new CustomEvent('ashfall:open-friends'))
                  }
                  title={
                    mate
                      ? `${mate.name}${mateOp ? ` · ${mateOp.name}` : ''}`
                      : isRtl
                        ? 'دعوة صديق'
                        : 'Invite friend'
                  }
                  className={`h-6 sm:h-7 px-1.5 min-w-[26px] sm:min-w-[28px] rounded-[2px] border flex items-center justify-center gap-1 cursor-pointer transition ${
                    mate
                      ? mate.team === 'blue'
                        ? 'bg-[#122634] border-[#22d3ee]/70 text-[10px] font-bold text-[#e0f9ff]'
                        : 'bg-[#2c1518] border-[#e52d3c]/70 text-[10px] font-bold text-[#ffd5d8]'
                      : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/20 text-white/55 hover:text-white'
                  }`}
                >
                  {mate ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80] shrink-0" />
                      <span className="max-w-[74px] truncate">{mate.name}</span>
                    </>
                  ) : (
                    <Plus size={12} />
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('ashfall:open-friends'))}
            className="text-[10px] sm:text-xs font-display font-bold tracking-[0.08em] uppercase text-white/90 hover:text-white cursor-pointer whitespace-nowrap"
          >
            {activeRoom && squadMates.length > 0 ? (
              isRtl ? (
                <>
                  في الغرفة <span className="text-[#4ade80]">{activeRoom.players.length}</span> لاعبين · ادعُ المزيد
                </>
              ) : (
                <>
                  <span className="text-[#4ade80]">{activeRoom.players.length}</span> IN SQUAD · INVITE MORE{' '}
                  <span className="text-[#f5c542]">FRIENDS</span>
                </>
              )
            ) : isRtl ? (
              <>
                ادعُ <span className="text-[#f5c542]">أصدقاءك</span> للانضمام إلى الغرفة
              </>
            ) : (
              <>
                INVITE YOUR <span className="text-[#f5c542]">FRIENDS</span> TO JOIN A LOBBY
              </>
            )}
          </button>
        </footer>
      </div>
    );
  }

  // MODE & DIFFICULTY SELECT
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
              <ChevronLeft size={14} /> {t.back}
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

          {/* Local Leaderboard */}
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
              <ChevronLeft size={14} /> {room ? t.leaveRoom : t.back}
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
                {/* BLUE TEAM */}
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

                {/* RED TEAM */}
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

  // SHOP — Live 3D Pre-Purchase Preview for Operators, Tiered Weapon Skins & Weapons
  if (hud.screen === 'shop') {
    const tiers: SkinTier[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const allWeaponIds: WeaponId[] = ['vx9', 'breaker12', 'sparrow', 'longbow', 'skylance'];
    const shortWeaponLabel: Record<WeaponId, string> = {
      vx9: 'VX-9',
      breaker12: 'B-12',
      sparrow: 'SPW',
      longbow: 'LGB',
      skylance: 'SKY',
    };

    const handleRedeem = () => {
      const res = engine.redeemCode(redeemInput);
      setShopMsg({ ok: res.ok, text: res.message });
      if (res.ok) setRedeemInput('');
    };

    const handleBuyOrEquipOp = (id: OperatorId) => {
      const res = engine.buyOrEquipOperator(id);
      if (!res.ok && res.reason) setShopMsg({ ok: false, text: res.reason });
      else {
        setPreviewOp(id);
        setShopMsg({
          ok: true,
          text: isRtl ? `تم تجهيز ${OPERATORS[id].name}` : `${OPERATORS[id].name} equipped`,
        });
      }
    };

    const handleBuyOrEquipSkin = (id: WeaponFinishId) => {
      const res = engine.buyOrEquipSkin(id);
      if (!res.ok && res.reason) setShopMsg({ ok: false, text: res.reason });
      else {
        setPreviewSkin(id);
        setShopMsg({
          ok: true,
          text: isRtl ? `تم تجهيز سكن ${WEAPON_FINISHES[id].name}` : `${WEAPON_FINISHES[id].name} equipped`,
        });
      }
    };

    const handleEquipWeapon = (id: WeaponId) => {
      const w = WEAPONS[id];
      if (prog.level < w.unlockLevel) {
        setShopMsg({
          ok: false,
          text: isRtl ? `يتطلب المستوى ${w.unlockLevel}` : `Requires level ${w.unlockLevel}`,
        });
        return;
      }
      engine.updateCosmetics(id, prog.selectedFinish, prog.selectedGlove);
      setPreviewWeapon(id);
      setShopMsg({
        ok: true,
        text: isRtl ? `تم تجهيز ${w.name}` : `${w.name} equipped`,
      });
    };

    const selOp = OPERATORS[previewOp] || OPERATORS.vex;
    const selOpOwned = prog.ownedOperators.includes(previewOp);
    const selOpEquipped = prog.selectedOperator === previewOp;
    const selOpTier = TIER_META[selOp.tier];

    const selSkin = WEAPON_FINISHES[previewSkin] || WEAPON_FINISHES.standard;
    const selSkinOwned = prog.ownedSkins.includes(previewSkin);
    const selSkinEquipped = prog.selectedFinish === previewSkin;
    const selSkinTier = TIER_META[selSkin.tier];

    const selWep = WEAPONS[previewWeapon] || WEAPONS.vx9;
    const selWepUnlocked = prog.level >= selWep.unlockLevel;
    const selWepEquipped = prog.selectedPrimary === previewWeapon;

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="fixed inset-0 z-30 flex items-stretch justify-between p-2.5 sm:p-4 safe-pad pointer-events-none overflow-hidden"
      >
        {/* Drag-to-rotate live 3D showcase backdrop */}
        <div
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className="fixed inset-0 z-0 pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        />
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            background: isRtl
              ? 'linear-gradient(270deg, rgba(11,15,20,0.88) 0%, rgba(11,15,20,0.42) 38%, rgba(11,15,20,0) 70%)'
              : 'linear-gradient(90deg, rgba(11,15,20,0.88) 0%, rgba(11,15,20,0.42) 38%, rgba(11,15,20,0) 70%)',
          }}
        />

        {/* LEFT COMPACT CATALOG (No backdrop-blur over WebGL) */}
        <div className="relative z-10 w-full max-w-[300px] sm:max-w-[360px] lg:max-w-[430px] max-h-full bg-[#10151c]/90 border border-white/15 shadow-2xl flex flex-col p-3 sm:p-4 pointer-events-auto overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2.5 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag size={18} className="text-[#f5c542] shrink-0" />
              <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-wider text-[#eef4f8] truncate">
                {t.shop}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="bg-[#0b0f14] border border-white/15 px-2 py-1 flex items-center gap-1 text-[11px] font-mono-tab font-bold text-[#eef4f8]">
                <Coins size={13} className="text-[#f5c542]" />
                <span>{prog.coins.toLocaleString()}</span>
              </div>
              <button
                type="button"
                onClick={() => engine.goBackFromSubmenu()}
                className="gd-btn gd-btn-secondary px-2.5 py-1 text-[11px]"
              >
                <ChevronLeft size={13} /> {t.back}
              </button>
            </div>
          </div>

          {/* Redeem Code Box */}
          <div className="bg-[#0b0f14]/85 border border-white/15 p-1.5 mb-2.5 flex items-center gap-1.5 shrink-0">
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

          {/* Category Tabs */}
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

          {/* Scrollable Item Grid — clicking ANY item previews it live in 3D before purchasing */}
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
                      className={`p-2.5 text-start flex flex-col justify-between gap-1.5 border transition cursor-pointer ${
                        active
                          ? 'border-[#f5c542] bg-[#f5c542]/12'
                          : equipped
                            ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                            : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="w-3 h-3 border border-white/40 shrink-0"
                          style={{ backgroundColor: `#${op.visorColor.toString(16).padStart(6, '0')}` }}
                        />
                        <span className="text-[9px] font-mono-tab font-bold" style={{ color: tier.color }}>
                          {isRtl ? tier.labelAr : tier.labelEn}
                        </span>
                      </div>
                      <div className="font-display font-extrabold text-base text-[#eef4f8] leading-tight">
                        {op.name}
                      </div>
                      <div className="text-[10px] font-mono-tab flex items-center justify-between gap-1">
                        {equipped ? (
                          <span className="text-[#22d3ee] font-bold flex items-center gap-0.5">
                            <Check size={10} /> {t.equipped}
                          </span>
                        ) : owned ? (
                          <span className="text-[#86efac] font-bold">{isRtl ? 'مملوك' : 'OWNED'}</span>
                        ) : (
                          <span className="text-[#f5c542] font-bold flex items-center gap-1">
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
                    <div
                      className="text-[10px] font-display font-extrabold tracking-widest mb-1.5 flex items-center gap-1.5"
                      style={{ color: meta.color }}
                    >
                      <span className="w-2 h-2 inline-block" style={{ backgroundColor: meta.color }} />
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
                            className={`p-2 text-start flex flex-col justify-between gap-1.5 border transition cursor-pointer ${
                              active
                                ? 'border-[#f5c542] bg-[#f5c542]/12'
                                : equipped
                                  ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                                  : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-4 h-3 border border-white/40 shrink-0"
                                style={{
                                  background: `linear-gradient(120deg, #${sk.primary.toString(16).padStart(6, '0')} 50%, #${sk.accent.toString(16).padStart(6, '0')} 50%)`,
                                }}
                              />
                              <span className="font-display font-bold text-xs text-[#eef4f8] truncate">
                                {sk.name}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono-tab flex items-center justify-between">
                              {equipped ? (
                                <span className="text-[#22d3ee] font-bold flex items-center gap-0.5">
                                  <Check size={10} /> {t.equipped}
                                </span>
                              ) : owned ? (
                                <span className="text-[#86efac] font-bold">{isRtl ? 'مملوك' : 'OWNED'}</span>
                              ) : (
                                <span className="text-[#f5c542] font-bold flex items-center gap-1">
                                  <Coins size={10} /> {sk.price.toLocaleString()}
                                </span>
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
              <div className="grid grid-cols-1 gap-2">
                {allWeaponIds.map((wid) => {
                  const w = WEAPONS[wid];
                  const unlocked = prog.level >= w.unlockLevel;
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
                      className={`p-2.5 text-start flex items-center justify-between gap-2 border transition cursor-pointer ${
                        active
                          ? 'border-[#f5c542] bg-[#f5c542]/12'
                          : equipped
                            ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                            : 'border-white/15 bg-white/[0.03] hover:border-white/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-base text-[#eef4f8] leading-tight">
                          {w.name}
                        </div>
                        <div className="text-[10px] text-[#93a3b5] truncate">
                          {w.damage} DMG · {w.rpm} RPM
                        </div>
                      </div>
                      <div className="text-[10px] font-mono-tab shrink-0">
                        {equipped ? (
                          <span className="text-[#22d3ee] font-bold">{t.equipped}</span>
                        ) : unlocked ? (
                          <span className="text-[#86efac] font-bold">{isRtl ? 'متاح' : 'UNLOCKED'}</span>
                        ) : (
                          <span className="text-[#ff9ca4] font-bold flex items-center gap-1">
                            <Lock size={10} /> LVL {w.unlockLevel}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Open Live 3D Stage + Floating Preview Inspector & Buy Action */}
        <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between items-end ps-2 pointer-events-none">
          {/* Top-right compact rotate reset hint */}
          <button
            type="button"
            onClick={() => {
              setPreviewOp(prog.selectedOperator);
              setPreviewWeapon(prog.selectedPrimary);
              setPreviewSkin(prog.selectedFinish);
              engine.clearShowcasePreview();
            }}
            className="pointer-events-auto bg-[#10151c]/80 hover:bg-[#1a222d] border border-white/20 px-2.5 py-1.5 text-[10px] font-mono-tab text-white/80 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span>{isRtl ? 'اسحب للتدوير' : 'DRAG TO ROTATE'}</span>
          </button>

          {/* Bottom-right Live Preview Inspector Card */}
          <div className="pointer-events-auto w-full max-w-[300px] sm:max-w-[330px] bg-[#10151c]/92 border border-white/20 shadow-2xl p-3 sm:p-3.5 space-y-2.5">
            {shopTab === 'operators' && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-extrabold text-xl text-[#eef4f8] leading-none">
                        {selOp.name}
                      </span>
                      <span
                        className="text-[10px] font-mono-tab font-bold"
                        style={{ color: selOpTier.color }}
                      >
                        {isRtl ? selOpTier.labelAr : selOpTier.labelEn}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#93a3b5] mt-0.5">
                      {isRtl ? selOp.titleAr : selOp.titleEn}
                    </div>
                  </div>
                  {!selOpOwned && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 border border-[#f5c542]/60 text-[#f5c542] flex items-center gap-1 shrink-0">
                      <Eye size={10} /> {isRtl ? 'معاينة' : 'PREVIEW'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono-tab text-[#22d3ee] font-bold">
                  {isRtl ? selOp.powerAr : selOp.powerEn}
                </div>
                <button
                  type="button"
                  onClick={() => handleBuyOrEquipOp(previewOp)}
                  className={`gd-btn w-full py-2 text-xs ${
                    selOpEquipped ? 'gd-btn-cyan' : selOpOwned ? 'gd-btn-secondary' : 'gd-btn-primary'
                  }`}
                >
                  {selOpEquipped
                    ? t.equipped
                    : selOpOwned
                      ? t.equip
                      : `${t.buy} · ${selOp.price.toLocaleString()}`}
                </button>
              </>
            )}

            {shopTab === 'skins' && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-3 border border-white/40 shrink-0"
                        style={{
                          background: `linear-gradient(120deg, #${selSkin.primary.toString(16).padStart(6, '0')} 50%, #${selSkin.accent.toString(16).padStart(6, '0')} 50%)`,
                        }}
                      />
                      <span className="font-display font-extrabold text-lg text-[#eef4f8] leading-none">
                        {selSkin.name}
                      </span>
                    </div>
                    <div
                      className="text-[11px] font-mono-tab font-bold mt-1"
                      style={{ color: selSkinTier.color }}
                    >
                      {isRtl ? selSkinTier.labelAr : selSkinTier.labelEn} ·{' '}
                      {isRtl ? selSkin.statAr : selSkin.statEn}
                    </div>
                  </div>
                  {!selSkinOwned && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 border border-[#f5c542]/60 text-[#f5c542] flex items-center gap-1 shrink-0">
                      <Eye size={10} /> {isRtl ? 'معاينة' : 'PREVIEW'}
                    </span>
                  )}
                </div>

                {/* Quick weapon switcher chips so players can preview any skin on all 5 weapons */}
                <div className="flex items-center gap-1 flex-wrap">
                  {allWeaponIds.map((wid) => (
                    <button
                      key={wid}
                      type="button"
                      onClick={() => setPreviewWeapon(wid)}
                      className={`px-2 py-0.5 text-[10px] font-mono-tab font-bold border cursor-pointer transition ${
                        previewWeapon === wid
                          ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-white'
                          : 'border-white/15 bg-white/5 text-white/65 hover:text-white'
                      }`}
                    >
                      {shortWeaponLabel[wid]}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleBuyOrEquipSkin(previewSkin)}
                  className={`gd-btn w-full py-2 text-xs ${
                    selSkinEquipped ? 'gd-btn-cyan' : selSkinOwned ? 'gd-btn-secondary' : 'gd-btn-primary'
                  }`}
                >
                  {selSkinEquipped
                    ? t.equipped
                    : selSkinOwned
                      ? t.equip
                      : `${t.buy} · ${selSkin.price.toLocaleString()}`}
                </button>
              </>
            )}

            {shopTab === 'weapons' && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-extrabold text-xl text-[#eef4f8] leading-none">
                      {selWep.name}
                    </div>
                    <div className="text-[11px] text-[#93a3b5] mt-0.5">{selWep.role}</div>
                  </div>
                  {!selWepUnlocked && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 border border-[#f5c542]/60 text-[#f5c542] flex items-center gap-1 shrink-0">
                      <Eye size={10} /> {isRtl ? 'معاينة' : 'PREVIEW'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-tab">
                  <div className="bg-white/5 border border-white/10 px-2 py-1 text-center">
                    <div className="text-white/50">DMG</div>
                    <div className="text-[#eef4f8] font-bold">{selWep.damage}</div>
                  </div>
                  <div className="bg-white/5 border border-white/10 px-2 py-1 text-center">
                    <div className="text-white/50">RPM</div>
                    <div className="text-[#eef4f8] font-bold">{selWep.rpm}</div>
                  </div>
                  <div className="bg-white/5 border border-white/10 px-2 py-1 text-center">
                    <div className="text-white/50">MAG</div>
                    <div className="text-[#eef4f8] font-bold">{selWep.magSize}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!selWepUnlocked}
                  onClick={() => handleEquipWeapon(previewWeapon)}
                  className={`gd-btn w-full py-2 text-xs disabled:opacity-50 ${
                    selWepEquipped ? 'gd-btn-cyan' : selWepUnlocked ? 'gd-btn-primary' : 'gd-btn-secondary'
                  }`}
                >
                  {selWepEquipped
                    ? t.equipped
                    : selWepUnlocked
                      ? t.equip
                      : `${t.locked} · ${t.unlockLv} ${selWep.unlockLevel}`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ARMOURY
  if (hud.screen === 'armoury') {
    const primaries: WeaponId[] = ['vx9', 'breaker12', 'sparrow', 'longbow'];
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/84 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-4xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-extrabold text-3xl tracking-wider">{t.armoury}</h2>
              <div className="text-xs font-mono-tab text-[#93a3b5]">LVL {prog.level} · {prog.xp.toLocaleString()} XP</div>
            </div>
            <button onClick={() => engine.goBackFromSubmenu()} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} /> {t.back}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-5">
            {primaries.map((id) => {
              const w = WEAPONS[id];
              const unlocked = prog.level >= w.unlockLevel;
              const selected = prog.selectedPrimary === id;
              return (
                <button
                  key={id}
                  disabled={!unlocked}
                  onClick={() => engine.updateCosmetics(id, prog.selectedFinish, prog.selectedGlove)}
                  className={`gd-panel-sm p-3 text-left flex flex-col justify-between min-h-[108px] cursor-pointer disabled:opacity-50 ${
                    selected ? 'border-[#22d3ee] bg-[#22d3ee]/10' : 'border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-base text-[#eef4f8]">{w.name}</span>
                      {!unlocked && <Lock size={13} className="text-[#e52d3c]" />}
                    </div>
                    <div className="text-[11px] text-[#93a3b5]">{w.role}</div>
                  </div>
                  <div className="text-[10px] font-mono-tab mt-2 text-[#22d3ee]">
                    {!unlocked ? `${t.locked} · ${t.unlockLv} ${w.unlockLevel}` : selected ? t.equipped : `${w.damage} DMG · ${w.rpm} RPM`}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-display font-bold tracking-wider text-[#93a3b5] mb-2">WEAPON FINISH</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(WEAPON_FINISHES) as WeaponFinishId[]).map((fid) => {
                  const f = WEAPON_FINISHES[fid];
                  const unlocked = prog.ownedSkins.includes(fid);
                  return (
                    <button
                      key={fid}
                      disabled={!unlocked}
                      onClick={() => engine.updateCosmetics(prog.selectedPrimary, fid, prog.selectedGlove)}
                      className={`gd-btn px-3 py-1.5 text-xs disabled:opacity-45 ${
                        prog.selectedFinish === fid ? 'gd-btn-cyan' : 'gd-btn-secondary'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 inline-block border border-white/30" style={{ backgroundColor: `#${f.accent.toString(16).padStart(6, '0')}` }} />
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-xs font-display font-bold tracking-wider text-[#93a3b5] mb-2">GLOVE STYLE</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(GLOVE_STYLES) as GloveStyleId[]).map((gid) => {
                  const g = GLOVE_STYLES[gid];
                  const unlocked = prog.level >= g.unlockLevel;
                  return (
                    <button
                      key={gid}
                      disabled={!unlocked}
                      onClick={() => engine.updateCosmetics(prog.selectedPrimary, prog.selectedFinish, gid)}
                      className={`gd-btn px-3 py-1.5 text-xs disabled:opacity-45 ${
                        prog.selectedGlove === gid ? 'gd-btn-cyan' : 'gd-btn-secondary'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 inline-block border border-white/30" style={{ backgroundColor: `#${g.sleeve.toString(16).padStart(6, '0')}` }} />
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CONTROLS
  if (hud.screen === 'controls') {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/84 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-3xl tracking-wider">{t.controls}</h2>
            <button onClick={() => engine.goBackFromSubmenu()} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} /> {t.back}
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

  // SETTINGS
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
          <span className="font-mono-tab w-10 text-right text-[#eef4f8]">{fmt || value.toFixed(2)}</span>
        </div>
      </label>
    );

    const ToggleRow = ({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) => (
      <button onClick={onToggle} className="flex items-center justify-between text-xs py-1 cursor-pointer">
        <span className="text-[#93a3b5]">{label}</span>
        <span className={`font-mono-tab font-bold ${checked ? 'text-[#22d3ee]' : 'text-white/40'}`}>
          {checked ? 'ON' : 'OFF'}
        </span>
      </button>
    );

    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 bg-[#0b0f14]/86 flex items-center justify-center p-4 safe-pad overflow-auto">
        <div className="gd-panel w-full max-w-4xl p-5 sm:p-6 max-h-[92vh] overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-3xl tracking-wider">{t.settings}</h2>
            <button onClick={() => engine.goBackFromSubmenu()} className="gd-btn gd-btn-secondary px-3 py-1.5 text-xs">
              <ChevronLeft size={14} /> {t.back}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-display font-bold tracking-wider text-[#22d3ee]">AIM & CAMERA</div>
                <div className="flex gap-1">
                  {([
                    { label: 'LOW', m: 0.6, t: 0.65, g: 0.7, sm: 0.35 },
                    { label: 'MED', m: 1.0, t: 1.0, g: 1.0, sm: 0.25 },
                    { label: 'HIGH', m: 1.45, t: 1.5, g: 1.45, sm: 0.15 },
                    { label: 'PRO', m: 1.85, t: 1.9, g: 1.8, sm: 0.05 },
                  ]).map((p) => (
                    <button
                      key={p.label}
                      onClick={() =>
                        engine.updateSettings({
                          mouseSensitivity: p.m,
                          touchSensitivity: p.t,
                          gamepadSensitivity: p.g,
                          lookSmoothing: p.sm,
                        })
                      }
                      className="gd-btn gd-btn-secondary px-2 py-0.5 text-[10px]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <SliderRow label="Mouse Sens" value={settings.mouseSensitivity} min={0.15} max={2.5} step={0.01} onChange={(v) => engine.updateSettings({ mouseSensitivity: v })} />
              <SliderRow label="Touch Sens" value={settings.touchSensitivity} min={0.2} max={2.5} step={0.01} onChange={(v) => engine.updateSettings({ touchSensitivity: v })} />
              <SliderRow label="Gamepad Sens" value={settings.gamepadSensitivity} min={0.2} max={2.5} step={0.01} onChange={(v) => engine.updateSettings({ gamepadSensitivity: v })} />
              <SliderRow label={t.smoothing} value={settings.lookSmoothing ?? 0.25} min={0} max={0.85} step={0.01} onChange={(v) => engine.updateSettings({ lookSmoothing: v })} />
              <SliderRow label="ADS Mult" value={settings.adsSensitivityMult} min={0.2} max={1.0} step={0.01} onChange={(v) => engine.updateSettings({ adsSensitivityMult: v })} />
              <SliderRow label="FOV" value={settings.fov} min={60} max={105} step={1} fmt={`${Math.round(settings.fov)}°`} onChange={(v) => engine.updateSettings({ fov: v })} />
              <SliderRow label="Aim Assist" value={settings.aimAssistStrength} min={0} max={1} step={0.01} onChange={(v) => engine.updateSettings({ aimAssistStrength: v })} />
              <SliderRow label="Master Vol" value={settings.masterVolume} min={0} max={1} step={0.02} onChange={(v) => engine.updateSettings({ masterVolume: v })} />
              <SliderRow label="SFX Vol" value={settings.sfxVolume} min={0} max={1} step={0.02} onChange={(v) => engine.updateSettings({ sfxVolume: v })} />
              <SliderRow label="Music Vol" value={settings.musicVolume} min={0} max={1} step={0.02} onChange={(v) => engine.updateSettings({ musicVolume: v })} />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-display font-bold tracking-wider text-[#22d3ee]">ACCESSIBILITY & QUALITY</div>
              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-[#93a3b5]">Quality Tier</span>
                <div className="flex gap-1">
                  {(['low', 'medium', 'high'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => engine.updateSettings({ qualityTier: q })}
                      className={`gd-btn px-2.5 py-1 text-[10px] ${settings.qualityTier === q ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between text-xs py-1">
                <span className="text-[#93a3b5]">Language</span>
                <div className="flex gap-1">
                  {(['en', 'ar'] as const).map((lng) => (
                    <button
                      key={lng}
                      onClick={() => engine.updateSettings({ language: lng })}
                      className={`gd-btn px-2.5 py-1 text-[10px] ${settings.language === lng ? 'gd-btn-cyan' : 'gd-btn-secondary'}`}
                    >
                      {lng === 'en' ? 'EN' : 'AR'}
                    </button>
                  ))}
                </div>
              </div>
              <ToggleRow label="Invert Y" checked={settings.invertY} onToggle={() => engine.updateSettings({ invertY: !settings.invertY })} />
              <ToggleRow label="Reduce Camera Motion" checked={settings.reduceCameraMotion} onToggle={() => engine.updateSettings({ reduceCameraMotion: !settings.reduceCameraMotion })} />
              <ToggleRow label="Auto-Fire On Target" checked={settings.autoFireOnTarget} onToggle={() => engine.updateSettings({ autoFireOnTarget: !settings.autoFireOnTarget })} />
              <ToggleRow label="Left-Handed Touch" checked={settings.leftHandedTouch} onToggle={() => engine.updateSettings({ leftHandedTouch: !settings.leftHandedTouch })} />
              <ToggleRow label="Colour-Blind Safe" checked={settings.colorBlindSafe} onToggle={() => engine.updateSettings({ colorBlindSafe: !settings.colorBlindSafe })} />
              <ToggleRow label="Battery Saver (30fps)" checked={settings.batterySaver} onToggle={() => engine.updateSettings({ batterySaver: !settings.batterySaver })} />

              <div className="pt-2 space-y-2 border-t border-white/10">
                <div className="text-xs font-display font-bold tracking-wider text-[#22d3ee]">{t.gyro} & {t.callsign}</div>
                <label className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#93a3b5]">{t.callsign}</span>
                  <input
                    type="text"
                    maxLength={14}
                    value={settings.playerName}
                    onChange={(e) => engine.updateSettings({ playerName: e.target.value })}
                    className="w-44 bg-[#0b0f14] border border-white/25 px-2.5 py-1 text-xs font-mono-tab text-[#eef4f8]"
                  />
                </label>
                <ToggleRow
                  label={t.gyroEnable}
                  checked={settings.gyroEnabled}
                  onToggle={() => {
                    void engine.toggleGyro();
                  }}
                />
                <SliderRow label={t.gyroSens} value={settings.gyroSensitivity} min={0.25} max={2.5} step={0.05} onChange={(v) => engine.updateSettings({ gyroSensitivity: v })} />
                <ToggleRow label={t.gyroAdsOnly} checked={settings.gyroAdsOnly} onToggle={() => engine.updateSettings({ gyroAdsOnly: !settings.gyroAdsOnly })} />
              </div>

              <div className="pt-2 space-y-2 border-t border-white/10">
                <SliderRow label="Touch Size" value={settings.buttonScale} min={0.8} max={1.35} step={0.05} onChange={(v) => engine.updateSettings({ buttonScale: v })} />
                <SliderRow label="Touch Opacity" value={settings.buttonOpacity} min={0.35} max={1} step={0.05} onChange={(v) => engine.updateSettings({ buttonOpacity: v })} />
              </div>
            </div>
          </div>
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
