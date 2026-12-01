import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

interface AvatarProps {
  color: string;
  avatar: number;
  name: string;
  moving: boolean;
  isLocal?: boolean;
  phase?: number;
}

const SKIN = ['#f3c9a8', '#d9a06f', '#8d5b3f', '#f0d5c0', '#b87a55', '#e6b98e'];
const HAIR = ['#2b211b', '#171717', '#6b4428', '#b07b4f', '#3b2f2a', '#1f2a2e'];

/**
 * Avatar de bloque, con proporciones humanas sencillas.
 * La mochila y la placa del pecho ayudan a leer la orientación del personaje
 * cuando se ve de espaldas, que es lo habitual en la cámara de juego.
 */
export function Avatar({ color, avatar, name, moving, isLocal = false, phase = 0 }: AvatarProps) {
  const root = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const variant = ((avatar % 6) + 6) % 6;
  const skin = SKIN[variant];
  const hair = HAIR[variant];

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime + phase;
    const speed = moving ? 9.5 : 2.2;
    const amount = moving ? 0.62 : 0.05;
    const swing = Math.sin(time * speed) * amount;
    if (root.current) {
      root.current.position.y = Math.abs(Math.sin(time * speed)) * (moving ? 0.06 : 0.012);
    }
    const ease = Math.min(1, delta * 12);
    if (leftArm.current) leftArm.current.rotation.x += (swing - leftArm.current.rotation.x) * ease;
    if (rightArm.current) rightArm.current.rotation.x += (-swing - rightArm.current.rotation.x) * ease;
    if (leftLeg.current) leftLeg.current.rotation.x += (-swing - leftLeg.current.rotation.x) * ease;
    if (rightLeg.current) rightLeg.current.rotation.x += (swing - rightLeg.current.rotation.x) * ease;
  });

  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.5, 22]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      {isLocal && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.026, 0]}>
          <ringGeometry args={[0.58, 0.7, 28]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} />
        </mesh>
      )}

      {/* Piernas y botas */}
      <group ref={leftLeg} position={[-0.17, 0.8, 0]}>
        <mesh position={[0, -0.31, 0]}>
          <capsuleGeometry args={[0.09, 0.46, 3, 6]} />
          <meshStandardMaterial color="#26312f" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.61, 0.055]}>
          <boxGeometry args={[0.19, 0.13, 0.34]} />
          <meshStandardMaterial color="#101917" roughness={0.8} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.17, 0.8, 0]}>
        <mesh position={[0, -0.31, 0]}>
          <capsuleGeometry args={[0.09, 0.46, 3, 6]} />
          <meshStandardMaterial color="#26312f" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.61, 0.055]}>
          <boxGeometry args={[0.19, 0.13, 0.34]} />
          <meshStandardMaterial color="#101917" roughness={0.8} />
        </mesh>
      </group>

      {/* Torso, mochila y placa */}
      <group position={[0, 1.22, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.29, 0.32, 4, 10]} />
          <meshStandardMaterial color={color} roughness={0.62} metalness={0.06} flatShading />
        </mesh>
        <mesh position={[0, -0.06, 0.255]}>
          <boxGeometry args={[0.36, 0.42, 0.05]} />
          <meshStandardMaterial color="#16221f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.12, 0.29]}>
          <boxGeometry args={[0.16, 0.12, 0.02]} />
          <meshStandardMaterial color="#d9fff2" emissive="#8affe1" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, -0.18, 0.29]}>
          <boxGeometry args={[0.22, 0.03, 0.015]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
        </mesh>

        <mesh position={[0, 0.03, -0.28]} castShadow>
          <boxGeometry args={[0.44, 0.52, 0.22]} />
          <meshStandardMaterial color="#1b2c28" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 0.14, -0.4]}>
          <boxGeometry args={[0.34, 0.09, 0.03]} />
          <meshStandardMaterial color="#6ef2c4" emissive="#6ef2c4" emissiveIntensity={0.5} />
        </mesh>
        {[-0.16, 0.16].map((x) => (
          <mesh key={x} position={[x, 0.17, 0.22]}>
            <boxGeometry args={[0.06, 0.3, 0.03]} />
            <meshStandardMaterial color="#24332f" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Cuello y cabeza */}
      <mesh position={[0, 1.69, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.1, 8]} />
        <meshStandardMaterial color={skin} roughness={0.8} />
      </mesh>
      <group position={[0, 1.82, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.245, 14, 12]} />
          <meshStandardMaterial color={skin} roughness={0.75} flatShading />
        </mesh>
        <mesh position={[0.085, 0.03, 0.215]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshStandardMaterial color="#141d1b" />
        </mesh>
        <mesh position={[-0.085, 0.03, 0.215]}>
          <sphereGeometry args={[0.028, 8, 8]} />
          <meshStandardMaterial color="#141d1b" />
        </mesh>
        <mesh position={[0, -0.045, 0.235]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshStandardMaterial color={skin} roughness={0.8} />
        </mesh>
        <mesh position={[0.02, -0.115, 0.21]} rotation-z={-0.15}>
          <boxGeometry args={[0.09, 0.018, 0.02]} />
          <meshStandardMaterial color="#7c4a3c" />
        </mesh>

        {variant === 0 && (
          <group position={[0, 0.16, 0]}>
            <mesh rotation-x={0.04}>
              <cylinderGeometry args={[0.245, 0.26, 0.12, 12]} />
              <meshStandardMaterial color="#f4b942" roughness={0.7} flatShading />
            </mesh>
            <mesh position={[0, -0.02, 0.16]}>
              <boxGeometry args={[0.3, 0.035, 0.22]} />
              <meshStandardMaterial color="#f4b942" roughness={0.7} />
            </mesh>
          </group>
        )}
        {variant === 1 && (
          <group position={[0, 0.13, 0]}>
            <mesh>
              <sphereGeometry args={[0.255, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#2dd4bf" roughness={0.65} flatShading />
            </mesh>
            <mesh position={[0, -0.02, 0]}>
              <torusGeometry args={[0.24, 0.028, 6, 20]} />
              <meshStandardMaterial color="#148a7b" roughness={0.7} />
            </mesh>
          </group>
        )}
        {variant === 2 && (
          <>
            <mesh position={[0, 0.09, -0.03]}>
              <sphereGeometry args={[0.262, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
              <meshStandardMaterial color={hair} roughness={0.85} flatShading />
            </mesh>
            <mesh position={[-0.18, -0.1, -0.07]}>
              <capsuleGeometry args={[0.075, 0.18, 3, 6]} />
              <meshStandardMaterial color={hair} roughness={0.85} />
            </mesh>
            <mesh position={[0.18, -0.1, -0.07]}>
              <capsuleGeometry args={[0.075, 0.18, 3, 6]} />
              <meshStandardMaterial color={hair} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.06, -0.16]}>
              <sphereGeometry args={[0.13, 8, 8]} />
              <meshStandardMaterial color={hair} roughness={0.85} />
            </mesh>
          </>
        )}
        {variant === 3 && (
          <>
            <mesh position={[0, 0.08, -0.01]}>
              <sphereGeometry args={[0.252, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.1]} />
              <meshStandardMaterial color={hair} roughness={0.85} flatShading />
            </mesh>
            <group position={[0, 0.03, 0.2]}>
              <mesh position={[-0.09, 0, 0]}>
                <boxGeometry args={[0.14, 0.09, 0.025]} />
                <meshStandardMaterial color="#0f172a" transparent opacity={0.72} />
              </mesh>
              <mesh position={[0.09, 0, 0]}>
                <boxGeometry args={[0.14, 0.09, 0.025]} />
                <meshStandardMaterial color="#0f172a" transparent opacity={0.72} />
              </mesh>
              <mesh position={[0, 0, 0.012]}>
                <boxGeometry args={[0.04, 0.02, 0.012]} />
                <meshStandardMaterial color="#4a5a55" />
              </mesh>
            </group>
          </>
        )}
        {variant === 4 && (
          <group position={[0, 0.14, -0.04]}>
            <mesh position={[0, 0.02, 0]}>
              <sphereGeometry args={[0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#c4b5fd" roughness={0.7} flatShading />
            </mesh>
            <mesh position={[0, -0.12, -0.2]}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshStandardMaterial color="#c4b5fd" roughness={0.7} />
            </mesh>
          </group>
        )}
        {variant === 5 && (
          <group position={[0, 0.07, 0]}>
            <mesh>
              <sphereGeometry args={[0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.35} roughness={0.4} flatShading />
            </mesh>
            <mesh position={[0, 0, 0.23]}>
              <boxGeometry args={[0.22, 0.045, 0.08]} />
              <meshStandardMaterial color="#e8a90e" metalness={0.4} roughness={0.4} />
            </mesh>
          </group>
        )}
      </group>

      {/* Brazos */}
      <group ref={leftArm} position={[-0.38, 1.47, 0]} rotation-z={0.14}>
        <mesh position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.075, 0.36, 3, 6]} />
          <meshStandardMaterial color={color} roughness={0.65} flatShading />
        </mesh>
        <mesh position={[0, -0.49, 0]}>
          <sphereGeometry args={[0.085, 8, 6]} />
          <meshStandardMaterial color={skin} roughness={0.8} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.38, 1.47, 0]} rotation-z={-0.14}>
        <mesh position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.075, 0.36, 3, 6]} />
          <meshStandardMaterial color={color} roughness={0.65} flatShading />
        </mesh>
        <mesh position={[0, -0.49, 0]}>
          <sphereGeometry args={[0.085, 8, 6]} />
          <meshStandardMaterial color={skin} roughness={0.8} />
        </mesh>
      </group>

      <Html
        center
        position={[0, 2.25, 0]}
        distanceFactor={5}
        zIndexRange={[6, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className={`avatar-tag ${isLocal ? 'avatar-tag-local' : ''}`}>
          <span className="avatar-dot" style={{ background: color }} />
          {name}
          {isLocal && <em>tú</em>}
        </div>
      </Html>
    </group>
  );
}
