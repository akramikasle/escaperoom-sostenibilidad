import { DurableObject } from 'cloudflare:workers';
import {
  FINAL_PHRASE,
  FLOORS,
  getFloor,
  getStation,
} from '../shared/content';
import { PUBLIC_GAME } from '../shared/public';
import type {
  ChatMessage,
  ClientMessage,
  FloorAssignments,
  FloorProgressView,
  ItemStat,
  Phase,
  PlayerPosition,
  PlayerStats,
  PlayerWire,
  PublicPlayer,
  PublicRoom,
  RoomEvent,
  RoomSettings,
  ServerMessage,
  TeacherAction,
  TeacherState,
} from '../shared/types';
import { clampToRoom, normalizeYaw, spawnFor } from '../shared/world';
import type { Env } from './env';

const STORAGE_KEY = 'torre-room-v2';
const MAX_CHAT = 40;
const DEFAULT_DURATION = 60;
const BOSS_MAX = 100;
const MAX_FLOOR = FLOORS.length - 1;
const BOSS_STATION = 'f4-boss';
const COLORS = ['#f4b942', '#4fd1c5', '#f87171', '#a78bfa', '#60a5fa', '#f472b6', '#34d399', '#fbbf24'];
const EMOTES = new Set(['👋', '💡', '✅', '🤔', '🌱', '🔥']);
const NAME_MAX = 20;

interface Attachment {
  id: string;
  role: 'student' | 'teacher';
  name: string;
  joinedAt: number;
}

interface FloorRuntime {
  solved: Record<string, string[]>;
  explanations: Record<string, string>;
  contributors: string[];
  complete: boolean;
}

interface PlayerRecord extends PlayerStats {
  streak: number;
  hintedFloors: number[];
}

interface RoomState {
  code: string;
  phase: Phase;
  startedAt: number | null;
  endsAt: number | null;
  endedAt: number | null;
  durationMin: number;
  maxUnlocked: number;
  bossHp: number;
  greenwash: number;
  timeUpAnnounced: boolean;
  floors: Record<number, FloorRuntime>;
  assignments: Record<number, FloorAssignments>;
  players: Record<string, PlayerRecord>;
  chat: ChatMessage[];
  eventSeq: number;
  event: RoomEvent | null;
  settings: RoomSettings;
  stats: Record<string, { attempts: number; correct: number }>;
  createdAt: number;
  updatedAt: number;
}

function blankFloorRuntime(): FloorRuntime {
  return { solved: {}, explanations: {}, contributors: [], complete: false };
}

function blankFloors(): Record<number, FloorRuntime> {
  const floors: Record<number, FloorRuntime> = {};
  for (const floor of FLOORS) floors[floor.id] = blankFloorRuntime();
  return floors;
}

function blankAssignments(): Record<number, FloorAssignments> {
  const assignments: Record<number, FloorAssignments> = {};
  for (const floor of FLOORS) assignments[floor.id] = {};
  return assignments;
}

function blankRoom(code: string): RoomState {
  return {
    code,
    phase: 'lobby',
    startedAt: null,
    endsAt: null,
    endedAt: null,
    durationMin: DEFAULT_DURATION,
    maxUnlocked: 0,
    bossHp: BOSS_MAX,
    greenwash: 0,
    timeUpAnnounced: false,
    floors: blankFloors(),
    assignments: blankAssignments(),
    players: {},
    chat: [],
    eventSeq: 0,
    event: null,
    settings: { participationGate: true, showScores: true },
    stats: {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

function normalizePlayer(raw: Partial<PlayerRecord>, id: string, now: number): PlayerRecord {
  return {
    id,
    name: String(raw.name ?? 'Invitado').slice(0, NAME_MAX),
    color: String(raw.color ?? COLORS[0]),
    avatar: Number.isFinite(raw.avatar) ? Number(raw.avatar) % 6 : 0,
    floor: Number.isInteger(raw.floor) ? Number(raw.floor) : 0,
    score: Number(raw.score) || 0,
    correct: Number(raw.correct) || 0,
    attempts: Number(raw.attempts) || 0,
    wrong: Number(raw.wrong) || 0,
    hints: Number(raw.hints) || 0,
    contributions: raw.contributions ?? {},
    online: false,
    joinedAt: Number(raw.joinedAt) || now,
    lastSeen: Number(raw.lastSeen) || now,
    streak: Number(raw.streak) || 0,
    hintedFloors: Array.isArray(raw.hintedFloors) ? raw.hintedFloors.filter((f) => Number.isInteger(f)) : [],
  };
}

function migrate(raw: Partial<RoomState>, code: string): RoomState {
  const base = blankRoom(code);
  const merged: RoomState = {
    ...base,
    ...raw,
    code,
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    floors: {},
    assignments: blankAssignments(),
    players: {},
    chat: Array.isArray(raw.chat) ? raw.chat.slice(-MAX_CHAT) : [],
    stats: raw.stats ?? {},
    event: raw.event ?? null,
    updatedAt: Date.now(),
  };
  for (const [id, player] of Object.entries(raw.players ?? {})) {
    merged.players[id] = normalizePlayer(player, id, Date.now());
  }
  for (const floor of FLOORS) {
    const runtime = raw.floors?.[floor.id] ?? blankFloorRuntime();
    merged.floors[floor.id] = {
      solved: runtime.solved ?? {},
      explanations: runtime.explanations ?? {},
      contributors: Array.isArray(runtime.contributors) ? runtime.contributors : [],
      complete: Boolean(runtime.complete),
    };
    const assignments = raw.assignments?.[floor.id] ?? {};
    merged.assignments[floor.id] = {};
    for (const [itemId, owners] of Object.entries(assignments)) {
      if (Array.isArray(owners)) {
        merged.assignments[floor.id][itemId] = owners.filter((owner) => typeof owner === 'string');
      }
    }
  }
  merged.bossHp = Math.max(0, Math.min(BOSS_MAX, Number(merged.bossHp) || 0));
  merged.maxUnlocked = Math.max(0, Math.min(MAX_FLOOR, Number(merged.maxUnlocked) || 0));
  merged.greenwash = Math.max(0, Math.min(100, Number(merged.greenwash) || 0));
  return merged;
}

function playerStats(player: PlayerRecord, online: boolean): PlayerStats {
  return {
    id: player.id,
    name: player.name,
    color: player.color,
    avatar: player.avatar,
    floor: player.floor,
    score: player.score,
    correct: player.correct,
    attempts: player.attempts,
    wrong: player.wrong,
    hints: player.hints,
    contributions: player.contributions,
    online,
    joinedAt: player.joinedAt,
    lastSeen: player.lastSeen,
  };
}

export class GameRoom extends DurableObject<Env> {
  private state!: RoomState;
  private positions = new Map<string, PlayerPosition>();
  private lastWireAt = 0;
  private lastChatAt = new Map<string, number>();
  private lastEmoteAt = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.state = blankRoom('SALA');
    ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get<RoomState>(STORAGE_KEY);
      if (stored) this.state = migrate(stored, stored.code || 'SALA');
    });
  }

  private async save(): Promise<void> {
    this.state.updatedAt = Date.now();
    await this.ctx.storage.put(STORAGE_KEY, this.state);
  }

  /**
   * Sin temporizadores: el Durable Object puede hibernar entre mensajes.
   * Las posiciones se reenvían como máximo a 10 Hz, en cuanto llega movimiento.
   */
  private maybeBroadcastWires(): void {
    const now = Date.now();
    if (now - this.lastWireAt < 100) return;
    this.lastWireAt = now;
    this.broadcastWires();
  }

  private checkTimeUp(): void {
    if (
      this.state.phase !== 'playing' ||
      !this.state.endsAt ||
      Date.now() < this.state.endsAt ||
      this.state.timeUpAnnounced
    ) {
      return;
    }
    this.state.timeUpAnnounced = true;
    this.emitEvent('info', 'Se ha agotado el tiempo de la cumbre. El profesor puede prorrogar la partida.');
    void this.save();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    const code = (url.searchParams.get('code') || parts[parts.length - 1] || 'SALA')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (!code) return new Response('Sala no válida', { status: 400 });

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Se esperaba una conexión WebSocket', { status: 426 });
    }

    const role: 'student' | 'teacher' = url.searchParams.get('role') === 'teacher' ? 'teacher' : 'student';
    const pin = url.searchParams.get('pin') ?? '';
    if (role === 'teacher' && pin !== (this.env.TEACHER_PIN || 'PROFE2026')) {
      return Response.json({ error: 'PIN incorrecto' }, { status: 401 });
    }

    if (this.state.code !== code) {
      this.state = { ...this.state, code };
    }

    const rawName = (url.searchParams.get('name') || 'Invitado').replace(/[<>{}\\]/g, '').trim().slice(0, NAME_MAX);
    const name = rawName || 'Invitado';
    const avatar = Math.max(0, Math.min(5, Number(url.searchParams.get('avatar')) || 0));
    const rawPid = url.searchParams.get('pid') || '';
    const studentId = /^[a-zA-Z0-9-]{6,64}$/.test(rawPid) ? rawPid : crypto.randomUUID();
    const id = role === 'teacher' ? `teacher-${crypto.randomUUID()}` : studentId;

    if (role === 'student') this.ensurePlayer(id, name, avatar);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, role, name, joinedAt: Date.now() } satisfies Attachment);

    // Si la misma persona recarga, cerramos la conexión anterior.
    for (const other of this.ctx.getWebSockets()) {
      if (other === server) continue;
      const attachment = other.deserializeAttachment() as Attachment | null;
      if (attachment?.id === id) {
        try {
          other.close(4001, 'Reconectado');
        } catch {
          // La conexión ya estaba cerrada.
        }
      }
    }

    const player = role === 'student' ? this.state.players[id] : undefined;
    if (player) {
      const spawn = spawnFor(player.floor);
      if (!this.positions.has(id)) {
        this.positions.set(id, { ...spawn, floor: player.floor, moving: false });
      }
      if (this.state.phase === 'playing') this.ensurePlayerAssignments(id, player.floor);
    }

    this.send(server, {
      t: 'welcome',
      you: {
        id,
        name: player?.name ?? 'Profesor/a',
        role,
        color: player?.color ?? '#f4b942',
        avatar: player?.avatar ?? 0,
        floor: player?.floor ?? 0,
        score: player?.score ?? 0,
      },
      game: PUBLIC_GAME,
      room: this.publicRoom(),
      players: this.publicPlayers(),
      chat: this.state.chat,
      serverTime: Date.now(),
    });

    this.sendWires(server, role === 'student' ? this.state.players[id]?.floor ?? 0 : 0, id);
    this.broadcastPlayers();
    this.broadcastRoom();
    this.sendTeacherState();
    await this.save();

    return new Response(null, { status: 101, webSocket: client });
  }

  private ensurePlayer(id: string, name: string, avatar: number): void {
    const now = Date.now();
    let player = this.state.players[id];
    if (!player) {
      player = normalizePlayer(
        {
          name,
          color: COLORS[Object.keys(this.state.players).length % COLORS.length],
          avatar,
          floor: this.state.phase === 'playing' ? this.state.maxUnlocked : 0,
          joinedAt: now,
          lastSeen: now,
        },
        id,
        now,
      );
      this.state.players[id] = player;
    } else {
      player.name = name;
      player.avatar = avatar;
      player.lastSeen = now;
      if (player.floor > this.state.maxUnlocked) player.floor = this.state.maxUnlocked;
    }
    if (!this.positions.has(id)) {
      this.positions.set(id, { ...spawnFor(player.floor), floor: player.floor, moving: false });
    }
  }

  private onlineIds(): Set<string> {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (attachment?.role === 'student') ids.add(attachment.id);
    }
    return ids;
  }

  private onlineStudents(): number {
    return this.onlineIds().size;
  }

  private publicPlayers(): PublicPlayer[] {
    const online = this.onlineIds();
    return Object.values(this.state.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((player) => ({
        id: player.id,
        name: player.name,
        color: player.color,
        avatar: player.avatar,
        floor: player.floor,
        score: this.state.settings.showScores ? player.score : 0,
        online: online.has(player.id),
      }));
  }

  private playersWire(): PlayerWire[] {
    const online = this.onlineIds();
    const result: PlayerWire[] = [];
    for (const id of online) {
      const player = this.state.players[id];
      if (!player) continue;
      const position =
        this.positions.get(id) ?? { ...spawnFor(player.floor), floor: player.floor, moving: false };
      result.push({
        id,
        name: player.name,
        color: player.color,
        avatar: player.avatar,
        x: position.x,
        z: position.z,
        yaw: position.yaw,
        floor: position.floor,
        moving: position.moving,
      });
    }
    return result;
  }

  private publicRoom(): PublicRoom {
    const now = Date.now();
    const floors: Record<number, FloorProgressView> = {};
    const assignments: Record<number, FloorAssignments> = {};
    for (const floor of FLOORS) {
      const runtime = this.state.floors[floor.id] ?? blankFloorRuntime();
      floors[floor.id] = {
        solved: runtime.solved,
        explanations: runtime.explanations,
        complete: runtime.complete,
        contributors: runtime.contributors,
      };
      assignments[floor.id] = this.state.assignments[floor.id] ?? {};
    }
    return {
      code: this.state.code,
      phase: this.state.phase,
      floor: this.state.maxUnlocked,
      maxUnlocked: this.state.maxUnlocked,
      startedAt: this.state.startedAt,
      endsAt: this.state.endsAt,
      endedAt: this.state.endedAt,
      durationMin: this.state.durationMin,
      timeUp: Boolean(
        this.state.phase === 'playing' && this.state.endsAt && now >= this.state.endsAt,
      ),
      bossHp: this.state.bossHp,
      bossMax: BOSS_MAX,
      greenwash: this.state.greenwash,
      totalScore: Object.values(this.state.players).reduce((sum, player) => sum + player.score, 0),
      online: this.onlineStudents(),
      floors,
      assignments,
      settings: this.state.settings,
      event: this.state.event,
      serverTime: now,
    };
  }

  private itemStats(): ItemStat[] {
    const result: ItemStat[] = [];
    for (const floor of FLOORS) {
      for (const station of floor.stations) {
        for (const item of station.items) {
          const stat = this.state.stats[item.id];
          result.push({
            itemId: item.id,
            stationId: station.id,
            floor: floor.id,
            label: item.label,
            attempts: stat?.attempts ?? 0,
            correct: stat?.correct ?? 0,
          });
        }
      }
    }
    return result;
  }

  private teacherState(): TeacherState {
    const online = this.onlineIds();
    return {
      room: this.publicRoom(),
      players: Object.values(this.state.players)
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((player) => playerStats(player, online.has(player.id))),
      itemStats: this.itemStats(),
      phrase: FINAL_PHRASE,
      pinConfigured: true,
    };
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // El socket puede haberse cerrado entre la comprobación y el envío.
    }
  }

  private broadcast(message: ServerMessage, role?: 'student' | 'teacher'): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (role && attachment?.role !== role) continue;
      this.send(ws, message);
    }
  }

  private broadcastPlayers(): void {
    this.broadcast({ t: 'players', players: this.publicPlayers() });
  }

  private broadcastWires(): void {
    // Solo se envían las posiciones de la planta en la que está cada persona.
    // Reduce mucho el tráfico cuando la clase se reparte por la torre.
    const byFloor = new Map<number, PlayerWire[]>();
    for (const wire of this.playersWire()) {
      const list = byFloor.get(wire.floor) ?? [];
      list.push(wire);
      byFloor.set(wire.floor, list);
    }
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (attachment?.role !== 'student') continue;
      const floor = this.state.players[attachment.id]?.floor ?? 0;
      const players = (byFloor.get(floor) ?? []).filter((wire) => wire.id !== attachment.id);
      this.send(ws, { t: 'wires', players });
    }
  }

  private sendWires(ws: WebSocket, floor: number, excludeId?: string): void {
    const players = this.playersWire().filter(
      (wire) => wire.floor === floor && wire.id !== excludeId,
    );
    this.send(ws, { t: 'wires', players });
  }

  private sendSync(ws: WebSocket, attachment: Attachment): void {
    this.send(ws, { t: 'room', room: this.publicRoom() });
    this.send(ws, { t: 'players', players: this.publicPlayers() });
    if (attachment.role === 'teacher') {
      this.send(ws, { t: 'teacher', data: this.teacherState() });
    } else {
      const floor = this.state.players[attachment.id]?.floor ?? 0;
      this.sendWires(ws, floor, attachment.id);
    }
  }

  private broadcastRoom(): void {
    this.broadcast({ t: 'room', room: this.publicRoom() });
  }

  private sendTeacherState(): void {
    const payload: ServerMessage = { t: 'teacher', data: this.teacherState() };
    this.broadcast(payload, 'teacher');
  }

  private notify(kind: 'info' | 'success' | 'error', text: string): void {
    this.broadcast({ t: 'toast', kind, text });
  }

  private emitEvent(kind: 'floor' | 'boss' | 'game' | 'info', text: string, word?: string): void {
    this.state.eventSeq += 1;
    const event: RoomEvent = { id: this.state.eventSeq, kind, text, at: Date.now() };
    this.state.event = event;
    this.broadcast({ t: 'event', kind, text, word });
    this.broadcastRoom();
  }

  private floorComplete(floorId: number): boolean {
    const floor = getFloor(floorId);
    if (!floor) return false;
    const runtime = this.state.floors[floorId];
    if (!runtime) return false;
    return floor.stations.every((station) => {
      const solved = new Set(runtime.solved[station.id] ?? []);
      return station.items.every((item) => solved.has(item.id));
    });
  }

  private floorTotal(floorId: number): number {
    const floor = getFloor(floorId);
    if (!floor) return 0;
    return floor.stations.reduce((sum, station) => sum + station.items.length, 0);
  }

  private floorItemIds(floorId: number): string[] {
    const floor = getFloor(floorId);
    if (!floor) return [];
    return floor.stations.flatMap((station) => station.items.map((item) => item.id));
  }

  private playerPendingTasks(playerId: string, floorId: number): string[] {
    const floor = getFloor(floorId);
    const runtime = this.state.floors[floorId];
    if (!floor || !runtime) return [];
    const assignments = this.state.assignments[floorId] ?? {};
    const solved = new Set(Object.values(runtime.solved ?? {}).flat());
    return this.floorItemIds(floorId).filter(
      (itemId) => !solved.has(itemId) && (assignments[itemId] ?? []).includes(playerId),
    );
  }

  /**
   * Reparte las tareas de una planta entre las personas indicadas.
   * Cada reto pendiente tiene al menos una persona responsable y cada persona
   * recibe al menos una tarea si quedan retos por resolver. Si hay más gente
   * que retos, varias personas comparten la misma tarea.
   */
  private ensureFloorAssignments(floorId: number, playerIds: string[]): boolean {
    const runtime = this.state.floors[floorId];
    if (!runtime) return false;
    const itemIds = this.floorItemIds(floorId);
    if (!this.state.assignments[floorId]) this.state.assignments[floorId] = {};
    const assignments = this.state.assignments[floorId];
    const solved = new Set(Object.values(runtime.solved ?? {}).flat());
    const players = [...new Set(playerIds)].filter((id) => Boolean(this.state.players[id]));
    if (players.length === 0) return false;

    let changed = false;
    let cursor = 0;
    for (const itemId of itemIds) {
      if (!assignments[itemId]) assignments[itemId] = [];
      if (assignments[itemId].length > 0 || solved.has(itemId)) continue;
      assignments[itemId].push(players[cursor % players.length]);
      cursor += 1;
      changed = true;
    }

    for (const playerId of players) {
      const hasTask = itemIds.some(
        (itemId) => !solved.has(itemId) && (assignments[itemId] ?? []).includes(playerId),
      );
      if (hasTask) continue;
      const pending = itemIds
        .filter((itemId) => !solved.has(itemId))
        .sort(
          (a, b) =>
            (assignments[a]?.length ?? 0) - (assignments[b]?.length ?? 0) ||
            a.localeCompare(b),
        );
      const target = pending[0];
      if (!target) continue;
      assignments[target] ??= [];
      assignments[target].push(playerId);
      changed = true;
    }

    return changed;
  }

  private ensurePlayerAssignments(playerId: string, floorId: number): boolean {
    return this.ensureFloorAssignments(floorId, [...this.onlineIds(), playerId]);
  }

  private addChat(message: ChatMessage): void {
    this.state.chat.push(message);
    if (this.state.chat.length > MAX_CHAT) this.state.chat = this.state.chat.slice(-MAX_CHAT);
    this.broadcast({ t: 'chat', message });
  }

  private systemChat(text: string): void {
    this.addChat({
      id: crypto.randomUUID(),
      playerId: 'system',
      name: 'Sistema',
      text,
      at: Date.now(),
      system: true,
    });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment) return;
    if (typeof raw !== 'string' || raw.length > 8192) return;

    let message: ClientMessage;
    try {
      message = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message.t !== 'string') return;
    this.checkTimeUp();

    if (attachment.role === 'teacher') {
      if (message.t === 'ping') {
        this.send(ws, { t: 'pong', ts: message.ts });
      } else if (message.t === 'sync') {
        this.sendSync(ws, attachment);
      } else if (message.t === 'teacher') {
        await this.handleTeacher(message.action);
      } else if (message.t === 'chat') {
        const text = this.cleanChat(message.text);
        if (text) {
          this.addChat({
            id: crypto.randomUUID(),
            playerId: attachment.id,
            name: 'Profesor/a',
            text,
            at: Date.now(),
            teacher: true,
          });
        }
      }
      return;
    }

    switch (message.t) {
      case 'move':
        this.handleMove(attachment.id, message);
        this.maybeBroadcastWires();
        break;
      case 'sync':
        this.sendSync(ws, attachment);
        break;
      case 'answer':
        await this.handleAnswer(attachment, message.station, message.item, message.choice);
        break;
      case 'floor':
        await this.handleFloor(attachment, message.floor);
        break;
      case 'chat': {
        const text = this.cleanChat(message.text);
        if (!text) return;
        const now = Date.now();
        if (now - (this.lastChatAt.get(attachment.id) ?? 0) < 800) return;
        this.lastChatAt.set(attachment.id, now);
        this.addChat({
          id: crypto.randomUUID(),
          playerId: attachment.id,
          name: attachment.name,
          text,
          at: now,
        });
        void this.save();
        break;
      }
      case 'hint':
        await this.handleHint(attachment, message.floor);
        break;
      case 'emote': {
        if (!EMOTES.has(message.id)) return;
        const now = Date.now();
        if (now - (this.lastEmoteAt.get(attachment.id) ?? 0) < 2000) return;
        this.lastEmoteAt.set(attachment.id, now);
        this.emitEvent('info', `${attachment.name}: ${message.id}`);
        break;
      }
      case 'ping':
        this.send(ws, { t: 'pong', ts: message.ts });
        break;
      default:
        break;
    }
  }

  private cleanChat(value: unknown): string {
    return String(value ?? '')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  private handleMove(id: string, message: Extract<ClientMessage, { t: 'move' }>): void {
    const player = this.state.players[id];
    if (!player) return;
    const x = Number(message.x);
    const z = Number(message.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const floor = Number.isInteger(message.floor) ? message.floor : player.floor;
    if (floor !== player.floor) return;
    const clamped = clampToRoom(x, z);
    const previous = this.positions.get(id);
    const moving =
      message.moving ??
      (previous ? Math.hypot(clamped.x - previous.x, clamped.z - previous.z) > 0.015 : false);
    this.positions.set(id, {
      x: clamped.x,
      z: clamped.z,
      yaw: normalizeYaw(Number(message.yaw) || 0),
      floor: player.floor,
      moving,
    });
  }

  private async handleFloor(attachment: Attachment, floor: number): Promise<void> {
    if (this.state.phase !== 'playing') return;
    if (!Number.isInteger(floor) || floor < 0 || floor > MAX_FLOOR) return;
    const player = this.state.players[attachment.id];
    if (!player) return;
    if (floor > this.state.maxUnlocked) {
      this.sendToId(attachment.id, {
        t: 'toast',
        kind: 'error',
        text: 'Esa planta todavía está bloqueada. Completad la actual.',
      });
      return;
    }
    if (player.floor === floor) return;
    const previousFloor = player.floor;
    player.floor = floor;
    this.positions.set(attachment.id, { ...spawnFor(floor), floor, moving: false });
    this.ensurePlayerAssignments(attachment.id, floor);
    await this.save();
    this.broadcastPlayers();
    this.broadcastWires();
    this.sendToId(attachment.id, {
      t: 'toast',
      kind: 'success',
      text: `${floor > previousFloor ? 'Has subido' : 'Has bajado'} a la planta ${floor + 1}: ${FLOORS[floor].name}.`,
    });
    this.sendTeacherState();
  }

  private sendToId(id: string, message: ServerMessage): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (attachment?.id === id) this.send(ws, message);
    }
  }

  private async handleHint(attachment: Attachment, floorId: number): Promise<void> {
    if (this.state.phase !== 'playing') return;
    const floor = getFloor(floorId);
    const player = this.state.players[attachment.id];
    if (!floor || !player) return;
    if (player.floor !== floorId) {
      this.sendToId(attachment.id, {
        t: 'toast',
        kind: 'error',
        text: 'Solo puedes abrir la pista de la planta en la que estás.',
      });
      return;
    }
    const alreadyUsed = player.hintedFloors.includes(floorId);
    if (!alreadyUsed) {
      player.hintedFloors.push(floorId);
      player.hints += 1;
      player.score = Math.max(0, player.score - 50);
    }
    await this.save();
    this.broadcastRoom();
    this.sendToId(attachment.id, {
      t: 'toast',
      kind: 'info',
      text: `Pista: ${floor.hint}${alreadyUsed ? '' : ' (−50 puntos)'}`,
    });
    this.sendTeacherState();
  }

  private async handleAnswer(attachment: Attachment, stationId: string, itemId: string, choice: string): Promise<void> {
    if (this.state.phase !== 'playing') {
      this.sendToId(attachment.id, {
        t: 'result',
        ok: false,
        explain: 'La partida todavía no está en marcha.',
        points: 0,
        station: stationId,
        item: itemId,
        floor: 0,
        message: 'Esperad a que el profesor inicie la partida.',
      });
      return;
    }
    const found = getStation(stationId);
    const player = this.state.players[attachment.id];
    if (!found || !player) return;
    const { floor, station } = found;
    if (player.floor !== floor.id) {
      this.sendToId(attachment.id, {
        t: 'result',
        ok: false,
        explain: 'Este terminal pertenece a otra planta.',
        points: 0,
        station: stationId,
        item: itemId,
        floor: floor.id,
        message: 'Acércate a una estación de tu planta.',
      });
      return;
    }
    const item = station.items.find((candidate) => candidate.id === itemId);
    if (!item) return;
    const runtime = this.state.floors[floor.id];
    const solved = new Set(runtime.solved[station.id] ?? []);
    if (solved.has(item.id)) {
      this.sendToId(attachment.id, {
        t: 'result',
        ok: false,
        explain: item.explain,
        points: 0,
        station: stationId,
        item: itemId,
        floor: floor.id,
        message: 'Ese reto ya está resuelto.',
      });
      return;
    }
    const validChoices = new Set((item.options ?? station.targets).map((target) => target.id));
    if (!validChoices.has(choice)) return;

    const onlineSet = this.onlineIds();
    const assignments = (this.state.assignments[floor.id] ??= {});
    const owners = assignments[item.id] ?? [];
    if (this.state.settings.participationGate && owners.length > 0 && !owners.includes(player.id)) {
      const pending = this.playerPendingTasks(player.id, floor.id);
      const ownerActive = owners.some(
        (ownerId) =>
          ownerId !== player.id &&
          onlineSet.has(ownerId) &&
          this.state.players[ownerId]?.floor === floor.id,
      );
      if (pending.length > 0 && ownerActive) {
        const pendingItem = floor.stations
          .flatMap((candidate) => candidate.items)
          .find((candidate) => candidate.id === pending[0]);
        this.sendToId(attachment.id, {
          t: 'result',
          ok: false,
          explain: `Tu tarea asignada es «${pendingItem?.label ?? 'la que aparece en el HUD'}». Termínala primero; después podrás ayudar con las demás.`,
          points: 0,
          station: stationId,
          item: itemId,
          floor: floor.id,
          message: 'Tarea asignada',
        });
        return;
      }
    }

    const stat = (this.state.stats[item.id] ??= { attempts: 0, correct: 0 });
    stat.attempts += 1;
    player.attempts += 1;
    const correct = item.answer === choice;

    if (correct) {
      stat.correct += 1;
      player.correct += 1;
      player.streak += 1;
      const bonus = Math.min(50, Math.max(0, (player.streak - 1) * 10));
      const points = station.points + bonus;
      player.score += points;
      player.contributions[floor.id] = (player.contributions[floor.id] ?? 0) + 1;
      if (!runtime.contributors.includes(player.id)) runtime.contributors.push(player.id);
      runtime.explanations[item.id] = item.explain;
      if (!runtime.solved[station.id]) runtime.solved[station.id] = [];
      runtime.solved[station.id].push(item.id);

      // Quien resuelve una tarea compartida pasa a ser responsable de ella.
      if (!assignments[item.id]) assignments[item.id] = [];
      if (!assignments[item.id].includes(player.id)) assignments[item.id].push(player.id);

      let bossHp = this.state.bossHp;
      if (station.id === BOSS_STATION) {
        bossHp = Math.max(0, bossHp - Math.ceil(BOSS_MAX / station.items.length));
        this.state.bossHp = bossHp;
      }

      const completedNow = this.floorComplete(floor.id) && !runtime.complete;
      if (completedNow) {
        runtime.complete = true;
        this.state.maxUnlocked = Math.min(MAX_FLOOR, Math.max(this.state.maxUnlocked, floor.id + 1));
        if (floor.id < MAX_FLOOR) {
          this.ensureFloorAssignments(floor.id + 1, [...this.onlineIds()]);
        }
        for (const id of this.onlineIds()) {
          const other = this.state.players[id];
          if (other) other.score += 100;
        }
        this.emitEvent(
          'floor',
          `Planta ${floor.id + 1} completada: ${floor.name}. Habéis conseguido el sello «${floor.word}». El ascensor y las escaleras ya están disponibles.`,
          floor.word,
        );
        if (floor.id === MAX_FLOOR) {
          this.state.phase = 'ended';
          this.state.endedAt = Date.now();
          this.state.bossHp = 0;
          this.systemChat(
            'El Gran Lavado Verde ha caído. La frase final es: NADA SE TIRA, TODO SE TRANSFORMA. ¡Habéis escapado de la Torre!',
          );
          this.emitEvent(
            'game',
            '¡La Torre del Lavado Verde ha sido liberada! La frase que abre la puerta es: NADA SE TIRA, TODO SE TRANSFORMA.',
          );
        }
      }

      await this.save();
      this.sendToId(attachment.id, {
        t: 'result',
        ok: true,
        explain: item.explain,
        points,
        station: stationId,
        item: itemId,
        floor: floor.id,
        floorComplete: completedNow,
        gameWon: floor.id === MAX_FLOOR && completedNow,
        bossHp,
      });
      this.broadcastRoom();
      this.sendTeacherState();
      return;
    }

    player.streak = 0;
    player.wrong += 1;
    this.state.greenwash = Math.min(100, this.state.greenwash + 4);
    await this.save();
    this.sendToId(attachment.id, {
      t: 'result',
      ok: false,
      explain: item.explain,
      points: 0,
      station: stationId,
      item: itemId,
      floor: floor.id,
      message: 'No era esa. La cinta devuelve la pieza, pero ya sabes por qué.',
    });
    this.broadcastRoom();
    this.sendTeacherState();
  }

  private async handleTeacher(action: TeacherAction): Promise<void> {
    switch (action.kind) {
      case 'start':
        await this.startGame();
        break;
      case 'extend': {
        const minutes = Math.max(1, Math.min(60, Math.round(Number(action.minutes) || 10)));
        const now = Date.now();
        const base = this.state.endsAt && this.state.endsAt > now ? this.state.endsAt : now;
        this.state.endsAt = base + minutes * 60_000;
        this.state.durationMin += minutes;
        this.state.timeUpAnnounced = false;
        await this.save();
        this.broadcastRoom();
        this.notify('success', `Tiempo prorrogado ${minutes} minutos.`);
        this.sendTeacherState();
        break;
      }
      case 'unlock': {
        if (this.state.maxUnlocked >= MAX_FLOOR) {
          this.notify('info', 'Todas las plantas están ya desbloqueadas.');
          return;
        }
        const floorId = this.state.maxUnlocked;
        const floor = FLOORS[floorId];
        if (!floor) return;
        this.state.floors[floorId].complete = true;
        this.state.maxUnlocked = Math.min(MAX_FLOOR, floorId + 1);
        this.ensureFloorAssignments(floorId + 1, [...this.onlineIds()]);
        this.emitEvent('floor', `El profesor ha desbloqueado la planta ${floorId + 1} y el sello «${floor.word}».`);
        await this.save();
        this.broadcastRoom();
        this.sendTeacherState();
        break;
      }
      case 'reset':
        await this.resetGame(true);
        break;
      case 'end':
        this.state.phase = 'ended';
        this.state.endedAt = Date.now();
        await this.save();
        this.broadcastRoom();
        this.emitEvent('game', 'El profesor ha cerrado la partida. Podéis revisar los resultados.');
        this.sendTeacherState();
        break;
      case 'broadcast': {
        const text = this.cleanChat(action.text);
        if (!text) return;
        this.addChat({
          id: crypto.randomUUID(),
          playerId: 'teacher',
          name: 'Profesor/a',
          text,
          at: Date.now(),
          teacher: true,
        });
        void this.save();
        break;
      }
      case 'settings': {
        if (typeof action.participationGate === 'boolean') {
          this.state.settings.participationGate = action.participationGate;
        }
        if (typeof action.showScores === 'boolean') {
          this.state.settings.showScores = action.showScores;
        }
        await this.save();
        this.broadcastRoom();
        this.broadcastPlayers();
        this.sendTeacherState();
        break;
      }
      case 'kick': {
        const playerId = String(action.playerId ?? '');
        if (!playerId || !this.state.players[playerId]) return;
        for (const ws of this.ctx.getWebSockets()) {
          const attachment = ws.deserializeAttachment() as Attachment | null;
          if (attachment?.id === playerId) {
            try {
              ws.close(4002, 'Expulsado por el profesor');
            } catch {
              // Ya cerrado.
            }
          }
        }
        delete this.state.players[playerId];
        this.positions.delete(playerId);
        await this.save();
        this.broadcastRoom();
        this.broadcastPlayers();
        this.sendTeacherState();
        break;
      }
      default:
        break;
    }
  }

  private async startGame(): Promise<void> {
    if (this.state.phase === 'playing') {
      this.notify('info', 'La partida ya está en marcha.');
      return;
    }
    const now = Date.now();
    this.resetProgress(false);
    this.state.phase = 'playing';
    this.state.startedAt = now;
    this.state.endsAt = now + this.state.durationMin * 60_000;
    this.state.endedAt = null;
    this.state.timeUpAnnounced = false;
    for (const player of Object.values(this.state.players)) {
      player.score = 0;
      player.correct = 0;
      player.attempts = 0;
      player.wrong = 0;
      player.hints = 0;
      player.streak = 0;
      player.contributions = {};
      player.hintedFloors = [];
      player.floor = 0;
      this.positions.set(player.id, { ...spawnFor(0), floor: 0, moving: false });
    }
    this.ensureFloorAssignments(0, Object.keys(this.state.players));
    this.systemChat(
      `La cumbre va a comenzar. Tenéis ${this.state.durationMin} minutos para restaurar las cinco plantas y escapar. Cada persona tiene una tarea asignada; consultadla en el HUD.`,
    );
    this.emitEvent('info', 'La partida ha comenzado. Planta 1: El Vertedero Lineal.');
    await this.save();
    this.broadcastRoom();
    this.broadcastPlayers();
    this.sendTeacherState();
  }

  private resetProgress(clearOffline: boolean): void {
    const online = this.onlineIds();
    this.state.floors = blankFloors();
    this.state.assignments = blankAssignments();
    this.state.stats = {};
    this.state.bossHp = BOSS_MAX;
    this.state.greenwash = 0;
    this.state.maxUnlocked = 0;
    this.state.timeUpAnnounced = false;
    this.state.event = null;
    for (const [id, player] of Object.entries(this.state.players)) {
      if (clearOffline && !online.has(id)) {
        delete this.state.players[id];
        this.positions.delete(id);
        continue;
      }
      player.score = 0;
      player.correct = 0;
      player.attempts = 0;
      player.wrong = 0;
      player.hints = 0;
      player.streak = 0;
      player.contributions = {};
      player.hintedFloors = [];
      player.floor = 0;
      this.positions.set(id, { ...spawnFor(0), floor: 0, moving: false });
    }
  }

  private async resetGame(clearOffline: boolean): Promise<void> {
    this.state.phase = 'lobby';
    this.state.startedAt = null;
    this.state.endsAt = null;
    this.state.endedAt = null;
    this.state.durationMin = DEFAULT_DURATION;
    this.resetProgress(clearOffline);
    this.state.chat = [];
    this.systemChat('Sala reiniciada. Esperando a que el profesor inicie la partida.');
    await this.save();
    this.broadcastRoom();
    this.broadcastPlayers();
    this.sendTeacherState();
    this.notify('info', 'La sala se ha reiniciado.');
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (attachment?.role === 'student') {
      let stillConnected = false;
      for (const other of this.ctx.getWebSockets()) {
        if (other === ws) continue;
        const otherAttachment = other.deserializeAttachment() as Attachment | null;
        if (otherAttachment?.id === attachment.id) stillConnected = true;
      }
      if (!stillConnected) {
        this.positions.delete(attachment.id);
        const player = this.state.players[attachment.id];
        if (player) player.lastSeen = Date.now();
      }
      this.broadcastPlayers();
      this.broadcastWires();
      this.sendTeacherState();
    }
    try {
      if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
        ws.close(code, reason);
      } else {
        ws.close();
      }
    } catch {
      // La conexión ya está cerrada.
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws, 1011, 'Error de conexión');
  }
}
