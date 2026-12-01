import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { Scene } from './Scene';

export function GameCanvas() {
  return (
    <Canvas
      className="game-canvas"
      dpr={[1, 1.6]}
      camera={{ fov: 55, near: 0.1, far: 120, position: [0, 4.4, 14.6] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.28;
      }}
    >
      <Scene />
    </Canvas>
  );
}
