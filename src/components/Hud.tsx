import { useEffect, useRef, useState } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { formatClock, paddedFloor, percent, phaseLabel } from '../lib/format';

export function Hud() {
  const you = useRoom((state) => state.you);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);
  const sendHint = useRoom((state) => state.sendHint);
  const setDossierOpen = useUI((state) => state.setDossierOpen);
  const setHelpOpen = useUI((state) => state.setHelpOpen);
  const chatOpen = useUI((state) => state.chatOpen);
  const setChatOpen = useUI((state) => state.setChatOpen);
  const [now, setNow] = useState(() => Date.now());
  const offset = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (room) offset.current = room.serverTime - Date.now();
  }, [room?.serverTime]);

  if (!you || !game || !room) return null;

  const floor = you.floor;
  const floorData = game.floors[floor] ?? game.floors[0];
  const progress = room.floors[floor];
  const solvedCount = Object.values(progress?.solved ?? {}).reduce(
    (sum, items) => sum + items.length,
    0,
  );
  const assignments = room.assignments[floor] ?? {};
  const solvedItems = new Set(Object.values(progress?.solved ?? {}).flat());
  const myTasks = floorData.stations.flatMap((station) =>
    station.items
      .filter((item) => (assignments[item.id] ?? []).includes(you.id))
      .map((item) => ({ ...item, station: station.title })),
  );
  const pendingTasks = myTasks.filter((item) => !solvedItems.has(item.id));
  const myTask = pendingTasks[0] ?? null;

  const serverNow = now + offset.current;
  const remaining =
    room.phase === 'playing' && room.endsAt ? (room.endsAt - serverNow) / 1000 : null;
  const timeUp = remaining !== null && remaining <= 0;
  const timerText =
    room.phase === 'lobby'
      ? formatClock(room.durationMin * 60)
      : room.phase === 'ended'
        ? 'FIN'
        : formatClock(remaining ?? room.durationMin * 60);
  const lowTime = remaining !== null && remaining <= 300 && remaining > 0;

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-identity">
          <span className="mini-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <div>
            <span className="hud-kicker">LA TORRE DEL LAVADO VERDE</span>
            <div className="hud-floorline">
              <span className="floor-chip">PLANTA {paddedFloor(floor)}</span>
              <strong>{floorData.name}</strong>
            </div>
          </div>
        </div>

        <div className={`hud-clock ${lowTime ? 'is-low' : ''} ${timeUp ? 'is-over' : ''}`}>
          <span>{timeUp ? 'Tiempo agotado' : phaseLabel(room.phase)}</span>
          <strong>{timerText}</strong>
          {room.phase === 'lobby' && <em>La partida empieza cuando lo diga el profesor</em>}
          {timeUp && <em>El profesor puede prorrogar la cumbre</em>}
        </div>

        <div className="hud-tools">
          <div className="hud-stat">
            <span>En línea</span>
            <strong>{room.online}</strong>
          </div>
          <div className="hud-stat">
            <span>Puntos de clase</span>
            <strong>{room.settings.showScores ? room.totalScore : '—'}</strong>
          </div>
          <div className="hud-buttons">
            <button
              className="icon-btn"
              onClick={() => setDossierOpen(true)}
              title="Expediente de la planta (M)"
              aria-label="Abrir expediente"
            >
              📖 <span>Expediente</span>
            </button>
            <button
              className="icon-btn"
              onClick={() => setChatOpen(!chatOpen)}
              title="Mostrar u ocultar el chat"
              aria-label="Mostrar u ocultar el chat"
            >
              💬 <span>Chat</span>
            </button>
            <button
              className="icon-btn"
              onClick={() => setHelpOpen(true)}
              title="Ayuda y controles (H)"
              aria-label="Abrir ayuda"
            >
              ? <span>Ayuda</span>
            </button>
          </div>
        </div>
      </div>

      <div className="hud-seals" aria-label="Sellos de la torre">
        {game.floors.map((item) => {
          const done = room.floors[item.id]?.complete;
          const active = item.id === floor;
          return (
            <div
              key={item.id}
              className={`seal-step ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}`}
              title={`${item.name}${done ? ` · sello ${item.word}` : ''}`}
            >
              <span className="seal-index">{paddedFloor(item.id)}</span>
              <span className="seal-name">{item.short}</span>
              <span className="seal-word">{done ? item.word : '•••'}</span>
              {active && <span className="seal-live">AHORA</span>}
            </div>
          );
        })}
      </div>

      <aside className="hud-objective">
        <div className="objective-head">
          <div>
            <span className="objective-kicker">Objetivo de planta</span>
            <strong>{floorData.short}</strong>
          </div>
          <span className="objective-fraction">
            {solvedCount}/{floorData.total}
          </span>
        </div>
        <div className="progress-track">
          <span style={{ width: `${percent(solvedCount, floorData.total)}%` }} />
        </div>
        <div className="objective-meta">
          <span>{percent(solvedCount, floorData.total)}% resuelto</span>
          <span>{progress?.contributors.length ?? 0} personas han aportado</span>
        </div>
        <div className={`assignment-card ${myTask ? 'has-task' : 'is-clear'}`}>
          <div className="assignment-head">
            <span>Tu tarea asignada</span>
            {pendingTasks.length > 1 && <em>+{pendingTasks.length - 1} pendientes</em>}
          </div>
          {myTask ? (
            <>
              <strong>{myTask.label}</strong>
              <span className="assignment-station">{myTask.station}</span>
              {(assignments[myTask.id]?.length ?? 0) > 1 && (
                <span className="assignment-shared">Tarea compartida: podéis resolverla entre varias personas.</span>
              )}
            </>
          ) : room.phase === 'lobby' ? (
            <strong>Las tareas se reparten al iniciar la cumbre.</strong>
          ) : myTasks.length > 0 ? (
            <strong>Has completado tus tareas. Ayuda al grupo con las demás.</strong>
          ) : (
            <strong>No tienes tareas en esta planta. Puedes ayudar al grupo.</strong>
          )}
        </div>
        {floor === 4 && (
          <div className="boss-block">
            <div className="boss-line">
              <span>El Gran Lavado Verde</span>
              <strong>
                {room.bossHp}/{room.bossMax}
              </strong>
            </div>
            <div className="boss-track">
              <span style={{ width: `${percent(room.bossHp, room.bossMax)}%` }} />
            </div>
            <div className="boss-line greenwash">
              <span>Medidor de greenwashing</span>
              <strong>{room.greenwash}%</strong>
            </div>
            <div className="greenwash-track">
              <span style={{ width: `${room.greenwash}%` }} />
            </div>
          </div>
        )}
        <div className="objective-actions">
          <button
            className="text-btn"
            onClick={() => {
              sendHint(floor);
              setDossierOpen(true);
            }}
          >
            Ver pista <span className="cost">−50 pts la primera vez</span>
          </button>
          <button className="text-btn" onClick={() => setDossierOpen(true)}>
            Explicaciones
          </button>
        </div>
      </aside>
    </div>
  );
}
