import { useRoom } from '../store';
import { FLOOR_PLACEMENTS } from './layout';
import { LocalPlayer } from './LocalPlayer';
import { RemotePlayers } from './RemotePlayers';
import { FloorWorld } from './FloorWorld';

export function Scene() {
  const floor = useRoom((state) => state.you?.floor ?? 0);
  const placement = FLOOR_PLACEMENTS[floor] ?? FLOOR_PLACEMENTS[0];
  const roof = placement.map.roof;

  return (
    <>
      <color attach="background" args={[placement.sky]} />
      <fog attach="fog" args={[placement.sky, roof ? 28 : 24, roof ? 95 : 58]} />
      <FloorWorld key={floor} floorId={floor} />
      <LocalPlayer />
      <RemotePlayers />
    </>
  );
}
