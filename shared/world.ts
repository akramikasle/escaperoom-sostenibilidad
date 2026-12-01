export interface SpawnPoint {
  x: number;
  z: number;
  yaw: number;
}

/** Coordenadas compartidas entre cliente y servidor. */
export const ROOM_BOUNDS = {
  minX: -16.2,
  maxX: 16.2,
  minZ: -10.8,
  maxZ: 10.8,
};

export const FLOOR_SPAWNS: SpawnPoint[] = [
  { x: 0, z: 3.4, yaw: Math.PI },
  { x: 0, z: 3.4, yaw: Math.PI },
  { x: 0, z: 3.4, yaw: Math.PI },
  { x: 0, z: 3.4, yaw: Math.PI },
  { x: 0, z: 3.4, yaw: Math.PI },
  { x: 0, z: 3.4, yaw: Math.PI },
];

export function spawnFor(floor: number): SpawnPoint {
  const spawn = FLOOR_SPAWNS[Math.max(0, Math.min(5, floor))] ?? FLOOR_SPAWNS[0];
  return { ...spawn };
}

export function clampToRoom(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, x)),
    z: Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, z)),
  };
}

export function normalizeYaw(yaw: number): number {
  if (!Number.isFinite(yaw)) return 0;
  const twoPi = Math.PI * 2;
  return ((yaw % twoPi) + twoPi) % twoPi;
}
