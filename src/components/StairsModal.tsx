import { useEffect, useRef } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { paddedFloor } from '../lib/format';

export function StairsModal() {
  const open = useUI((state) => state.stairsOpen);
  const setOpen = useUI((state) => state.setStairsOpen);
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

  const playable = room.phase === 'playing';
  const up = game.floors[you.floor + 1] ?? null;
  const down = you.floor > 0 ? (game.floors[you.floor - 1] ?? null) : null;
  const upUnlocked = up ? up.id <= room.maxUnlocked : false;
  const current = game.floors[you.floor] ?? game.floors[0];

  function travel(floorId: number) {
    if (!playable) return;
    changeFloor(floorId);
    setOpen(false);
  }

  return (
    <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <div
        className="elevator-modal stairs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stairs-title"
        tabIndex={-1}
        ref={panel}
      >
        <header className="elevator-head">
          <div>
            <p className="eyebrow">Escalera de servicio · Linear Corp</p>
            <h2 id="stairs-title">Sube o baja un piso</h2>
            <p>
              Estás en la planta {paddedFloor(you.floor)} · {current.name}. La escalera conecta
              únicamente con la planta inmediatamente superior o inferior.
            </p>
          </div>
          <button className="modal-close" onClick={() => setOpen(false)} aria-label="Cerrar escaleras">
            ×
          </button>
        </header>

        {!playable && (
          <div className="terminal-waiting">
            <span>⏳</span>
            <div>
              <strong>La escalera está en espera</strong>
              <p>
                {room.phase === 'lobby'
                  ? 'El profesor todavía no ha iniciado la cumbre. Podrás moverte entre plantas cuando empiece la partida.'
                  : 'La partida ha terminado. Revisa el resumen y las explicaciones en el expediente.'}
              </p>
            </div>
          </div>
        )}

        <div className="stairs-grid">
          {up ? (
            <button
              className={`stairs-choice ${upUnlocked ? 'is-unlocked' : 'is-locked'}`}
              disabled={!playable || !upUnlocked}
              onClick={() => travel(up.id)}
            >
              <span className="stairs-arrow" aria-hidden="true">↑</span>
              <span>
                <em>Subir</em>
                <strong>
                  Planta {paddedFloor(up.id)} · {up.name}
                </strong>
                <span>
                  {upUnlocked
                    ? room.floors[up.id]?.complete
                      ? 'Sello conseguido · puedes volver a ayudar'
                      : 'Planta desbloqueada'
                    : 'Completa la planta actual para subir'}
                </span>
              </span>
            </button>
          ) : (
            <div className="stairs-choice is-empty">
              <span className="stairs-arrow" aria-hidden="true">🏙️</span>
              <span>
                <em>Subir</em>
                <strong>No hay planta superior</strong>
                <span>Estás en la azotea de la torre.</span>
              </span>
            </div>
          )}

          {down ? (
            <button
              className="stairs-choice is-unlocked"
              disabled={!playable}
              onClick={() => travel(down.id)}
            >
              <span className="stairs-arrow" aria-hidden="true">↓</span>
              <span>
                <em>Bajar</em>
                <strong>
                  Planta {paddedFloor(down.id)} · {down.name}
                </strong>
                <span>
                  {room.floors[down.id]?.complete
                    ? 'Sello conseguido · puedes volver a ayudar'
                    : 'Puedes bajar a echar una mano'}
                </span>
              </span>
            </button>
          ) : (
            <div className="stairs-choice is-empty">
              <span className="stairs-arrow" aria-hidden="true">🏭</span>
              <span>
                <em>Bajar</em>
                <strong>No hay planta inferior</strong>
                <span>Estás en la planta baja de la torre.</span>
              </span>
            </div>
          )}
        </div>

        <footer className="stairs-footer">
          <p>
            La escalera no salta plantas: si quieres ir más lejos, usa el ascensor. El ascensor
            permite elegir cualquier planta desbloqueada.
          </p>
          <button className="btn btn-ghost" onClick={() => setOpen(false)}>
            Seguir explorando
          </button>
        </footer>
      </div>
    </div>
  );
}
