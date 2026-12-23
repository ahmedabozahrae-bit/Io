import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ProgressionData } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection validation against configured Enterprise database
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

const ID_RE = /^[a-zA-Z0-9_-]+$/;
const sanitizeId = (val: string, fallback: string): string => {
  const cleaned = val.trim().slice(0, 48);
  return cleaned.length > 0 && ID_RE.test(cleaned) ? cleaned : fallback;
};

const sanitizeStringArray = (arr: string[], maxLen: number, fallback: string[]): string[] => {
  const unique = Array.from(
    new Set(arr.filter((s) => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim().slice(0, 48)))
  ).slice(0, maxLen);
  return unique.length > 0 ? unique : fallback;
};

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  const user = cred.user;
  await upsertPrivateUserInfo(user);
  return user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function upsertPrivateUserInfo(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, 'users', user.uid, 'private', 'info');
  const payload = {
    email: (user.email || '').slice(0, 254),
    displayName: (user.displayName || 'OPERATOR').slice(0, 80),
    photoURL: (user.photoURL || '').slice(0, 512),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface CloudPlayerSave {
  callsign: string;
  xp: number;
  level: number;
  coins: number;
  selectedOperator: string;
  selectedPrimary: string;
  selectedFinish: string;
  selectedGlove: string;
  ownedOperators: string[];
  ownedSkins: string[];
  redeemedCodes: string[];
  endlessBestWave: number;
  endlessBestScore: number;
}

export async function loadCloudPlayerSave(uid: string): Promise<CloudPlayerSave | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      callsign: typeof d.callsign === 'string' ? d.callsign : 'OPERATOR',
      xp: typeof d.xp === 'number' ? d.xp : 0,
      level: typeof d.level === 'number' ? d.level : 1,
      coins: typeof d.coins === 'number' ? d.coins : 100,
      selectedOperator: typeof d.selectedOperator === 'string' ? d.selectedOperator : 'vex',
      selectedPrimary: typeof d.selectedPrimary === 'string' ? d.selectedPrimary : 'vx9',
      selectedFinish: typeof d.selectedFinish === 'string' ? d.selectedFinish : 'standard',
      selectedGlove: typeof d.selectedGlove === 'string' ? d.selectedGlove : 'charcoal',
      ownedOperators: Array.isArray(d.ownedOperators) ? d.ownedOperators : ['vex'],
      ownedSkins: Array.isArray(d.ownedSkins) ? d.ownedSkins : ['standard'],
      redeemedCodes: Array.isArray(d.redeemedCodes) ? d.redeemedCodes : [],
      endlessBestWave: typeof d.endlessBestWave === 'number' ? d.endlessBestWave : 0,
      endlessBestScore: typeof d.endlessBestScore === 'number' ? d.endlessBestScore : 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudPlayerSave(
  uid: string,
  prog: ProgressionData,
  callsign: string
): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `players/${uid}`;
  const ref = doc(db, 'players', uid);
  const cleanPayload: CloudPlayerSave = {
    callsign: (callsign || 'OPERATOR').trim().slice(0, 24) || 'OPERATOR',
    xp: Math.max(0, Math.min(100000000, Math.round(prog.xp || 0))),
    level: Math.max(1, Math.min(999, Math.round(prog.level || 1))),
    coins: Math.max(0, Math.min(100000000, Math.round(prog.coins || 0))),
    selectedOperator: sanitizeId(prog.selectedOperator, 'vex'),
    selectedPrimary: sanitizeId(prog.selectedPrimary, 'vx9'),
    selectedFinish: sanitizeId(prog.selectedFinish, 'standard'),
    selectedGlove: sanitizeId(prog.selectedGlove, 'charcoal'),
    ownedOperators: sanitizeStringArray(prog.ownedOperators, 64, ['vex']),
    ownedSkins: sanitizeStringArray(prog.ownedSkins, 64, ['standard']),
    redeemedCodes: sanitizeStringArray(prog.redeemedCodes, 32, []),
    endlessBestWave: Math.max(0, Math.min(9999, Math.round(prog.endlessBestWave || 0))),
    endlessBestScore: Math.max(0, Math.min(1000000000, Math.round(prog.endlessBestScore || 0))),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// =========================================================================
// Unique Player ID, Directory Lookup, Friends & Real-Time Online Invites
// =========================================================================

const PLAYER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PLAYER_CODE_RE = /^AZ-[A-Z2-9]{6}$/;

/** Deterministic, unforgettable 9-char Player ID (e.g. AZ-7K4M2P) derived from UID */
export function derivePlayerId(uid: string): string {
  const input = uid || 'guest';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  let code = 'AZ-';
  for (let i = 0; i < 6; i++) {
    const mix = Math.abs((i % 2 === 0 ? h1 : h2) ^ (i * 0x9e3779b9));
    code += PLAYER_CODE_ALPHABET[mix % PLAYER_CODE_ALPHABET.length];
    h1 = Math.imul(h1 ^ (h1 >>> 13), 0x5bd1e995);
    h2 = Math.imul(h2 ^ (h2 >>> 15), 0x27d4eb2f);
  }
  return code;
}

export function normalizePlayerIdInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
  if (clean.startsWith('AZ-')) return clean.slice(0, 9);
  if (clean.startsWith('AZ') && clean.length === 8) return `AZ-${clean.slice(2)}`;
  if (clean.length === 6) return `AZ-${clean}`;
  return clean.slice(0, 9);
}

const cleanCallsign = (name: string): string =>
  (name || 'OPERATOR').trim().slice(0, 24) || 'OPERATOR';

export interface PlayerDirectoryEntry {
  ownerId: string;
  playerId: string;
  callsign: string;
  selectedOperator: string;
  level: number;
}

export async function syncPlayerDirectoryEntry(
  user: User,
  callsign: string,
  selectedOperator: string,
  level: number
): Promise<string> {
  const playerId = derivePlayerId(user.uid);
  if (!user.emailVerified) return playerId;
  const path = `playerDirectory/${playerId}`;
  const ref = doc(db, 'playerDirectory', playerId);
  const safeCallsign = cleanCallsign(callsign || user.displayName || 'OPERATOR');
  const safeOp = sanitizeId(selectedOperator, 'vex');
  const safeLevel = Math.max(1, Math.min(999, Math.round(level || 1)));

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        callsign: safeCallsign,
        selectedOperator: safeOp,
        level: safeLevel,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        playerId,
        callsign: safeCallsign,
        selectedOperator: safeOp,
        level: safeLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return playerId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function lookupPlayerByCode(rawCode: string): Promise<PlayerDirectoryEntry | null> {
  const code = normalizePlayerIdInput(rawCode);
  if (!PLAYER_CODE_RE.test(code)) return null;
  const path = `playerDirectory/${code}`;
  try {
    const snap = await getDoc(doc(db, 'playerDirectory', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || ''),
      playerId: String(d.playerId || code),
      callsign: typeof d.callsign === 'string' ? d.callsign : 'OPERATOR',
      selectedOperator: typeof d.selectedOperator === 'string' ? d.selectedOperator : 'vex',
      level: typeof d.level === 'number' ? d.level : 1,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromPlayerId: string;
  fromName: string;
  toUid: string;
  toPlayerId: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface FriendItem {
  requestId: string;
  uid: string;
  playerId: string;
  name: string;
}

export interface SocialSnapshot {
  friends: FriendItem[];
  incoming: FriendRequestRecord[];
  outgoing: FriendRequestRecord[];
}

export type AddFriendResult =
  | 'sent'
  | 'accepted_existing'
  | 'already_friends'
  | 'already_sent'
  | 'invalid_code'
  | 'not_found'
  | 'self';

export async function sendFriendRequestByCode(
  user: User,
  myCallsign: string,
  rawCode: string
): Promise<AddFriendResult> {
  if (!user.emailVerified) return 'invalid_code';
  const targetCode = normalizePlayerIdInput(rawCode);
  if (!PLAYER_CODE_RE.test(targetCode)) return 'invalid_code';

  const myCode = derivePlayerId(user.uid);
  if (targetCode === myCode) return 'self';

  const target = await lookupPlayerByCode(targetCode);
  if (!target || !target.ownerId) return 'not_found';
  if (target.ownerId === user.uid) return 'self';

  const myName = cleanCallsign(myCallsign || user.displayName || 'OPERATOR');
  const reverseId = `${target.ownerId}_${user.uid}`;
  const forwardId = `${user.uid}_${target.ownerId}`;

  try {
    const revRef = doc(db, 'friendRequests', reverseId);
    const revSnap = await getDoc(revRef);
    if (revSnap.exists()) {
      const r = revSnap.data();
      if (r.status === 'accepted') return 'already_friends';
      if (r.status === 'pending') {
        await updateDoc(revRef, {
          status: 'accepted',
          toName: myName,
          updatedAt: serverTimestamp(),
        });
        return 'accepted_existing';
      }
    }

    const fwdRef = doc(db, 'friendRequests', forwardId);
    const fwdSnap = await getDoc(fwdRef);
    if (fwdSnap.exists()) {
      const f = fwdSnap.data();
      if (f.status === 'accepted') return 'already_friends';
      if (f.status === 'pending') return 'already_sent';
      if (f.status === 'declined') {
        await updateDoc(fwdRef, {
          status: 'pending',
          fromName: myName,
          updatedAt: serverTimestamp(),
        });
        return 'sent';
      }
    }

    await setDoc(fwdRef, {
      ownerId: user.uid,
      fromUid: user.uid,
      fromPlayerId: myCode,
      fromName: myName,
      toUid: target.ownerId,
      toPlayerId: target.playerId,
      toName: cleanCallsign(target.callsign),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'sent';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `friendRequests/${forwardId}`);
  }
}

export async function respondFriendRequest(
  reqId: string,
  accept: boolean,
  myCallsign: string
): Promise<void> {
  const path = `friendRequests/${reqId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', reqId), {
      status: accept ? 'accepted' : 'declined',
      toName: cleanCallsign(myCallsign),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeFriendRequest(reqId: string): Promise<void> {
  const path = `friendRequests/${reqId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeSocialGraph(
  uid: string,
  onChange: (snap: SocialSnapshot) => void
): () => void {
  const byId = new Map<string, FriendRequestRecord>();

  const emit = () => {
    const friends: FriendItem[] = [];
    const incoming: FriendRequestRecord[] = [];
    const outgoing: FriendRequestRecord[] = [];
    const seenFriendUids = new Set<string>();

    byId.forEach((rec) => {
      if (rec.status === 'accepted') {
        const isSender = rec.fromUid === uid;
        const friendUid = isSender ? rec.toUid : rec.fromUid;
        if (seenFriendUids.has(friendUid)) return;
        seenFriendUids.add(friendUid);
        friends.push({
          requestId: rec.id,
          uid: friendUid,
          playerId: isSender ? rec.toPlayerId : rec.fromPlayerId,
          name: isSender ? rec.toName : rec.fromName,
        });
      } else if (rec.status === 'pending') {
        if (rec.toUid === uid) incoming.push(rec);
        else if (rec.fromUid === uid) outgoing.push(rec);
      }
    });
    onChange({ friends, incoming, outgoing });
  };

  const applyDocs = (source: 'from' | 'to', docs: { id: string; data: () => Record<string, unknown> }[]) => {
    const nextIds = new Set(docs.map((d) => d.id));
    byId.forEach((rec, id) => {
      if ((source === 'from' ? rec.fromUid === uid : rec.toUid === uid) && !nextIds.has(id)) {
        byId.delete(id);
      }
    });
    docs.forEach((d) => {
      const data = d.data();
      byId.set(d.id, {
        id: d.id,
        fromUid: String(data.fromUid || ''),
        fromPlayerId: String(data.fromPlayerId || ''),
        fromName: String(data.fromName || 'OPERATOR'),
        toUid: String(data.toUid || ''),
        toPlayerId: String(data.toPlayerId || ''),
        toName: String(data.toName || 'OPERATOR'),
        status:
          data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending',
      });
    });
    emit();
  };

  const qFrom = query(collection(db, 'friendRequests'), where('fromUid', '==', uid));
  const qTo = query(collection(db, 'friendRequests'), where('toUid', '==', uid));

  const unsubFrom = onSnapshot(
    qFrom,
    (snap) => applyDocs('from', snap.docs),
    (err) => console.error('Friend list read error:', err)
  );
  const unsubTo = onSnapshot(
    qTo,
    (snap) => applyDocs('to', snap.docs),
    (err) => console.error('Incoming requests read error:', err)
  );

  return () => {
    unsubFrom();
    unsubTo();
  };
}

export interface GameInviteRecord {
  id: string;
  fromUid: string;
  fromPlayerId: string;
  fromName: string;
  toUid: string;
  toName: string;
  roomCode: string;
  status: 'pending' | 'accepted' | 'declined';
}

export async function sendGameInvite(
  user: User,
  myCallsign: string,
  friendUid: string,
  friendName: string,
  roomCode: string
): Promise<void> {
  if (!user.emailVerified) return;
  const inviteId = `${user.uid}_${friendUid}`;
  const path = `gameInvites/${inviteId}`;
  const ref = doc(db, 'gameInvites', inviteId);
  const cleanCode = roomCode.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  const myName = cleanCallsign(myCallsign || user.displayName || 'OPERATOR');
  const myCode = derivePlayerId(user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        roomCode: cleanCode,
        fromName: myName,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        fromUid: user.uid,
        fromPlayerId: myCode,
        fromName: myName,
        toUid: friendUid,
        toName: cleanCallsign(friendName),
        roomCode: cleanCode,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function respondGameInvite(
  inviteId: string,
  accept: boolean,
  myCallsign: string
): Promise<void> {
  const path = `gameInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'gameInvites', inviteId), {
      status: accept ? 'accepted' : 'declined',
      toName: cleanCallsign(myCallsign),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeIncomingInvites(
  uid: string,
  onChange: (invites: GameInviteRecord[]) => void
): () => void {
  const q = query(collection(db, 'gameInvites'), where('toUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: GameInviteRecord[] = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.status !== 'pending') return;
        list.push({
          id: d.id,
          fromUid: String(data.fromUid || ''),
          fromPlayerId: String(data.fromPlayerId || ''),
          fromName: String(data.fromName || 'OPERATOR'),
          toUid: String(data.toUid || ''),
          toName: String(data.toName || 'OPERATOR'),
          roomCode: String(data.roomCode || ''),
          status: 'pending',
        });
      });
      onChange(list);
    },
    (err) => console.error('Game invites read error:', err)
  );
}
