import { useEffect, useMemo, useRef, useState } from 'react';
import { useRoom } from '../store';
import { formatClock, paddedFloor, percent } from '../lib/format';

export function StationModal() {
  const stationId = useRoom((state) => state.stationOpen);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const you = useRoom((state) => state.you);
  const players = useRoom((state) => state.players);
  const selectedItem = useRoom((state) => state.selectedItem);
  const result = useRoom((state) => state.result);
  const closeStation = useRoom((state) => state.closeStation);
  const selectItem = useRoom((state) => state.selectItem);
  const clearResult = useRoom((state) => state.clearResult);
  const answer = useRoom((state) => state.answer);
  const sendHint = useRoom((state) => state.sendHint);
  const addToast = useRoom((state) => state.addToast);
  const [pending, setPending] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const panel = useRef<HTMLDivElement>(null);
  const lastStation = useRef<string | null>(null);

  const floor = useMemo(
    () => game?.floors.find((item) => item.stations.some((station) => station.id === stationId)),
    [game, stationId],
  );
  const station = useMemo(
    () => floor?.stations.find((item) => item.id === stationId),
    [floor, stationId],
  );
  const progress = floor && room ? room.floors[floor.id] : undefined;
  const solved = (station && progress?.solved[station.id]) || [];
  const stationSolved = station
    ? station.items.filter((item) => solved.includes(item.id)).length
    : 0;
  const item = station?.items.find((candidate) => candidate.id === selectedItem) ?? null;
  const choices = item?.options ?? station?.targets ?? [];
  const isSolved = Boolean(
    item && (solved.includes(item.id) || (result?.ok && result.item === item.id)),
  );
  const resultForItem = result && item && result.item === item.id ? result : null;
  const phase = room?.phase ?? 'lobby';
  const canAnswer = phase === 'playing';
  const floorSolved = floor
    ? Object.values(progress?.solved ?? {}).reduce((sum, ids) => sum + ids.length, 0)
    : 0;
  const floorSolvedSet = new Set(Object.values(progress?.solved ?? {}).flat());
  const assignments = floor && room ? room.assignments[floor.id] ?? {} : {};
  const owners = item ? assignments[item.id] ?? [] : [];
  const ownerLabel = owners
    .map((ownerId) =>
      ownerId === you?.id ? 'Tú' : players.find((player) => player.id === ownerId)?.name ?? 'Compañero/a',
    )
    .join(', ');
  const myPending = floor
    ? floor.stations.flatMap((station) =>
        station.items
          .filter(
            (candidate) =>
              !floorSolvedSet.has(candidate.id) &&
              (assignments[candidate.id] ?? []).includes(you?.id ?? ''),
          )
          .map((candidate) => ({ ...candidate, station: station.title })),
      )
    : [];
  const blockedByTask =
    Boolean(item) && !isSolved && owners.length > 0 && !owners.includes(you?.id ?? '');

  useEffect(() => {
    if (!stationId) {
      lastStation.current = null;
      return;
    }
    if (lastStation.current === stationId || !station) return;
    lastStation.current = stationId;
    const first = station.items.find((candidate) => !solved.includes(candidate.id)) ?? station.items[0];
    selectItem(first ? first.id : null);
    setHintVisible(false);
    setPending(false);
    window.setTimeout(() => panel.current?.focus(), 60);
  }, [stationId, station, solved, selectItem]);

  useEffect(() => {
    if (result) setPending(false);
  }, [result]);

  useEffect(() => {
    if (!pending) return;
    const timeout = window.setTimeout(() => setPending(false), 9000);
    return () => window.clearTimeout(timeout);
  }, [pending]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!stationId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeStation();
        return;
      }
      if (!item || isSolved || pending || !canAnswer) return;
      if (!station) return;
      const number = Number.parseInt(event.key, 10);
      if (Number.isFinite(number) && number >= 1 && number <= choices.length) {
        const choice = choices[number - 1];
        if (choice) {
          event.preventDefault();
          setPending(true);
          answer(station.id, item.id, choice.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stationId, item, isSolved, pending, canAnswer, choices, station, answer, closeStation]);

  if (!stationId || !station || !floor || !room) return null;

  function pick(itemId: string) {
    clearResult();
    selectItem(itemId);
  }

  function nextChallenge() {
    const next = station?.items.find(
      (candidate) => !solved.includes(candidate.id) && candidate.id !== item?.id,
    );
    if (next) {
      clearResult();
      selectItem(next.id);
    } else {
      const first = station?.items.find((candidate) => !solved.includes(candidate.id));
      if (first) {
        clearResult();
        selectItem(first.id);
      }
    }
  }

  function requestHint() {
    if (!floor) return;
    sendHint(floor.id);
    setHintVisible(true);
    addToast('info', 'Pista añadida al expediente. La primera vez cuesta 50 puntos.');
  }

  return (
    <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && closeStation()}>
      <div
        className="terminal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="station-title"
        tabIndex={-1}
        ref={panel}
      >
        <header className="terminal-head">
          <div>
            <p className="eyebrow">
              Planta {paddedFloor(floor.id)} · {floor.name} · Terminal {station.kind === 'sort' ? 'de clasificación' : 'de decisiones'}
            </p>
            <h2 id="station-title">{station.title}</h2>
            <p className="terminal-subtitle">{station.subtitle}</p>
          </div>
          <div className="terminal-head-side">
            <div className="terminal-score">
              <span>Retos resueltos</span>
              <strong>
                {stationSolved}
                <em>/{station.items.length}</em>
              </strong>
            </div>
            <button className="modal-close" onClick={closeStation} aria-label="Cerrar terminal">
              ×
            </button>
          </div>
        </header>

        <div className="terminal-instructions">
          <p>{station.instructions}</p>
          <div className="terminal-progress">
            <div className="progress-track">
              <span style={{ width: `${percent(floorSolved, floor.total)}%` }} />
            </div>
            <span>
              Planta: {floorSolved}/{floor.total} retos · {progress?.contributors.length ?? 0} personas
              aportando
            </span>
          </div>
        </div>

        {phase !== 'playing' && (
          <div className="terminal-waiting">
            <span>⏳</span>
            <div>
              <strong>La partida todavía no está en marcha</strong>
              <p>
                Puedes leer los retos y el expediente, pero las respuestas se activan cuando el
                profesor inicia la cumbre.
              </p>
            </div>
          </div>
        )}

        <div className="terminal-grid">
          <nav className="item-list" aria-label="Retos del terminal">
            {station.items.map((candidate, index) => {
              const done = solved.includes(candidate.id);
              const active = candidate.id === item?.id;
              const candidateOwners = assignments[candidate.id] ?? [];
              const mine = you ? candidateOwners.includes(you.id) : false;
              const shared = candidateOwners.length > 1;
              return (
                <button
                  key={candidate.id}
                  className={`item-button ${active ? 'is-active' : ''} ${done ? 'is-done' : ''} ${mine && !done ? 'is-mine' : ''}`}
                  onClick={() => pick(candidate.id)}
                >
                  <span className="item-index">{done ? '✓' : String(index + 1).padStart(2, '0')}</span>
                  <span className="item-label">
                    {candidate.label}
                    {!done && candidateOwners.length > 0 && (
                      <em className={`item-owner ${mine ? 'is-mine' : ''}`}>
                        {mine ? (shared ? 'Tu tarea compartida' : 'Tu tarea') : shared ? 'Tarea compartida' : 'Asignada'}
                      </em>
                    )}
                  </span>
                  <span className="item-state">{done ? 'resuelto' : active ? 'abierto' : ''}</span>
                </button>
              );
            })}
          </nav>

          <section className="item-detail">
            {item ? (
              <>
                <div className="item-heading">
                  <span className="item-kicker">
                    {station.itemLabel} · {isSolved ? 'resuelto' : 'pendiente'}
                  </span>
                  <h3>{item.label}</h3>
                  {item.detail && <p>{item.detail}</p>}
                  {!isSolved && owners.length > 0 && (
                    <div className={`item-assignment ${blockedByTask ? 'is-other' : 'is-mine'}`}>
                      <span>Asignada a</span>
                      <strong>{ownerLabel}</strong>
                      {owners.length > 1 && <em>Tarea compartida</em>}
                    </div>
                  )}
                  {blockedByTask && myPending.length > 0 && (
                    <div className="assignment-note">
                      <span>⚠️</span>
                      <p>
                        Tu tarea pendiente es «{myPending[0].label}» ({myPending[0].station}). Si su
                        responsable sigue activo en la planta, el terminal te pedirá terminarla antes
                        de responder aquí.
                      </p>
                    </div>
                  )}
                </div>

                {!isSolved && (
                  <div className={`choice-grid choice-count-${Math.min(choices.length, 6)}`}>
                    {choices.map((choice, index) => (
                      <button
                        key={choice.id}
                        className="choice-button"
                        disabled={!canAnswer || pending}
                        onClick={() => {
                          if (!canAnswer || pending) return;
                          setPending(true);
                          answer(station.id, item.id, choice.id);
                        }}
                      >
                        <span className="choice-key">{index + 1}</span>
                        <span>
                          <strong>{choice.label}</strong>
                          {choice.hint && <em>{choice.hint}</em>}
                        </span>
                        <span className="choice-arrow" aria-hidden="true">
                          →
                        </span>
                      </button>
                    ))}
                    {choices.length === 0 && (
                      <p className="muted">Este reto no tiene opciones disponibles.</p>
                    )}
                  </div>
                )}

                {pending && (
                  <div className="pending-row">
                    <span className="spinner" /> Validando en el servidor…
                  </div>
                )}

                {hintVisible && (
                  <div className="hint-box">
                    <span>💡 Pista de la planta</span>
                    <p>{floor.hint}</p>
                  </div>
                )}

                {resultForItem && (
                  <div className={`result-panel ${resultForItem.ok ? 'is-ok' : 'is-error'}`} role="status">
                    <div className="result-head">
                      <span className="result-icon">{resultForItem.ok ? '✓' : '!'}</span>
                      <strong>
                        {resultForItem.ok
                          ? `Correcto · +${resultForItem.points} puntos`
                          : resultForItem.message ?? 'Todavía no'}
                      </strong>
                    </div>
                    <p>{resultForItem.explain}</p>
                    <div className="result-actions">
                      {resultForItem.ok ? (
                        <button className="btn btn-primary" onClick={nextChallenge}>
                          Siguiente reto →
                        </button>
                      ) : (
                        <button className="btn btn-ghost" onClick={clearResult}>
                          Probar otra opción
                        </button>
                      )}
                      {resultForItem.floorComplete && (
                        <span className="result-complete">
                          🏆 Planta completada. El ascensor está disponible.
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {isSolved && !resultForItem && (
                  <div className="solved-panel">
                    <span>✓</span>
                    <div>
                      <strong>Reto resuelto por la clase</strong>
                      <p>{progress?.explanations[item.id] ?? 'La explicación está guardada en el expediente.'}</p>
                    </div>
                  </div>
                )}

                <div className="item-footer">
                  <button
                    className="text-btn"
                    onClick={requestHint}
                    disabled={hintVisible || phase !== 'playing'}
                  >
                    💡 Ver pista de la planta <span className="cost">−50 pts</span>
                  </button>
                  <span className="cap-note">
                    Las tareas se reparten al iniciar la cumbre. Si sois más personas que retos, varias
                    compartiréis la misma tarea.
                  </span>
                </div>
              </>
            ) : (
              <p className="muted">Selecciona un reto de la lista.</p>
            )}
          </section>
        </div>

        <footer className="terminal-footer">
          <div>
            <span className="terminal-footer-label">Tiempo de planta</span>
            <strong>
              {room.phase === 'playing' && room.endsAt
                ? formatClock(Math.max(0, (room.endsAt - now) / 1000))
                : room.phase === 'ended'
                  ? 'FIN'
                  : '—'}
            </strong>
          </div>
          <p>
            Un fallo nunca elimina a nadie: explica el concepto y devuelve el reto al grupo. La planta
            se completa cuando están todos los retos resueltos.
          </p>
          <button className="btn btn-ghost" onClick={closeStation}>
            Volver a la torre
          </button>
        </footer>
      </div>
    </div>
  );
}
