import { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Copy, Check, LogOut, ShieldCheck, UserCircle2, Users, X } from 'lucide-react';
import {
  derivePlayerId,
  FriendItem,
  GameInviteRecord,
  loadCloudPlayerSave,
  respondGameInvite,
  saveCloudPlayerSave,
  signInWithGoogle,
  signOutGoogle,
  SocialSnapshot,
  subscribeAuth,
  subscribeIncomingInvites,
  subscribeSocialGraph,
  syncPlayerDirectoryEntry,
} from '../core/firebase';
import { FriendsPanel } from './FriendsPanel';
import { GameEngine } from '../core/engine';
import { saveProgression } from '../core/storage';
import {
  GLOVE_STYLES,
  GloveStyleId,
  Language,
  OperatorId,
  OPERATORS,
  ProgressionData,
  WEAPON_FINISHES,
  WeaponFinishId,
  WeaponId,
} from '../core/types';

export interface LobbySocialState {
  signedIn: boolean;
  displayName: string;
  photoURL: string;
  playerId: string;
  friends: FriendItem[];
  incomingCount: number;
  inviteCount: number;
  badgeCount: number;
  syncState: 'idle' | 'syncing' | 'synced';
}

const VALID_PRIMARY_WEAPONS: WeaponId[] = ['vx9', 'breaker12', 'skylance', 'sparrow', 'longbow'];
const isOperatorId = (v: string): v is OperatorId => Object.prototype.hasOwnProperty.call(OPERATORS, v);
const isWeaponFinishId = (v: string): v is WeaponFinishId =>
  Object.prototype.hasOwnProperty.call(WEAPON_FINISHES, v);
const isGloveStyleId = (v: string): v is GloveStyleId =>
  Object.prototype.hasOwnProperty.call(GLOVE_STYLES, v);
const isWeaponId = (v: string): v is WeaponId =>
  (VALID_PRIMARY_WEAPONS as string[]).includes(v);

interface AuthGateProps {
  engine: GameEngine;
  language: Language;
  screen: string;
  coins: number;
}

export function AuthGate({ engine, language, screen, coins }: AuthGateProps) {
  const isAr = language === 'ar';
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guestDismissed, setGuestDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('ashfall_guest_skip') === '1';
    } catch {
      return false;
    }
  });
  const [showModal, setShowModal] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [social, setSocial] = useState<SocialSnapshot>({ friends: [], incoming: [], outgoing: [] });
  const [incomingInvites, setIncomingInvites] = useState<GameInviteRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced'>('idle');
  const lastSyncRef = useRef<string>('');
  const myPlayerId = user ? derivePlayerId(user.uid) : '';
  const badgeCount = social.incoming.length + incomingInvites.length;

  // Subscribe to Firebase Google Auth state
  useEffect(() => {
    const unsub = subscribeAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setShowModal(false);
        setErrorMsg('');
      }
    });
    return unsub;
  }, []);

  // Hydrate cloud progression once signed in with verified Google account
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let cancelled = false;
    const syncDown = async () => {
      setSyncState('syncing');
      try {
        const cloud = await loadCloudPlayerSave(user.uid);
        if (cancelled) return;
        const local = engine.progression;
        if (cloud) {
          // Merge cleanly taking highest progress & union of unlocked cosmetics
          const mergedOps = Array.from(
            new Set<OperatorId>([
              ...local.ownedOperators,
              ...cloud.ownedOperators.filter(isOperatorId),
            ])
          );
          const mergedSkins = Array.from(
            new Set<WeaponFinishId>([
              ...local.ownedSkins,
              ...cloud.ownedSkins.filter(isWeaponFinishId),
            ])
          );
          const mergedCodes = Array.from(new Set([...local.redeemedCodes, ...cloud.redeemedCodes]));
          const nextProg: ProgressionData = {
            ...local,
            xp: Math.max(local.xp, cloud.xp),
            level: Math.max(local.level, cloud.level),
            coins: Math.max(local.coins, cloud.coins),
            endlessBestWave: Math.max(local.endlessBestWave, cloud.endlessBestWave),
            endlessBestScore: Math.max(local.endlessBestScore, cloud.endlessBestScore),
            selectedOperator: isOperatorId(cloud.selectedOperator)
              ? cloud.selectedOperator
              : local.selectedOperator,
            selectedPrimary: isWeaponId(cloud.selectedPrimary)
              ? cloud.selectedPrimary
              : local.selectedPrimary,
            selectedFinish: isWeaponFinishId(cloud.selectedFinish)
              ? cloud.selectedFinish
              : local.selectedFinish,
            selectedGlove: isGloveStyleId(cloud.selectedGlove)
              ? cloud.selectedGlove
              : local.selectedGlove,
            ownedOperators: mergedOps,
            ownedSkins: mergedSkins,
            redeemedCodes: mergedCodes,
          };
          engine.progression = nextProg;
          saveProgression(nextProg);
          if (user.displayName && engine.settings.playerName.startsWith('OP-')) {
            engine.updateSettings({ playerName: user.displayName.slice(0, 18) });
          }
          await syncPlayerDirectoryEntry(
            user,
            engine.settings.playerName || user.displayName || 'OPERATOR',
            nextProg.selectedOperator,
            nextProg.level
          );
          engine.emitHud();
        } else {
          await saveCloudPlayerSave(user.uid, local, user.displayName || engine.settings.playerName);
          await syncPlayerDirectoryEntry(
            user,
            engine.settings.playerName || user.displayName || 'OPERATOR',
            local.selectedOperator,
            local.level
          );
        }
        setSyncState('synced');
      } catch {
        if (!cancelled) setSyncState('idle');
      }
    };
    void syncDown();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, engine]);

  // Real-time subscriptions for Friends list, incoming requests & online match invites
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setSocial({ friends: [], incoming: [], outgoing: [] });
      setIncomingInvites([]);
      return;
    }
    const unsubSocial = subscribeSocialGraph(user.uid, setSocial);
    const unsubInvites = subscribeIncomingInvites(user.uid, setIncomingInvites);
    return () => {
      unsubSocial();
      unsubInvites();
    };
  }, [authReady, user]);

  // Debounced cloud save when coins/unlocks/loadout change (never per-frame!)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    if (screen === 'playing') return;
    const p = engine.progression;
    const sig = `${coins}|${p.xp}|${p.selectedOperator}|${p.selectedFinish}|${p.ownedOperators.length}|${p.ownedSkins.length}|${p.redeemedCodes.length}`;
    if (sig === lastSyncRef.current) return;
    const timer = window.setTimeout(async () => {
      setSyncState('syncing');
      try {
        await saveCloudPlayerSave(user.uid, engine.progression, engine.settings.playerName);
        await syncPlayerDirectoryEntry(
          user,
          engine.settings.playerName || user.displayName || 'OPERATOR',
          engine.progression.selectedOperator,
          engine.progression.level
        );
        lastSyncRef.current = sig;
        setSyncState('synced');
      } catch {
        setSyncState('idle');
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, user, screen, coins, engine]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg(isAr ? 'تم إغلاق نافذة تسجيل الدخول.' : 'Sign-in window was closed.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg(
          isAr
            ? 'المتصفح حجب النافذة المنبثقة. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.'
            : 'Popup blocked by browser. Allow popups and retry.'
        );
      } else {
        setErrorMsg(
          isAr
            ? 'تعذّر تسجيل الدخول بحساب Google. حاول مرة أخرى أو العب كضيف.'
            : 'Google sign-in failed. Try again or continue as guest.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = () => {
    try {
      sessionStorage.setItem('ashfall_guest_skip', '1');
    } catch {
      // ignore
    }
    setGuestDismissed(true);
    setShowModal(false);
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutGoogle();
      setSyncState('idle');
      lastSyncRef.current = '';
    } finally {
      setBusy(false);
    }
  };

  // Broadcast live auth/friends snapshot to the front lobby UI and listen for lobby triggers
  const signOutRef = useRef(handleSignOut);
  signOutRef.current = handleSignOut;

  const latestSocialRef = useRef<LobbySocialState>({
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
    const payload: LobbySocialState = {
      signedIn: Boolean(user),
      displayName: user?.displayName || user?.email?.split('@')[0] || '',
      photoURL: user?.photoURL || '',
      playerId: myPlayerId,
      friends: social.friends,
      incomingCount: social.incoming.length,
      inviteCount: incomingInvites.length,
      badgeCount,
      syncState,
    };
    latestSocialRef.current = payload;
    window.dispatchEvent(new CustomEvent<LobbySocialState>('ashfall:social-state', { detail: payload }));
  }, [user, myPlayerId, social.friends, social.incoming.length, incomingInvites.length, badgeCount, syncState]);

  useEffect(() => {
    const openFriends = () => setShowFriends(true);
    const openAuth = () => setShowModal(true);
    const doSignOut = () => {
      void signOutRef.current();
    };
    const replyState = () => {
      window.dispatchEvent(
        new CustomEvent<LobbySocialState>('ashfall:social-state', { detail: latestSocialRef.current })
      );
    };
    window.addEventListener('ashfall:open-friends', openFriends);
    window.addEventListener('ashfall:open-auth', openAuth);
    window.addEventListener('ashfall:sign-out', doSignOut);
    window.addEventListener('ashfall:request-social-state', replyState);
    return () => {
      window.removeEventListener('ashfall:open-friends', openFriends);
      window.removeEventListener('ashfall:open-auth', openAuth);
      window.removeEventListener('ashfall:sign-out', doSignOut);
      window.removeEventListener('ashfall:request-social-state', replyState);
    };
  }, []);

  // Only show full login screen before entering the title screen (or when explicitly opened from top-right chip)
  const shouldShowLoginPage =
    authReady && (showModal || (!user && !guestDismissed && screen === 'title'));

  // Title lobby integrates its own matching top bar & left Friends panel directly
  const showSocialBar = screen === 'online_lobby' && authReady;

  const handleQuickCopyId = async () => {
    if (!myPlayerId) return;
    try {
      await navigator.clipboard.writeText(myPlayerId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleAcceptToastInvite = async (inv: GameInviteRecord) => {
    if (!user) return;
    try {
      await respondGameInvite(inv.id, true, engine.settings.playerName || user.displayName || 'OPERATOR');
      await engine.joinOnlineRoom(inv.roomCode);
      if (engine.screen !== 'title') {
        engine.setScreen('title');
      }
    } catch {
      // ignore
    }
  };

  const handleDeclineToastInvite = async (inv: GameInviteRecord) => {
    if (!user) return;
    try {
      await respondGameInvite(inv.id, false, engine.settings.playerName || user.displayName || 'OPERATOR');
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Compact Account + Unique ID + Friends Bar on Title & Online Lobby */}
      {showSocialBar && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed top-3 right-3 z-40 flex items-center gap-2 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => setShowFriends(true)}
            className="gd-panel-sm px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold text-[#eef4f8] hover:border-[#22d3ee] cursor-pointer relative"
          >
            <Users size={15} className="text-[#22d3ee]" />
            <span>{isAr ? 'الأصدقاء' : 'FRIENDS'}</span>
            {badgeCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#e52d3c] text-white text-[10px] font-extrabold flex items-center justify-center">
                {badgeCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="gd-panel-sm px-2.5 py-1.5 flex items-center gap-2">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Player'}
                  className="w-7 h-7 rounded-full border border-[#22d3ee]/60 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserCircle2 size={22} className="text-[#22d3ee]" />
              )}
              <div className="flex flex-col leading-tight max-w-[135px]">
                <span className="text-[11px] font-bold text-[#eef4f8] truncate">
                  {user.displayName || user.email?.split('@')[0] || 'OPERATOR'}
                </span>
                <button
                  type="button"
                  onClick={handleQuickCopyId}
                  className="text-[9px] font-mono-tab text-[#22d3ee] hover:text-white flex items-center gap-1 cursor-pointer"
                  dir="ltr"
                >
                  <span>{copiedId ? 'COPIED!' : myPlayerId}</span>
                  {copiedId ? <Check size={9} className="text-[#22c55e]" /> : <Copy size={9} />}
                </button>
                <span className="text-[8px] text-[#22c55e] flex items-center gap-1">
                  <Cloud size={9} />
                  {syncState === 'syncing'
                    ? isAr
                      ? 'جارٍ الحفظ...'
                      : 'Saving...'
                    : isAr
                      ? 'متزامن'
                      : 'Synced'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={busy}
                aria-label="Sign out"
                className="p-1 text-[#93a3b5] hover:text-[#e52d3c] cursor-pointer"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="gd-panel-sm px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-[#eef4f8] hover:border-[#22d3ee] cursor-pointer"
            >
              <GoogleGlyph size={15} />
              <span>{isAr ? 'تسجيل الدخول' : 'SIGN IN'}</span>
            </button>
          )}
        </div>
      )}

      {/* Real-time Incoming Match Invite Toast (visible outside active match) */}
      {user && screen !== 'playing' && !showFriends && incomingInvites.length > 0 && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed bottom-4 right-4 z-[46] max-w-xs w-full pointer-events-auto"
        >
          <div className="gd-panel p-3.5 border border-[#f5c542]/70 shadow-2xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-[10px] font-bold text-[#f5c542]">
                  {isAr ? 'دعوة لعب أونلاين' : 'ONLINE MATCH INVITE'}
                </div>
                <div className="text-xs font-bold text-[#eef4f8]">
                  {isAr
                    ? `${incomingInvites[0].fromName} يدعوك للعب!`
                    : `${incomingInvites[0].fromName} invited you to play!`}
                </div>
                <div dir="ltr" className="text-[10px] font-mono-tab text-[#22d3ee]">
                  {isAr
                    ? `غرفة: ${incomingInvites[0].roomCode}`
                    : `Room: ${incomingInvites[0].roomCode}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeclineToastInvite(incomingInvites[0])}
                className="p-1 text-[#93a3b5] hover:text-white cursor-pointer"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAcceptToastInvite(incomingInvites[0])}
                className="flex-1 py-1.5 rounded bg-[#22c55e] hover:bg-[#16a34a] text-[#052e16] text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'انضمام الآن' : 'JOIN NOW'}
              </button>
              <button
                type="button"
                onClick={() => handleDeclineToastInvite(incomingInvites[0])}
                className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[#cbd5e1] text-xs font-bold cursor-pointer"
              >
                {isAr ? 'رفض' : 'DECLINE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friends & Online Invites Panel */}
      <FriendsPanel
        open={showFriends}
        onClose={() => setShowFriends(false)}
        user={user}
        engine={engine}
        language={language}
        social={social}
        incomingInvites={incomingInvites}
        onRequireSignIn={() => {
          setShowFriends(false);
          setShowModal(true);
        }}
      />

      {/* Full-Screen Tactical Google Sign-In Page */}
      {shouldShowLoginPage && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-[#0b0f14]/88 flex items-center justify-center p-4 safe-pad"
        >
          <div className="gd-panel w-full max-w-md p-6 sm:p-8 text-center space-y-5 relative">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono-tab text-[#22d3ee] flex items-center justify-center gap-1.5">
                <ShieldCheck size={14} />
                <span>{isAr ? 'حفظ سحابي آمن · ASHFALL ZERO' : 'CLOUD SYNC · ASHFALL ZERO'}</span>
              </div>
              <h2 className="font-display font-extrabold text-4xl text-[#eef4f8]">
                {isAr ? 'تسجيل الدخول' : 'SIGN IN'}
              </h2>
              <p className="text-xs text-[#93a3b5] leading-relaxed">
                {isAr
                  ? 'اربط حسابك بـ Google لحفظ عملاتك، شخصياتك، إسكناتك وتقدمك تلقائياً على جميع أجهزتك.'
                  : 'Link your Google account to automatically sync coins, operators, skins, and stats across every device.'}
              </p>
            </div>

            {errorMsg && (
              <div className="text-xs bg-[#e52d3c]/18 border border-[#e52d3c]/50 text-[#ff8a94] rounded px-3 py-2">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full py-3 px-4 rounded-md bg-white hover:bg-[#f1f5f9] active:scale-[0.98] text-[#111827] font-bold text-sm flex items-center justify-center gap-2.5 cursor-pointer transition disabled:opacity-60 shadow-md"
              >
                <GoogleGlyph size={18} />
                <span>
                  {busy
                    ? isAr
                      ? 'جارٍ الربط بحساب Google...'
                      : 'Connecting to Google...'
                    : isAr
                      ? 'المتابعة باستخدام Google'
                      : 'Continue with Google'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleGuest}
                disabled={busy}
                className="gd-btn gd-btn-secondary w-full py-2.5 text-sm"
              >
                {isAr ? 'الدخول كضيف (بدون حساب)' : 'PLAY AS GUEST'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function GoogleGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.92l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.11c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}
