import { useRoom } from '../store';
import { useUI } from '../game/ui';
import { GameCanvas } from '../game/GameCanvas';
import { Banner } from './Banner';
import { Chat } from './Chat';
import { DossierDrawer } from './DossierDrawer';
import { ElevatorModal } from './ElevatorModal';
import { EndOverlay } from './EndOverlay';
import { HelpModal } from './HelpModal';
import { Hud } from './Hud';
import { InteractPrompt } from './InteractPrompt';
import { LobbyCard } from './LobbyCard';
import { StairsModal } from './StairsModal';
import { StationModal } from './StationModal';
import { Toasts } from './Toasts';

function PointerHint() {
  const interacted = useUI((state) => state.interacted);
  const pointerLocked = useUI((state) => state.pointerLocked);
  const stationOpen = useRoom((state) => state.stationOpen);
  const elevatorOpen = useUI((state) => state.elevatorOpen);
  const stairsOpen = useUI((state) => state.stairsOpen);
  const dossierOpen = useUI((state) => state.dossierOpen);
  const helpOpen = useUI((state) => state.helpOpen);
  const modalOpen = Boolean(stationOpen || elevatorOpen || stairsOpen || dossierOpen || helpOpen);

  if (modalOpen) return null;
  if (!interacted) {
    return (
      <div className="pointer-hint" aria-hidden="true">
        <span className="pointer-icon">🖱️</span>
        <div>
          <strong>Haz clic en la torre para entrar</strong>
          <span>
            <kbd>WASD</kbd> moverse · ratón mirar · <kbd>E</kbd> interactuar · <kbd>T</kbd> chat
          </span>
        </div>
      </div>
    );
  }
  if (!pointerLocked) {
    return (
      <div className="lock-nudge" aria-hidden="true">
        Haz clic en el mundo para volver a mirar con el ratón · <kbd>Esc</kbd> libera el cursor
      </div>
    );
  }
  return null;
}

function ConnectionState() {
  const status = useRoom((state) => state.status);
  const error = useRoom((state) => state.connectionError);
  const reconnectAttempt = useRoom((state) => state.reconnectAttempt);
  if (status === 'open') return null;
  const kicked = error?.includes('sacado');
  return (
    <div className={`connection-state ${kicked ? 'is-blocking' : ''}`} role="status">
      <span className={status === 'connecting' ? 'spinner' : 'live-dot is-danger'} />
      <div>
        <strong>
          {kicked
            ? 'El profesor te ha sacado de la sala'
            : status === 'connecting'
              ? 'Conectando con la torre…'
              : `Conexión perdida. Reintentando (${reconnectAttempt}/5)…`}
        </strong>
        {kicked && <span>Vuelve a entrar con el código de la sala o habla con tu profesor.</span>}
        {!kicked && <span>Tu progreso se guarda en el servidor. No cierres la pestaña.</span>}
      </div>
      {kicked && (
        <a className="btn btn-ghost" href="/">
          Volver al inicio
        </a>
      )}
    </div>
  );
}

export function GamePage() {
  const you = useRoom((state) => state.you);
  const game = useRoom((state) => state.game);
  const room = useRoom((state) => state.room);

  if (!you || !game || !room) {
    return (
      <div className="loading-screen">
        <div className="loading-tower" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <span key={index} style={{ animationDelay: `${index * 120}ms` }} />
          ))}
        </div>
        <p className="eyebrow">Sincronizando</p>
        <h1>Abriendo la torre…</h1>
        <p className="muted">Cargando planta, avatares y progreso de la clase.</p>
      </div>
    );
  }

  return (
    <div className="game-shell">
      <GameCanvas />
      <Hud />
      <Chat />
      <Toasts />
      <Banner />
      <LobbyCard />
      <InteractPrompt />
      <StationModal />
      <ElevatorModal />
      <StairsModal />
      <DossierDrawer />
      <HelpModal />
      <EndOverlay />
      <PointerHint />
      <ConnectionState />
    </div>
  );
}
