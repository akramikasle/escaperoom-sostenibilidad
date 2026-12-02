export type Phase = 'lobby' | 'playing' | 'ended';
export type StationKind = 'sort' | 'quiz';
export type FloorTheme = 'dump' | 'factory' | 'office' | 'lab' | 'roof';

export interface TargetDef {
  id: string;
  label: string;
  hint?: string;
}

export interface ItemDef {
  id: string;
  label: string;
  detail?: string;
  options?: TargetDef[];
  answer: string;
  explain: string;
  points?: number;
}

export interface StationDef {
  id: string;
  floor: number;
  kind: StationKind;
  title: string;
  subtitle: string;
  instructions: string;
  itemLabel: string;
  items: ItemDef[];
  targets: TargetDef[];
  hint: string;
  points: number;
}

export interface FloorDef {
  id: number;
  name: string;
  short: string;
  theme: FloorTheme;
  word: string;
  intro: string;
  dossier: string[];
  hint: string;
  stations: StationDef[];
}

export interface PublicItem {
  id: string;
  label: string;
  detail?: string;
  options?: TargetDef[];
}

export interface PublicStation {
  id: string;
  floor: number;
  kind: StationKind;
  title: string;
  subtitle: string;
  instructions: string;
  itemLabel: string;
  items: PublicItem[];
  targets: TargetDef[];
  hint: string;
  points: number;
  total: number;
}

export interface PublicFloor {
  id: number;
  name: string;
  short: string;
  theme: FloorTheme;
  word: string;
  intro: string;
  dossier: string[];
  hint: string;
  stations: PublicStation[];
  total: number;
}

export interface PublicGame {
  title: string;
  subtitle: string;
  phrase: string[];
  floors: PublicFloor[];
  totalItems: number;
}

export interface FloorProgressView {
  solved: Record<string, string[]>;
  explanations: Record<string, string>;
  complete: boolean;
  contributors: string[];
}

/** itemId -> ids de las personas responsables de resolverlo. */
export type FloorAssignments = Record<string, string[]>;

export interface RoomSettings {
  participationGate: boolean;
  showScores: boolean;
}

export interface PublicRoom {
  code: string;
  phase: Phase;
  floor: number;
  maxUnlocked: number;
  startedAt: number | null;
  endsAt: number | null;
  endedAt: number | null;
  durationMin: number;
  timeUp: boolean;
  bossHp: number;
  bossMax: number;
  greenwash: number;
  totalScore: number;
  online: number;
  floors: Record<number, FloorProgressView>;
  assignments: Record<number, FloorAssignments>;
  settings: RoomSettings;
  event: RoomEvent | null;
  serverTime: number;
}

export interface RoomEvent {
  id: number;
  kind: 'floor' | 'boss' | 'game' | 'info';
  text: string;
  at: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  color: string;
  avatar: number;
  floor: number;
  score: number;
  online: boolean;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  at: number;
  teacher?: boolean;
  system?: boolean;
}

export interface PlayerStats {
  id: string;
  name: string;
  color: string;
  avatar: number;
  floor: number;
  score: number;
  correct: number;
  attempts: number;
  wrong: number;
  hints: number;
  contributions: Record<number, number>;
  online: boolean;
  joinedAt: number;
  lastSeen: number;
}

export interface ItemStat {
  itemId: string;
  stationId: string;
  floor: number;
  label: string;
  attempts: number;
  correct: number;
}

export interface TeacherState {
  room: PublicRoom;
  players: PlayerStats[];
  itemStats: ItemStat[];
  phrase: string[];
  pinConfigured: boolean;
}

export type TeacherAction =
  | { kind: 'start' }
  | { kind: 'extend'; minutes: number }
  | { kind: 'unlock' }
  | { kind: 'reset' }
  | { kind: 'end' }
  | { kind: 'broadcast'; text: string }
  | { kind: 'settings'; participationGate?: boolean; showScores?: boolean }
  | { kind: 'kick'; playerId: string };

export type ClientMessage =
  | { t: 'move'; x: number; z: number; yaw: number; floor: number; moving?: boolean }
  | { t: 'answer'; station: string; item: string; choice: string }
  | { t: 'floor'; floor: number }
  | { t: 'chat'; text: string }
  | { t: 'hint'; floor: number }
  | { t: 'emote'; id: string }
  | { t: 'sync' }
  | { t: 'teacher'; action: TeacherAction }
  | { t: 'ping'; ts: number };

export type ServerMessage =
  | {
      t: 'welcome';
      you: { id: string; name: string; role: 'student' | 'teacher'; color: string; avatar: number; floor: number; score: number };
      game: PublicGame;
      room: PublicRoom;
      players: PublicPlayer[];
      chat: ChatMessage[];
      serverTime: number;
    }
  | { t: 'room'; room: PublicRoom }
  | { t: 'players'; players: PublicPlayer[] }
  | { t: 'wires'; players: PlayerWire[] }
  | {
      t: 'result';
      ok: boolean;
      explain: string;
      points: number;
      station: string;
      item: string;
      floor: number;
      message?: string;
      floorComplete?: boolean;
      gameWon?: boolean;
      bossHp?: number;
    }
  | { t: 'chat'; message: ChatMessage }
  | { t: 'toast'; kind: 'info' | 'success' | 'error'; text: string }
  | { t: 'event'; kind: 'floor' | 'boss' | 'game' | 'info'; text: string; word?: string }
  | { t: 'teacher'; data: TeacherState }
  | { t: 'pong'; ts: number }
  | { t: 'error'; message: string };

export interface PlayerPosition {
  x: number;
  z: number;
  yaw: number;
  floor: number;
  moving: boolean;
}

export interface PlayerWire extends PlayerPosition {
  id: string;
  name: string;
  color: string;
  avatar: number;
}
