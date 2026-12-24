import { WeaponId } from '../core/types';

export type WaitStanceId =
  | 'relaxed'
  | 'low_ready'
  | 'slung'
  | 'leaning'
  | 'sitting'
  | 'chatting';

export type WeaponSocketKind = 'rightHand' | 'backPrimary' | 'backSecondary' | 'thighHolster';

export type WeaponCategory = 'assault_rifle' | 'sniper_rifle' | 'pistol';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface SocketTransformOverride {
  pos: Vec3Tuple;
  rotDeg: Vec3Tuple;
  elbowPole: Vec3Tuple;
  foregripOffset: Vec3Tuple;
}

export interface WeaponSpecConfig {
  id: WeaponId;
  category: WeaponCategory;
  realLengthMeters: number;
  glbUrl: string;
  holsterSocket: WeaponSocketKind;
  defaultActiveSocket: WeaponSocketKind;
  attachments: {
    red_dot: string;
    scope_4x: string;
    suppressor: string;
    foregrip: string;
    flashlight: string;
    laser: string;
  };
  poses: Record<WaitStanceId | 'aim', SocketTransformOverride>;
}

const STORAGE_KEY = 'gd_weapon_socket_overrides_v1';

export const WEAPON_ATTACHMENT_URLS = {
  red_dot: '/assets/models/weapons/attachments/red_dot.glb',
  scope_4x: '/assets/models/weapons/attachments/scope_4x.glb',
  suppressor: '/assets/models/weapons/attachments/suppressor.glb',
  foregrip: '/assets/models/weapons/attachments/foregrip.glb',
  flashlight: '/assets/models/weapons/attachments/flashlight.glb',
  laser: '/assets/models/weapons/attachments/laser.glb',
} as const;

export const DEFAULT_WEAPON_CONFIGS: Record<WeaponId, WeaponSpecConfig> = {
  vx9: {
    id: 'vx9',
    category: 'assault_rifle',
    realLengthMeters: 0.90, // 0.9 m assault rifle on a 1.8 m operator
    glbUrl: '/assets/models/weapons/assault_rifle.glb',
    holsterSocket: 'backPrimary',
    defaultActiveSocket: 'rightHand',
    attachments: { ...WEAPON_ATTACHMENT_URLS },
    poses: {
      relaxed: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 76, y: 22, z: -78 }, // Muzzle down & safely across thigh/front
        elbowPole: { x: -0.26, y: 1.08, z: 0.06 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      low_ready: {
        pos: { x: 0.02, y: 0.07, z: 0.03 },
        rotDeg: { x: 68, y: 18, z: -64 }, // Muzzle angled down toward floor
        elbowPole: { x: -0.32, y: 1.12, z: 0.14 },
        foregripOffset: { x: 0, y: -0.025, z: 0.36 },
      },
      slung: {
        pos: { x: -0.04, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: -8, z: 142 }, // Diagonal on back, barrel pointing down-left
        elbowPole: { x: -0.28, y: 1.05, z: -0.04 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      leaning: {
        pos: { x: -0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 12, y: -10, z: 145 },
        elbowPole: { x: -0.3, y: 1.05, z: 0.02 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      sitting: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 80, y: 20, z: -72 },
        elbowPole: { x: -0.26, y: 0.72, z: 0.18 },
        foregripOffset: { x: 0, y: -0.02, z: 0.34 },
      },
      chatting: {
        pos: { x: -0.04, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: -8, z: 142 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.08 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      aim: {
        pos: { x: 0.015, y: 0.075, z: 0.03 },
        rotDeg: { x: 84, y: 6, z: -84 }, // Stock tucked cleanly into shoulder pocket on sight line
        elbowPole: { x: -0.36, y: 1.18, z: 0.22 },
        foregripOffset: { x: 0, y: -0.025, z: 0.38 },
      },
    },
  },
  longbow: {
    id: 'longbow',
    category: 'sniper_rifle',
    realLengthMeters: 1.10, // 1.1 m bolt-action sniper
    glbUrl: '/assets/models/weapons/sniper_rifle.glb',
    holsterSocket: 'backPrimary',
    defaultActiveSocket: 'rightHand',
    attachments: { ...WEAPON_ATTACHMENT_URLS },
    poses: {
      relaxed: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 74, y: 22, z: -76 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.06 },
        foregripOffset: { x: 0, y: -0.025, z: 0.44 },
      },
      low_ready: {
        pos: { x: 0.02, y: 0.07, z: 0.03 },
        rotDeg: { x: 66, y: 18, z: -64 },
        elbowPole: { x: -0.32, y: 1.14, z: 0.14 },
        foregripOffset: { x: 0, y: -0.025, z: 0.44 },
      },
      slung: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: 148 },
        elbowPole: { x: -0.28, y: 1.05, z: -0.04 },
        foregripOffset: { x: 0, y: -0.025, z: 0.44 },
      },
      leaning: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: 148 },
        elbowPole: { x: -0.3, y: 1.05, z: 0.02 },
        foregripOffset: { x: 0, y: -0.025, z: 0.44 },
      },
      sitting: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 78, y: 20, z: -72 },
        elbowPole: { x: -0.26, y: 0.72, z: 0.18 },
        foregripOffset: { x: 0, y: -0.025, z: 0.42 },
      },
      chatting: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: 148 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.08 },
        foregripOffset: { x: 0, y: -0.025, z: 0.44 },
      },
      aim: {
        pos: { x: 0.015, y: 0.075, z: 0.03 },
        rotDeg: { x: 84, y: 5, z: -85 },
        elbowPole: { x: -0.36, y: 1.2, z: 0.24 },
        foregripOffset: { x: 0, y: -0.025, z: 0.46 },
      },
    },
  },
  sparrow: {
    id: 'sparrow',
    category: 'pistol',
    realLengthMeters: 0.20, // 0.20 m sidearm/pistol scale
    glbUrl: '/assets/models/weapons/pistol.glb',
    holsterSocket: 'thighHolster',
    defaultActiveSocket: 'rightHand',
    attachments: { ...WEAPON_ATTACHMENT_URLS },
    poses: {
      relaxed: {
        pos: { x: 0.015, y: 0.055, z: 0.015 },
        rotDeg: { x: 82, y: 14, z: -84 },
        elbowPole: { x: -0.22, y: 1.02, z: 0.12 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      low_ready: {
        pos: { x: 0.015, y: 0.055, z: 0.02 },
        rotDeg: { x: 70, y: 10, z: -72 },
        elbowPole: { x: -0.24, y: 1.1, z: 0.24 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      slung: {
        pos: { x: 0.09, y: -0.08, z: 0.01 },
        rotDeg: { x: 88, y: 0, z: 0 }, // Drop-leg thigh holster socket
        elbowPole: { x: -0.25, y: 1.04, z: 0.02 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      leaning: {
        pos: { x: 0.09, y: -0.08, z: 0.01 },
        rotDeg: { x: 88, y: 0, z: 0 },
        elbowPole: { x: -0.25, y: 1.04, z: 0.02 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      sitting: {
        pos: { x: 0.09, y: -0.08, z: 0.01 },
        rotDeg: { x: 88, y: 0, z: 0 },
        elbowPole: { x: -0.24, y: 0.72, z: 0.14 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      chatting: {
        pos: { x: 0.09, y: -0.08, z: 0.01 },
        rotDeg: { x: 88, y: 0, z: 0 },
        elbowPole: { x: -0.25, y: 1.04, z: 0.06 },
        foregripOffset: { x: 0, y: -0.03, z: 0.03 },
      },
      aim: {
        pos: { x: 0.015, y: 0.055, z: 0.02 },
        rotDeg: { x: 86, y: 4, z: -86 },
        elbowPole: { x: -0.24, y: 1.18, z: 0.34 }, // Two-handed pistol support cup under grip
        foregripOffset: { x: -0.02, y: -0.035, z: 0.01 },
      },
    },
  },
  breaker12: {
    id: 'breaker12',
    category: 'assault_rifle',
    realLengthMeters: 0.88,
    glbUrl: '/assets/models/weapons/assault_rifle.glb',
    holsterSocket: 'backSecondary',
    defaultActiveSocket: 'rightHand',
    attachments: { ...WEAPON_ATTACHMENT_URLS },
    poses: {
      relaxed: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 76, y: 22, z: -78 },
        elbowPole: { x: -0.26, y: 1.08, z: 0.06 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      low_ready: {
        pos: { x: 0.02, y: 0.07, z: 0.03 },
        rotDeg: { x: 68, y: 18, z: -64 },
        elbowPole: { x: -0.32, y: 1.12, z: 0.14 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      slung: {
        pos: { x: 0.04, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -142 },
        elbowPole: { x: -0.28, y: 1.05, z: -0.04 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      leaning: {
        pos: { x: 0.04, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -142 },
        elbowPole: { x: -0.3, y: 1.05, z: 0.02 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      sitting: {
        pos: { x: 0.02, y: 0.07, z: 0.02 },
        rotDeg: { x: 80, y: 20, z: -72 },
        elbowPole: { x: -0.26, y: 0.72, z: 0.18 },
        foregripOffset: { x: 0, y: -0.02, z: 0.34 },
      },
      chatting: {
        pos: { x: 0.04, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -142 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.08 },
        foregripOffset: { x: 0, y: -0.02, z: 0.36 },
      },
      aim: {
        pos: { x: 0.015, y: 0.075, z: 0.03 },
        rotDeg: { x: 84, y: 6, z: -84 },
        elbowPole: { x: -0.36, y: 1.18, z: 0.22 },
        foregripOffset: { x: 0, y: -0.02, z: 0.38 },
      },
    },
  },
  skylance: {
    id: 'skylance',
    category: 'sniper_rifle',
    realLengthMeters: 1.05,
    glbUrl: '/assets/models/weapons/sniper_rifle.glb',
    holsterSocket: 'backSecondary',
    defaultActiveSocket: 'rightHand',
    attachments: { ...WEAPON_ATTACHMENT_URLS },
    poses: {
      relaxed: {
        pos: { x: 0.02, y: 0.08, z: 0.02 },
        rotDeg: { x: 74, y: 20, z: -76 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.06 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      low_ready: {
        pos: { x: 0.02, y: 0.08, z: 0.03 },
        rotDeg: { x: 66, y: 16, z: -64 },
        elbowPole: { x: -0.32, y: 1.14, z: 0.14 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      slung: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -146 },
        elbowPole: { x: -0.28, y: 1.05, z: -0.04 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      leaning: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -146 },
        elbowPole: { x: -0.3, y: 1.05, z: 0.02 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      sitting: {
        pos: { x: 0.02, y: 0.08, z: 0.02 },
        rotDeg: { x: 78, y: 20, z: -72 },
        elbowPole: { x: -0.26, y: 0.72, z: 0.18 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      chatting: {
        pos: { x: 0.05, y: 0.02, z: -0.17 },
        rotDeg: { x: 14, y: 8, z: -146 },
        elbowPole: { x: -0.28, y: 1.08, z: 0.08 },
        foregripOffset: { x: 0, y: -0.03, z: 0.42 },
      },
      aim: {
        pos: { x: 0.015, y: 0.08, z: 0.03 },
        rotDeg: { x: 84, y: 5, z: -85 },
        elbowPole: { x: -0.36, y: 1.2, z: 0.24 },
        foregripOffset: { x: 0, y: -0.03, z: 0.44 },
      },
    },
  },
};

export type SavedSocketOverrides = Partial<Record<WeaponId, Partial<Record<WaitStanceId | 'aim', SocketTransformOverride>>>>;

export function loadSavedSocketOverrides(): SavedSocketOverrides {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedSocketOverrides) : {};
  } catch {
    return {};
  }
}

export function saveSocketOverrides(data: SavedSocketOverrides): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage limits
  }
}

export function getResolvedSocketOffset(
  weaponId: WeaponId,
  pose: WaitStanceId | 'aim',
  overrides: SavedSocketOverrides
): SocketTransformOverride {
  const base = DEFAULT_WEAPON_CONFIGS[weaponId]?.poses[pose] ?? DEFAULT_WEAPON_CONFIGS.vx9.poses.low_ready;
  const ov = overrides[weaponId]?.[pose];
  if (!ov) {
    return {
      pos: { ...base.pos },
      rotDeg: { ...base.rotDeg },
      elbowPole: { ...base.elbowPole },
      foregripOffset: { ...base.foregripOffset },
    };
  }
  return {
    pos: { ...ov.pos },
    rotDeg: { ...ov.rotDeg },
    elbowPole: { ...ov.elbowPole },
    foregripOffset: { ...ov.foregripOffset },
  };
}
