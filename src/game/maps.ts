/**
 * Mapas 3D de las cinco plantas.
 *
 * Cada planta es un plano distinto construido con geometría procedural:
 * salas, pasillos, props, ascensor y escaleras. Las coordenadas son las mismas
 * que usa el servidor para las colisiones y los desplazamientos.
 */

export type MapPropKind =
  | 'crate'
  | 'crate-stack'
  | 'barrel'
  | 'shelf'
  | 'desk'
  | 'chair'
  | 'table'
  | 'sofa'
  | 'plant'
  | 'server'
  | 'console'
  | 'tank'
  | 'pipe'
  | 'bed'
  | 'specimen'
  | 'solar'
  | 'antenna'
  | 'locker'
  | 'machine'
  | 'planter'
  | 'bench'
  | 'vending'
  | 'toolbox'
  | 'pallet'
  | 'vent'
  | 'furnace'
  | 'robot'
  | 'hologram'
  | 'helipad';

export interface MapProp {
  kind: MapPropKind;
  x: number;
  z: number;
  rot?: number;
  scale?: number;
  color?: string;
  accent?: string;
}

export interface MapWall {
  x: number;
  z: number;
  w: number;
  d: number;
  h?: number;
  color?: string;
}

export interface MapZone {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  trim?: string;
  label?: string;
  labelColor?: string;
}

export interface MapObstacle {
  x: number;
  z: number;
  r: number;
}

export interface MapStation {
  stationId: string;
  x: number;
  z: number;
  facing: number;
  accent: string;
}

export interface FloorMap {
  id: number;
  width: number;
  depth: number;
  wall: string;
  floor: string;
  ceiling: string;
  sky: string;
  accent: string;
  roof: boolean;
  zones: MapZone[];
  walls: MapWall[];
  props: MapProp[];
  obstacles: MapObstacle[];
  stations: MapStation[];
  spawn: { x: number; z: number; yaw: number };
  elevator: { x: number; z: number; interactX: number; interactZ: number; radius: number };
  stairs: { x: number; z: number; interactX: number; interactZ: number; radius: number };
}

const FLOOR_LABELS = {
  dump: ['DEPÓSITO', 'REACTOR', 'ALMACÉN', 'TALLER', 'PRENSA', 'PASILLO'],
  factory: ['FUNDICIÓN', 'MONTAJE', 'CALIDAD', 'ENERGÍA', 'NÚCLEO'],
  office: ['SALA DE JUNTAS', 'OFICINAS', 'CAFETERÍA', 'INVERSORES', 'ATRIO'],
  lab: ['MUESTRAS', 'MEDBAY', 'SEGURIDAD', 'CULTIVOS', 'ESCÁNERES'],
  roof: ['HUERTO SOLAR', 'ANTENAS', 'BATERÍAS', 'HELIPUERTO', 'CONSEJO'],
} as const;

function wall(x: number, z: number, w: number, d: number, h = 5.6, color?: string): MapWall {
  return { x, z, w, d, h, color };
}

function roomWalls(
  cx: number,
  cz: number,
  w: number,
  d: number,
  doors: Array<'n' | 's' | 'e' | 'w'>,
  h = 5.6,
  color?: string,
): MapWall[] {
  const result: MapWall[] = [];
  const door = 2.6;
  const halfW = w / 2;
  const halfD = d / 2;
  const addH = (z: number, side: 'n' | 's') => {
    if (!doors.includes(side)) {
      result.push(wall(cx, z, w, 0.28, h, color));
      return;
    }
    const segment = (w - door) / 2;
    result.push(wall(cx - halfW + segment / 2, z, segment, 0.28, h, color));
    result.push(wall(cx + halfW - segment / 2, z, segment, 0.28, h, color));
  };
  const addV = (x: number, side: 'e' | 'w') => {
    if (!doors.includes(side)) {
      result.push(wall(x, cz, 0.28, d, h, color));
      return;
    }
    const segment = (d - door) / 2;
    result.push(wall(x, cz - halfD + segment / 2, 0.28, segment, h, color));
    result.push(wall(x, cz + halfD - segment / 2, 0.28, segment, h, color));
  };
  addH(cz - halfD, 'n');
  addH(cz + halfD, 's');
  addV(cx - halfW, 'w');
  addV(cx + halfW, 'e');
  return result;
}

function perimeter(width: number, depth: number, color: string, h: number, gap = 6.4): MapWall[] {
  const halfW = width / 2;
  const halfD = depth / 2;
  const side = (width - gap) / 2;
  return [
    wall(0, -halfD, width, 0.4, h, color),
    wall(-halfW, 0, 0.4, depth, h, color),
    wall(halfW, 0, 0.4, depth, h, color),
    wall(-halfW + side / 2, halfD, side, 0.4, h, color),
    wall(halfW - side / 2, halfD, side, 0.4, h, color),
  ];
}

function stairNook(wallColor: string): MapWall[] {
  return [
    wall(-4.25, -10.45, 0.28, 5.1, 5.6, wallColor),
    wall(4.25, -10.45, 0.28, 5.1, 5.6, wallColor),
    wall(-2.55, -12.85, 3.1, 0.28, 5.6, wallColor),
    wall(2.55, -12.85, 3.1, 0.28, 5.6, wallColor),
  ];
}

function baseZones(accent: string, floorColor: string): MapZone[] {
  return [
    { x: 0, z: 1.4, w: 14.5, d: 12.2, color: floorColor, trim: accent },
    { x: 0, z: -9.8, w: 8.2, d: 5.0, color: floorColor, trim: accent },
    { x: -6.4, z: 9.7, w: 8.0, d: 4.4, color: floorColor, trim: accent },
    { x: 6.4, z: 9.7, w: 8.0, d: 4.4, color: floorColor, trim: accent },
  ];
}

const ELEVATOR = { x: 0, z: 12.55, interactX: 0, interactZ: 10.25, radius: 2.7 };
const STAIRS = { x: 0, z: -9.9, interactX: 0, interactZ: -7.35, radius: 2.5 };
const SPAWN = { x: 0, z: 8.8, yaw: Math.PI };

function floorMap(input: Omit<FloorMap, 'elevator' | 'stairs' | 'spawn'>): FloorMap {
  return { ...input, elevator: ELEVATOR, stairs: STAIRS, spawn: SPAWN };
}

/* ------------------------------------------------------------------ */
/* Planta 1 · El Vertedero Lineal                                      */
/* ------------------------------------------------------------------ */

const DUMP: FloorMap = floorMap({
  id: 0,
  width: 38.4,
  depth: 26.4,
  wall: '#2b463d',
  floor: '#1d352d',
  ceiling: '#182720',
  sky: '#0a1512',
  accent: '#ffb347',
  roof: false,
  zones: [
    ...baseZones('#ffb347', '#244238'),
    { x: -13.2, z: -4.2, w: 8.4, d: 6.7, color: '#1a2b27', trim: '#ffb347', label: FLOOR_LABELS.dump[1], labelColor: '#ffb347' },
    { x: 13.2, z: -4.2, w: 8.4, d: 6.7, color: '#1a2b27', trim: '#ffb347', label: FLOOR_LABELS.dump[2], labelColor: '#ffb347' },
    { x: -13.2, z: 6.4, w: 8.4, d: 5.8, color: '#1a2b27', trim: '#ffb347', label: FLOOR_LABELS.dump[3], labelColor: '#ffb347' },
    { x: 13.2, z: 6.4, w: 8.4, d: 5.8, color: '#1a2b27', trim: '#ffb347', label: FLOOR_LABELS.dump[4], labelColor: '#ffb347' },
    { x: -12.8, z: -4.2, w: 4.0, d: 2.6, color: '#2a4238', label: FLOOR_LABELS.dump[5] },
    { x: 12.8, z: -4.2, w: 4.0, d: 2.6, color: '#2a4238', label: FLOOR_LABELS.dump[5] },
  ],
  walls: [
    ...perimeter(38.4, 26.4, '#2b463d', 6.2),
    ...roomWalls(-13.2, -4.2, 8.4, 6.7, ['e'], 5.6, '#315147'),
    ...roomWalls(13.2, -4.2, 8.4, 6.7, ['w'], 5.6, '#315147'),
    ...roomWalls(-13.2, 6.4, 8.4, 5.8, ['e'], 5.6, '#315147'),
    ...roomWalls(13.2, 6.4, 8.4, 5.8, ['w'], 5.6, '#315147'),
    ...stairNook('#315147'),
  ],
  props: [
    { kind: 'crate-stack', x: -15.2, z: -5.7, rot: 0.2, color: '#7b6547' },
    { kind: 'crate', x: -14.1, z: -2.1, rot: -0.3, color: '#8f6c4c' },
    { kind: 'barrel', x: -16.2, z: -2.4, color: '#4e5d51' },
    { kind: 'tank', x: -11.1, z: -6.0, scale: 1.05, color: '#3d5244' },
    { kind: 'console', x: -11.6, z: -3.1, rot: Math.PI / 2, accent: '#ffb347' },
    { kind: 'crate-stack', x: 15.2, z: -5.6, rot: -0.2, color: '#6b5a45' },
    { kind: 'shelf', x: 16.4, z: -3.0, rot: -Math.PI / 2, color: '#4e5d51' },
    { kind: 'barrel', x: 12.0, z: -6.2, color: '#6f7d64' },
    { kind: 'crate', x: 11.8, z: -2.2, rot: 0.4, color: '#8f6c4c' },
    { kind: 'desk', x: -14.2, z: 6.2, rot: Math.PI / 2, color: '#6b553c' },
    { kind: 'toolbox', x: -12.1, z: 7.6, rot: 0.2 },
    { kind: 'pallet', x: -15.8, z: 8.0, rot: 0.1 },
    { kind: 'machine', x: 14.7, z: 6.6, scale: 1.2, accent: '#ffb347', color: '#36443e' },
    { kind: 'crate', x: 11.8, z: 7.6, rot: 0.4, color: '#6b5a45' },
    { kind: 'barrel', x: 16.2, z: 7.9, color: '#8a4a3a' },
    { kind: 'bench', x: -4.4, z: 9.4, rot: 0.0, color: '#42544b' },
    { kind: 'bench', x: 4.4, z: 9.4, rot: 0.0, color: '#42544b' },
    { kind: 'plant', x: -7.1, z: 7.9 },
    { kind: 'plant', x: 7.1, z: 7.9 },
    { kind: 'vent', x: 7.1, z: -6.3, rot: 0.0 },
    { kind: 'pipe', x: -16.9, z: 4.0, rot: Math.PI / 2, scale: 1.6, color: '#52655c' },
  ],
  obstacles: [
    { x: -15.2, z: -5.7, r: 1.0 },
    { x: 15.2, z: -5.6, r: 1.0 },
    { x: 14.7, z: 6.6, r: 1.2 },
    { x: -11.1, z: -6.0, r: 0.8 },
  ],
  stations: [
    { stationId: 'f0-sort', x: -11.2, z: -4.2, facing: Math.PI / 2, accent: '#ffb347' },
    { stationId: 'f0-quiz', x: 11.2, z: -4.2, facing: -Math.PI / 2, accent: '#ff8f66' },
  ],
});

/* ------------------------------------------------------------------ */
/* Planta 2 · La Fábrica Circular                                      */
/* ------------------------------------------------------------------ */

const FACTORY: FloorMap = floorMap({
  id: 1,
  width: 38.4,
  depth: 26.4,
  wall: '#26443c',
  floor: '#1b322b',
  ceiling: '#15241f',
  sky: '#081714',
  accent: '#5ee0c0',
  roof: false,
  zones: [
    ...baseZones('#5ee0c0', '#204038'),
    { x: -13.2, z: -4.2, w: 8.4, d: 6.7, color: '#172d28', trim: '#5ee0c0', label: FLOOR_LABELS.factory[0], labelColor: '#5ee0c0' },
    { x: 13.2, z: -4.2, w: 8.4, d: 6.7, color: '#172d28', trim: '#5ee0c0', label: FLOOR_LABELS.factory[1], labelColor: '#5ee0c0' },
    { x: -13.2, z: 6.4, w: 8.4, d: 5.8, color: '#172d28', trim: '#5ee0c0', label: FLOOR_LABELS.factory[2], labelColor: '#5ee0c0' },
    { x: 13.2, z: 6.4, w: 8.4, d: 5.8, color: '#172d28', trim: '#5ee0c0', label: FLOOR_LABELS.factory[3], labelColor: '#5ee0c0' },
  ],
  walls: [
    ...perimeter(38.4, 26.4, '#26443c', 6.2),
    ...roomWalls(-13.2, -4.2, 8.4, 6.7, ['e'], 5.6, '#2d5248'),
    ...roomWalls(13.2, -4.2, 8.4, 6.7, ['w'], 5.6, '#2d5248'),
    ...roomWalls(-13.2, 6.4, 8.4, 5.8, ['e'], 5.6, '#2d5248'),
    ...roomWalls(13.2, 6.4, 8.4, 5.8, ['w'], 5.6, '#2d5248'),
    ...stairNook('#2d5248'),
  ],
  props: [
    { kind: 'furnace', x: -15.1, z: -5.4, scale: 1.15, accent: '#ff8f66', color: '#3d312b' },
    { kind: 'pipe', x: -12.7, z: -6.6, rot: 0, scale: 1.8, color: '#4b6259' },
    { kind: 'pipe', x: -15.8, z: 2.9, rot: Math.PI / 2, scale: 1.2, color: '#4b6259' },
    { kind: 'console', x: -11.1, z: -2.4, rot: Math.PI / 2, accent: '#5ee0c0' },
    { kind: 'robot', x: -10.9, z: -5.6, rot: 0.3, accent: '#5ee0c0' },
    { kind: 'crate-stack', x: 15.4, z: -5.8, rot: 0.2, color: '#4f6b5c' },
    { kind: 'machine', x: 14.8, z: -3.3, scale: 1.0, accent: '#5ee0c0', color: '#334c44' },
    { kind: 'robot', x: 11.4, z: -5.5, rot: -0.4, accent: '#5ee0c0' },
    { kind: 'pallet', x: 12.0, z: -2.1, rot: 0.2 },
    { kind: 'desk', x: -14.3, z: 6.4, rot: Math.PI / 2, color: '#4b5d50' },
    { kind: 'console', x: -11.2, z: 6.3, rot: Math.PI / 2, accent: '#5ee0c0' },
    { kind: 'locker', x: -16.3, z: 4.5, rot: Math.PI / 2, color: '#3d5d52' },
    { kind: 'tank', x: 15.2, z: 6.0, scale: 1.15, color: '#396b5d' },
    { kind: 'tank', x: 13.5, z: 7.8, scale: 0.85, color: '#396b5d' },
    { kind: 'server', x: 11.4, z: 6.4, rot: -Math.PI / 2, accent: '#5ee0c0' },
    { kind: 'bench', x: -4.3, z: 9.4, color: '#3f5e52' },
    { kind: 'bench', x: 4.3, z: 9.4, color: '#3f5e52' },
    { kind: 'plant', x: 8.4, z: 8.4 },
    { kind: 'vent', x: -8.3, z: -5.9 },
  ],
  obstacles: [
    { x: -15.1, z: -5.4, r: 1.1 },
    { x: 14.8, z: -3.3, r: 1.0 },
    { x: 15.2, z: 6.0, r: 1.0 },
    { x: 13.5, z: 7.8, r: 0.8 },
  ],
  stations: [
    { stationId: 'f1-order', x: -11.2, z: -4.2, facing: Math.PI / 2, accent: '#5ee0c0' },
    { stationId: 'f1-quiz', x: 11.2, z: -4.2, facing: -Math.PI / 2, accent: '#4fd1c5' },
  ],
});

/* ------------------------------------------------------------------ */
/* Planta 3 · Las Oficinas RSC                                         */
/* ------------------------------------------------------------------ */

const OFFICE: FloorMap = floorMap({
  id: 2,
  width: 38.4,
  depth: 26.4,
  wall: '#4a3f28',
  floor: '#332d1d',
  ceiling: '#241f14',
  sky: '#15110a',
  accent: '#ffd166',
  roof: false,
  zones: [
    ...baseZones('#ffd166', '#403822'),
    { x: -13.2, z: -4.2, w: 8.4, d: 6.7, color: '#2d2718', trim: '#ffd166', label: FLOOR_LABELS.office[0], labelColor: '#ffd166' },
    { x: 13.2, z: -4.2, w: 8.4, d: 6.7, color: '#2d2718', trim: '#ffd166', label: FLOOR_LABELS.office[1], labelColor: '#ffd166' },
    { x: -13.2, z: 6.4, w: 8.4, d: 5.8, color: '#2d2718', trim: '#ffd166', label: FLOOR_LABELS.office[2], labelColor: '#ffd166' },
    { x: 13.2, z: 6.4, w: 8.4, d: 5.8, color: '#2d2718', trim: '#ffd166', label: FLOOR_LABELS.office[3], labelColor: '#ffd166' },
    { x: 0, z: 1.2, w: 9.6, d: 7.2, color: '#3b3320', trim: '#ffd166', label: FLOOR_LABELS.office[4], labelColor: '#ffd166' },
  ],
  walls: [
    ...perimeter(38.4, 26.4, '#4a3f28', 6.2),
    ...roomWalls(-13.2, -4.2, 8.4, 6.7, ['e'], 5.6, '#5b4d31'),
    ...roomWalls(13.2, -4.2, 8.4, 6.7, ['w'], 5.6, '#5b4d31'),
    ...roomWalls(-13.2, 6.4, 8.4, 5.8, ['e'], 5.6, '#5b4d31'),
    ...roomWalls(13.2, 6.4, 8.4, 5.8, ['w'], 5.6, '#5b4d31'),
    ...stairNook('#5b4d31'),
  ],
  props: [
    { kind: 'table', x: -13.2, z: -4.4, rot: 0, scale: 1.25, color: '#6b553c' },
    { kind: 'chair', x: -15.0, z: -5.5, rot: 0.4 },
    { kind: 'chair', x: -15.0, z: -3.3, rot: -0.4 },
    { kind: 'chair', x: -11.4, z: -5.5, rot: Math.PI - 0.4 },
    { kind: 'chair', x: -11.4, z: -3.3, rot: Math.PI + 0.4 },
    { kind: 'console', x: -16.4, z: -6.0, rot: Math.PI / 2, accent: '#ffd166' },
    { kind: 'plant', x: -9.8, z: -6.6 },
    { kind: 'desk', x: 12.0, z: -5.7, rot: -Math.PI / 2, color: '#6b553c' },
    { kind: 'desk', x: 12.0, z: -3.7, rot: -Math.PI / 2, color: '#6b553c' },
    { kind: 'desk', x: 15.2, z: -5.7, rot: -Math.PI / 2, color: '#6b553c' },
    { kind: 'desk', x: 15.2, z: -3.7, rot: -Math.PI / 2, color: '#6b553c' },
    { kind: 'plant', x: 16.9, z: -7.0 },
    { kind: 'plant', x: 10.5, z: -6.8 },
    { kind: 'sofa', x: -15.1, z: 6.2, rot: Math.PI / 2, color: '#7b4b3d' },
    { kind: 'sofa', x: -13.0, z: 8.1, rot: Math.PI, color: '#7b4b3d' },
    { kind: 'vending', x: -16.5, z: 8.7, rot: 0, accent: '#ffd166' },
    { kind: 'table', x: -11.6, z: 6.0, scale: 0.72, color: '#6b553c' },
    { kind: 'shelf', x: 16.5, z: 5.8, rot: -Math.PI / 2, color: '#5a4a30' },
    { kind: 'shelf', x: 16.5, z: 7.6, rot: -Math.PI / 2, color: '#5a4a30' },
    { kind: 'console', x: 12.4, z: 6.2, rot: -Math.PI / 2, accent: '#ffd166' },
    { kind: 'desk', x: 11.6, z: 8.2, rot: -Math.PI / 2, color: '#6b553c' },
    { kind: 'plant', x: 9.7, z: 4.9 },
    { kind: 'plant', x: -7.0, z: 7.8 },
    { kind: 'plant', x: 7.0, z: 7.8 },
    { kind: 'bench', x: -4.2, z: 9.4, color: '#5a4a30' },
    { kind: 'bench', x: 4.2, z: 9.4, color: '#5a4a30' },
    { kind: 'pipe', x: -17.0, z: 2.2, rot: Math.PI / 2, scale: 1.3, color: '#74613c' },
  ],
  obstacles: [
    { x: -13.2, z: -4.4, r: 2.0 },
    { x: -15.1, z: 6.2, r: 0.9 },
    { x: 16.5, z: 6.7, r: 1.0 },
    { x: -11.6, z: 6.0, r: 0.8 },
  ],
  stations: [
    { stationId: 'f2-match', x: -10.9, z: -4.2, facing: Math.PI / 2, accent: '#ffd166' },
    { stationId: 'f2-quiz', x: 10.9, z: 6.2, facing: -Math.PI / 2, accent: '#ffb347' },
  ],
});

/* ------------------------------------------------------------------ */
/* Planta 4 · El Laboratorio ASG                                       */
/* ------------------------------------------------------------------ */

const LAB: FloorMap = floorMap({
  id: 3,
  width: 38.4,
  depth: 26.4,
  wall: '#294456',
  floor: '#1c3140',
  ceiling: '#152430',
  sky: '#071018',
  accent: '#7dd3fc',
  roof: false,
  zones: [
    ...baseZones('#7dd3fc', '#233b4a'),
    { x: -13.2, z: -4.2, w: 8.4, d: 6.7, color: '#172e3d', trim: '#7dd3fc', label: FLOOR_LABELS.lab[0], labelColor: '#7dd3fc' },
    { x: 13.2, z: -4.2, w: 8.4, d: 6.7, color: '#172e3d', trim: '#7dd3fc', label: FLOOR_LABELS.lab[1], labelColor: '#7dd3fc' },
    { x: -13.2, z: 6.4, w: 8.4, d: 5.8, color: '#172e3d', trim: '#7dd3fc', label: FLOOR_LABELS.lab[2], labelColor: '#7dd3fc' },
    { x: 13.2, z: 6.4, w: 8.4, d: 5.8, color: '#172e3d', trim: '#7dd3fc', label: FLOOR_LABELS.lab[3], labelColor: '#7dd3fc' },
    { x: 0, z: 0.6, w: 9.2, d: 7.8, color: '#1a3444', trim: '#7dd3fc', label: FLOOR_LABELS.lab[4], labelColor: '#7dd3fc' },
  ],
  walls: [
    ...perimeter(38.4, 26.4, '#294456', 6.2),
    ...roomWalls(-13.2, -4.2, 8.4, 6.7, ['e'], 5.6, '#31536a'),
    ...roomWalls(13.2, -4.2, 8.4, 6.7, ['w'], 5.6, '#31536a'),
    ...roomWalls(-13.2, 6.4, 8.4, 5.8, ['e'], 5.6, '#31536a'),
    ...roomWalls(13.2, 6.4, 8.4, 5.8, ['w'], 5.6, '#31536a'),
    ...stairNook('#31536a'),
  ],
  props: [
    { kind: 'specimen', x: -15.6, z: -5.8, scale: 1.0, accent: '#5eead4' },
    { kind: 'specimen', x: -13.8, z: -6.4, scale: 0.8, accent: '#7dd3fc' },
    { kind: 'specimen', x: -11.8, z: -5.8, scale: 0.9, accent: '#a78bfa' },
    { kind: 'desk', x: -14.8, z: -2.2, rot: Math.PI / 2, color: '#3b5464' },
    { kind: 'console', x: -11.4, z: -2.6, rot: Math.PI / 2, accent: '#7dd3fc' },
    { kind: 'bed', x: 11.6, z: -5.9, rot: -Math.PI / 2 },
    { kind: 'bed', x: 11.6, z: -3.4, rot: -Math.PI / 2 },
    { kind: 'bed', x: 15.0, z: -5.9, rot: -Math.PI / 2 },
    { kind: 'console', x: 16.2, z: -2.8, rot: -Math.PI / 2, accent: '#7dd3fc' },
    { kind: 'locker', x: 16.4, z: -6.7, rot: -Math.PI / 2, color: '#3b5464' },
    { kind: 'server', x: -15.8, z: 6.3, rot: Math.PI / 2, accent: '#60a5fa' },
    { kind: 'server', x: -14.0, z: 6.3, rot: Math.PI / 2, accent: '#60a5fa' },
    { kind: 'console', x: -11.4, z: 6.3, rot: Math.PI / 2, accent: '#7dd3fc' },
    { kind: 'desk', x: -12.2, z: 8.4, rot: Math.PI / 2, color: '#3b5464' },
    { kind: 'planter', x: 12.0, z: 5.6, scale: 1.0 },
    { kind: 'planter', x: 14.0, z: 5.6, scale: 1.0 },
    { kind: 'planter', x: 16.0, z: 5.6, scale: 1.0 },
    { kind: 'planter', x: 12.0, z: 7.6, scale: 1.0 },
    { kind: 'planter', x: 14.0, z: 7.6, scale: 1.0 },
    { kind: 'tank', x: 16.2, z: 8.2, scale: 0.9, color: '#396b73' },
    { kind: 'vent', x: 8.6, z: -6.8 },
    { kind: 'plant', x: -7.1, z: 8.0 },
    { kind: 'plant', x: 7.1, z: 8.0 },
    { kind: 'bench', x: -4.2, z: 9.4, color: '#3b5464' },
    { kind: 'bench', x: 4.2, z: 9.4, color: '#3b5464' },
  ],
  obstacles: [
    { x: -15.6, z: -5.8, r: 0.85 },
    { x: -13.8, z: -6.4, r: 0.7 },
    { x: -11.8, z: -5.8, r: 0.75 },
    { x: 13.3, z: -4.7, r: 1.6 },
    { x: 14.0, z: 7.0, r: 1.8 },
  ],
  stations: [
    { stationId: 'f3-sort', x: -10.9, z: -4.2, facing: Math.PI / 2, accent: '#7dd3fc' },
    { stationId: 'f3-quiz', x: -10.9, z: 6.2, facing: Math.PI / 2, accent: '#60a5fa' },
  ],
});

/* ------------------------------------------------------------------ */
/* Planta 5 · La Azotea del Consejo                                    */
/* ------------------------------------------------------------------ */

const ROOF: FloorMap = floorMap({
  id: 4,
  width: 38.4,
  depth: 26.4,
  wall: '#3c3339',
  floor: '#2c252b',
  ceiling: '#211a1f',
  sky: '#090b18',
  accent: '#f472b6',
  roof: true,
  zones: [
    { x: 0, z: 1.2, w: 16.0, d: 12.6, color: '#332a31', trim: '#f472b6', label: FLOOR_LABELS.roof[4], labelColor: '#f472b6' },
    { x: 0, z: -9.8, w: 8.2, d: 5.0, color: '#2c252b', trim: '#f472b6' },
    { x: -13.2, z: -4.2, w: 8.4, d: 6.7, color: '#2b3030', trim: '#86efac', label: FLOOR_LABELS.roof[0], labelColor: '#86efac' },
    { x: 13.2, z: -4.2, w: 8.4, d: 6.7, color: '#2b2b33', trim: '#93c5fd', label: FLOOR_LABELS.roof[1], labelColor: '#93c5fd' },
    { x: -13.2, z: 6.4, w: 8.4, d: 5.8, color: '#30282e', trim: '#fbbf24', label: FLOOR_LABELS.roof[2], labelColor: '#fbbf24' },
    { x: 13.2, z: 6.4, w: 8.4, d: 5.8, color: '#2b2b33', trim: '#f472b6', label: FLOOR_LABELS.roof[3], labelColor: '#f472b6' },
  ],
  walls: [
    ...perimeter(38.4, 26.4, '#3c3339', 1.35),
    ...roomWalls(-13.2, -4.2, 8.4, 6.7, ['e'], 1.1, '#463c43'),
    ...roomWalls(13.2, -4.2, 8.4, 6.7, ['w'], 1.1, '#463c43'),
    ...roomWalls(-13.2, 6.4, 8.4, 5.8, ['e'], 1.1, '#463c43'),
    ...roomWalls(13.2, 6.4, 8.4, 5.8, ['w'], 1.1, '#463c43'),
    ...stairNook('#463c43'),
  ],
  props: [
    { kind: 'solar', x: -15.6, z: -5.8, rot: -0.15, accent: '#86efac' },
    { kind: 'solar', x: -13.2, z: -5.8, rot: -0.15, accent: '#86efac' },
    { kind: 'solar', x: -10.8, z: -5.8, rot: -0.15, accent: '#86efac' },
    { kind: 'planter', x: -15.4, z: -2.5, scale: 1.1 },
    { kind: 'planter', x: -12.8, z: -2.5, scale: 1.1 },
    { kind: 'tank', x: -10.9, z: -3.0, scale: 0.75, color: '#396b5d' },
    { kind: 'antenna', x: 15.8, z: -5.7, scale: 1.15, accent: '#93c5fd' },
    { kind: 'antenna', x: 13.2, z: -6.2, scale: 0.85, accent: '#93c5fd' },
    { kind: 'server', x: 11.4, z: -3.0, rot: -Math.PI / 2, accent: '#60a5fa' },
    { kind: 'vent', x: 16.1, z: -2.3 },
    { kind: 'tank', x: -15.4, z: 6.0, scale: 1.0, color: '#7c5a33' },
    { kind: 'tank', x: -13.4, z: 7.8, scale: 0.8, color: '#7c5a33' },
    { kind: 'server', x: -11.2, z: 6.2, rot: Math.PI / 2, accent: '#fbbf24' },
    { kind: 'helipad', x: 13.2, z: 6.4, scale: 1.2, accent: '#f472b6' },
    { kind: 'crate', x: 16.8, z: 8.6, rot: 0.3, color: '#4c3d4a' },
    { kind: 'plant', x: -7.2, z: 8.2 },
    { kind: 'plant', x: 7.2, z: 8.2 },
    { kind: 'bench', x: -4.2, z: 9.4, color: '#4c3d4a' },
    { kind: 'bench', x: 4.2, z: 9.4, color: '#4c3d4a' },
    { kind: 'hologram', x: 0, z: -4.7, scale: 1.15, accent: '#f472b6' },
  ],
  obstacles: [
    { x: 13.2, z: 6.4, r: 2.1 },
    { x: 15.8, z: -5.7, r: 0.8 },
    { x: -13.2, z: -5.8, r: 1.4 },
    { x: -13.6, z: 6.9, r: 1.2 },
  ],
  stations: [
    { stationId: 'f4-order', x: -10.9, z: -4.2, facing: Math.PI / 2, accent: '#f472b6' },
    { stationId: 'f4-quiz', x: 11.2, z: -4.2, facing: -Math.PI / 2, accent: '#93c5fd' },
    { stationId: 'f4-boss', x: 0, z: -1.0, facing: 0, accent: '#f472b6' },
  ],
});

export const FLOOR_MAPS: FloorMap[] = [DUMP, FACTORY, OFFICE, LAB, ROOF];

export const MAP_THEME_NAMES = ['Vertedero', 'Fábrica', 'Oficinas', 'Laboratorio', 'Azotea'] as const;
