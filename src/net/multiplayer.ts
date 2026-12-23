import { RoomSnapshot, TeamId } from '../core/types';

export interface MultiplayerCallbacks {
  onJoined: (playerId: string, room: RoomSnapshot) => void;
  onRoomUpdate: (room: RoomSnapshot) => void;
  onMatchStarted: (room: RoomSnapshot) => void;
  onPlayerState: (msg: {
    id: string; x: number; y: number; z: number; yaw: number; pitch: number;
    weapon: string; operator?: string; skin?: string; crouching: boolean; sliding: boolean;
  }) => void;
  onPlayerShoot: (msg: {
    id: string; team: TeamId; ox: number; oy: number; oz: number;
    tx: number; ty: number; tz: number; weapon: string;
  }) => void;
  onPlayerGrenade: (msg: {
    id: string; team: TeamId; x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
  }) => void;
  onPlayerLeft: (id: string) => void;
  onDamaged: (msg: { hp: number; armour: number; sx: number; sz: number }) => void;
  onRespawn: (msg: { x: number; y: number; z: number; yaw: number }) => void;
  onKillEvent: (msg: {
    killerId: string; killerName: string; killerTeam: TeamId;
    victimId: string; victimName: string; victimTeam: TeamId;
    isCrit: boolean; scores: { blue: number; red: number };
  }) => void;
  onError: (message: string) => void;
  onStatusChange: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  public connected = false;
  public playerId = '';
  public room: RoomSnapshot | null = null;
  private cb: MultiplayerCallbacks;
  private reconnectTimer = 0;

  constructor(cb: MultiplayerCallbacks) {
    this.cb = cb;
  }

  public connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const finish = () => resolve();
      ws.onopen = () => {
        this.connected = true;
        this.cb.onStatusChange(true);
        finish();
      };
      ws.onclose = () => {
        this.connected = false;
        this.cb.onStatusChange(false);
        this.ws = null;
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        finish();
      };
      ws.onerror = () => {
        this.connected = false;
        this.cb.onStatusChange(false);
        this.cb.onError('Connection failed — please retry');
        finish();
      };
      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        switch (msg.type) {
          case 'joined':
            this.playerId = String(msg.playerId || '');
            this.room = msg.room as RoomSnapshot;
            this.cb.onJoined(this.playerId, this.room);
            break;
          case 'room_update':
            this.room = msg.room as RoomSnapshot;
            this.cb.onRoomUpdate(this.room);
            break;
          case 'match_started':
            this.room = msg.room as RoomSnapshot;
            this.cb.onMatchStarted(this.room);
            break;
          case 'player_state':
            this.cb.onPlayerState(msg as never);
            break;
          case 'player_shoot':
            this.cb.onPlayerShoot(msg as never);
            break;
          case 'player_grenade':
            this.cb.onPlayerGrenade(msg as never);
            break;
          case 'player_left':
            this.cb.onPlayerLeft(String(msg.id || ''));
            break;
          case 'damaged':
            this.cb.onDamaged(msg as never);
            break;
          case 'respawn':
            this.cb.onRespawn(msg as never);
            break;
          case 'kill_event':
            this.cb.onKillEvent(msg as never);
            break;
          case 'error':
            this.cb.onError(String(msg.message || 'Server error'));
            break;
        }
      };
    });
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public async createRoom(name: string, weapon: string, operator: string, skin: string): Promise<void> {
    await this.connect();
    this.send({ type: 'create_room', name, weapon, operator, skin });
  }

  public async joinRoom(code: string, name: string, weapon: string, operator: string, skin: string): Promise<void> {
    await this.connect();
    this.send({ type: 'join_room', code: code.toUpperCase().trim(), name, weapon, operator, skin });
  }

  public switchTeam(team: TeamId): void {
    this.send({ type: 'switch_team', team });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public returnToLobby(): void {
    this.send({ type: 'return_lobby' });
  }

  public updateLoadout(weapon: string, operator: string, skin: string): void {
    if (!this.room) return;
    this.send({ type: 'update_loadout', weapon, operator, skin });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.room = null;
    this.playerId = '';
  }

  public sendState(s: {
    x: number; y: number; z: number; yaw: number; pitch: number;
    weapon: string; operator: string; skin: string; crouching: boolean; sliding: boolean;
  }): void {
    this.send({ type: 'state', ...s });
  }

  public sendShoot(ox: number, oy: number, oz: number, tx: number, ty: number, tz: number, weapon: string): void {
    this.send({ type: 'shoot', ox, oy, oz, tx, ty, tz, weapon });
  }

  public sendGrenade(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    this.send({ type: 'grenade', x, y, z, vx, vy, vz });
  }

  public sendHit(targetId: string, damage: number, isCrit: boolean): void {
    this.send({ type: 'hit', targetId, damage, isCrit });
  }

  public dispose(): void {
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}
