import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FINAL_PHRASE, FLOORS, totalItems } from '../shared/content';
import { PUBLIC_GAME } from '../shared/public';
import { FLOOR_MAPS, MAP_THEME_NAMES } from '../src/game/maps';

describe('contenido didáctico', () => {
  it('tiene cinco plantas ordenadas y la frase final completa', () => {
    expect(FLOORS).toHaveLength(5);
    expect(FLOORS.map((floor) => floor.id)).toEqual([0, 1, 2, 3, 4]);
    expect(FLOORS.map((floor) => floor.word)).toEqual([
      'NADA',
      'SE',
      'TIRA',
      'TODO',
      'SE TRANSFORMA',
    ]);
    expect(FLOORS.flatMap((floor) => floor.word.split(' '))).toEqual(FINAL_PHRASE);
    expect(new Set(FLOORS.map((floor) => floor.name)).size).toBe(5);
    expect(FLOORS[4].stations.some((station) => station.id === 'f4-boss')).toBe(true);
  });

  it('asigna un mapa 3D distinto a cada planta y lo alinea con el contenido', () => {
    expect(FLOOR_MAPS).toHaveLength(FLOORS.length);
    expect(MAP_THEME_NAMES).toHaveLength(FLOORS.length);
    for (const [index, map] of FLOOR_MAPS.entries()) {
      const floor = FLOORS[index];
      expect(map.id).toBe(floor.id);
      expect(map.zones.length).toBeGreaterThan(0);
      expect(map.walls.length).toBeGreaterThan(0);
      expect(map.props.length).toBeGreaterThan(0);
      expect(map.stations.map((station) => station.stationId).sort()).toEqual(
        floor.stations.map((station) => station.id).sort(),
      );
    }
  });

  it('usa identificadores únicos para plantas, estaciones, retos y opciones', () => {
    const stationIds = FLOORS.flatMap((floor) => floor.stations.map((station) => station.id));
    const itemIds = FLOORS.flatMap((floor) =>
      floor.stations.flatMap((station) => station.items.map((item) => item.id)),
    );
    expect(new Set(stationIds).size).toBe(stationIds.length);
    expect(new Set(itemIds).size).toBe(itemIds.length);

    for (const floor of FLOORS) {
      for (const station of floor.stations) {
        expect(station.floor, station.id).toBe(floor.id);
        const targetIds = station.targets.map((target) => target.id);
        if (station.kind === 'sort') {
          expect(targetIds.length, `${station.id} sin destinos`).toBeGreaterThan(0);
        }
        for (const item of station.items) {
          const choices = item.options ?? station.targets;
          const ids = choices.map((option) => option.id);
          expect(new Set(ids).size, `${station.id}/${item.id} opciones duplicadas`).toBe(ids.length);
          if (station.kind === 'quiz') {
            expect(item.options?.length, `${item.id} sin opciones`).toBeGreaterThan(1);
          }
        }
      }
    }
  });

  it('valida que cada respuesta apunta a una opción o destino existente', () => {
    for (const floor of FLOORS) {
      for (const station of floor.stations) {
        for (const item of station.items) {
          if (station.kind === 'quiz') {
            const choices = (item.options ?? []).map((option) => option.id);
            expect(choices, `${item.id} sin opciones`).toContain(item.answer);
          } else {
            const targets = station.targets.map((target) => target.id);
            expect(targets, `${item.id} apunta a un destino inexistente`).toContain(item.answer);
          }
          expect(item.label.trim().length, `${item.id} sin enunciado`).toBeGreaterThan(8);
          expect(item.explain.trim().length, `${item.id} sin explicación`).toBeGreaterThan(30);
        }
        expect(station.hint.trim().length, `${station.id} sin pista`).toBeGreaterThan(10);
        expect(station.instructions.trim().length).toBeGreaterThan(10);
        expect(station.points).toBeGreaterThan(0);
      }
      expect(floor.dossier.length).toBeGreaterThanOrEqual(2);
      expect(floor.intro.trim().length).toBeGreaterThan(50);
    }
  });

  it('suma todos los retos y reparte el total por planta', () => {
    const sum = FLOORS.reduce(
      (total, floor) =>
        total + floor.stations.reduce((partial, station) => partial + station.items.length, 0),
      0,
    );
    expect(totalItems()).toBe(sum);
    expect(totalItems()).toBeGreaterThan(0);
    for (const publicFloor of PUBLIC_GAME.floors) {
      expect(publicFloor.total).toBe(
        publicFloor.stations.reduce((total, station) => total + station.items.length, 0),
      );
    }
    expect(PUBLIC_GAME.totalItems).toBe(sum);
  });
});

describe('proyección pública', () => {
  it('nunca incluye respuestas ni explicaciones', () => {
    const serialized = JSON.stringify(PUBLIC_GAME);
    expect(serialized).not.toContain('"answer"');
    expect(serialized).not.toContain('"explain"');
    for (const floor of PUBLIC_GAME.floors) {
      for (const station of floor.stations) {
        for (const item of station.items) {
          expect(item).not.toHaveProperty('answer');
          expect(item).not.toHaveProperty('explain');
        }
      }
    }
  });

  it('mantiene toda la información visible que necesita el cliente', () => {
    expect(PUBLIC_GAME.floors).toHaveLength(5);
    expect(PUBLIC_GAME.phrase).toEqual(FINAL_PHRASE);
    for (const floor of PUBLIC_GAME.floors) {
      expect(floor.intro.length).toBeGreaterThan(0);
      expect(floor.dossier.length).toBeGreaterThan(0);
      expect(floor.stations.length).toBeGreaterThan(0);
      for (const station of floor.stations) {
        expect(station.items.length).toBeGreaterThan(0);
        if (station.kind === 'sort') {
          expect(station.targets.length).toBeGreaterThan(0);
        }
        expect(station.points).toBeGreaterThan(0);
      }
    }
  });

  it('no deja que el cliente importe el solucionario', () => {
    const srcRoot = fileURLToPath(new URL('../src/', import.meta.url));
    const offenders: string[] = [];
    const walk = (directory: string): void => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const full = join(directory, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!/\.(ts|tsx)$/.test(entry.name)) continue;
        const source = readFileSync(full, 'utf8');
        if (/from\s+['"][^'"]*shared\/(content|public)['"]/.test(source)) {
          offenders.push(full.slice(srcRoot.length));
        }
      }
    };
    walk(srcRoot);
    expect(offenders).toEqual([]);
  });
});
