import { useMemo } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';

export function InteractPrompt() {
  const nearby = useUI((state) => state.nearby);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const stationOpen = useRoom((state) => state.stationOpen);
  const elevatorOpen = useUI((state) => state.elevatorOpen);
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

  if (!nearby || !game || !room || stationOpen || elevatorOpen || dossierOpen || helpOpen) return null;

  const label =
    nearby.kind === 'station'
      ? station?.title ?? 'Terminal'
      : nearby.kind === 'elevator'
        ? 'Ascensor de la torre'
        : 'Archivo de la Torre';
  const hint =
    nearby.kind === 'station'
      ? room.phase === 'playing'
        ? 'Conectar con el terminal'
        : 'Leer el reto mientras esperáis'
      : nearby.kind === 'elevator'
        ? 'Elegir planta'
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
