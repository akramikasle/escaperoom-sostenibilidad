import { useEffect, useRef, useState } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { paddedFloor } from '../lib/format';

type Tab = 'floor' | 'tasks' | 'seals' | 'controls';

export function DossierDrawer() {
  const open = useUI((state) => state.dossierOpen);
  const setOpen = useUI((state) => state.setDossierOpen);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const you = useRoom((state) => state.you);
  const players = useRoom((state) => state.players);
  const sendHint = useRoom((state) => state.sendHint);
  const disconnect = useRoom((state) => state.disconnect);
  const [tab, setTab] = useState<Tab>('floor');
  const [hintVisible, setHintVisible] = useState(false);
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

  const floor = you && game ? game.floors[you.floor] : null;
  const progress = floor && room ? room.floors[floor.id] : null;

  useEffect(() => {
    setHintVisible(false);
  }, [you?.floor]);

  if (!open || !game || !room || !you || !floor) return null;

  const solvedExplanations =
    progress && floor
      ? floor.stations.flatMap((station) =>
          station.items
            .filter((item) => progress.solved[station.id]?.includes(item.id))
            .map((item) => ({
              id: item.id,
              label: item.label,
              explanation: progress.explanations[item.id] ?? '',
              station: station.title,
            })),
        )
      : [];

  const assignments = room.assignments[floor.id] ?? {};
  const ownerName = (ownerId: string): string =>
    ownerId === you.id ? 'Tú' : players.find((player) => player.id === ownerId)?.name ?? 'Compañero/a';
  const taskRows = floor.stations.flatMap((station) =>
    station.items.map((item) => ({
      id: item.id,
      label: item.label,
      station: station.title,
      solved: progress?.solved[station.id]?.includes(item.id) ?? false,
      owners: assignments[item.id] ?? [],
    })),
  );
  const myTasks = taskRows.filter((task) => task.owners.includes(you.id));
  const myPending = myTasks.filter((task) => !task.solved);
  const hasAssignments = taskRows.some((task) => task.owners.length > 0);

  return (
    <div className="drawer-scrim" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dossier-title"
        tabIndex={-1}
        ref={panel}
      >
        <header className="drawer-head">
          <div>
            <p className="eyebrow">Expediente de la clase</p>
            <h2 id="dossier-title">Planta {paddedFloor(floor.id)} · {floor.short}</h2>
          </div>
          <button className="modal-close" onClick={() => setOpen(false)} aria-label="Cerrar expediente">
            ×
          </button>
        </header>

        <div className="drawer-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'floor'} className={tab === 'floor' ? 'is-active' : ''} onClick={() => setTab('floor')}>
            Esta planta
          </button>
          <button role="tab" aria-selected={tab === 'tasks'} className={tab === 'tasks' ? 'is-active' : ''} onClick={() => setTab('tasks')}>
            Tareas
          </button>
          <button role="tab" aria-selected={tab === 'seals'} className={tab === 'seals' ? 'is-active' : ''} onClick={() => setTab('seals')}>
            Sellos
          </button>
          <button role="tab" aria-selected={tab === 'controls'} className={tab === 'controls' ? 'is-active' : ''} onClick={() => setTab('controls')}>
            Controles
          </button>
        </div>

        <div className="drawer-body">
          {tab === 'floor' && (
            <>
              <section className="dossier-section">
                <h3>La situación</h3>
                <p>{floor.intro}</p>
              </section>

              <section className="dossier-section">
                <h3>Lo esencial de esta planta</h3>
                <ul className="dossier-list">
                  {floor.dossier.map((paragraph, index) => (
                    <li key={index}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <p>{paragraph}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="dossier-section">
                <h3>Pista de la planta</h3>
                {hintVisible ? (
                  <div className="hint-box is-embedded">
                    <span>💡</span>
                    <p>{floor.hint}</p>
                  </div>
                ) : (
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setHintVisible(true);
                      if (room.phase === 'playing') {
                        sendHint(floor.id);
                      }
                    }}
                  >
                    Mostrar pista {room.phase === 'playing' ? '(la primera cuesta 50 pts)' : ''}
                  </button>
                )}
              </section>

              <section className="dossier-section">
                <h3>Explicaciones que ya son vuestras</h3>
                {solvedExplanations.length === 0 ? (
                  <p className="muted">
                    Todavía no hay retos resueltos en esta planta. Cuando el grupo acierte, la
                    explicación quedará guardada aquí para repasar.
                  </p>
                ) : (
                  <div className="explain-list">
                    {solvedExplanations.map((entry) => (
                      <article key={entry.id}>
                        <span>{entry.station}</span>
                        <strong>{entry.label}</strong>
                        <p>{entry.explanation}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'tasks' && (
            <>
              <section className="dossier-section">
                <h3>Tus tareas en esta planta</h3>
                {!hasAssignments ? (
                  <p className="muted">
                    Las tareas se reparten automáticamente cuando el profesor inicia la cumbre. Cada
                    reto tendrá al menos una persona responsable.
                  </p>
                ) : myTasks.length === 0 ? (
                  <p className="muted">
                    No tienes retos asignados en esta planta. Puedes ayudar al grupo con las tareas
                    compartidas o subir a otra planta.
                  </p>
                ) : (
                  <>
                    <div className="task-summary">
                      <strong>{myPending.length}</strong>
                      <span>
                        {myPending.length === 1 ? 'tarea pendiente' : 'tareas pendientes'} de{' '}
                        {myTasks.length} asignadas
                      </span>
                    </div>
                    <div className="task-list">
                      {myTasks.map((task) => (
                        <article key={task.id} className={`task-row ${task.solved ? 'is-done' : ''}`}>
                          <span className="task-check">{task.solved ? '✓' : '•'}</span>
                          <div>
                            <strong>{task.label}</strong>
                            <em>{task.station}</em>
                          </div>
                          <span className="task-owner">
                            {task.owners.length > 1 ? 'Compartida' : 'Tuya'}
                          </span>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className="dossier-section">
                <h3>Reparto del grupo</h3>
                <p className="muted">
                  Cada reto pendiente tiene responsable. Si sois más personas que retos, varias
                  compartiréis la misma tarea; quien la resuelva podrá abrirla para el resto.
                </p>
                <div className="task-list">
                  {taskRows.map((task) => (
                    <article key={task.id} className={`task-row ${task.solved ? 'is-done' : ''}`}>
                      <span className="task-check">{task.solved ? '✓' : '•'}</span>
                      <div>
                        <strong>{task.label}</strong>
                        <em>{task.station}</em>
                      </div>
                      <span className="task-owner">
                        {task.solved
                          ? 'Resuelta'
                          : task.owners.length > 0
                            ? task.owners.map(ownerName).join(', ')
                            : 'Sin asignar'}
                      </span>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === 'seals' && (
            <>
              <section className="dossier-section">
                <h3>Los cinco sellos</h3>
                <div className="seal-grid">
                  {game.floors.map((item) => {
                    const done = room.floors[item.id]?.complete;
                    return (
                      <div key={item.id} className={`seal-card ${done ? 'is-done' : ''}`}>
                        <span className="seal-card-number">{paddedFloor(item.id)}</span>
                        <div>
                          <strong>{item.name}</strong>
                          <em>{done ? `Sello conseguido: ${item.word}` : 'Pendiente'}</em>
                        </div>
                        <span className="seal-card-word">{done ? item.word : '•••'}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="dossier-section">
                <h3>Frase de salida</h3>
                <div className="phrase-mini is-large">
                  {game.floors.map((item) => {
                    const done = room.floors[item.id]?.complete;
                    return (
                      <span key={item.id} className={done ? 'is-revealed' : ''}>
                        {done ? item.word : '•••'}
                      </span>
                    );
                  })}
                </div>
                <p className="muted">
                  Cada planta completada entrega una palabra. Juntas forman la frase que abre la
                  azotea: «Nada se tira, todo se transforma».
                </p>
              </section>
            </>
          )}

          {tab === 'controls' && (
            <>
              <section className="dossier-section">
                <h3>Cómo moverse</h3>
                <div className="control-list">
                  <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Moverse por la planta</span></div>
                  <div><kbd>Ratón</kbd><span>Mirar alrededor (haz clic para capturar el cursor)</span></div>
                  <div><kbd>E</kbd><span>Abrir terminales, ascensor, escaleras o archivo</span></div>
                  <div><kbd>T</kbd><span>Escribir en el chat de la clase</span></div>
                  <div><kbd>H</kbd><span>Abrir esta ayuda en cualquier momento</span></div>
                  <div><kbd>M</kbd><span>Abrir este expediente</span></div>
                  <div><kbd>Shift</kbd><span>Correr</span></div>
                  <div><kbd>Esc</kbd><span>Cerrar ventanas o liberar el ratón</span></div>
                  <div><kbd>1–6</kbd><span>Elegir una opción dentro de un terminal</span></div>
                </div>
              </section>
              <section className="dossier-section">
                <h3>Reglas de la cumbre</h3>
                <ul className="rules-list">
                  <li>Nadie queda eliminado. Un fallo explica el concepto y devuelve el reto.</li>
                  <li>La planta se completa cuando todos sus retos están resueltos.</li>
                  <li>Cada persona recibe tareas asignadas; si sois muchas, se comparten.</li>
                  <li>El ascensor y las escaleras se encienden al completar la planta.</li>
                  <li>Los terminales validan las respuestas en el servidor: no se pueden ver antes.</li>
                  <li>Hablad y repartíos los retos. La participación cuenta para el grupo.</li>
                </ul>
              </section>
              <section className="dossier-section">
                <h3>Sesión</h3>
                <p className="muted">
                  Sala <strong>{room.code}</strong> · {room.online} personas conectadas · Puntos de
                  clase <strong>{room.totalScore}</strong>
                </p>
                <button
                  className="btn btn-danger btn-small"
                  onClick={() => {
                    if (!window.confirm('¿Quieres salir de la sala? Podrás volver con el mismo código.')) return;
                    disconnect();
                    window.location.href = '/';
                  }}
                >
                  Salir de la sala
                </button>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
