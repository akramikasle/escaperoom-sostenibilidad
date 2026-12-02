import { useMemo } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';

export function InteractPrompt() {
  const nearby = useUI((state) => state.nearby);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const you = useRoom((state) => state.you);
  const stationOpen = useRoom((state) => state.stationOpen);
  const elevatorOpen = useUI((state) => state.elevatorOpen);
  const stairsOpen = useUI((state) => state.stairsOpen);
  const dossierOpen = useUI((state) => state.dossierOpen);
  const helpOpen = useUI((state) => state.helpOpen);
  const pointerLocked = useUI((state) => state.pointerLocked);
  const interacted = useUI((state) => state.interacted);

  const station = useMemo(() => {
    if (!nearby || nearby.kind !== 'station' || !game) return null;
    return game.floors
      .flatMap((floor) => floor.stations)
      .find((candidate) => candidate.id === nearby.id);
  }, [nearby, game]);

  if (!nearby || !game || !room || stationOpen || elevatorOpen || stairsOpen || dossierOpen || helpOpen)
    return null;

  const playerFloor = you?.floor ?? 0;
  const canGoUp = room.maxUnlocked > playerFloor;
  const canGoDown = playerFloor > 0;

  const label =
    nearby.kind === 'station'
      ? station?.title ?? 'Terminal'
      : nearby.kind === 'elevator'
        ? 'Ascensor de la torre'
        : nearby.kind === 'stairs'
          ? 'Escaleras de la torre'
          : 'Archivo de la Torre';
  const hint =
    nearby.kind === 'station'
      ? room.phase === 'playing'
        ? 'Conectar con el terminal'
        : 'Leer el reto mientras esperáis'
      : nearby.kind === 'elevator'
        ? 'Elegir cualquier planta desbloqueada'
        : nearby.kind === 'stairs'
          ? room.phase === 'playing'
            ? canGoUp
              ? 'Subir a la planta siguiente o bajar'
              : canGoDown
                ? 'Bajar a la planta anterior'
                : 'Sin plantas disponibles'
            : 'Se activan al empezar la partida'
          : 'Leer explicaciones y pistas';

  return (
    <div className={`interact-prompt ${pointerLocked ? 'is-locked' : ''} ${interacted ? '' : 'is-early'}`}>
      <kbd>E</kbd>
      <div>
        <strong>{label}</strong>
        <span>{hint}</span>
      </div>
      <span className="interact-arrow" aria-hidden="true">↵</span>
    </div>
  );
}
