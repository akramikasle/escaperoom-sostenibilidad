import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3, type Group } from 'three';
import { clampToRoom } from '../../shared/world';
import { useRoom } from '../store';
import { Avatar } from './Avatar';
import { ARCHIVE, ELEVATOR, FLOOR_PLACEMENTS, STAIRS } from './layout';
import { local, resetLocal, resolveObstacles } from './local';
import { useUI } from './ui';

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);

function isTyping(): boolean {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active as HTMLElement).isContentEditable;
}

export function LocalPlayer() {
  const { camera, gl } = useThree();
  const avatar = useRef<Group>(null);
  const keys = useRef<Record<string, boolean>>({});
  const sendAccumulator = useRef(0);
  const lastSent = useRef({ x: Number.NaN, z: Number.NaN, yaw: Number.NaN, moving: false, floor: -1 });
  const drag = useRef({ active: false, lastX: 0 });
  const you = useRoom((state) => state.you);
  const phase = useRoom((state) => state.room?.phase ?? 'lobby');
  const floor = you?.floor ?? 0;
  const color = you?.color ?? '#f4b942';
  const avatarId = you?.avatar ?? 0;
  const name = you?.name ?? 'Tú';

  useEffect(() => {
    resetLocal(floor);
  }, [floor]);

  const previousPhase = useRef(phase);
  useEffect(() => {
    if (previousPhase.current === phase) return;
    if (
      (previousPhase.current === 'lobby' && phase === 'playing') ||
      (previousPhase.current === 'playing' && phase === 'lobby')
    ) {
      resetLocal(floor);
    }
    previousPhase.current = phase;
  }, [phase, floor]);

  useEffect(() => {
    const canvas = gl.domElement;
    camera.position.set(local.x, 3.85, local.z + 6.05);
    camera.lookAt(local.x, 1.35, local.z);

    const onPointerDown = (event: PointerEvent) => {
      useUI.getState().setInteracted();
      drag.current.active = true;
      drag.current.lastX = event.clientX;
      if (document.pointerLockElement !== canvas && event.pointerType === 'mouse') {
        try {
          const request = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          request?.catch(() => undefined);
        } catch {
          // Algunos navegadores o iframes no permiten capturar el ratón.
        }
      }
    };
    const onPointerUp = () => {
      drag.current.active = false;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (document.pointerLockElement === canvas) return;
      if (!drag.current.active) return;
      const dx = event.clientX - drag.current.lastX;
      drag.current.lastX = event.clientX;
      local.camYaw -= dx * 0.0045;
    };
    const onLockedMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      local.camYaw -= event.movementX * 0.0024;
      if (Math.abs(event.movementY) > 60) {
        // Movimiento vertical muy brusco: se ignora para no desorientar.
      }
    };
    const onLockChange = () => {
      useUI.getState().setPointerLocked(document.pointerLockElement === canvas);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);
    document.addEventListener('mousemove', onLockedMouseMove);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mousemove', onLockedMouseMove);
      document.removeEventListener('pointerlockchange', onLockChange);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [camera, gl]);

  useEffect(() => {
    const interact = () => {
      const ui = useUI.getState();
      const room = useRoom.getState();
      if (room.stationOpen || ui.elevatorOpen || ui.stairsOpen || ui.dossierOpen || ui.helpOpen || ui.mapOpen) return;
      const nearby = ui.nearby;
      if (!nearby) return;
      if (nearby.kind === 'station') {
        room.openStation(nearby.id);
      } else if (nearby.kind === 'elevator') {
        ui.setElevatorOpen(true);
      } else if (nearby.kind === 'stairs') {
        ui.setStairsOpen(true);
      } else {
        ui.setDossierOpen(true);
      }
      if (document.pointerLockElement) document.exitPointerLock();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping()) return;
      if (event.code === 'KeyT') {
        event.preventDefault();
        useUI.getState().focusChat();
        if (document.pointerLockElement) document.exitPointerLock();
        return;
      }
      if (event.code === 'KeyH') {
        useUI.getState().setHelpOpen(true);
        return;
      }
      if (event.code === 'KeyE' && !event.repeat) {
        interact();
        return;
      }
      if (MOVE_KEYS.has(event.code)) {
        keys.current[event.code] = true;
        if (event.code.startsWith('Arrow')) event.preventDefault();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (MOVE_KEYS.has(event.code)) {
        keys.current[event.code] = false;
        if (event.code.startsWith('Arrow')) event.preventDefault();
      }
    };
    const onBlur = () => {
      keys.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const ui = useUI.getState();
    const room = useRoom.getState();
    const overlayOpen = Boolean(
      room.stationOpen || ui.elevatorOpen || ui.stairsOpen || ui.dossierOpen || ui.helpOpen || ui.mapOpen || ui.introOpen,
    );
    const canMove = !overlayOpen && !isTyping();

    let forward = 0;
    let strafe = 0;
    if (canMove) {
      if (keys.current.KeyW || keys.current.ArrowUp) forward += 1;
      if (keys.current.KeyS || keys.current.ArrowDown) forward -= 1;
      if (keys.current.KeyD) strafe += 1;
      if (keys.current.KeyA) strafe -= 1;
      if (keys.current.ArrowLeft) local.camYaw += delta * 2.2;
      if (keys.current.ArrowRight) local.camYaw -= delta * 2.2;
    }

    const sprint = Boolean(keys.current.ShiftLeft || keys.current.ShiftRight);
    const speed = sprint ? 7.2 : 4.8;
    const forwardX = -Math.sin(local.camYaw);
    const forwardZ = -Math.cos(local.camYaw);
    const rightX = Math.cos(local.camYaw);
    const rightZ = -Math.sin(local.camYaw);
    let dx = forwardX * forward + rightX * strafe;
    let dz = forwardZ * forward + rightZ * strafe;
    const length = Math.hypot(dx, dz);
    if (length > 1) {
      dx /= length;
      dz /= length;
    }

    if (length > 0.001 && canMove) {
      local.x += dx * speed * delta;
      local.z += dz * speed * delta;
      local.yaw = Math.atan2(dx, dz);
      local.moving = true;
    } else {
      local.moving = false;
    }

    const clamped = clampToRoom(local.x, local.z);
    const safe = resolveObstacles(local.floor, clamped.x, clamped.z);
    local.x = safe.x;
    local.z = safe.z;

    if (local.spawned && avatar.current) {
      avatar.current.position.set(local.x, 0, local.z);
      avatar.current.rotation.y = local.yaw;
    }

    const desired = new Vector3(
      local.x + Math.sin(local.camYaw) * 6.05,
      3.85,
      local.z + Math.cos(local.camYaw) * 6.05,
    );
    desired.x = Math.max(-17.4, Math.min(17.4, desired.x));
    desired.z = Math.max(-11.4, Math.min(11.4, desired.z));
    const ease = 1 - Math.exp(-8 * delta);
    camera.position.lerp(desired, ease);
    camera.lookAt(local.x, 1.35, local.z);

    sendAccumulator.current += delta;
    if (sendAccumulator.current >= 0.2) {
      sendAccumulator.current = 0;
      const moved =
        local.moving ||
        lastSent.current.moving ||
        Math.abs(local.x - lastSent.current.x) > 0.02 ||
        Math.abs(local.z - lastSent.current.z) > 0.02 ||
        Math.abs(local.yaw - lastSent.current.yaw) > 0.02 ||
        local.floor !== lastSent.current.floor;
      if (moved && room.status === 'open') {
        room.send({
          t: 'move',
          x: Number(local.x.toFixed(3)),
          z: Number(local.z.toFixed(3)),
          yaw: Number(local.yaw.toFixed(3)),
          floor: local.floor,
          moving: local.moving,
        });
        lastSent.current = {
          x: local.x,
          z: local.z,
          yaw: local.yaw,
          moving: local.moving,
          floor: local.floor,
        };
      }
    }

    let nearest: { kind: 'station' | 'elevator' | 'stairs' | 'archive'; id: string } | null = null;
    let best = 3.3;
    for (const spot of FLOOR_PLACEMENTS[local.floor]?.stations ?? []) {
      const distance = Math.hypot(local.x - spot.x, local.z - spot.z);
      if (distance < best) {
        best = distance;
        nearest = { kind: 'station', id: spot.stationId };
      }
    }
    const elevatorDistance = Math.hypot(local.x - ELEVATOR.interactX, local.z - ELEVATOR.interactZ);
    if (elevatorDistance < ELEVATOR.radius && elevatorDistance < best) {
      best = elevatorDistance;
      nearest = { kind: 'elevator', id: 'elevator' };
    }
    const stairsDistance = Math.hypot(local.x - STAIRS.interactX, local.z - STAIRS.interactZ);
    if (stairsDistance < STAIRS.radius && stairsDistance < best) {
      best = stairsDistance;
      nearest = { kind: 'stairs', id: 'stairs' };
    }
    const archiveDistance = Math.hypot(local.x - ARCHIVE.x, local.z - ARCHIVE.z);
    if (archiveDistance < ARCHIVE.radius && archiveDistance < best) {
      nearest = { kind: 'archive', id: 'archive' };
    }
    ui.setNearby(nearest);
  });

  return (
    <group ref={avatar} position={[local.x, 0, local.z]} rotation-y={local.yaw}>
      <Avatar color={color} avatar={avatarId} name={name} moving={local.moving} isLocal phase={0.4} />
    </group>
  );
}
