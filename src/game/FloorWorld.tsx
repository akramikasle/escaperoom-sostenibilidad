import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { useRoom } from '../store';
import { ARCHIVE, ELEVATOR, FLOOR_PLACEMENTS } from './layout';
import { useUI } from './ui';
import { FLOOR_MAPS, type FloorMap, type MapZone } from './maps';
import { FloorZoneLabel, MapPropMesh } from './MapProps';

const NO_SOLVED: string[] = [];

/* ------------------------------------------------------------------ */
/* Terminales de retos                                                 */
/* ------------------------------------------------------------------ */

function StationTerminal({
  floorId,
  spot,
  index,
}: {
  floorId: number;
  spot: (typeof FLOOR_PLACEMENTS)[number]['stations'][number];
  index: number;
}) {
  const station = useRoom((state) =>
    state.game?.floors[floorId]?.stations.find((candidate) => candidate.id === spot.stationId),
  );
  const solved = useRoom(
    (state) => state.room?.floors[floorId]?.solved[spot.stationId] ?? NO_SOLVED,
  );
  const phase = useRoom((state) => state.room?.phase ?? 'lobby');
  const active = useUIStation(spot.stationId);
  const icon = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const screen = useRef<MeshStandardMaterial>(null);

  useFrame((state, delta) => {
    if (icon.current) {
      icon.current.rotation.y += delta * 0.8;
      icon.current.position.y = 2.5 + Math.sin(state.clock.elapsedTime * 1.7 + index) * 0.12;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.5;
    if (screen.current) {
      screen.current.emissiveIntensity = 0.45 + Math.sin(state.clock.elapsedTime * 2 + index) * 0.15;
    }
  });

  const solvedCount = station
    ? station.items.filter((item) => solved.includes(item.id)).length
    : 0;
  const total = station?.items.length ?? 0;
  const done = total > 0 && solvedCount >= total;
  const accent = done ? '#6ef2c4' : spot.accent;

  return (
    <group>
      <group position={[spot.x, 0, spot.z]} rotation-y={spot.facing}>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
          <ringGeometry args={[1.15, 1.4, 30]} />
          <meshBasicMaterial color={accent} transparent opacity={active ? 0.95 : 0.35} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.72, 0.88, 0.24, 12]} />
          <meshStandardMaterial color="#1a2723" metalness={0.5} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <boxGeometry args={[1.35, 1.16, 0.5]} />
          <meshStandardMaterial color="#20322c" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.5, 0]} rotation-x={-0.42}>
          <boxGeometry args={[1.28, 0.72, 0.12]} />
          <meshStandardMaterial color="#0b1412" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.5, 0.08]} rotation-x={-0.42}>
          <planeGeometry args={[1.12, 0.58]} />
          <meshStandardMaterial
            ref={screen}
            color={accent}
            emissive={accent}
            emissiveIntensity={0.5}
            transparent
            opacity={0.85}
          />
        </mesh>
        <mesh position={[0, 0.22, 0.27]}>
          <boxGeometry args={[0.9, 0.08, 0.06]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} />
        </mesh>
        <group ref={ring} position={[0, 2.05, 0]} rotation-x={Math.PI / 2}>
          <mesh>
            <torusGeometry args={[0.58, 0.035, 6, 26]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} transparent opacity={0.8} />
          </mesh>
        </group>
        <group ref={icon} position={[0, 2.5, 0]}>
          <mesh>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={1.3}
              transparent
              opacity={0.92}
              flatShading
            />
          </mesh>
        </group>
        <pointLight position={[0, 2.3, 0]} color={accent} intensity={active ? 16 : 7} distance={8} />
      </group>

      <Html
        center
        position={[spot.x, 3.35, spot.z]}
        distanceFactor={10.5}
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className={`station-label ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
          <span className="station-kicker">{done ? 'TERMINAL RESUELTO' : `TERMINAL ${index + 1}`}</span>
          <strong>{station?.title ?? 'Cargando terminal…'}</strong>
          <span className="station-progress">
            {solvedCount}/{total} retos
            {phase === 'lobby' && <em> · esperando inicio</em>}
          </span>
          {active && (
            <span className="station-prompt">
              Pulsa <kbd>E</kbd> para conectar
            </span>
          )}
        </div>
      </Html>
    </group>
  );
}

function useUIStation(stationId: string): boolean {
  return useRoom((state) => state.room !== null) && useNearby(stationId);
}

function useNearby(id: string): boolean {
  const nearby = useUI((state) => state.nearby);
  return nearby?.kind === 'station' && nearby.id === id;
}

/* ------------------------------------------------------------------ */
/* Ascensor                                                            */
/* ------------------------------------------------------------------ */

function Elevator() {
  const floorId = useRoom((state) => state.you?.floor ?? 0);
  const room = useRoom((state) => state.room);
  const nearby = useUI((state) => state.nearby?.kind === 'elevator');
  const doors = useRef<Group>(null);
  const lamp = useRef<MeshStandardMaterial>(null);
  const available = (room?.maxUnlocked ?? 0) > floorId;
  const locked = room?.phase === 'playing' && !available;

  useFrame((state) => {
    if (doors.current) {
      const offset = nearby ? 0.36 : 0;
      const children = doors.current.children;
      if (children[0]) children[0].position.x += (-1.05 - offset - children[0].position.x) * 0.08;
      if (children[1]) children[1].position.x += (1.05 + offset - children[1].position.x) * 0.08;
    }
    if (lamp.current) {
      lamp.current.emissiveIntensity = available
        ? 1.2 + Math.sin(state.clock.elapsedTime * 3) * 0.4
        : 0.25;
    }
  });

  return (
    <group>
      <group position={[ELEVATOR.x, 0, ELEVATOR.z]}>
        <mesh position={[0, 2.6, 0.72]}>
          <boxGeometry args={[4.7, 5.2, 1.7]} />
          <meshStandardMaterial color="#111917" metalness={0.4} roughness={0.6} />
        </mesh>
        <mesh position={[0, 2.4, 0]}>
          <boxGeometry args={[3.9, 4.9, 0.36]} />
          <meshStandardMaterial color="#141d1b" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.4, -0.22]}>
          <boxGeometry args={[3.1, 4.1, 0.12]} />
          <meshStandardMaterial color="#050a09" />
        </mesh>
        <group ref={doors}>
          {[-1.05, 1.05].map((x) => (
            <mesh key={x} position={[x, 2.4, -0.26]}>
              <boxGeometry args={[1.42, 3.9, 0.14]} />
              <meshStandardMaterial color="#40534c" metalness={0.65} roughness={0.3} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 4.2, -0.28]}>
          <boxGeometry args={[2.1, 0.6, 0.1]} />
          <meshStandardMaterial color="#08100e" />
        </mesh>
        <mesh position={[-0.5, 4.2, -0.21]}>
          <planeGeometry args={[0.55, 0.38]} />
          <meshStandardMaterial color="#6ef2c4" emissive="#6ef2c4" emissiveIntensity={0.9} />
        </mesh>
        <mesh position={[0.3, 4.2, -0.21]}>
          <planeGeometry args={[0.55, 0.38]} />
          <meshStandardMaterial
            ref={lamp}
            color={available ? '#6ef2c4' : locked ? '#ff7a6b' : '#ffc857'}
            emissive={available ? '#6ef2c4' : locked ? '#ff7a6b' : '#ffc857'}
            emissiveIntensity={available ? 1.2 : 0.3}
          />
        </mesh>
        <mesh position={[1.45, 1.05, -0.22]}>
          <cylinderGeometry args={[0.13, 0.13, 0.3, 12]} />
          <meshStandardMaterial color="#c4d6cf" metalness={0.7} />
        </mesh>
        <pointLight position={[0, 3.2, -0.9]} color={available ? '#6ef2c4' : '#ffc857'} intensity={nearby ? 14 : 6} distance={8} />
      </group>
      <Html
        center
        position={[ELEVATOR.x, 5.15, ELEVATOR.z - 0.6]}
        distanceFactor={12}
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className={`elevator-label ${available ? 'is-open' : ''} ${locked ? 'is-locked' : ''}`}>
          <span>ASCENSOR</span>
          <strong>PLANTA {String(floorId + 1).padStart(2, '0')}</strong>
          <em>{available ? 'Disponible · E' : locked ? 'Completa la planta' : 'Esperando inicio'}</em>
        </div>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Escaleras                                                           */
/* ------------------------------------------------------------------ */

const STEP_COUNT = 16;
const STEP_RISE = 0.27;
const STEP_DEPTH = 0.27;
const STEP_BASE_Z = -7.8;

function Stairs() {
  const floorId = useRoom((state) => state.you?.floor ?? 0);
  const room = useRoom((state) => state.room);
  const nearby = useUI((state) => state.nearby?.kind === 'stairs');
  const map = FLOOR_MAPS[floorId] ?? FLOOR_MAPS[0];
  const canGoUp = (room?.maxUnlocked ?? 0) > floorId;
  const canGoDown = floorId > 0;
  const available = room?.phase === 'playing' && (canGoUp || canGoDown);
  const accent = map.accent;
  const glow = useRef<MeshStandardMaterial>(null);

  useFrame((state) => {
    if (glow.current) {
      glow.current.emissiveIntensity = (available ? 0.9 : 0.28) + Math.sin(state.clock.elapsedTime * 2.2) * 0.18;
    }
  });

  const steps = useMemo(
    () =>
      Array.from({ length: STEP_COUNT }, (_, index) => ({
        z: STEP_BASE_Z - index * STEP_DEPTH,
        height: (index + 1) * STEP_RISE,
      })),
    [],
  );
  const topY = STEP_COUNT * STEP_RISE;
  const topZ = STEP_BASE_Z - (STEP_COUNT - 1) * STEP_DEPTH;

  return (
    <group>
      <group position={[0, 0, 0]}>
        {steps.map((step, index) => (
          <mesh key={index} position={[0, step.height / 2, step.z]} receiveShadow>
            <boxGeometry args={[2.8, step.height, STEP_DEPTH + 0.02]} />
            <meshStandardMaterial
              color={index % 2 ? '#3a4642' : '#313d39'}
              metalness={0.25}
              roughness={0.68}
            />
          </mesh>
        ))}
        {[-1.55, 1.55].map((x) => (
          <group key={x}>
            {[0, 4, 8, 12, 15].map((index) => (
              <mesh key={index} position={[x, ((index + 1) * STEP_RISE) / 2 + 1.15, STEP_BASE_Z - index * STEP_DEPTH]}>
                <boxGeometry args={[0.06, 2.3, 0.06]} />
                <meshStandardMaterial color="#1c2623" metalness={0.55} roughness={0.4} />
              </mesh>
            ))}
            <mesh
              position={[x, topY / 2 + 1.15, STEP_BASE_Z - (STEP_COUNT - 1) * STEP_DEPTH * 0.5]}
              rotation-x={-Math.atan2(topY, STEP_COUNT * STEP_DEPTH)}
            >
              <boxGeometry args={[0.08, 0.07, 4.5]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.55} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, topY / 2, STEP_BASE_Z - STEP_COUNT * STEP_DEPTH * 0.5]}>
          <boxGeometry args={[2.8, topY, 0.08]} />
          <meshStandardMaterial color="#2a3531" metalness={0.3} roughness={0.7} />
        </mesh>
        <mesh position={[0, topY + 0.06, topZ - 0.34]}>
          <boxGeometry args={[2.8, 0.16, 0.8]} />
          <meshStandardMaterial color="#384641" metalness={0.35} roughness={0.55} />
        </mesh>
        <mesh position={[0, topY + 1.65, -12.7]}>
          <planeGeometry args={[1.8, 3.0]} />
          <meshStandardMaterial
            ref={glow}
            color={accent}
            emissive={accent}
            emissiveIntensity={0.55}
            transparent
            opacity={available ? 0.5 : 0.24}
          />
        </mesh>
        <pointLight position={[0, topY + 1.2, -11.6]} color={accent} intensity={nearby ? 18 : 8} distance={10} />
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.035, -7.25]}>
          <ringGeometry args={[1.0, 1.2, 28]} />
          <meshBasicMaterial color={accent} transparent opacity={nearby ? 0.9 : 0.32} />
        </mesh>
      </group>
      <Html
        center
        position={[0, 4.9, -8.2]}
        distanceFactor={12}
        zIndexRange={[5, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className={`stairs-label ${nearby ? 'is-active' : ''} ${available ? 'is-open' : 'is-locked'}`}>
          <span>ESCALERAS</span>
          <strong>{canGoUp ? 'Subir a la planta siguiente' : floorId === 0 ? 'Planta baja' : 'Bajar a la planta anterior'}</strong>
          <em>
            {room?.phase !== 'playing'
              ? 'Esperando inicio'
              : available
                ? 'Disponible · E'
                : 'Completa la planta para subir'}
          </em>
        </div>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Archivo                                                             */
/* ------------------------------------------------------------------ */

function ArchiveKiosk() {
  const nearby = useUI((state) => state.nearby?.kind === 'archive');
  const spin = useRef<Group>(null);
  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y += delta * 0.45;
  });
  return (
    <group position={[ARCHIVE.x, 0, ARCHIVE.z]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.62, 0.82, 24]} />
        <meshBasicMaterial color="#6ef2c4" transparent opacity={nearby ? 0.9 : 0.35} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.32, 0.44, 1.0, 8]} />
        <meshStandardMaterial color="#263b35" metalness={0.35} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation-x={-0.35}>
        <boxGeometry args={[0.78, 0.5, 0.12]} />
        <meshStandardMaterial color="#0b1512" />
      </mesh>
      <mesh position={[0, 1.08, 0.07]} rotation-x={-0.35}>
        <planeGeometry args={[0.65, 0.38]} />
        <meshStandardMaterial color="#6ef2c4" emissive="#6ef2c4" emissiveIntensity={0.65} transparent opacity={0.75} />
      </mesh>
      <group ref={spin} position={[0, 1.85, 0]}>
        <mesh>
          <boxGeometry args={[0.42, 0.5, 0.05]} />
          <meshStandardMaterial color="#eafff7" emissive="#a8ffe2" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.03, 0, 0.04]}>
          <boxGeometry args={[0.28, 0.03, 0.02]} />
          <meshStandardMaterial color="#2c4a40" />
        </mesh>
      </group>
      <pointLight position={[0, 1.6, 0]} color="#6ef2c4" intensity={nearby ? 12 : 4} distance={6} />
      <Html center position={[0, 2.55, 0]} distanceFactor={12} zIndexRange={[5, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <div className={`archive-label ${nearby ? 'is-active' : ''}`}>
          <span>EXPEDIENTE</span>
          <strong>Archivo de la Torre</strong>
          {nearby && <em>Pulsa E para leer</em>}
        </div>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Suelo, zonas y muros                                                */
/* ------------------------------------------------------------------ */

function ZoneTrim({ zone, accent, y }: { zone: MapZone; accent: string; y: number }) {
  const trim = zone.trim ?? accent;
  const t = 0.055;
  return (
    <group>
      {[
        [zone.x, zone.z - zone.d / 2, zone.w, t],
        [zone.x, zone.z + zone.d / 2, zone.w, t],
        [zone.x - zone.w / 2, zone.z, t, zone.d],
        [zone.x + zone.w / 2, zone.z, t, zone.d],
      ].map(([x, z, w, d], index) => (
        <mesh key={index} position={[x, y, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial color={trim} transparent opacity={0.72} />
        </mesh>
      ))}
    </group>
  );
}

function MapShell({ map, floorId }: { map: FloorMap; floorId: number }) {
  const roof = map.roof;
  return (
    <group>
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[map.width, 0.5, map.depth]} />
        <meshStandardMaterial color={map.floor} roughness={0.82} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[map.width - 0.8, map.depth - 0.8]} />
        <meshStandardMaterial color={map.floor} roughness={0.75} metalness={0.12} />
      </mesh>
      <gridHelper
        args={[map.width - 2.4, 34, map.accent, map.wall]}
        position={[0, 0.012, 0]}
        scale={[1, 1, (map.depth - 2.4) / (map.width - 2.4)]}
        material-transparent
        material-opacity={0.09}
      />

      {map.zones.map((zone, index) => (
        <group key={`zone-${index}`}>
          <mesh position={[zone.x, 0.018 + index * 0.0006, zone.z]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[zone.w, zone.d]} />
            <meshStandardMaterial color={zone.color} roughness={0.82} metalness={0.1} />
          </mesh>
          <ZoneTrim zone={zone} accent={map.accent} y={0.036 + index * 0.0006} />
          <FloorZoneLabel zone={zone} index={index} />
        </group>
      ))}

      {map.walls.map((wall, index) => (
        <group key={`wall-${index}`}>
          <mesh position={[wall.x, (wall.h ?? 5.6) / 2, wall.z]} castShadow receiveShadow>
            <boxGeometry args={[wall.w, wall.h ?? 5.6, wall.d]} />
            <meshStandardMaterial color={wall.color ?? map.wall} roughness={0.82} metalness={0.12} />
          </mesh>
          <mesh position={[wall.x, (wall.h ?? 5.6) + 0.035, wall.z]}>
            <boxGeometry args={[wall.w, 0.07, wall.d]} />
            <meshStandardMaterial color={map.accent} emissive={map.accent} emissiveIntensity={0.22} transparent opacity={0.62} />
          </mesh>
        </group>
      ))}

      {!roof && (
        <>
          <mesh position={[0, 6.48, 0]}>
            <boxGeometry args={[map.width, 0.3, map.depth]} />
            <meshStandardMaterial color={map.ceiling} roughness={0.92} />
          </mesh>
          {[-map.depth / 4, 0, map.depth / 4].map((z) => (
            <group key={z}>
              <mesh position={[0, 6.3, z]}>
                <boxGeometry args={[map.width * 0.48, 0.08, 0.28]} />
                <meshStandardMaterial color="#d8fff2" emissive="#b9ffe9" emissiveIntensity={1.45} />
              </mesh>
              {[-map.width / 4, map.width / 4].map((x) => (
                <mesh key={x} position={[x, 6.14, z]}>
                  <cylinderGeometry args={[0.13, 0.24, 0.2, 8]} />
                  <meshStandardMaterial color="#26322f" metalness={0.4} />
                </mesh>
              ))}
            </group>
          ))}
          {[-map.width / 2 + 1.2, map.width / 2 - 1.2].map((x) => (
            <mesh key={`rail-${x}`} position={[x, 3.7, 0]}>
              <boxGeometry args={[0.05, 0.05, map.depth - 4]} />
              <meshStandardMaterial color={map.accent} emissive={map.accent} emissiveIntensity={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 3.7, -map.depth / 2 + 0.9]}>
            <boxGeometry args={[map.width - 2.6, 0.05, 0.05]} />
            <meshStandardMaterial color={map.accent} emissive={map.accent} emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[0, 5.2, -map.depth / 2 + 0.55]}>
            <planeGeometry args={[9.4, 1.25]} />
            <meshStandardMaterial color="#0d1a17" emissive={map.accent} emissiveIntensity={0.12} />
          </mesh>
          <Html
            center
            position={[0, 5.2, -map.depth / 2 + 0.62]}
            distanceFactor={13}
            zIndexRange={[3, 0]}
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            <div className="wall-sign">
              <span>PLANTA {String(floorId + 1).padStart(2, '0')} · LINEAR CORP</span>
              <strong>{useFloorName(floorId)}</strong>
            </div>
          </Html>
        </>
      )}

      {roof && <RoofSkyline accent={map.accent} />}
    </group>
  );
}

function useFloorName(floorId: number): string {
  return useRoom((state) => state.game?.floors[floorId]?.name ?? '');
}

function RoofSkyline({ accent }: { accent: string }) {
  const buildings = useMemo(() => {
    const items: { x: number; z: number; w: number; h: number; d: number }[] = [];
    let seed = 12;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 28; i += 1) {
      const angle = (i / 28) * Math.PI * 2;
      const radius = 24 + random() * 9;
      items.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        w: 1.8 + random() * 3.2,
        h: 3 + random() * 12,
        d: 1.8 + random() * 3.2,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {buildings.map((building, index) => (
        <mesh key={index} position={[building.x, building.h / 2 - 1.6, building.z]}>
          <boxGeometry args={[building.w, building.h, building.d]} />
          <meshStandardMaterial color={index % 4 === 0 ? '#15232d' : '#0e1a22'} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[-10, 8.4, -20]}>
        <sphereGeometry args={[1.35, 20, 16]} />
        <meshBasicMaterial color="#d9fff1" />
      </mesh>
      <mesh position={[10.5, 1.2, -14.5]}>
        <planeGeometry args={[10.5, 3.0]} />
        <meshBasicMaterial color="#0b1714" transparent opacity={0.7} />
      </mesh>
      <mesh position={[10.5, 1.2, -14.45]}>
        <planeGeometry args={[8.2, 0.08]} />
        <meshBasicMaterial color={accent} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Mundo de la planta                                                  */
/* ------------------------------------------------------------------ */

export function FloorWorld({ floorId }: { floorId: number }) {
  const placement = FLOOR_PLACEMENTS[floorId] ?? FLOOR_PLACEMENTS[0];
  const map = placement.map;
  const roof = map.roof;

  return (
    <group>
      <ambientLight intensity={roof ? 0.9 : 0.78} color="#d9f7ec" />
      <hemisphereLight args={[roof ? '#9dd8ef' : '#c8ffe9', '#20322c', roof ? 0.9 : 0.72]} />
      <directionalLight position={[9, 13, 7]} intensity={roof ? 2.2 : 1.65} color="#f2fff9" />
      <pointLight position={[-10.5, 5.4, 1.5]} color={map.accent} intensity={roof ? 12 : 18} distance={20} />
      <pointLight position={[10.5, 5.4, 1.5]} color={map.accent} intensity={roof ? 10 : 14} distance={18} />
      {roof && <pointLight position={[0, 7, -4]} color="#f472b6" intensity={28} distance={24} />}

      <MapShell map={map} floorId={floorId} />
      {map.props.map((prop, index) => (
        <MapPropMesh key={`prop-${index}`} prop={prop} />
      ))}
      {placement.stations.map((spot, index) => (
        <StationTerminal key={spot.stationId} floorId={floorId} spot={spot} index={index} />
      ))}
      <Elevator />
      <Stairs />
      <ArchiveKiosk />
    </group>
  );
}
