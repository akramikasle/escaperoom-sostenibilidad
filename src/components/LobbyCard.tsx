import { useState } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';

export function LobbyCard() {
  const room = useRoom((state) => state.room);
  const players = useRoom((state) => state.players);
  const addToast = useRoom((state) => state.addToast);
  const setHelpOpen = useUI((state) => state.setHelpOpen);
  const [dismissed, setDismissed] = useState(false);

  if (!room || room.phase !== 'lobby' || dismissed) return null;

  async function copyLink() {
    if (!room) return;
    const link = `${window.location.origin}/jugar?sala=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      addToast('success', 'Enlace de la sala copiado. Compártelo con la clase.');
    } catch {
      addToast('info', `Comparte este enlace: ${link}`);
    }
  }

  const online = players.filter((player) => player.online);
  const shown = online.slice(0, 10);

  return (
    <section className="lobby-card" aria-label="Sala de espera">
      <div className="lobby-head">
        <div>
          <p className="eyebrow">Sala de espera</p>
          <h2>La cumbre está a punto de empezar</h2>
        </div>
        <button className="modal-close" onClick={() => setDismissed(true)} aria-label="Cerrar sala de espera">
          ×
        </button>
      </div>

      <div className="lobby-code-row">
        <div className="lobby-code">
          <span>Código de sala</span>
          <strong>{room.code}</strong>
        </div>
        <button className="btn btn-ghost btn-small" onClick={copyLink}>
          Copiar enlace
        </button>
        <div className="lobby-online">
          <span className="live-dot" /> {online.length} en línea
        </div>
      </div>

      <p className="lobby-text">
        El profesor iniciará la partida desde su panel. Mientras tanto, podéis explorar la planta
        baja, abrir el expediente o saludar en el chat.
      </p>

      <div className="lobby-avatars">
        {shown.map((player) => (
          <div key={player.id} className="lobby-avatar">
            <span style={{ background: player.color }}>
              {player.name.slice(0, 1).toUpperCase()}
            </span>
            <em>{player.name}</em>
          </div>
        ))}
        {online.length > shown.length && (
          <div className="lobby-avatar is-more">+{online.length - shown.length}</div>
        )}
        {online.length <= 1 && <p className="muted">Comparte el código para que entre el resto de la clase.</p>}
      </div>

      <div className="lobby-actions">
        <button className="btn btn-primary" onClick={() => setDismissed(true)}>
          Explorar la planta baja
        </button>
        <button className="btn btn-ghost" onClick={() => setHelpOpen(true)}>
          Ver controles
        </button>
        <span className="lobby-wait">
          <span className="spinner" /> Esperando al profesor…
        </span>
      </div>
    </section>
  );
}
