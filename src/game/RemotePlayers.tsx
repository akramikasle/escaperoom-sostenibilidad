import { useRoom } from '../store';
import { Avatar } from './Avatar';
import { useRef } from 'react';
import { Group, Vector3 } from 'three';
import { useFrame } from '@react-three/fiber';
import type { PlayerWire } from '../../shared/types';

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 1000;
  return hash / 100;
}

function RemotePlayer({ wire }: { wire: PlayerWire }) {
  const group = useRef<Group>(null);
  const target = useRef(new Vector3(wire.x, 0, wire.z));
  const targetYaw = useRef(wire.yaw);
  const currentYaw = useRef(wire.yaw);

  target.current.set(wire.x, 0, wire.z);
  targetYaw.current = wire.yaw;

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const factor = 1 - Math.exp(-Math.min(0.2, delta) * 11);
    node.position.lerp(target.current, factor);
    const diff = Math.atan2(
      Math.sin(targetYaw.current - currentYaw.current),
      Math.cos(targetYaw.current - currentYaw.current),
    );
    currentYaw.current += diff * (1 - Math.exp(-Math.min(0.2, delta) * 12));
    node.rotation.y = currentYaw.current;
  });

  return (
    <group ref={group} position={[wire.x, 0, wire.z]} rotation-y={wire.yaw}>
      <Avatar
        color={wire.color}
        avatar={wire.avatar}
        name={wire.name}
        moving={wire.moving}
        phase={hashId(wire.id)}
      />
    </group>
  );
}

export function RemotePlayers() {
  const wires = useRoom((state) => state.wires);
  const floor = useRoom((state) => state.you?.floor ?? 0);
  const visible = wires.filter((wire) => wire.floor === floor);
  return (
    <group>
      {visible.map((wire) => (
        <RemotePlayer key={wire.id} wire={wire} />
      ))}
    </group>
  );
}
