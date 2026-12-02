import { clampToRoom, spawnFor } from '../../shared/world';
import { ARCHIVE, ELEVATOR, STAIRS } from './layout';
import { FLOOR_MAPS, type MapObstacle } from './maps';

/**
 * Estado mutable de la persona que está jugando.
 * Se mantiene fuera de React para que el bucle de render a 60 FPS no provoque
 * re-renderizados de toda la interfaz.
 */
export const local = {
  x: 0,
  z: 8.2,
  y: 0,
  yaw: Math.PI,
  camYaw: 0,
  floor: 0,
  moving: false,
  spawned: false,
};

export function resetLocal(floor: number): void {
  const spawn = spawnFor(floor);
  local.x = spawn.x;
  local.z = spawn.z;
  local.y = 0;
  local.yaw = spawn.yaw;
  local.camYaw = 0;
  local.floor = floor;
  local.moving = false;
  local.spawned = true;
}

export function teleportLocal(x: number, z: number, yaw: number, floor: number): void {
  local.x = x;
  local.z = z;
  local.yaw = yaw;
  local.floor = floor;
  local.moving = false;
  local.spawned = true;
}

const PLAYER_RADIUS = 0.55;
/** Margen de seguridad para que nadie atraviese el mobiliario grande. */
const STATION_RADIUS = 0.95;
const ARCHIVE_RADIUS = 0.8;

interface BoxObstacle {
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * Colisiones de cada planta: muros (AABB), mobiliario (círculos) y los
 * elementos interactivos que también ocupan espacio físico.
 */
const FLOOR_WALLS: BoxObstacle[][] = FLOOR_MAPS.map((map) =>
  map.walls.map((wall) => ({ x: wall.x, z: wall.z, w: wall.w, d: wall.d })),
);

const ELEVATOR_BOX: BoxObstacle = { x: ELEVATOR.x, z: ELEVATOR.z + 0.45, w: 4.9, d: 2.1 };
const STAIRS_BOX: BoxObstacle = { x: STAIRS.x, z: -10.05, w: 3.2, d: 4.7 };
const ARCHIVE_OBSTACLE: MapObstacle = { x: ARCHIVE.x, z: ARCHIVE.z, r: ARCHIVE_RADIUS };

const FLOOR_OBSTACLES: MapObstacle[][] = FLOOR_MAPS.map((map) => [
  ...map.obstacles,
  ...map.stations.map((station) => ({
    x: station.x,
    z: station.z,
    r: STATION_RADIUS,
  })),
  ARCHIVE_OBSTACLE,
]);

const FLOOR_BOXES: BoxObstacle[][] = FLOOR_MAPS.map((_, index) => [
  ...(FLOOR_WALLS[index] ?? []),
  ELEVATOR_BOX,
  STAIRS_BOX,
]);

function pushOutOfBox(
  x: number,
  z: number,
  box: BoxObstacle,
  radius: number,
): { x: number; z: number } | null {
  const minX = box.x - box.w / 2;
  const maxX = box.x + box.w / 2;
  const minZ = box.z - box.d / 2;
  const maxZ = box.z + box.d / 2;
  const closestX = Math.max(minX, Math.min(maxX, x));
  const closestZ = Math.max(minZ, Math.min(maxZ, z));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distance = Math.hypot(dx, dz);

  if (distance >= radius) return null;

  if (distance > 0.0001) {
    const push = (radius - distance) / distance;
    return { x: x + dx * push, z: z + dz * push };
  }

  // El centro ha quedado dentro del muro: se expulsa por el lado más cercano.
  const left = x - minX;
  const right = maxX - x;
  const top = z - minZ;
  const bottom = maxZ - z;
  const nearest = Math.min(left, right, top, bottom);
  if (nearest === left) return { x: minX - radius, z };
  if (nearest === right) return { x: maxX + radius, z };
  if (nearest === top) return { x, z: minZ - radius };
  return { x, z: maxZ + radius };
}

function pushOutOfCircle(
  x: number,
  z: number,
  obstacle: MapObstacle,
  radius: number,
): { x: number; z: number } | null {
  const dx = x - obstacle.x;
  const dz = z - obstacle.z;
  const distance = Math.hypot(dx, dz);
  const min = obstacle.r + radius;
  if (distance >= min) return null;
  if (distance < 0.0001) {
    return { x: obstacle.x + min, z: obstacle.z };
  }
  return {
    x: obstacle.x + (dx / distance) * min,
    z: obstacle.z + (dz / distance) * min,
  };
}

export function resolveObstacles(floor: number, x: number, z: number): { x: number; z: number } {
  const boxes = FLOOR_BOXES[floor] ?? FLOOR_BOXES[0] ?? [];
  const circles = FLOOR_OBSTACLES[floor] ?? FLOOR_OBSTACLES[0] ?? [];
  let nx = x;
  let nz = z;

  // Varias pasadas para resolver esquinas donde se cruzan dos muros.
  for (let pass = 0; pass < 3; pass += 1) {
    let moved = false;
    for (const box of boxes) {
      const pushed = pushOutOfBox(nx, nz, box, PLAYER_RADIUS);
      if (pushed) {
        nx = pushed.x;
        nz = pushed.z;
        moved = true;
      }
    }
    for (const obstacle of circles) {
      const pushed = pushOutOfCircle(nx, nz, obstacle, PLAYER_RADIUS);
      if (pushed) {
        nx = pushed.x;
        nz = pushed.z;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return clampToRoom(nx, nz);
}
