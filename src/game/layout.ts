import type { FloorTheme } from '../../shared/types';

export interface StationSpot {
  stationId: string;
  x: number;
  z: number;
  facing: number;
  accent: string;
}

export interface FloorPlacement {
  stations: StationSpot[];
  accent: string;
  wall: string;
  floor: string;
  ceiling: string;
  sky: string;
}

const ACCENTS = ['#ffb347', '#5ee0c0', '#ffd166', '#7dd3fc', '#c4b5fd', '#f472b6'];

export const FLOOR_PLACEMENTS: FloorPlacement[] = [
  {
    accent: ACCENTS[0],
    wall: '#2b463d',
    floor: '#1d352d',
    ceiling: '#182720',
    sky: '#0a1512',
    stations: [
      { stationId: 'f0-sort', x: -8.8, z: -1.2, facing: 1.18, accent: '#ffb347' },
      { stationId: 'f0-quiz', x: 8.8, z: -1.2, facing: -1.18, accent: '#ff8f66' },
    ],
  },
  {
    accent: ACCENTS[1],
    wall: '#26443c',
    floor: '#1b322b',
    ceiling: '#15241f',
    sky: '#081714',
    stations: [
      { stationId: 'f1-order', x: -8.8, z: -1.2, facing: 1.18, accent: '#5ee0c0' },
      { stationId: 'f1-quiz', x: 8.8, z: -1.2, facing: -1.18, accent: '#4fd1c5' },
    ],
  },
  {
    accent: ACCENTS[2],
    wall: '#4a3f28',
    floor: '#332d1d',
    ceiling: '#241f14',
    sky: '#15110a',
    stations: [
      { stationId: 'f2-match', x: -8.8, z: -1.2, facing: 1.18, accent: '#ffd166' },
      { stationId: 'f2-quiz', x: 8.8, z: -1.2, facing: -1.18, accent: '#ffb347' },
    ],
  },
  {
    accent: ACCENTS[3],
    wall: '#294456',
    floor: '#1c3140',
    ceiling: '#152430',
    sky: '#071018',
    stations: [
      { stationId: 'f3-sort', x: -8.8, z: -1.2, facing: 1.18, accent: '#7dd3fc' },
      { stationId: 'f3-quiz', x: 8.8, z: -1.2, facing: -1.18, accent: '#60a5fa' },
    ],
  },
  {
    accent: ACCENTS[4],
    wall: '#373052',
    floor: '#27213c',
    ceiling: '#1c172c',
    sky: '#0d0a17',
    stations: [
      { stationId: 'f4-order', x: -8.8, z: -1.2, facing: 1.18, accent: '#c4b5fd' },
      { stationId: 'f4-quiz', x: 8.8, z: -1.2, facing: -1.18, accent: '#a78bfa' },
    ],
  },
  {
    accent: ACCENTS[5],
    wall: '#3c3339',
    floor: '#2c252b',
    ceiling: '#211a1f',
    sky: '#090b18',
    stations: [{ stationId: 'f5-boss', x: 0, z: -6.6, facing: 0, accent: '#f472b6' }],
  },
];

export const THEME_NAMES: Record<FloorTheme, string> = {
  dump: 'Vertedero',
  factory: 'Fábrica',
  office: 'Oficinas',
  lab: 'Laboratorio',
  control: 'Control',
  roof: 'Azotea',
};

export const ELEVATOR = { x: 0, z: 10.55, interactX: 0, interactZ: 8.7, radius: 2.4 };
export const ARCHIVE = { x: -12.6, z: 6.9, radius: 1.9 };
