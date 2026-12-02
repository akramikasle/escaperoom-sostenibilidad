import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace, type Group } from 'three';
import type { MapProp, MapPropKind, MapZone } from './maps';

/* ------------------------------------------------------------------ */
/* Etiquetas de zona pintadas sobre el suelo                           */
/* ------------------------------------------------------------------ */

function labelTexture(text: string, color: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 220;
  const context = canvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '900 116px "Arial Black", Impact, sans-serif';
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2 + 4);
    context.shadowBlur = 0;
    context.lineWidth = 2;
    context.strokeStyle = 'rgba(4, 14, 11, 0.75)';
    context.strokeText(text.toUpperCase(), canvas.width / 2, canvas.height / 2 + 4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function FloorZoneLabel({ zone, index }: { zone: MapZone; index: number }) {
  const text = zone.label ?? '';
  const color = zone.labelColor ?? zone.trim ?? '#eafff7';
  const texture = useMemo(() => labelTexture(text, color), [text, color]);

  useEffect(() => () => texture.dispose(), [texture]);

  if (!text) return null;
  const width = Math.max(2.6, Math.min(zone.w * 0.82, text.length * 0.5));
  const height = width * (220 / 1024);

  return (
    <mesh rotation-x={-Math.PI / 2} position={[zone.x, 0.052 + index * 0.0007, zone.z]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Piezas reutilizables                                                */
/* ------------------------------------------------------------------ */

function Crate({
  position,
  size = 0.9,
  color,
  rotation = 0,
}: {
  position: [number, number, number];
  size?: number;
  color: string;
  rotation?: number;
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial color={color} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[0, 0, size / 2 + 0.006]}>
        <boxGeometry args={[size * 0.78, size * 0.1, 0.018]} />
        <meshStandardMaterial color="#1a211d" roughness={0.9} />
      </mesh>
      <mesh position={[0, size * 0.27, size / 2 + 0.006]}>
        <boxGeometry args={[size * 0.78, size * 0.07, 0.02]} />
        <meshStandardMaterial color="#1a211d" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Leg({ position, color = '#2c3430' }: { position: [number, number, number]; color?: string }) {
  return (
    <mesh position={position}>
      <boxGeometry args={[0.07, 0.55, 0.07]} />
      <meshStandardMaterial color={color} metalness={0.3} roughness={0.6} />
    </mesh>
  );
}

function Screen({ color, position, rotation = -0.45 }: { color: string; position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation-x={rotation}>
      <mesh>
        <boxGeometry args={[0.9, 0.58, 0.07]} />
        <meshStandardMaterial color="#08110f" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.041]}>
        <planeGeometry args={[0.78, 0.47]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Props de cada planta                                                */
/* ------------------------------------------------------------------ */

function CrateStack({ color }: { color: string }) {
  return (
    <group>
      <Crate position={[0, 0.46, 0]} color={color} />
      <Crate position={[0.08, 1.36, -0.03]} size={0.82} color={color} rotation={0.18} />
      <Crate position={[0.78, 0.4, 0.48]} size={0.7} color={color} rotation={-0.28} />
      <Crate position={[-0.62, 0.34, -0.42]} size={0.62} color={color} rotation={0.36} />
    </group>
  );
}

function Barrel({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.42, 0.95, 14]} />
        <meshStandardMaterial color={color} metalness={0.25} roughness={0.7} />
      </mesh>
      {[0.2, 0.48, 0.76].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.395, 0.025, 6, 18]} />
          <meshStandardMaterial color="#1c2521" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function Shelf({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[-0.62, 1.0, 0]}>
        <boxGeometry args={[0.1, 2.0, 0.62]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position={[0.62, 1.0, 0]}>
        <boxGeometry args={[0.1, 2.0, 0.62]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      {[0.28, 0.82, 1.36, 1.86].map((y, index) => (
        <group key={y}>
          <mesh position={[0, y, 0]}>
            <boxGeometry args={[1.32, 0.07, 0.62]} />
            <meshStandardMaterial color={color} roughness={0.8} />
          </mesh>
          <mesh position={[-0.34 + index * 0.16, y + 0.18, 0.04]}>
            <boxGeometry args={[0.28, 0.28, 0.3]} />
            <meshStandardMaterial color={index % 2 ? '#9a7a52' : '#5d756b'} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Desk({ color, accent }: { color: string; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.78, 0]}>
        <boxGeometry args={[1.75, 0.11, 0.82]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <Leg position={[-0.75, 0.4, -0.31]} />
      <Leg position={[0.75, 0.4, -0.31]} />
      <Leg position={[-0.75, 0.4, 0.31]} />
      <Leg position={[0.75, 0.4, 0.31]} />
      <Screen color={accent} position={[0, 1.06, -0.16]} />
      <mesh position={[0, 0.86, 0.24]}>
        <boxGeometry args={[0.42, 0.05, 0.16]} />
        <meshStandardMaterial color="#28322e" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Chair({ color = '#2c3430' }: { color?: string }) {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.5, 0.08, 0.5]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.82, 0.22]}>
        <boxGeometry args={[0.48, 0.58, 0.07]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      {[
        [-0.19, 0.24, -0.19],
        [0.19, 0.24, -0.19],
        [-0.19, 0.24, 0.19],
        [0.19, 0.24, 0.19],
      ].map(([x, y, z], index) => (
        <mesh key={index} position={[x, y, z]}>
          <boxGeometry args={[0.055, 0.48, 0.055]} />
          <meshStandardMaterial color="#1e2623" metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Table({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.86, 0.86, 0.1, 24]} />
        <meshStandardMaterial color={color} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.1, 0.14, 0.72, 8]} />
        <meshStandardMaterial color="#2e3531" metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.38, 0.46, 0.1, 10]} />
        <meshStandardMaterial color="#242b28" metalness={0.4} />
      </mesh>
    </group>
  );
}

function Sofa({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.34, 0]}>
        <boxGeometry args={[1.8, 0.5, 0.78]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.72, 0.29]}>
        <boxGeometry args={[1.8, 0.66, 0.22]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 0.56, 0]}>
          <boxGeometry args={[0.2, 0.5, 0.74]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[-0.42, 0.64, -0.08]}>
        <boxGeometry args={[0.62, 0.18, 0.52]} />
        <meshStandardMaterial color="#d7b08a" roughness={0.95} />
      </mesh>
    </group>
  );
}

function Plant() {
  return (
    <group>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.28, 0.36, 0.55, 10]} />
        <meshStandardMaterial color="#6f4e36" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.78, 0]} scale={[1, 0.9, 1]}>
        <sphereGeometry args={[0.46, 8, 6]} />
        <meshStandardMaterial color="#2f7a5b" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0.28, 1.05, 0.1]}>
        <sphereGeometry args={[0.3, 7, 5]} />
        <meshStandardMaterial color="#3f946c" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[-0.3, 1.0, -0.08]}>
        <sphereGeometry args={[0.26, 7, 5]} />
        <meshStandardMaterial color="#28704f" roughness={0.95} flatShading />
      </mesh>
    </group>
  );
}

function Server({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.8, 2.0, 0.66]} />
        <meshStandardMaterial color="#1b2728" metalness={0.55} roughness={0.4} />
      </mesh>
      {[0.36, 0.68, 1.0, 1.32, 1.64].map((y, index) => (
        <group key={y}>
          <mesh position={[0, y, 0.335]}>
            <boxGeometry args={[0.66, 0.23, 0.02]} />
            <meshStandardMaterial color="#0b1112" metalness={0.3} />
          </mesh>
          {[0, 0.15, 0.3].map((x, lightIndex) => (
            <mesh key={lightIndex} position={[-0.2 + x, y + 0.05, 0.348]}>
              <boxGeometry args={[0.045, 0.035, 0.014]} />
              <meshStandardMaterial
                color={lightIndex === (index % 3) ? accent : '#4b5b58'}
                emissive={lightIndex === (index % 3) ? accent : '#000000'}
                emissiveIntensity={lightIndex === (index % 3) ? 1.3 : 0}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function ConsoleProp({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[0.72, 0.95, 0.5]} />
        <meshStandardMaterial color="#263330" metalness={0.4} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.1, -0.04]} rotation-x={-0.5}>
        <boxGeometry args={[0.82, 0.56, 0.08]} />
        <meshStandardMaterial color="#0a1211" metalness={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.168, 0.035]} rotation-x={-0.5}>
        <planeGeometry args={[0.68, 0.42]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.8} transparent opacity={0.86} />
      </mesh>
      <mesh position={[0, 0.6, 0.265]}>
        <boxGeometry args={[0.42, 0.06, 0.04]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1} />
      </mesh>
    </group>
  );
}

function Tank({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.66, 1.7, 16]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.78, 0]}>
        <sphereGeometry args={[0.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.55} />
      </mesh>
      {[0.35, 0.9, 1.45].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.63, 0.035, 6, 20]} />
          <meshStandardMaterial color="#1f2b27" metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0.36, 0.3, 0.36]}>
        <cylinderGeometry args={[0.07, 0.07, 0.6, 8]} />
        <meshStandardMaterial color="#3f514a" metalness={0.6} />
      </mesh>
    </group>
  );
}

function Pipe({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.17, 0.17, 2.4, 12]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.45} />
      </mesh>
      {[-0.85, 0.85].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} rotation-z={Math.PI / 2}>
          <torusGeometry args={[0.19, 0.03, 6, 14]} />
          <meshStandardMaterial color="#26332e" metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Bed() {
  return (
    <group>
      <mesh position={[0, 0.32, 0]}>
        <boxGeometry args={[1.0, 0.22, 1.95]} />
        <meshStandardMaterial color="#3e4a47" metalness={0.35} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.47, 0.05]}>
        <boxGeometry args={[0.92, 0.16, 1.72]} />
        <meshStandardMaterial color="#dfe9e3" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.59, -0.66]}>
        <boxGeometry args={[0.58, 0.12, 0.36]} />
        <meshStandardMaterial color="#b9d8cd" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.42, 0.1]}>
        <boxGeometry args={[0.94, 0.08, 0.72]} />
        <meshStandardMaterial color="#65c6b1" roughness={0.85} />
      </mesh>
    </group>
  );
}

function Specimen({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.3, 0.34, 0.42, 10]} />
        <meshStandardMaterial color="#26363d" metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.86, 14, 1, true]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.4}
          transparent
          opacity={0.3}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.64, 0]}>
        <sphereGeometry args={[0.18, 10, 8]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0, 1.27, 0]}>
        <cylinderGeometry args={[0.29, 0.29, 0.08, 14]} />
        <meshStandardMaterial color="#1d2a31" metalness={0.5} />
      </mesh>
    </group>
  );
}

function Solar({ accent }: { accent: string }) {
  return (
    <group>
      {[0, 0.62, 1.24].map((x) => (
        <group key={x} position={[x, 0.72, 0]} rotation-x={-0.3}>
          <mesh>
            <boxGeometry args={[0.58, 0.05, 1.5]} />
            <meshStandardMaterial color="#173049" metalness={0.55} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.032, 0]}>
            <planeGeometry args={[0.5, 1.38]} />
            <meshStandardMaterial
              color="#24547a"
              emissive={accent}
              emissiveIntensity={0.22}
              metalness={0.4}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0.62, 0.34, 0]}>
        <boxGeometry args={[1.55, 0.08, 0.08]} />
        <meshStandardMaterial color="#3b4744" metalness={0.6} />
      </mesh>
      {[-0.55, 0.0, 0.55].map((x) => (
        <mesh key={x} position={[0.62 + x, 0.18, 0.45]}>
          <boxGeometry args={[0.06, 0.36, 0.06]} />
          <meshStandardMaterial color="#3b4744" metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Antenna({ accent }: { accent: string }) {
  const light = useRef<Group>(null);
  useFrame((state) => {
    if (light.current) {
      light.current.scale.setScalar(0.85 + Math.sin(state.clock.elapsedTime * 3) * 0.18);
    }
  });

  return (
    <group>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.08, 0.16, 3.2, 8]} />
        <meshStandardMaterial color="#425451" metalness={0.65} roughness={0.35} />
      </mesh>
      {[1.1, 1.8, 2.5].map((y, index) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, index * 0.8, index % 2 ? 0.5 : -0.5]}>
          <boxGeometry args={[1.0 - index * 0.16, 0.05, 0.06]} />
          <meshStandardMaterial color="#526863" metalness={0.6} />
        </mesh>
      ))}
      <group ref={light} position={[0, 3.28, 0]}>
        <mesh>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.7} />
        </mesh>
      </group>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.55, 0.65, 0.28, 10]} />
        <meshStandardMaterial color="#303b38" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Locker({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[0.82, 2.1, 0.58]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.6} />
      </mesh>
      {[-0.19, 0.19].map((x) => (
        <mesh key={x} position={[x, 1.05, 0.296]}>
          <boxGeometry args={[0.3, 1.92, 0.012]} />
          <meshStandardMaterial color="#1b2522" metalness={0.3} />
        </mesh>
      ))}
      {[-0.19, 0.19].map((x) => (
        <mesh key={`handle-${x}`} position={[x + 0.08, 1.1, 0.32]}>
          <boxGeometry args={[0.035, 0.16, 0.035]} />
          <meshStandardMaterial color="#aab8b3" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function Machine({ color, accent }: { color: string; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[1.9, 1.64, 1.05]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.0, 0.535]}>
        <boxGeometry args={[1.42, 0.8, 0.03]} />
        <meshStandardMaterial color="#131c1a" metalness={0.3} />
      </mesh>
      {[-0.48, -0.16, 0.16, 0.48].map((x) => (
        <mesh key={x} position={[x, 1.0, 0.558]}>
          <boxGeometry args={[0.2, 0.62, 0.012]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} transparent opacity={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 1.72, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.48, 8]} />
        <meshStandardMaterial color="#293733" metalness={0.6} />
      </mesh>
    </group>
  );
}

function Planter() {
  return (
    <group>
      <mesh position={[0, 0.24, 0]}>
        <boxGeometry args={[1.7, 0.42, 0.82]} />
        <meshStandardMaterial color="#4b3a2c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <boxGeometry args={[1.56, 0.06, 0.68]} />
        <meshStandardMaterial color="#2f2119" roughness={1} />
      </mesh>
      {[-0.55, -0.18, 0.18, 0.55].map((x, index) => (
        <group key={x} position={[x, 0.48, 0]}>
          <mesh position={[0, 0.22, 0]}>
            <coneGeometry args={[0.2, 0.48, 6]} />
            <meshStandardMaterial color={index % 2 ? '#3f946c' : '#65b96c'} roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0.08, 0.4, 0.08]}>
            <sphereGeometry args={[0.12, 6, 5]} />
            <meshStandardMaterial color="#8ed36e" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Bench({ color }: { color: string }) {
  return (
    <group>
      {[-0.17, 0, 0.17].map((z) => (
        <mesh key={z} position={[0, 0.5, z]}>
          <boxGeometry args={[1.8, 0.06, 0.15]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      ))}
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x, 0.25, 0]}>
          <boxGeometry args={[0.1, 0.5, 0.48]} />
          <meshStandardMaterial color="#2b322f" metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function Vending({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[1.0, 2.0, 0.72]} />
        <meshStandardMaterial color="#263a38" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0.06, 1.2, 0.37]}>
        <boxGeometry args={[0.72, 1.24, 0.02]} />
        <meshStandardMaterial color="#0a1514" metalness={0.2} />
      </mesh>
      {[0.72, 1.0, 1.28, 1.56].map((y, row) =>
        [-0.18, 0.06, 0.3].map((x, column) => (
          <mesh key={`${y}-${column}`} position={[x, y, 0.39]}>
            <boxGeometry args={[0.12, 0.18, 0.08]} />
            <meshStandardMaterial
              color={row % 2 === column % 2 ? accent : '#d5e5e0'}
              emissive={row % 2 === column % 2 ? accent : '#000000'}
              emissiveIntensity={row % 2 === column % 2 ? 0.5 : 0}
            />
          </mesh>
        )),
      )}
      <mesh position={[0.06, 0.42, 0.37]}>
        <boxGeometry args={[0.48, 0.18, 0.04]} />
        <meshStandardMaterial color="#0b1110" />
      </mesh>
    </group>
  );
}

function Toolbox() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[0.68, 0.36, 0.36]} />
        <meshStandardMaterial color="#a23b32" metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.44, 0]}>
        <boxGeometry args={[0.32, 0.06, 0.08]} />
        <meshStandardMaterial color="#d0dbd6" metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.2, 0.185]}>
        <boxGeometry args={[0.54, 0.05, 0.012]} />
        <meshStandardMaterial color="#65241f" />
      </mesh>
    </group>
  );
}

function Pallet() {
  return (
    <group>
      {[0, 0.28, 0.56].map((x) => (
        <mesh key={x} position={[x, 0.16, 0]}>
          <boxGeometry args={[0.22, 0.08, 1.5]} />
          <meshStandardMaterial color="#8a6b48" roughness={0.95} />
        </mesh>
      ))}
      {[-0.58, 0, 0.58].map((z) => (
        <mesh key={z} position={[0, 0.26, z]}>
          <boxGeometry args={[1.1, 0.06, 0.16]} />
          <meshStandardMaterial color="#9d7b52" roughness={0.95} />
        </mesh>
      ))}
      <Crate position={[0, 0.65, 0]} size={0.62} color="#6b5a45" rotation={0.2} />
    </group>
  );
}

function Vent() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.9, 0.08, 0.9]} />
        <meshStandardMaterial color="#34433e" metalness={0.5} roughness={0.6} />
      </mesh>
      {[-0.28, -0.09, 0.1, 0.29].map((z) => (
        <mesh key={z} position={[0, 0.085, z]}>
          <boxGeometry args={[0.74, 0.02, 0.08]} />
          <meshStandardMaterial color="#101816" />
        </mesh>
      ))}
    </group>
  );
}

function Furnace({ color, accent }: { color: string; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.95, 0]}>
        <cylinderGeometry args={[0.86, 1.0, 1.9, 14]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.62, 0.78]} rotation-x={0.1}>
        <boxGeometry args={[0.92, 0.72, 0.18]} />
        <meshStandardMaterial color="#160f0b" />
      </mesh>
      <mesh position={[0, 0.62, 0.88]} rotation-x={0.1}>
        <planeGeometry args={[0.76, 0.56]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.3} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 2.28, 0]}>
        <cylinderGeometry args={[0.28, 0.38, 0.9, 10]} />
        <meshStandardMaterial color="#2d3330" metalness={0.6} />
      </mesh>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 1.0, 0]}>
          <torusGeometry args={[0.9, 0.035, 6, 20, Math.PI]} />
          <meshStandardMaterial color="#2d3330" metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Robot({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.34, 0.44, 0.22, 10]} />
        <meshStandardMaterial color="#283431" metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.84, 0]}>
        <boxGeometry args={[0.5, 0.86, 0.42]} />
        <meshStandardMaterial color="#3a4a45" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.42, 0]}>
        <boxGeometry args={[0.4, 0.28, 0.34]} />
        <meshStandardMaterial color="#2b3733" metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.44, 0.18]}>
        <boxGeometry args={[0.22, 0.07, 0.03]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.5} />
      </mesh>
      <group position={[0.32, 0.98, 0.05]} rotation-z={-0.45}>
        <mesh>
          <boxGeometry args={[0.12, 0.56, 0.12]} />
          <meshStandardMaterial color="#44554f" metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.34, 0]}>
          <boxGeometry args={[0.18, 0.16, 0.16]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.7} />
        </mesh>
      </group>
      <group position={[-0.32, 0.98, 0.05]} rotation-z={0.45}>
        <mesh>
          <boxGeometry args={[0.12, 0.56, 0.12]} />
          <meshStandardMaterial color="#44554f" metalness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function Hologram({ accent }: { accent: string }) {
  const spin = useRef<Group>(null);
  const float = useRef<Group>(null);
  useFrame((state, delta) => {
    if (spin.current) spin.current.rotation.y += delta * 0.45;
    if (float.current) float.current.position.y = 1.65 + Math.sin(state.clock.elapsedTime * 1.3) * 0.08;
  });

  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[1.35, 1.55, 0.4, 10]} />
        <meshStandardMaterial color="#241c2a" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.05, 1.34, 36]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} transparent opacity={0.8} />
      </mesh>
      <group ref={float} position={[0, 1.65, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} transparent opacity={0.85} flatShading />
        </mesh>
        <group ref={spin}>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[1.05, 0.025, 6, 34]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} transparent opacity={0.8} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} rotation-z={0.7}>
            <torusGeometry args={[0.78, 0.02, 6, 28]} />
            <meshStandardMaterial color="#eafff8" emissive="#eafff8" emissiveIntensity={1.1} transparent opacity={0.7} />
          </mesh>
        </group>
      </group>
      <pointLight position={[0, 1.9, 0]} color={accent} intensity={10} distance={7} />
    </group>
  );
}

function Helipad({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.035, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[2.1, 40]} />
        <meshStandardMaterial color="#232b2b" roughness={0.9} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.055, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.6, 1.78, 42]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.8} transparent opacity={0.8} />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <mesh key={x} position={[x, 0.058, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.22, 1.3]} />
          <meshStandardMaterial color="#dffbf0" emissive="#b9ffe9" emissiveIntensity={0.35} transparent opacity={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.058, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.62, 0.22]} />
        <meshStandardMaterial color="#dffbf0" emissive="#b9ffe9" emissiveIntensity={0.35} transparent opacity={0.85} />
      </mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={index} position={[Math.cos(angle) * 2.05, 0.1, Math.sin(angle) * 2.05]}>
            <sphereGeometry args={[0.07, 6, 5]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} />
          </mesh>
        );
      })}
    </group>
  );
}

function PropBody({ kind, color, accent }: { kind: MapPropKind; color: string; accent: string }) {
  switch (kind) {
    case 'crate':
      return <Crate position={[0, 0.45, 0]} color={color} />;
    case 'crate-stack':
      return <CrateStack color={color} />;
    case 'barrel':
      return <Barrel color={color} />;
    case 'shelf':
      return <Shelf color={color} />;
    case 'desk':
      return <Desk color={color} accent={accent} />;
    case 'chair':
      return <Chair color={color} />;
    case 'table':
      return <Table color={color} />;
    case 'sofa':
      return <Sofa color={color} />;
    case 'plant':
      return <Plant />;
    case 'server':
      return <Server accent={accent} />;
    case 'console':
      return <ConsoleProp accent={accent} />;
    case 'tank':
      return <Tank color={color} />;
    case 'pipe':
      return <Pipe color={color} />;
    case 'bed':
      return <Bed />;
    case 'specimen':
      return <Specimen accent={accent} />;
    case 'solar':
      return <Solar accent={accent} />;
    case 'antenna':
      return <Antenna accent={accent} />;
    case 'locker':
      return <Locker color={color} />;
    case 'machine':
      return <Machine color={color} accent={accent} />;
    case 'planter':
      return <Planter />;
    case 'bench':
      return <Bench color={color} />;
    case 'vending':
      return <Vending accent={accent} />;
    case 'toolbox':
      return <Toolbox />;
    case 'pallet':
      return <Pallet />;
    case 'vent':
      return <Vent />;
    case 'furnace':
      return <Furnace color={color} accent={accent} />;
    case 'robot':
      return <Robot accent={accent} />;
    case 'hologram':
      return <Hologram accent={accent} />;
    case 'helipad':
      return <Helipad accent={accent} />;
    default:
      return null;
  }
}

export function MapPropMesh({ prop }: { prop: MapProp }) {
  return (
    <group
      position={[prop.x, 0, prop.z]}
      rotation-y={prop.rot ?? 0}
      scale={prop.scale ?? 1}
    >
      <PropBody
        kind={prop.kind}
        color={prop.color ?? '#6b5a45'}
        accent={prop.accent ?? '#6ef2c4'}
      />
    </group>
  );
}
