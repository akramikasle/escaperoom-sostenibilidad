import { useEffect, useRef, useState } from 'react';
import { useRoom } from '../store';
import { useUI } from '../game/ui';

function timeLabel(at: number): string {
  return new Date(at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function Chat() {
  const chat = useRoom((state) => state.chat);
  const you = useRoom((state) => state.you);
  const room = useRoom((state) => state.room);
  const stationOpen = useRoom((state) => state.stationOpen);
  const sendChat = useRoom((state) => state.sendChat);
  const chatOpen = useUI((state) => state.chatOpen);
  const setChatOpen = useUI((state) => state.setChatOpen);
  const focusSignal = useUI((state) => state.chatFocusSignal);
  const elevatorOpen = useUI((state) => state.elevatorOpen);
  const stairsOpen = useUI((state) => state.stairsOpen);
  const dossierOpen = useUI((state) => state.dossierOpen);
  const helpOpen = useUI((state) => state.helpOpen);
  const [text, setText] = useState('');
  const feed = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSignal > 0) input.current?.focus();
  }, [focusSignal]);

  useEffect(() => {
    if (!feed.current) return;
    feed.current.scrollTop = feed.current.scrollHeight;
  }, [chat.length, chatOpen]);

  if (!you || !room) return null;
  if (stationOpen || elevatorOpen || stairsOpen || dossierOpen || helpOpen) return null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    sendChat(clean);
    setText('');
  }

  return (
    <aside className={`chat-panel ${chatOpen ? 'is-open' : 'is-closed'} ${you.floor === 4 ? 'has-boss' : ''}`}>
      <button className="chat-tab" onClick={() => setChatOpen(!chatOpen)} aria-expanded={chatOpen}>
        <span>💬 Chat de la clase</span>
        <strong>{room.code}</strong>
        <em>{chatOpen ? 'ocultar' : 'abrir'}</em>
      </button>

      {chatOpen && (
        <>
          <div className="chat-feed" ref={feed} aria-live="polite">
            {chat.length === 0 && (
              <p className="chat-empty">
                Todavía no hay mensajes. Saluda, reparte terminales o pide ayuda al grupo.
              </p>
            )}
            {chat.map((message) => {
              const mine = message.playerId === you.id;
              return (
                <div
                  key={message.id}
                  className={`chat-message ${mine ? 'is-mine' : ''} ${message.teacher ? 'is-teacher' : ''} ${message.system ? 'is-system' : ''}`}
                >
                  {!message.system && (
                    <div className="chat-meta">
                      <strong>{message.name}</strong>
                      <span>{timeLabel(message.at)}</span>
                    </div>
                  )}
                  <p>{message.text}</p>
                  {message.system && <span className="chat-time">{timeLabel(message.at)}</span>}
                </div>
              );
            })}
          </div>
          <form className="chat-form" onSubmit={submit}>
            <input
              ref={input}
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 180))}
              onFocus={() => {
                if (document.pointerLockElement) document.exitPointerLock();
              }}
              placeholder="Escribe al grupo…"
              maxLength={180}
              aria-label="Mensaje para la clase"
            />
            <button type="submit" disabled={!text.trim()} aria-label="Enviar mensaje">
              ➤
            </button>
          </form>
          <p className="chat-hint">
            <kbd>T</kbd> escribe · máx. 180 caracteres
          </p>
        </>
      )}
    </aside>
  );
}
