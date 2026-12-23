import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type TeamId = 'blue' | 'red';

interface ServerPlayer {
  id: string;
  name: string;
  team: TeamId;
  ws: WebSocket;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weapon: string;
  operator: string;
  skin: string;
  hp: number;
  armour: number;
  alive: boolean;
  respawnAt: number;
  kills: number;
  deaths: number;
  crouching: boolean;
  sliding: boolean;
  ready: boolean;
  lastUpdate: number;
}

interface Room {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'ended';
  players: Map<string, ServerPlayer>;
  scores: { blue: number; red: number };
  scoreLimit: number;
  matchTimeLeft: number; // seconds
  winner: TeamId | 'draw' | null;
  createdAt: number;
}

const MAX_PER_TEAM = 4;
const MIN_PER_TEAM = 1;
const SCORE_LIMIT = 30;
const MATCH_DURATION = 300; // 5 minutes
const RESPAWN_SECONDS = 3.5;

const rooms = new Map<string, Room>();
const socketToRoom = new Map<WebSocket, { roomCode: string; playerId: string }>();

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateCode() : code;
}

function generateId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

function teamCount(room: Room, team: TeamId): number {
  let n = 0;
  for (const p of room.players.values()) {
    if (p.team === team) n++;
  }
  return n;
}

function spawnForTeam(team: TeamId, index: number): { x: number; y: number; z: number; yaw: number } {
  const spread = (index % 4 - 1.5) * 4.5;
  if (team === 'blue') {
    return { x: -46 + Math.abs(spread) * 0.5, y: 0, z: spread, yaw: -Math.PI / 2 };
  }
  return { x: 46 - Math.abs(spread) * 0.5, y: 0, z: spread, yaw: Math.PI / 2 };
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    scores: room.scores,
    scoreLimit: room.scoreLimit,
    matchTimeLeft: Math.max(0, Math.round(room.matchTimeLeft)),
    winner: room.winner,
    maxPerTeam: MAX_PER_TEAM,
    minPerTeam: MIN_PER_TEAM,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      weapon: p.weapon,
      operator: p.operator,
      skin: p.skin,
      hp: Math.round(p.hp),
      armour: Math.round(p.armour),
      alive: p.alive,
      kills: p.kills,
      deaths: p.deaths,
      crouching: p.crouching,
      sliding: p.sliding,
      ready: p.ready,
    })),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room: Room, payload: unknown, exceptWs?: WebSocket): void {
  const msg = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (p.ws !== exceptWs && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function broadcastRoomState(room: Room): void {
  broadcast(room, { type: 'room_update', room: serializeRoom(room) });
}

function removeSocket(ws: WebSocket): void {
  const info = socketToRoom.get(ws);
  if (!info) return;
  socketToRoom.delete(ws);
  const room = rooms.get(info.roomCode);
  if (!room) return;
  room.players.delete(info.playerId);

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === info.playerId) {
    const first = room.players.values().next().value;
    if (first) room.hostId = first.id;
  }

  broadcast(room, { type: 'player_left', id: info.playerId });
  broadcastRoomState(room);
}

// Match ticker: respawns & match timer
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status !== 'playing') continue;
    room.matchTimeLeft -= 0.25;

    let changed = false;
    let idx = 0;
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const sp = spawnForTeam(p.team, idx);
        p.alive = true;
        p.hp = 100;
        p.armour = 100;
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
        p.yaw = sp.yaw;
        changed = true;
        sendJson(p.ws, { type: 'respawn', x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw });
      }
      idx++;
    }

    if (room.matchTimeLeft <= 0) {
      room.status = 'ended';
      room.winner =
        room.scores.blue > room.scores.red
          ? 'blue'
          : room.scores.red > room.scores.blue
            ? 'red'
            : 'draw';
      broadcastRoomState(room);
      continue;
    }

    if (changed) broadcastRoomState(room);
  }
}, 250);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.status === 'lobby' && r.players.size < MAX_PER_TEAM * 2)
      .map((r) => ({
        code: r.code,
        blue: teamCount(r, 'blue'),
        red: teamCount(r, 'red'),
        total: r.players.size,
      }));
    res.json({ rooms: list });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'create_room') {
        removeSocket(ws);
        const name = String(msg.name || 'OPERATOR').slice(0, 16).trim() || 'OPERATOR';
        const code = generateCode();
        const playerId = generateId();
        const sp = spawnForTeam('blue', 0);
        const room: Room = {
          code,
          hostId: playerId,
          status: 'lobby',
          players: new Map(),
          scores: { blue: 0, red: 0 },
          scoreLimit: SCORE_LIMIT,
          matchTimeLeft: MATCH_DURATION,
          winner: null,
          createdAt: Date.now(),
        };
        const player: ServerPlayer = {
          id: playerId,
          name,
          team: 'blue',
          ws,
          x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw, pitch: 0,
          weapon: String(msg.weapon || 'vx9'),
          operator: String(msg.operator || 'vex'),
          skin: String(msg.skin || 'standard'),
          hp: 100, armour: 100, alive: true, respawnAt: 0,
          kills: 0, deaths: 0, crouching: false, sliding: false,
          ready: true, lastUpdate: Date.now(),
        };
        room.players.set(playerId, player);
        rooms.set(code, room);
        socketToRoom.set(ws, { roomCode: code, playerId });
        sendJson(ws, { type: 'joined', playerId, room: serializeRoom(room) });
        return;
      }

      if (type === 'join_room') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Room not found' });
          return;
        }
        const blueN = teamCount(room, 'blue');
        const redN = teamCount(room, 'red');
        if (blueN >= MAX_PER_TEAM && redN >= MAX_PER_TEAM) {
          sendJson(ws, { type: 'error', message: 'Room is full (4v4 max)' });
          return;
        }
        removeSocket(ws);
        const team: TeamId = blueN <= redN ? 'blue' : 'red';
        const name = String(msg.name || 'OPERATOR').slice(0, 16).trim() || 'OPERATOR';
        const playerId = generateId();
        const sp = spawnForTeam(team, team === 'blue' ? blueN : redN);
        const player: ServerPlayer = {
          id: playerId,
          name,
          team,
          ws,
          x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw, pitch: 0,
          weapon: String(msg.weapon || 'vx9'),
          operator: String(msg.operator || 'vex'),
          skin: String(msg.skin || 'standard'),
          hp: 100, armour: 100, alive: true, respawnAt: 0,
          kills: 0, deaths: 0, crouching: false, sliding: false,
          ready: true, lastUpdate: Date.now(),
        };
        room.players.set(playerId, player);
        socketToRoom.set(ws, { roomCode: code, playerId });
        sendJson(ws, { type: 'joined', playerId, room: serializeRoom(room) });
        broadcastRoomState(room);
        return;
      }

      const info = socketToRoom.get(ws);
      if (!info) return;
      const room = rooms.get(info.roomCode);
      if (!room) return;
      const player = room.players.get(info.playerId);
      if (!player) return;

      if (type === 'switch_team') {
        const target = msg.team === 'red' ? 'red' : 'blue';
        if (target === player.team) return;
        if (teamCount(room, target) >= MAX_PER_TEAM) {
          sendJson(ws, { type: 'error', message: `${target.toUpperCase()} team is full (max 4)` });
          return;
        }
        player.team = target;
        const sp = spawnForTeam(target, teamCount(room, target));
        player.x = sp.x; player.y = sp.y; player.z = sp.z; player.yaw = sp.yaw;
        broadcastRoomState(room);
        return;
      }

      if (type === 'start_match') {
        if (room.hostId !== player.id) return;
        const blueN = teamCount(room, 'blue');
        const redN = teamCount(room, 'red');
        if (blueN < MIN_PER_TEAM || redN < MIN_PER_TEAM) {
          sendJson(ws, { type: 'error', message: 'Need at least 1 player per team to start' });
          return;
        }
        room.status = 'playing';
        room.scores = { blue: 0, red: 0 };
        room.matchTimeLeft = MATCH_DURATION;
        room.winner = null;
        let bIdx = 0;
        let rIdx = 0;
        for (const p of room.players.values()) {
          const sp = spawnForTeam(p.team, p.team === 'blue' ? bIdx++ : rIdx++);
          p.x = sp.x; p.y = sp.y; p.z = sp.z; p.yaw = sp.yaw; p.pitch = 0;
          p.hp = 100; p.armour = 100; p.alive = true; p.kills = 0; p.deaths = 0;
        }
        broadcast(room, { type: 'match_started', room: serializeRoom(room) });
        return;
      }

      if (type === 'return_lobby') {
        if (room.hostId !== player.id) return;
        room.status = 'lobby';
        broadcastRoomState(room);
        return;
      }

      if (type === 'update_loadout') {
        if (typeof msg.weapon === 'string' && msg.weapon) player.weapon = msg.weapon.slice(0, 24);
        if (typeof msg.operator === 'string' && msg.operator) player.operator = msg.operator.slice(0, 24);
        if (typeof msg.skin === 'string' && msg.skin) player.skin = msg.skin.slice(0, 24);
        player.lastUpdate = Date.now();
        broadcastRoomState(room);
        return;
      }

      if (type === 'state') {
        player.x = Number(msg.x) || 0;
        player.y = Number(msg.y) || 0;
        player.z = Number(msg.z) || 0;
        player.yaw = Number(msg.yaw) || 0;
        player.pitch = Number(msg.pitch) || 0;
        player.weapon = String(msg.weapon || 'vx9');
        if (typeof msg.operator === 'string' && msg.operator) player.operator = msg.operator.slice(0, 24);
        if (typeof msg.skin === 'string' && msg.skin) player.skin = msg.skin.slice(0, 24);
        player.crouching = Boolean(msg.crouching);
        player.sliding = Boolean(msg.sliding);
        player.lastUpdate = Date.now();
        broadcast(
          room,
          {
            type: 'player_state',
            id: player.id,
            x: player.x, y: player.y, z: player.z,
            yaw: player.yaw, pitch: player.pitch,
            weapon: player.weapon,
            operator: player.operator,
            skin: player.skin,
            crouching: player.crouching,
            sliding: player.sliding,
          },
          ws
        );
        return;
      }

      if (type === 'shoot') {
        broadcast(
          room,
          {
            type: 'player_shoot',
            id: player.id,
            team: player.team,
            ox: Number(msg.ox) || player.x,
            oy: Number(msg.oy) || player.y + 1.5,
            oz: Number(msg.oz) || player.z,
            tx: Number(msg.tx) || 0,
            ty: Number(msg.ty) || 1.5,
            tz: Number(msg.tz) || 0,
            weapon: String(msg.weapon || 'vx9'),
          },
          ws
        );
        return;
      }

      if (type === 'grenade') {
        broadcast(
          room,
          {
            type: 'player_grenade',
            id: player.id,
            team: player.team,
            x: Number(msg.x) || player.x,
            y: Number(msg.y) || player.y + 1.5,
            z: Number(msg.z) || player.z,
            vx: Number(msg.vx) || 0,
            vy: Number(msg.vy) || 0,
            vz: Number(msg.vz) || 0,
          },
          ws
        );
        return;
      }

      if (type === 'hit') {
        if (room.status !== 'playing' || !player.alive) return;
        const targetId = String(msg.targetId || '');
        const target = room.players.get(targetId);
        if (!target || !target.alive || target.team === player.team) return;

        const dmg = Math.max(1, Math.min(180, Number(msg.damage) || 0));
        let rem = dmg;
        if (target.armour > 0) {
          const ab = Math.min(target.armour, rem);
          target.armour -= ab;
          rem -= ab;
        }
        if (rem > 0) {
          target.hp = Math.max(0, target.hp - rem);
        }

        sendJson(target.ws, {
          type: 'damaged',
          hp: Math.round(target.hp),
          armour: Math.round(target.armour),
          sx: player.x,
          sz: player.z,
        });

        if (target.hp <= 0) {
          target.alive = false;
          target.deaths++;
          target.respawnAt = Date.now() + RESPAWN_SECONDS * 1000;
          player.kills++;
          room.scores[player.team]++;

          broadcast(room, {
            type: 'kill_event',
            killerId: player.id,
            killerName: player.name,
            killerTeam: player.team,
            victimId: target.id,
            victimName: target.name,
            victimTeam: target.team,
            isCrit: Boolean(msg.isCrit),
            scores: room.scores,
          });

          if (room.scores[player.team] >= room.scoreLimit) {
            room.status = 'ended';
            room.winner = player.team;
          }
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'leave_room') {
        removeSocket(ws);
      }
    });

    ws.on('close', () => removeSocket(ws));
    ws.on('error', () => removeSocket(ws));
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ...(process.env.DISABLE_HMR === 'true' ? { ws: false as const } : {}),
      },
      appType: 'spa',
    });
    app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send('export default function registerDevSW() {}\n');
    });
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) return next();
          const code = result.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(code);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`GUN DOWN server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error(err);
  process.exit(1);
});
