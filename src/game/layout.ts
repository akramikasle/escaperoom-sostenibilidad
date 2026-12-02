import type { FloorTheme } from '../../shared/types';
import { FLOOR_MAPS, type MapStation } from './maps';

export interface StationSpot extends MapStation {}

export interface FloorPlacement {
  stations: StationSpot[];
  accent: string;
  wall: string;
  floor: string;
  ceiling: string;
  sky: string;
  map: (typeof FLOOR_MAPS)[number];
}

export const FLOOR_PLACEMENTS: FloorPlacement[] = FLOOR_MAPS.map((map) => ({
  accent: map.accent,
  wall: map.wall,
  floor: map.floor,
  ceiling: map.ceiling,
  sky: map.sky,
  stations: map.stations,
  map,
}));

export const THEME_NAMES: Record<FloorTheme, string> = {
  dump: 'Vertedero',
  factory: 'Fábrica',
  office: 'Oficinas',
  lab: 'Laboratorio',
  roof: 'Azotea',
};

export const ELEVATOR = FLOOR_MAPS[0].elevator;
export const STAIRS = FLOOR_MAPS[0].stairs;
export const ARCHIVE = { x: 6.4, z: 5.4, radius: 1.9 };
