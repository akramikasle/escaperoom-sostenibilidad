import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  Points,
  SRGBColorSpace,
  type MeshStandardMaterial,
} from 'three';

function BillboardTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 344;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 1024, 344);
    gradient.addColorStop(0, '#13251f');
    gradient.addColorStop(0.55, '#0b1714');
    gradient.addColorStop(1, '#1d3a2d');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1024, 344);

    context.strokeStyle = '#6ef2c4';
    context.lineWidth = 6;
    context.strokeRect(14, 14, 996, 316);

    context.fillStyle = '#f472b6';
    context.font = '700 32px "Arial Black", Impact, sans-serif';
    context.letterSpacing = '10px';
    context.fillText('PUBLICIDAD ENGAÑOSA', 56, 84);

    context.fillStyle = '#f6fff9';
    context.font = '900 104px "Arial Black", Impact, sans-serif';
    context.letterSpacing = '-2px';
    context.fillText('EL GRAN LAVADO', 52, 196);
    context.fillStyle = '#f9a8d4';
    context.fillText('VERDE', 52, 292);

    context.fillStyle = '#a9c8bc';
    context.font = 'italic 28px Georgia, serif';
    context.fillText('todo es sostenible*', 630, 288);
    context.fillStyle = '#6f9387';
    context.font = '20px Georgia, serif';
    context.fillText('*según nuestra campaña', 648, 316);

    context.fillStyle = '#6ef2c4';
    context.fillRect(700, 72, 12, 130);
    context.fillRect(724, 104, 6, 98);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function Dust({ color, count = 80, height = 5 }: { color: string; count?: number; height?: number }) {
  const points = useRef<Points>(null);
  const positions = useMemo(() => {
    const array = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      array[i * 3] = (Math.random() - 0.5) * 28;
      array[i * 3 + 1] = Math.random() * height;
      array[i * 3 + 2] = (Math.random() - 0.5) * 17;
    }
    return array;
  }, [count, height]);

  useFrame((state) => {
    if (points.current) {
      points.current.rotation.y = state.clock.elapsedTime * 0.015;
      points.current.position.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.12;
    }
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.055}
        sizeAttenuation
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}

function Crate({
  position,
  scale = 1,
  rotation = 0,
  color,
}: {
  position: [number, number, number];
  scale?: number;
  rotation?: number;
  color: string;
}) {
  return (
    <mesh position={position} rotation-y={rotation} scale={scale} castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} roughness={0.85} flatShading />
    </mesh>
  );
}

function Conveyor({ accent }: { accent: string }) {
  const dashes = useRef<Group>(null);
  const wheels = useRef<Group>(null);
  useFrame((_, delta) => {
    if (dashes.current) {
      dashes.current.position.x = (dashes.current.position.x + delta * 1.2) % 1.4;
    }
    if (wheels.current) wheels.current.rotation.y += delta * 0.8;
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[7.6, 0.34, 2.3]} />
        <meshStandardMaterial color="#26312e" metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[7.2, 0.12, 2.0]} />
        <meshStandardMaterial color="#101816" roughness={0.9} />
      </mesh>
      <group ref={dashes} position={[0, 0.9, 0]}>
        {Array.from({ length: 12 }).map((_, index) => (
          <mesh key={index} position={[-3.3 + index * 0.62, 0, 0]}>
            <boxGeometry args={[0.32, 0.03, 1.9]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.8} />
          </mesh>
        ))}
      </group>
      <group ref={wheels}>
        {[-3.5, 3.5].map((x) => (
          <mesh key={x} position={[x, 0.7, 0]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.38, 0.38, 2.5, 10]} />
            <meshStandardMaterial color="#3b4744" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
      </group>
      {[-2.8, -1.4, 0, 1.4, 2.8].map((x) => (
        <mesh key={x} position={[x, 0.38, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.44, 6]} />
          <meshStandardMaterial color="#4a5450" metalness={0.5} />
        </mesh>
      ))}
      <Crate position={[-1.7, 1.28, 0.2]} scale={0.7} rotation={0.3} color="#a8774b" />
      <Crate position={[0.4, 1.33, -0.25]} scale={0.62} rotation={-0.2} color="#8f6c4c" />
      <Crate position={[2.0, 1.26, 0.3]} scale={0.58} rotation={0.4} color="#6f7d64" />
    </group>
  );
}

export function DumpDecor({ accent }: { accent: string }) {
  return (
    <group position={[0, 0, -0.6]}>
      <Conveyor accent={accent} />
      <Crate position={[-5.3, 0.45, 2.2]} scale={0.9} rotation={0.4} color="#6b5a45" />
      <Crate position={[5.4, 0.36, 1.8]} scale={0.72} rotation={-0.3} color="#4e5d51" />
      <Crate position={[5.9, 0.28, -2.5]} scale={0.56} rotation={0.7} color="#7b6547" />
      <mesh position={[-5.6, 0.5, -2.7]} rotation-z={0.4}>
        <cylinderGeometry args={[0.42, 0.3, 1.0, 7]} />
        <meshStandardMaterial color="#3c5b49" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[-4.9, 0.26, -2.2]} rotation-z={-0.5}>
        <coneGeometry args={[0.42, 0.8, 6]} />
        <meshStandardMaterial color="#8a4a3a" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.2, 0]} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[3.1, 0.035, 6, 42]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.6} transparent opacity={0.6} />
      </mesh>
      <Dust color={accent} count={60} />
    </group>
  );
}

export function FactoryDecor({ accent }: { accent: string }) {
  const ring = useRef<Group>(null);
  const core = useRef<Mesh>(null);
  const piston = useRef<Group>(null);
  useFrame((state, delta) => {
    if (ring.current) ring.current.rotation.y += delta * 0.22;
    if (piston.current) piston.current.position.y = 1.5 + Math.sin(state.clock.elapsedTime * 1.5) * 0.45;
    if (core.current) {
      const material = core.current.material as MeshStandardMaterial;
      material.emissiveIntensity = 0.8 + Math.sin(state.clock.elapsedTime * 2) * 0.3;
    }
  });

  return (
    <group position={[0, 0, -0.6]}>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[3.3, 3.6, 0.36, 8]} />
        <meshStandardMaterial color="#1c2925" metalness={0.35} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.45, 0.7, 2.4, 8]} />
        <meshStandardMaterial color="#33413c" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh ref={core} position={[0, 2.55, 0]}>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={1}
          transparent
          opacity={0.9}
          flatShading
        />
      </mesh>
      <group ref={ring} position={[0, 2.2, 0]}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[3.0, 0.16, 8, 40]} />
          <meshStandardMaterial color="#60736d" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} rotation-z={0.6}>
          <torusGeometry args={[2.55, 0.04, 6, 36]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} />
        </mesh>
        {Array.from({ length: 6 }).map((_, index) => {
          const angle = (index / 6) * Math.PI * 2;
          return (
            <group key={index} position={[Math.cos(angle) * 3, 0, Math.sin(angle) * 3]}>
              <mesh position={[0, -1.2, 0]}>
                <cylinderGeometry args={[0.36, 0.44, 1.1, 8]} />
                <meshStandardMaterial color={index % 2 ? accent : '#7a8d86'} metalness={0.4} roughness={0.5} />
              </mesh>
              <mesh position={[0, -0.55, 0]}>
                <torusGeometry args={[0.37, 0.04, 6, 16]} />
                <meshStandardMaterial color="#f0fff9" emissive="#b9ffe9" emissiveIntensity={0.8} />
              </mesh>
            </group>
          );
        })}
      </group>
      <group ref={piston} position={[2.1, 1.5, 1.5]}>
        <mesh>
          <boxGeometry args={[0.55, 1.4, 0.55]} />
          <meshStandardMaterial color="#40534c" metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 1.2, 6]} />
          <meshStandardMaterial color="#93a69e" metalness={0.7} />
        </mesh>
      </group>
      <mesh position={[-2.4, 1.1, 1.6]} rotation-z={0.3}>
        <boxGeometry args={[0.9, 2.2, 0.9]} />
        <meshStandardMaterial color="#2e3c37" metalness={0.4} roughness={0.7} />
      </mesh>
      <Dust color={accent} count={60} height={4.5} />
    </group>
  );
}

export function OfficeDecor({ accent }: { accent: string }) {
  const hologram = useRef<Group>(null);
  useFrame((state, delta) => {
    if (hologram.current) {
      hologram.current.rotation.y += delta * 0.2;
      hologram.current.position.y = 1.6 + Math.sin(state.clock.elapsedTime * 1.2) * 0.06;
    }
  });

  const desks: [number, number, number][] = [
    [-2.4, 0.75, -1.8],
    [2.4, 0.75, -1.8],
    [-2.4, 0.75, 1.1],
    [2.4, 0.75, 1.1],
  ];

  return (
    <group position={[0, 0, -0.5]}>
      {desks.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]} rotation-y={index < 2 ? 0.15 : -0.15}>
          <mesh>
            <boxGeometry args={[2.1, 0.12, 1.0]} />
            <meshStandardMaterial color="#6b553c" roughness={0.7} />
          </mesh>
          <mesh position={[-0.85, -0.36, 0]}>
            <boxGeometry args={[0.1, 0.7, 0.8]} />
            <meshStandardMaterial color="#3b3a34" metalness={0.4} />
          </mesh>
          <mesh position={[0.85, -0.36, 0]}>
            <boxGeometry args={[0.1, 0.7, 0.8]} />
            <meshStandardMaterial color="#3b3a34" metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.33, -0.12]} rotation-x={-0.08}>
            <boxGeometry args={[0.8, 0.48, 0.06]} />
            <meshStandardMaterial color="#0e1513" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.33, -0.08]} rotation-x={-0.08}>
            <planeGeometry args={[0.7, 0.38]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.55} side={DoubleSide} />
          </mesh>
          <mesh position={[0, -0.05, -0.34]}>
            <boxGeometry args={[0.35, 0.32, 0.35]} />
            <meshStandardMaterial color="#2b3531" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.25, 0.1]}>
        <cylinderGeometry args={[2.1, 2.2, 0.5, 20]} />
        <meshStandardMaterial color="#3c3429" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.51, 0.1]}>
        <circleGeometry args={[2.0, 30]} />
        <meshStandardMaterial color="#15221d" emissive={accent} emissiveIntensity={0.08} />
      </mesh>
      <group ref={hologram} position={[0, 1.6, 0.1]}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[1.25, 0.025, 6, 38]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} transparent opacity={0.85} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position={[0, 0.35, 0]}>
          <torusGeometry args={[0.75, 0.02, 6, 30]} />
          <meshStandardMaterial color="#f5fffa" emissive="#eafff5" emissiveIntensity={1.1} transparent opacity={0.8} />
        </mesh>
        {Array.from({ length: 8 }).map((_, index) => {
          const angle = (index / 8) * Math.PI * 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 1.25, 0.1, Math.sin(angle) * 1.25]}>
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.3} />
            </mesh>
          );
        })}
      </group>
      {[-6.2, 6.2].map((x) => (
        <group key={x} position={[x, 0.5, 3.4]}>
          <mesh>
            <cylinderGeometry args={[0.38, 0.3, 0.7, 8]} />
            <meshStandardMaterial color="#8f5f3e" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <sphereGeometry args={[0.62, 8, 6]} />
            <meshStandardMaterial color="#2f7a5b" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
      <Dust color="#ffe3a6" count={40} height={4} />
    </group>
  );
}

export function LabDecor({ accent }: { accent: string }) {
  const rotors = useRef<Group>(null);
  useFrame((state, delta) => {
    if (rotors.current) rotors.current.rotation.y += delta * 0.35;
    const pulse = 0.7 + Math.sin(state.clock.elapsedTime * 2.2) * 0.3;
    if (rotors.current) rotors.current.scale.setScalar(pulse * 0.02 + 0.98);
  });

  const labels = ['A', 'S', 'G'];
  const colors = ['#34d399', '#60a5fa', '#fbbf24'];

  return (
    <group position={[0, 0, -0.6]}>
      {labels.map((label, index) => {
        const angle = (index / 3) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(angle) * 2.3;
        const z = Math.sin(angle) * 2.3;
        return (
          <group key={label} position={[x, 0, z]}>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.9, 1.0, 0.36, 12]} />
              <meshStandardMaterial color="#202b33" metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.4, 0]}>
              <cylinderGeometry args={[0.62, 0.62, 2.1, 14, 1, true]} />
              <meshStandardMaterial
                color={colors[index]}
                emissive={colors[index]}
                emissiveIntensity={0.5}
                transparent
                opacity={0.22}
                side={DoubleSide}
              />
            </mesh>
            <mesh position={[0, 2.55, 0]}>
              <torusGeometry args={[0.64, 0.06, 8, 22]} />
              <meshStandardMaterial color={colors[index]} emissive={colors[index]} emissiveIntensity={1.3} />
            </mesh>
            <mesh position={[0, 0.62, 0]}>
              <sphereGeometry args={[0.2, 10, 8]} />
              <meshStandardMaterial color={colors[index]} emissive={colors[index]} emissiveIntensity={1} />
            </mesh>
            <Html center position={[0, 3.25, 0]} distanceFactor={13} zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
              <div className="scanner-label" style={{ borderColor: colors[index], color: colors[index] }}>
                {label}
              </div>
            </Html>
          </group>
        );
      })}
      <group ref={rotors} position={[0, 2.0, 0]}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[1.4, 0.025, 5, 30]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} transparent opacity={0.7} />
        </mesh>
        <mesh rotation-x={Math.PI / 3}>
          <torusGeometry args={[1.0, 0.02, 5, 26]} />
          <meshStandardMaterial color="#eafff8" emissive="#d8fff2" emissiveIntensity={1} transparent opacity={0.6} />
        </mesh>
      </group>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.5, 0.7, 0.2, 8]} />
        <meshStandardMaterial color="#2b3840" metalness={0.6} />
      </mesh>
      <Dust color={accent} count={70} height={5} />
    </group>
  );
}

export function ControlDecor({ accent }: { accent: string }) {
  const city = useRef<Group>(null);
  const beams = useRef<Group>(null);
  useFrame((state, delta) => {
    if (city.current) city.current.rotation.y += delta * 0.08;
    if (beams.current) {
      const material = beams.current.children[0] as Mesh;
      const target = material.material as MeshStandardMaterial;
      target.opacity = 0.35 + Math.sin(state.clock.elapsedTime * 1.5) * 0.12;
    }
  });

  const blocks = useMemo(() => {
    const items: { x: number; z: number; h: number; color: string }[] = [];
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let x = -3; x <= 3; x += 1) {
      for (let z = -3; z <= 3; z += 1) {
        if (Math.hypot(x, z) > 3.2) continue;
        if (random() < 0.28) continue;
        items.push({
          x: x * 0.7,
          z: z * 0.7,
          h: 0.15 + random() * 0.85,
          color: random() > 0.5 ? accent : '#566c78',
        });
      }
    }
    return items;
  }, [accent]);

  return (
    <group position={[0, 0, -0.5]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[3.2, 3.5, 0.6, 10]} />
        <meshStandardMaterial color="#1a222b" metalness={0.45} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.62, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[3.05, 40]} />
        <meshStandardMaterial color="#0c151d" emissive={accent} emissiveIntensity={0.15} />
      </mesh>
      <group ref={city} position={[0, 0.66, 0]}>
        {blocks.map((block, index) => (
          <mesh key={index} position={[block.x, block.h / 2, block.z]}>
            <boxGeometry args={[0.26, block.h, 0.26]} />
            <meshStandardMaterial
              color={block.color}
              emissive={block.color}
              emissiveIntensity={0.55}
              transparent
              opacity={0.8}
            />
          </mesh>
        ))}
      </group>
      <group ref={beams}>
        <mesh position={[0, 2.4, 0]}>
          <cylinderGeometry args={[1.9, 2.4, 3.4, 24, 1, true]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={0.45}
            transparent
            opacity={0.3}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
      <mesh position={[0, 4.3, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.1, 0.04, 6, 48]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.2} transparent opacity={0.7} />
      </mesh>
      {[-6.4, 6.4].map((x) => (
        <group key={x} position={[x, 1.6, 2.7]}>
          <mesh>
            <boxGeometry args={[1.5, 0.9, 0.08]} />
            <meshStandardMaterial color="#101a24" />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[1.35, 0.75]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} transparent opacity={0.7} />
          </mesh>
        </group>
      ))}
      <Dust color={accent} count={80} height={5} />
    </group>
  );
}

export function RoofDecor({ accent }: { accent: string }) {
  const billboard = useRef<Group>(null);
  const billboardTexture = useMemo(() => BillboardTexture(), []);
  useEffect(() => () => billboardTexture.dispose(), [billboardTexture]);
  useFrame((state) => {
    if (billboard.current) {
      billboard.current.position.y = 3.3 + Math.sin(state.clock.elapsedTime * 1.1) * 0.12;
    }
  });

  const skyline = useMemo(() => {
    const items: { x: number; z: number; w: number; h: number; d: number }[] = [];
    let seed = 12;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2;
      const radius = 24 + random() * 8;
      items.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        w: 1.8 + random() * 3,
        h: 3 + random() * 12,
        d: 1.8 + random() * 3,
      });
    }
    return items;
  }, []);

  return (
    <group>
      <mesh position={[0, 0.22, -3.6]}>
        <cylinderGeometry args={[1.35, 1.55, 0.44, 8]} />
        <meshStandardMaterial color="#241c2a" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.46, -3.6]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.1, 1.35, 36]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} transparent opacity={0.75} />
      </mesh>
      <group ref={billboard} position={[0, 3.3, -9.4]}>
        <mesh>
          <boxGeometry args={[7.4, 2.5, 0.16]} />
          <meshStandardMaterial color="#15201b" emissive="#1d3a2d" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.105]}>
          <planeGeometry args={[7.2, 2.42]} />
          <meshBasicMaterial map={billboardTexture} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.36, 0.12]}>
          <boxGeometry args={[7.0, 0.06, 0.04]} />
          <meshStandardMaterial color="#6ef2c4" emissive="#6ef2c4" emissiveIntensity={1.1} />
        </mesh>
        <mesh position={[0, -1.55, 0]}>
          <cylinderGeometry args={[2.8, 3.6, 0.9, 20, 1, true]} />
          <meshStandardMaterial
            color="#76ffb0"
            emissive="#76ffb0"
            emissiveIntensity={0.6}
            transparent
            opacity={0.09}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
      {skyline.map((building, index) => (
        <mesh key={index} position={[building.x, building.h / 2 - 1.6, building.z]}>
          <boxGeometry args={[building.w, building.h, building.d]} />
          <meshStandardMaterial color={index % 3 === 0 ? '#15232d' : '#0e1a22'} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[-9, 7.5, -18]}>
        <sphereGeometry args={[1.3, 20, 16]} />
        <meshBasicMaterial color="#d9fff1" />
      </mesh>
      <Dust color="#b9ffe9" count={110} height={12} />
    </group>
  );
}

export function FloorDecor({ floorId, accent }: { floorId: number; accent: string }) {
  switch (floorId) {
    case 0:
      return <DumpDecor accent={accent} />;
    case 1:
      return <FactoryDecor accent={accent} />;
    case 2:
      return <OfficeDecor accent={accent} />;
    case 3:
      return <LabDecor accent={accent} />;
    case 4:
      return <ControlDecor accent={accent} />;
    default:
      return <RoofDecor accent={accent} />;
  }
}
