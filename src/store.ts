import { create } from 'zustand';
import type {
  ChatMessage,
  ClientMessage,
  PublicGame,
  PublicPlayer,
  PublicRoom,
  PlayerWire,
  ServerMessage,
  TeacherAction,
  TeacherState,
} from '../shared/types';

export interface You {
  id: string;
  name: string;
  role: 'student' | 'teacher';
  color: string;
  avatar: number;
  floor: number;
  score: number;
}

export interface AnswerResult {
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

export interface Toast {
  id: string;
  kind: 'info' | 'success' | 'error';
  text: string;
}

export interface Banner {
  id: string;
  kind: 'floor' | 'boss' | 'game' | 'info';
  text: string;
  word?: string;
}

interface ConnectOptions {
  code: string;
  name: string;
  role: 'student' | 'teacher';
  pin?: string;
  avatar?: number;
}

interface Store {
  status: 'idle' | 'connecting' | 'open' | 'closed' | 'error';
  connectionError: string | null;
  you: You | null;
  game: PublicGame | null;
  room: PublicRoom | null;
  players: PublicPlayer[];
  wires: PlayerWire[];
  chat: ChatMessage[];
  toasts: Toast[];
  banner: Banner | null;
  stationOpen: string | null;
  selectedItem: string | null;
  result: AnswerResult | null;
  teacher: TeacherState | null;
  reconnectAttempt: number;
  connect: (options: ConnectOptions) => void;
  disconnect: () => void;
  send: (message: ClientMessage) => void;
  answer: (station: string, item: string, choice: string) => void;
  changeFloor: (floor: number) => void;
  sendChat: (text: string) => void;
  sendHint: (floor: number) => void;
  sendEmote: (emote: string) => void;
  teacherAction: (action: TeacherAction) => void;
  openStation: (station: string) => void;
  closeStation: () => void;
  selectItem: (item: string | null) => void;
  clearResult: () => void;
  dismissBanner: () => void;
  removeToast: (id: string) => void;
  addToast: (kind: Toast['kind'], text: string) => void;
}

let socket: WebSocket | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let intentionalClose = false;
let lastConnect: ConnectOptions | null = null;
let toastCounter = 0;

function wsUrl(options: ConnectOptions): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = new URL(`${protocol}//${window.location.host}/api/ws/${options.code.toUpperCase()}`);
  url.searchParams.set('name', options.name);
  url.searchParams.set('role', options.role);
  url.searchParams.set('avatar', String(options.avatar ?? 0));
  if (options.role === 'teacher') url.searchParams.set('pin', options.pin ?? '');
  const savedPid = sessionStorage.getItem(`torre-pid-${options.code.toUpperCase()}`);
  if (savedPid) url.searchParams.set('pid', savedPid);
  return url.toString();
}

export const useRoom = create<Store>((set, get) => {
  function addToast(kind: Toast['kind'], text: string) {
    toastCounter += 1;
    const id = `${Date.now()}-${toastCounter}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, kind, text }] }));
    setTimeout(() => get().removeToast(id), 5200);
  }

  function applyMessage(message: ServerMessage) {
    switch (message.t) {
      case 'welcome': {
        set({
          status: 'open',
          connectionError: null,
          you: message.you,
          game: message.game,
          room: message.room,
          players: message.players,
          wires: [],
          chat: message.chat,
          reconnectAttempt: 0,
        });
        if (message.you.role === 'student') {
          sessionStorage.setItem('torre-pid', message.you.id);
          sessionStorage.setItem('torre-pid-' + message.room.code, message.you.id);
        }
        break;
      }
      case 'room': {
        set({ room: message.room });
        break;
      }
      case 'wires': {
        set({ wires: message.players });
        break;
      }
      case 'players': {
        const you = get().you;
        const own = you ? message.players.find((player) => player.id === you.id) : undefined;
        set((state) => {
          const floorChanged = Boolean(you && own && own.floor !== you.floor);
          return {
            players: message.players.filter((player) => player.online),
            wires: floorChanged ? [] : state.wires,
            you: you && own ? { ...you, floor: own.floor, score: own.score, color: own.color } : you,
          };
        });
        break;
      }
      case 'result': {
        const { t, ...result } = message;
        set({ result });
        if (!result.ok && result.message === 'Turno compartido') {
          addToast('info', result.explain);
        }
        break;
      }
      case 'chat': {
        set((state) => ({ chat: [...state.chat.slice(-49), message.message] }));
        break;
      }
      case 'toast': {
        addToast(message.kind, message.text);
        break;
      }
      case 'event': {
        const banner: Banner = {
          id: `${Date.now()}-${Math.random()}`,
          kind: message.kind,
          text: message.text,
          word: message.word,
        };
        set({ banner });
        setTimeout(() => {
          if (get().banner?.id === banner.id) set({ banner: null });
        }, 8000);
        break;
      }
      case 'teacher': {
        set({ teacher: message.data });
        break;
      }
      case 'error': {
        addToast('error', message.message);
        break;
      }
      case 'pong':
        break;
      default:
        break;
    }
  }

  function openSocket(options: ConnectOptions) {
    intentionalClose = false;
    if (socket) {
      socket.onclose = null;
      socket.close();
      socket = null;
    }
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    set({ status: 'connecting', connectionError: null });
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl(options));
    } catch {
      set({ status: 'error', connectionError: 'No se pudo abrir la conexión.' });
      return;
    }
    socket = ws;
    ws.onopen = () => {
      set({ status: 'open', reconnectAttempt: 0 });
      heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ t: 'sync' } satisfies ClientMessage));
        }
      }, 20_000);
    };
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as ServerMessage;
        applyMessage(message);
      } catch {
        // Mensaje no válido: se ignora.
      }
    };
    ws.onerror = () => {
      set({ status: 'error', connectionError: 'No se pudo conectar con la sala.' });
    };
    ws.onclose = (event) => {
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
      }
      socket = null;
      if (intentionalClose) {
        set({ status: 'closed' });
        return;
      }
      if (event.code === 4002) {
        set({ status: 'error', connectionError: 'El profesor te ha sacado de la sala.' });
        return;
      }
      if (event.code === 4001) {
        // Reconexión normal: el servidor ha cerrado el socket antiguo.
      }
      const attempt = get().reconnectAttempt + 1;
      set({ status: 'closed', reconnectAttempt: attempt });
      if (attempt <= 5 && lastConnect) {
        addToast('info', `Conexión perdida. Reintentando (${attempt}/5)…`);
        reconnectTimer = setTimeout(() => openSocket(lastConnect as ConnectOptions), Math.min(5000, 700 * attempt));
      } else {
        set({ connectionError: 'No se pudo reconectar. Recarga la página.' });
      }
    };
  }

  return {
    status: 'idle',
    connectionError: null,
    you: null,
    game: null,
    room: null,
    players: [],
    wires: [],
    chat: [],
    toasts: [],
    banner: null,
    stationOpen: null,
    selectedItem: null,
    result: null,
    teacher: null,
    reconnectAttempt: 0,
    connect: (options) => {
      lastConnect = options;
      sessionStorage.setItem('torre-name', options.name);
      sessionStorage.setItem('torre-avatar', String(options.avatar ?? 0));
      sessionStorage.setItem('torre-last-code', options.code.toUpperCase());
      openSocket(options);
    },
    disconnect: () => {
      intentionalClose = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      if (socket) socket.close(1000, 'Salir');
      socket = null;
      set({ status: 'closed', you: null, room: null, players: [], wires: [], teacher: null });
    },
    send: (message) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    answer: (station, item, choice) => {
      get().send({ t: 'answer', station, item, choice });
    },
    changeFloor: (floor) => {
      const you = get().you;
      if (you) set({ you: { ...you, floor }, wires: [], selectedItem: null });
      get().send({ t: 'floor', floor });
    },
    sendChat: (text) => {
      const clean = text.trim();
      if (clean) get().send({ t: 'chat', text: clean });
    },
    sendHint: (floor) => {
      get().send({ t: 'hint', floor });
    },
    sendEmote: (emote) => {
      get().send({ t: 'emote', id: emote });
    },
    teacherAction: (action) => {
      get().send({ t: 'teacher', action });
    },
    openStation: (station) => {
      set({ stationOpen: station, selectedItem: null, result: null });
    },
    closeStation: () => {
      set({ stationOpen: null, selectedItem: null, result: null });
    },
    selectItem: (item) => {
      set({ selectedItem: item, result: null });
    },
    clearResult: () => {
      set({ result: null });
    },
    dismissBanner: () => {
      set({ banner: null });
    },
    removeToast: (id) => {
      set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
    },
    addToast,
  };
});

export function savedName(): string {
  return sessionStorage.getItem('torre-name') ?? '';
}

export function savedAvatar(): number {
  return Number(sessionStorage.getItem('torre-avatar')) || 0;
}
