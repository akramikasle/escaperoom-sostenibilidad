import { useEffect, useState } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { formatClock, percent } from '../lib/format';

export function EndOverlay() {
  const room = useRoom((state) => state.room);
  const game = useRoom((state) => state.game);
  const players = useRoom((state) => state.players);
  const [dismissed, setDismissed] = useState(false);
  const setDossierOpen = useUI((state) => state.setDossierOpen);

  useEffect(() => {
    if (room?.phase === 'ended') setDismissed(false);
  }, [room?.phase]);

  if (!room || !game || room.phase !== 'ended' || dismissed) return null;

  const complete = game.floors.every((floor) => room.floors[floor.id]?.complete);
  const solved = game.floors.reduce(
    (sum, floor) =>
      sum + Object.values(room.floors[floor.id]?.solved ?? {}).reduce((inner, items) => inner + items.length, 0),
    0,
  );
  const seals = game.floors.filter((floor) => room.floors[floor.id]?.complete).length;
  const duration = room.startedAt && room.endedAt ? (room.endedAt - room.startedAt) / 1000 : 0;
  const ranking = [...players].sort((a, b) => b.score - a.score).slice(0, 5);

  return (
    <div className="end-overlay" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div className={`end-card ${complete ? 'is-victory' : ''}`}>
        {complete && (
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 26 }).map((_, index) => (
              <span key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 13) * 120}ms` }} />
            ))}
          </div>
        )}
        <p className="eyebrow">{complete ? 'La torre ha sido liberada' : 'Fin de la cumbre'}</p>
        <h2 id="end-title">
          {complete ? '¡Habéis escapado de la Torre del Lavado Verde!' : 'La sesión ha terminado'}
        </h2>
        <p className="end-lead">
          {complete
            ? 'Los cinco sellos están en su sitio. El Gran Lavado Verde se ha quedado sin eslóganes y Linear Corp tendrá que rendir cuentas de verdad.'
            : 'El profesor ha cerrado la partida. Podéis seguir explorando la torre y repasar las explicaciones que hay en el expediente.'}
        </p>

        <div className="final-phrase">
          {game.floors.map((floor) => {
            const done = room.floors[floor.id]?.complete;
            return (
              <span key={floor.id} className={done ? 'is-revealed' : ''}>
                {done ? floor.word : '•••'}
              </span>
            );
          })}
        </div>

        <div className="end-stats">
          <div>
            <span>Retos resueltos</span>
            <strong>{solved}/{game.totalItems}</strong>
            <em>{percent(solved, game.totalItems)}% de la torre</em>
          </div>
          <div>
            <span>Sellos</span>
            <strong>{seals}/{game.floors.length}</strong>
            <em>{complete ? 'Salida abierta' : 'Todavía quedan plantas'}</em>
          </div>
          <div>
            <span>Puntos de clase</span>
            <strong>{room.settings.showScores ? room.totalScore : '—'}</strong>
            <em>{room.online} personas conectadas</em>
          </div>
          <div>
            <span>Tiempo de partida</span>
            <strong>{formatClock(duration)}</strong>
            <em>{complete ? 'Cumbre superada' : 'Sesión cerrada'}</em>
          </div>
        </div>

        {room.settings.showScores && ranking.length > 0 && (
          <div className="end-ranking">
            <h3>Mejores aportaciones</h3>
            <div>
              {ranking.map((player, index) => (
                <div key={player.id} className="rank-row">
                  <span className="rank-index">{index + 1}</span>
                  <span className="rank-dot" style={{ background: player.color }} />
                  <strong>{player.name}</strong>
                  <span className="rank-floor">Planta {player.floor + 1}</span>
                  <em>{player.score} pts</em>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="end-actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              setDismissed(true);
              setDossierOpen(true);
            }}
          >
            Abrir el expediente
          </button>
          <button className="btn btn-ghost" onClick={() => setDismissed(true)}>
            Seguir explorando
          </button>
        </div>
        <p className="end-foot">
          «Nada se tira, todo se transforma» es también la idea que habéis practicado: medir,
          cuestionar, reparar y volver a decidir.
        </p>
      </div>
    </div>
  );
}
