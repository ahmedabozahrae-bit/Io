import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Send,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GameEngine } from '../core/engine';
import {
  AddFriendResult,
  derivePlayerId,
  FriendItem,
  GameInviteRecord,
  normalizePlayerIdInput,
  removeFriendRequest,
  respondFriendRequest,
  respondGameInvite,
  sendFriendRequestByCode,
  sendGameInvite,
  SocialSnapshot,
} from '../core/firebase';
import { Language } from '../core/types';

interface FriendsPanelProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  engine: GameEngine;
  language: Language;
  social: SocialSnapshot;
  incomingInvites: GameInviteRecord[];
  onRequireSignIn: () => void;
}

export function FriendsPanel({
  open,
  onClose,
  user,
  engine,
  language,
  social,
  incomingInvites,
  onRequireSignIn,
}: FriendsPanelProps) {
  const isAr = language === 'ar';
  const myPlayerId = user ? derivePlayerId(user.uid) : 'AZ-GUEST';
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [invitingUid, setInvitingUid] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!open) return null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(myPlayerId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg({
        text: isAr ? `الأيدي الخاص بك: ${myPlayerId}` : `Your Player ID: ${myPlayerId}`,
        ok: true,
      });
    }
  };

  const describeAddResult = (res: AddFriendResult): { text: string; ok: boolean } => {
    switch (res) {
      case 'sent':
        return {
          text: isAr ? 'تم إرسال طلب الصداقة بنجاح.' : 'Friend request sent.',
          ok: true,
        };
      case 'accepted_existing':
        return {
          text: isAr ? 'تم قبول طلب الصداقة وأصبحتم أصدقاء الآن!' : 'Request accepted — you are now friends!',
          ok: true,
        };
      case 'already_friends':
        return {
          text: isAr ? 'هذا اللاعب موجود في قائمة أصدقائك بالفعل.' : 'Already in your friends list.',
          ok: false,
        };
      case 'already_sent':
        return {
          text: isAr ? 'تم إرسال طلب صداقة مسبقاً لهذا اللاعب.' : 'Request already pending.',
          ok: false,
        };
      case 'self':
        return {
          text: isAr ? 'لا يمكنك إضافة نفسك!' : 'You cannot add yourself.',
          ok: false,
        };
      case 'not_found':
        return {
          text: isAr
            ? 'لم يُعثر على حساب بهذا الأيدي. تأكد أن صديقك سجّل الدخول بـ Google.'
            : 'Player ID not found. Make sure your friend signed in with Google.',
          ok: false,
        };
      default:
        return {
          text: isAr
            ? 'صيغة الأيدي غير صحيحة (مثال: AZ-7K4M2P).'
            : 'Invalid ID format (example: AZ-7K4M2P).',
          ok: false,
        };
    }
  };

  const handleAddFriend = async () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!isOnline) {
      setStatusMsg({
        text: isAr ? 'لا يوجد اتصال بالإنترنت حالياً.' : 'You are currently offline.',
        ok: false,
      });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await sendFriendRequestByCode(
        user,
        engine.settings.playerName || user.displayName || 'OPERATOR',
        friendCodeInput
      );
      setStatusMsg(describeAddResult(res));
      if (res === 'sent' || res === 'accepted_existing') {
        setFriendCodeInput('');
      }
    } catch {
      setStatusMsg({
        text: isAr ? 'تعذّر إرسال الطلب. حاول مرة أخرى.' : 'Could not send request. Please retry.',
        ok: false,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleInviteFriend = async (friend: FriendItem) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!isOnline) {
      setStatusMsg({
        text: isAr ? 'يجب الاتصال بالإنترنت لإرسال الدعوات.' : 'Connect to the internet to send invites.',
        ok: false,
      });
      return;
    }
    setInvitingUid(friend.uid);
    setStatusMsg(null);
    try {
      const roomCode = await engine.ensureOnlineRoomCode();
      if (!roomCode) {
        setStatusMsg({
          text: isAr ? 'تعذّر إنشاء غرفة اللعب الآن.' : 'Could not create online room right now.',
          ok: false,
        });
        return;
      }
      await sendGameInvite(
        user,
        engine.settings.playerName || user.displayName || 'OPERATOR',
        friend.uid,
        friend.name,
        roomCode
      );
      setStatusMsg({
        text: isAr
          ? `تم إرسال دعوة إلى ${friend.name} (غرفة ${roomCode})`
          : `Invite sent to ${friend.name} (Room ${roomCode})`,
        ok: true,
      });
      if (engine.screen !== 'title' && engine.screen !== 'online_lobby') {
        engine.setScreen('title');
      }
      onClose();
    } catch {
      setStatusMsg({
        text: isAr ? 'تعذّر إرسال الدعوة.' : 'Failed to send invite.',
        ok: false,
      });
    } finally {
      setInvitingUid('');
    }
  };

  const handleJoinInvite = async (inv: GameInviteRecord) => {
    if (!user) return;
    setBusy(true);
    try {
      await respondGameInvite(inv.id, true, engine.settings.playerName || user.displayName || 'OPERATOR');
      await engine.joinOnlineRoom(inv.roomCode);
      if (engine.screen !== 'title') {
        engine.setScreen('title');
      }
      onClose();
    } catch {
      setStatusMsg({
        text: isAr ? 'تعذّر الانضمام إلى الغرفة.' : 'Failed to join room.',
        ok: false,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineInvite = async (inv: GameInviteRecord) => {
    if (!user) return;
    try {
      await respondGameInvite(inv.id, false, engine.settings.playerName || user.displayName || 'OPERATOR');
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-[#0b0f14]/82 flex items-center justify-center p-3 sm:p-4 safe-pad pointer-events-auto"
    >
      <div className="gd-panel w-full max-w-lg max-h-[88vh] flex flex-col p-5 sm:p-6 gap-4 overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Users size={20} className="text-[#22d3ee]" />
            <h2 className="font-display font-extrabold text-2xl text-[#eef4f8]">
              {isAr ? 'الأصدقاء والدعوات' : 'FRIENDS & SQUAD'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-bold flex items-center gap-1 ${
                isOnline ? 'text-[#22c55e]' : 'text-[#e52d3c]'
              }`}
            >
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {isOnline ? (isAr ? 'متصل' : 'ONLINE') : isAr ? 'غير متصل' : 'OFFLINE'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded bg-white/5 hover:bg-white/15 text-[#cbd5e1] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Unique Player ID Card */}
        <div className="bg-[#121a24] border border-[#22d3ee]/35 rounded-md p-3.5 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] text-[#93a3b5] font-bold">
              {isAr ? 'الأيدي المميز الخاص بك' : 'YOUR UNIQUE PLAYER ID'}
            </span>
            <span dir="ltr" className="font-mono-tab text-xl font-extrabold text-[#22d3ee] tracking-wider">
              {myPlayerId}
            </span>
          </div>
          {user ? (
            <button
              type="button"
              onClick={handleCopyId}
              className="px-3 py-2 rounded bg-[#22d3ee]/15 hover:bg-[#22d3ee]/28 border border-[#22d3ee]/50 text-[#e0f9ff] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check size={14} className="text-[#22c55e]" /> : <Copy size={14} />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'COPIED') : isAr ? 'نسخ الأيدي' : 'COPY ID'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="gd-btn gd-btn-primary px-3 py-2 text-xs"
            >
              {isAr ? 'ربط بحساب Google' : 'SIGN IN'}
            </button>
          )}
        </div>

        {!user && (
          <div className="text-xs text-[#f5c542] bg-[#f5c542]/10 border border-[#f5c542]/30 rounded px-3 py-2.5 leading-relaxed">
            {isAr
              ? 'سجّل الدخول بحساب Google للحصول على أيدي دائم، وإضافة أصدقائك، وإرسال واستقبال دعوات اللعب أونلاين.'
              : 'Sign in with Google to activate your permanent Player ID, add friends, and send/receive online invites.'}
          </div>
        )}

        {/* Add Friend by Player ID */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#cbd5e1] flex items-center gap-1.5">
            <UserPlus size={14} className="text-[#22d3ee]" />
            <span>{isAr ? 'إضافة صديق عن طريق الأيدي' : 'Add friend by Player ID'}</span>
          </label>
          <div className="flex gap-2">
            <input
              dir="ltr"
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(normalizePlayerIdInput(e.target.value))}
              placeholder="AZ-7K4M2P"
              maxLength={9}
              className="flex-1 bg-[#0b0f14] border border-white/15 focus:border-[#22d3ee] rounded px-3 py-2 text-sm font-mono-tab text-[#eef4f8] outline-none"
            />
            <button
              type="button"
              onClick={handleAddFriend}
              disabled={busy || !friendCodeInput.trim()}
              className="gd-btn gd-btn-primary px-4 py-2 text-xs disabled:opacity-50"
            >
              {isAr ? 'إضافة' : 'ADD'}
            </button>
          </div>
          {statusMsg && (
            <div
              className={`text-xs rounded px-3 py-2 border ${
                statusMsg.ok
                  ? 'bg-[#22c55e]/15 border-[#22c55e]/40 text-[#86efac]'
                  : 'bg-[#e52d3c]/15 border-[#e52d3c]/40 text-[#ff8a94]'
              }`}
            >
              {statusMsg.text}
            </div>
          )}
        </div>

        {/* Incoming Game Invites */}
        {incomingInvites.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#f5c542]">
              {isAr ? 'دعوات اللعب الواردة' : 'Incoming Match Invites'} ({incomingInvites.length})
            </div>
            <div className="space-y-1.5">
              {incomingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="bg-[#1b2430] border border-[#f5c542]/45 rounded p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex flex-col leading-tight">
                    <span className="text-xs font-bold text-[#eef4f8]">{inv.fromName}</span>
                    <span dir="ltr" className="text-[10px] font-mono-tab text-[#f5c542]">
                      {isAr ? `غرفة: ${inv.roomCode}` : `ROOM: ${inv.roomCode}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleJoinInvite(inv)}
                      className="px-2.5 py-1.5 rounded bg-[#22c55e] hover:bg-[#16a34a] text-[#052e16] text-xs font-extrabold cursor-pointer"
                    >
                      {isAr ? 'انضمام' : 'JOIN'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeclineInvite(inv)}
                      className="p-1.5 rounded bg-white/10 hover:bg-[#e52d3c]/30 text-[#cbd5e1] cursor-pointer"
                      aria-label="Decline invite"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Incoming Friend Requests */}
        {social.incoming.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#22d3ee]">
              {isAr ? 'طلبات الصداقة الواردة' : 'Incoming Friend Requests'} ({social.incoming.length})
            </div>
            <div className="space-y-1.5">
              {social.incoming.map((req) => (
                <div
                  key={req.id}
                  className="bg-[#121a24] border border-[#22d3ee]/30 rounded p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex flex-col leading-tight">
                    <span className="text-xs font-bold text-[#eef4f8]">{req.fromName}</span>
                    <span dir="ltr" className="text-[10px] font-mono-tab text-[#93a3b5]">
                      {req.fromPlayerId}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        respondFriendRequest(req.id, true, engine.settings.playerName || 'OPERATOR')
                      }
                      className="px-2.5 py-1 rounded bg-[#22c55e] hover:bg-[#16a34a] text-[#052e16] text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'قبول' : 'ACCEPT'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        respondFriendRequest(req.id, false, engine.settings.playerName || 'OPERATOR')
                      }
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-[#e52d3c]/35 text-[#cbd5e1] text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'رفض' : 'DECLINE'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Friends List */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#cbd5e1]">
            {isAr ? 'قائمة الأصدقاء' : 'Friends'} ({social.friends.length})
          </div>
          {social.friends.length === 0 ? (
            <div className="text-xs text-[#64748b] bg-[#0e141c] border border-white/5 rounded p-3 text-center">
              {isAr
                ? 'لا يوجد أصدقاء بعد. شارك الأيدي الخاص بك أو أضف صديقاً بالأعلى.'
                : 'No friends yet. Share your Player ID or add a friend above.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {social.friends.map((f) => (
                <div
                  key={f.requestId}
                  className="bg-[#121a24] border border-white/10 rounded p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex flex-col leading-tight min-w-0">
                    <span className="text-xs font-bold text-[#eef4f8] truncate">{f.name}</span>
                    <span dir="ltr" className="text-[10px] font-mono-tab text-[#93a3b5]">
                      {f.playerId}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={invitingUid === f.uid}
                      onClick={() => handleInviteFriend(f)}
                      className="px-2.5 py-1.5 rounded bg-[#22d3ee]/20 hover:bg-[#22d3ee]/35 border border-[#22d3ee]/50 text-[#e0f9ff] text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send size={12} />
                      <span>
                        {invitingUid === f.uid
                          ? isAr
                            ? 'جارٍ...'
                            : '...'
                          : isAr
                            ? 'دعوة للعب'
                            : 'INVITE'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFriendRequest(f.requestId)}
                      aria-label="Remove friend"
                      className="p-1.5 rounded bg-white/5 hover:bg-[#e52d3c]/25 text-[#93a3b5] hover:text-[#ff8a94] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Outgoing Pending Requests */}
        {social.outgoing.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <div className="text-[11px] font-bold text-[#93a3b5]">
              {isAr ? 'طلبات معلّقة أرسلتها' : 'Pending Sent Requests'} ({social.outgoing.length})
            </div>
            {social.outgoing.map((req) => (
              <div
                key={req.id}
                className="bg-[#0e141c] border border-white/5 rounded px-2.5 py-1.5 flex items-center justify-between text-xs"
              >
                <span className="text-[#cbd5e1]">
                  {req.toName}{' '}
                  <span dir="ltr" className="font-mono-tab text-[10px] text-[#64748b]">
                    ({req.toPlayerId})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => removeFriendRequest(req.id)}
                  className="text-[10px] text-[#93a3b5] hover:text-[#ff8a94] cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'CANCEL'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
