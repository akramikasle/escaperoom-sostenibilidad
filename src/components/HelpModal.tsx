import { useEffect, useRef } from 'react';
import { useUI } from '../game/ui';

export function HelpModal() {
  const open = useUI((state) => state.helpOpen);
  const setOpen = useUI((state) => state.setHelpOpen);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.setTimeout(() => panel.current?.focus(), 60);
    if (document.pointerLockElement) document.exitPointerLock();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="modal-scrim" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <div className="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" tabIndex={-1} ref={panel}>
        <header className="help-head">
          <div>
            <p className="eyebrow">Manual de supervivencia</p>
            <h2 id="help-title">Cómo jugar a La Torre del Lavado Verde</h2>
          </div>
          <button className="modal-close" onClick={() => setOpen(false)} aria-label="Cerrar ayuda">
            ×
          </button>
        </header>

        <div className="help-grid">
          <section>
            <h3>Objetivo</h3>
            <p>
              Estáis encerrados en la sede de Linear Corp durante la presentación de su informe de
              sostenibilidad. Para salir tenéis que restaurar las cinco plantas de la torre y conseguir
              los cinco sellos. Sus palabras forman la frase que abre la azotea.
            </p>
            <p className="help-note">
              No hay vidas ni eliminaciones. Si una respuesta falla, aparece la explicación y el reto
              vuelve al grupo.
            </p>
          </section>

          <section>
            <h3>Controles</h3>
            <div className="control-list">
              <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Moverse</span></div>
              <div><kbd>Ratón</kbd><span>Mirar · clic para capturar</span></div>
              <div><kbd>E</kbd><span>Interactuar (terminal, ascensor, escaleras, archivo)</span></div>
              <div><kbd>T</kbd><span>Chat</span></div>
              <div><kbd>H</kbd><span>Ayuda</span></div>
              <div><kbd>M</kbd><span>Expediente</span></div>
              <div><kbd>Shift</kbd><span>Correr</span></div>
              <div><kbd>Esc</kbd><span>Cerrar ventanas</span></div>
            </div>
          </section>

          <section>
            <h3>Cooperación</h3>
            <ul className="rules-list">
              <li>Cada persona recibe tareas asignadas en cada planta; si sois muchas, se comparten.</li>
              <li>La planta solo se completa cuando todos sus retos están resueltos.</li>
              <li>El ascensor permite elegir cualquier planta desbloqueada; las escaleras solo la inmediata.</li>
              <li>Usad el chat para repartir terminales y explicar lo que habéis aprendido.</li>
              <li>Las pistas restan puntos, pero nunca bloquean el avance.</li>
            </ul>
          </section>

          <section>
            <h3>Si algo va mal</h3>
            <ul className="rules-list">
              <li>Si se pierde la conexión, la partida se reconecta sola y conserva el progreso.</li>
              <li>Si el ratón no gira la cámara, haz clic sobre el mundo 3D o usa las flechas.</li>
              <li>Si un terminal no responde, cierra la ventana con Esc y vuelve a acercarte.</li>
              <li>El profesor puede prorrogar el tiempo, desbloquear una planta o reiniciar la sala.</li>
            </ul>
          </section>
        </div>

        <footer className="help-foot">
          <p>
            Consejo: la tecla <kbd>1</kbd>–<kbd>6</kbd> elige opciones dentro de un terminal. La barra
            superior muestra el progreso de la clase, no solo el tuyo.
          </p>
          <button className="btn btn-primary" onClick={() => setOpen(false)} autoFocus>
            Entendido, volver a la torre
          </button>
        </footer>
      </div>
    </div>
  );
}
