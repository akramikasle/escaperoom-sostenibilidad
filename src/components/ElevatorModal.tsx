import { useEffect, useRef } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { paddedFloor } from '../lib/format';

export function ElevatorModal() {
  const open = useUI((state) => state.elevatorOpen);
  const setOpen = useUI((state) => state.setElevatorOpen);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const you = useRoom((state) => state.you);
  const changeFloor = useRoom((state) => state.changeFloor);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.setTimeout(() => panel.current?.focus(), 60);
    if (document.pointerLockElement) document.exitPointerLock();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open || !game || !room || !you) return null;

  const floors = [...game.floors].reverse();
  const playable = room.phase === 'playing';
  const allDone = game.floors.every((floor) => room.floors[floor.id]?.complete);

  return (
    <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <div
        className="elevator-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="elevator-title"
        tabIndex={-1}
        ref={panel}
      >
        <header className="elevator-head">
          <div>
            <p className="eyebrow">Ascensor de servicio · Linear Corp</p>
            <h2 id="elevator-title">Elige una planta</h2>
            <p>
              El ascensor solo abre las plantas que la clase ya ha desbloqueado. El progreso es
              compartido: puedes volver a cualquier planta para ayudar.
            </p>
          </div>
          <button className="modal-close" onClick={() => setOpen(false)} aria-label="Cerrar ascensor">
            ×
          </button>
        </header>

        {!playable && (
          <div className="terminal-waiting">
            <span>⏳</span>
            <div>
              <strong>El ascensor está en espera</strong>
              <p>
                {room.phase === 'lobby'
                  ? 'El profesor todavía no ha iniciado la cumbre. Mientras tanto, puedes explorar la planta baja.'
                  : 'La partida ha terminado. Revisa el resumen y las explicaciones en el expediente.'}
              </p>
            </div>
          </div>
        )}

        <div className="elevator-body">
          <div className="elevator-floors">
            {floors.map((floor) => {
              const complete = room.floors[floor.id]?.complete;
              const unlocked = floor.id <= room.maxUnlocked;
              const current = floor.id === you.floor;
              return (
                <button
                  key={floor.id}
                  className={`floor-choice ${complete ? 'is-complete' : ''} ${current ? 'is-current' : ''} ${!unlocked ? 'is-locked' : ''}`}
                  disabled={!playable || !unlocked || current}
                  onClick={() => {
                    if (!playable || !unlocked) return;
                    if (!current) changeFloor(floor.id);
                    setOpen(false);
                  }}
                >
                  <span className="floor-choice-number">{paddedFloor(floor.id)}</span>
                  <span className="floor-choice-main">
                    <strong>{floor.name}</strong>
                    <em>{floor.intro.slice(0, 96)}…</em>
                  </span>
                  <span className="floor-choice-state">
                    {current ? 'Estás aquí' : complete ? `Sello · ${floor.word}` : unlocked ? 'Disponible' : 'Bloqueada'}
                  </span>
                  <span className="floor-choice-arrow" aria-hidden="true">
                    {unlocked && !current ? '↑' : complete ? '✓' : '🔒'}
                  </span>
                </button>
              );
            })}
          </div>

          <aside className="elevator-side">
            <p className="eyebrow">Frase de salida</p>
            <div className="phrase-mini">
              {game.floors.map((floor) => {
                const done = room.floors[floor.id]?.complete;
                return (
                  <span key={floor.id} className={done ? 'is-revealed' : ''}>
                    {done ? floor.word : '•••'}
                  </span>
                );
              })}
            </div>
            <p className="muted">
              Cada planta completada entrega una palabra. Cuando la torre esté completa, la azotea
              abrirá la salida.
            </p>
            <div className="elevator-status">
              <div>
                <span>Plantas completadas</span>
                <strong>
                  {game.floors.filter((floor) => room.floors[floor.id]?.complete).length}/
                  {game.floors.length}
                </strong>
              </div>
              <div>
                <span>Personas en línea</span>
                <strong>{room.online}</strong>
              </div>
              <div>
                <span>Puntos de clase</span>
                <strong>{room.totalScore}</strong>
              </div>
            </div>
            {allDone && <div className="elevator-victory">La salida está abierta. ¡Subid a la azotea!</div>}
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>
              Seguir explorando
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
