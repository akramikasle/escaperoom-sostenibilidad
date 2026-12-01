import { spawnFor } from '../../shared/world';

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

/** Obstáculos circulares del centro de cada planta (x, z, radio). */
export const FLOOR_OBSTACLES: { x: number; z: number; r: number }[][] = [
  [{ x: 0, z: -0.6, r: 3.1 }],
  [{ x: 0, z: -0.6, r: 3.35 }],
  [{ x: 0, z: -0.5, r: 3.1 }],
  [{ x: 0, z: -0.6, r: 3.2 }],
  [{ x: 0, z: -0.5, r: 3.1 }],
  [{ x: 0, z: -3.6, r: 1.4 }],
];

export function resolveObstacles(floor: number, x: number, z: number): { x: number; z: number } {
  const radius = 0.55;
  let nx = x;
  let nz = z;
  for (const obstacle of FLOOR_OBSTACLES[floor] ?? []) {
    const dx = nx - obstacle.x;
    const dz = nz - obstacle.z;
    const distance = Math.hypot(dx, dz);
    const min = obstacle.r + radius;
    if (distance < min) {
      if (distance < 0.001) {
        nx = obstacle.x + min;
        nz = obstacle.z;
      } else {
        nx = obstacle.x + (dx / distance) * min;
        nz = obstacle.z + (dz / distance) * min;
      }
    }
  }
  return { x: nx, z: nz };
}
