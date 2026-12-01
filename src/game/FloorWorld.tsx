import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { useRoom } from '../store';
import { FloorDecor } from './Decor';
import { ARCHIVE, ELEVATOR, FLOOR_PLACEMENTS } from './layout';
import { useUI } from './ui';

const NO_SOLVED: string[] = [];

function StationTerminal({ floorId, spot, index }: { floorId: number; spot: (typeof FLOOR_PLACEMENTS)[number]['stations'][number]; index: number }) {
  const station = useRoom((state) =>
    state.game?.floors[floorId]?.stations.find((candidate) => candidate.id === spot.stationId),
  );
  const solved = useRoom(
    (state) => state.room?.floors[floorId]?.solved[spot.stationId] ?? NO_SOLVED,
  );
  const phase = useRoom((state) => state.room?.phase ?? 'lobby');
  const active = useUI(
    (state) => state.nearby?.kind === 'station' && state.nearby.id === spot.stationId,
  );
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
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.025, 0]}>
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
          {active && <span className="station-prompt">Pulsa <kbd>E</kbd> para conectar</span>}
        </div>
      </Html>
    </group>
  );
}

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
      <group position={[ELEVATOR.x, 0, 10.38]}>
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
      </group>
      <Html
        center
        position={[ELEVATOR.x, 5.15, 10.1]}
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

function ArchiveKiosk() {
  const nearby = useUI((state) => state.nearby?.kind === 'archive');
  const spin = useRef<Group>(null);
  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y += delta * 0.45;
  });
  return (
    <group position={[ARCHIVE.x, 0, ARCHIVE.z]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.025, 0]}>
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

function RoomShell({ floorId }: { floorId: number }) {
  const placement = FLOOR_PLACEMENTS[floorId];
  const floorData = useRoom((state) => state.game?.floors[floorId]);
  const roof = floorId === 5;
  const wallHeight = roof ? 1.35 : 6.4;
  const wallY = wallHeight / 2;

  return (
    <group>
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[32.4, 0.5, 21.6]} />
        <meshStandardMaterial color={placement.floor} roughness={0.82} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.006, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[31.6, 20.8]} />
        <meshStandardMaterial color={placement.floor} roughness={0.75} metalness={0.12} />
      </mesh>
      <gridHelper
        args={[31.2, 26, placement.accent, placement.wall]}
        position={[0, 0.02, 0]}
        material-transparent
        material-opacity={0.1}
      />
      <mesh position={[0, 0.024, 3.4]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[2.15, 2.3, 48]} />
        <meshBasicMaterial color={placement.accent} transparent opacity={0.14} />
      </mesh>
      <mesh position={[0, 0.024, 3.4]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.1, 1.16, 40]} />
        <meshBasicMaterial color={placement.accent} transparent opacity={0.1} />
      </mesh>

      <mesh position={[0, wallY, -10.8]}>
        <boxGeometry args={[32.4, wallHeight, 0.4]} />
        <meshStandardMaterial color={placement.wall} roughness={0.85} />
      </mesh>
      <mesh position={[0, wallY, 10.8]}>
        <boxGeometry args={[32.4, wallHeight, 0.4]} />
        <meshStandardMaterial color={placement.wall} roughness={0.85} />
      </mesh>
      <mesh position={[-16.2, wallY, 0]}>
        <boxGeometry args={[0.4, wallHeight, 21.2]} />
        <meshStandardMaterial color={placement.wall} roughness={0.85} />
      </mesh>
      <mesh position={[16.2, wallY, 0]}>
        <boxGeometry args={[0.4, wallHeight, 21.2]} />
        <meshStandardMaterial color={placement.wall} roughness={0.85} />
      </mesh>

      <mesh position={[0, 2.75, -10.57]}>
        <planeGeometry args={[12.4, 4.3]} />
        <meshStandardMaterial color="#0a1713" roughness={0.7} metalness={0.15} />
      </mesh>
      {[
        [0, 4.94, 12.4, 0.05],
        [0, 0.58, 12.4, 0.05],
      ].map(([x, y, w, h], index) => (
        <mesh key={`frame-${index}`} position={[x, y, -10.55]}>
          <boxGeometry args={[w, h, 0.03]} />
          <meshStandardMaterial
            color={placement.accent}
            emissive={placement.accent}
            emissiveIntensity={0.9}
          />
        </mesh>
      ))}
      {[-6.18, 6.18].map((x) => (
        <mesh key={`frame-side-${x}`} position={[x, 2.75, -10.55]}>
          <boxGeometry args={[0.05, 4.34, 0.03]} />
          <meshStandardMaterial
            color={placement.accent}
            emissive={placement.accent}
            emissiveIntensity={0.7}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.16, -10.56]}>
        <boxGeometry args={[32, 0.28, 0.08]} />
        <meshStandardMaterial color="#0b1713" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.16, 10.56]}>
        <boxGeometry args={[32, 0.28, 0.08]} />
        <meshStandardMaterial color="#0b1713" roughness={0.8} />
      </mesh>
      {[-16.06, 16.06].map((x) => (
        <mesh key={`base-${x}`} position={[x, 0.16, 0]}>
          <boxGeometry args={[0.08, 0.28, 21]} />
          <meshStandardMaterial color="#0b1713" roughness={0.8} />
        </mesh>
      ))}

      {!roof && (
        <>
          <mesh position={[0, 6.42, 0]}>
            <boxGeometry args={[32.4, 0.3, 21.2]} />
            <meshStandardMaterial color={placement.ceiling} roughness={0.9} />
          </mesh>
          {[-5, 0, 5].map((z) => (
            <mesh key={z} position={[0, 6.24, z]}>
              <boxGeometry args={[18, 0.08, 0.36]} />
              <meshStandardMaterial color="#d8fff2" emissive="#b9ffe9" emissiveIntensity={1.4} />
            </mesh>
          ))}
          {[-6.4, 0, 6.4].map((x) => (
            <group key={x} position={[x, 5.88, 0]}>
              <mesh>
                <cylinderGeometry args={[0.08, 0.08, 0.55, 6]} />
                <meshStandardMaterial color="#27332f" />
              </mesh>
              <mesh position={[0, -0.28, 0]}>
                <cylinderGeometry args={[0.3, 0.2, 0.18, 8]} />
                <meshStandardMaterial color="#f4fff9" emissive="#d8fff2" emissiveIntensity={0.7} />
              </mesh>
            </group>
          ))}
        </>
      )}

      {!roof && (
        <>
          <mesh position={[0, 3.65, -10.55]}>
            <boxGeometry args={[30.5, 0.045, 0.045]} />
            <meshStandardMaterial color={placement.accent} emissive={placement.accent} emissiveIntensity={0.75} />
          </mesh>
          <mesh position={[-15.95, 3.65, 0]}>
            <boxGeometry args={[0.045, 0.045, 19]} />
            <meshStandardMaterial color={placement.accent} emissive={placement.accent} emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[15.95, 3.65, 0]}>
            <boxGeometry args={[0.045, 0.045, 19]} />
            <meshStandardMaterial color={placement.accent} emissive={placement.accent} emissiveIntensity={0.6} />
          </mesh>
          {[-6, -2, 2, 6].map((z) => (
            <group key={z}>
              <mesh position={[-15.96, 2.1, z]} rotation-y={Math.PI / 2}>
                <planeGeometry args={[2.6, 1.5]} />
                <meshStandardMaterial color="#0c1a24" emissive={placement.accent} emissiveIntensity={0.18} />
              </mesh>
              <mesh position={[15.96, 2.1, z]} rotation-y={-Math.PI / 2}>
                <planeGeometry args={[2.6, 1.5]} />
                <meshStandardMaterial color="#0c1a24" emissive={placement.accent} emissiveIntensity={0.18} />
              </mesh>
            </group>
          ))}
        </>
      )}

      {roof && (
        <>
          {[
            [0, 10.65, 32.4, 0.25],
            [0, -10.65, 32.4, 0.25],
          ].map(([x, z, w, d], index) => (
            <mesh key={`z-${index}`} position={[x, 0.65, z]}>
              <boxGeometry args={[w, 1.3, d]} />
              <meshStandardMaterial color="#1c2624" roughness={0.8} />
            </mesh>
          ))}
          {[-16.05, 16.05].map((x, index) => (
            <mesh key={`x-${index}`} position={[x, 0.65, 0]}>
              <boxGeometry args={[0.25, 1.3, 21.3]} />
              <meshStandardMaterial color="#1c2624" roughness={0.8} />
            </mesh>
          ))}
          {[-12, 12].map((x) => (
            <group key={x} position={[x, 0.1, -7.4]}>
              {[0, 1, 2].map((panel) => (
                <mesh key={panel} position={[panel * 1.3, 0.18, 0]} rotation-x={-0.18} rotation-z={-0.1}>
                  <boxGeometry args={[1.15, 0.06, 1.9]} />
                  <meshStandardMaterial
                    color="#173049"
                    emissive="#3c7fa3"
                    emissiveIntensity={0.25}
                    metalness={0.5}
                    roughness={0.35}
                  />
                </mesh>
              ))}
            </group>
          ))}
          <group position={[11.8, 0.4, 7.2]}>
            <mesh>
              <cylinderGeometry args={[0.12, 0.2, 5.2, 8]} />
              <meshStandardMaterial color="#3c4a46" metalness={0.6} />
            </mesh>
            <mesh position={[0, 2.7, 0]}>
              <sphereGeometry args={[0.22, 10, 8]} />
              <meshStandardMaterial color="#ff7a6b" emissive="#ff7a6b" emissiveIntensity={1.4} />
            </mesh>
            {[1.4, 2.2].map((y) => (
              <mesh key={y} position={[0, y, 0]} rotation-z={Math.PI / 2}>
                <cylinderGeometry args={[0.05, 0.05, 1.0, 6]} />
                <meshStandardMaterial color="#485853" />
              </mesh>
            ))}
          </group>
        </>
      )}

      <Html
        center
        position={[0, roof ? 4.7 : 5.1, -10.45]}
        distanceFactor={16}
        zIndexRange={[3, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className="wall-sign">
          <span>PLANTA {String(floorId + 1).padStart(2, '0')} · LINEAR CORP</span>
          <strong>{floorData?.name ?? ''}</strong>
        </div>
      </Html>

      {[ -8.8, 8.8 ].map((x, index) => (
        <mesh key={x} position={[x, 0.016, 3.2]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[3.6, 0.14]} />
          <meshBasicMaterial color={index === 0 ? '#ffb347' : '#ff8f66'} transparent opacity={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.014, 8.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5.4, 0.12]} />
        <meshBasicMaterial color={placement.accent} transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

export function FloorWorld({ floorId }: { floorId: number }) {
  const placement = FLOOR_PLACEMENTS[floorId] ?? FLOOR_PLACEMENTS[0];
  return (
    <group>
      <ambientLight intensity={0.85} color="#d9f7ec" />
      <hemisphereLight args={['#c8ffe9', '#20322c', 0.85]} />
      <directionalLight position={[9, 13, 7]} intensity={1.9} color="#f2fff9" />
      <pointLight position={[-11, 5.4, 2]} color={placement.accent} intensity={18} distance={18} />
      <pointLight position={[11, 5.4, 2]} color={placement.accent} intensity={14} distance={16} />
      {floorId === 5 && <pointLight position={[0, 6, -7]} color="#f472b6" intensity={24} distance={20} />}

      <RoomShell floorId={floorId} />
      <FloorDecor floorId={floorId} accent={placement.accent} />
      {placement.stations.map((spot, index) => (
        <StationTerminal key={spot.stationId} floorId={floorId} spot={spot} index={index} />
      ))}
      <Elevator />
      <ArchiveKiosk />
    </group>
  );
}
