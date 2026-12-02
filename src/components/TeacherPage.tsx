import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useRoom } from '../store';
import { useUI } from '../game/ui';
import {
  csvRows,
  downloadFile,
  formatClock,
  percent,
  phaseLabel,
  paddedFloor,
} from '../lib/format';
import { Toasts } from './Toasts';

function gateInitialCode(): string {
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('sala')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) ||
    sessionStorage.getItem('torre-last-code') ||
    'CLASE'
  );
}

function TeacherGate() {
  const status = useRoom((state) => state.status);
  const connectionError = useRoom((state) => state.connectionError);
  const connect = useRoom((state) => state.connect);
  const [code, setCode] = useState(gateInitialCode);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const connecting = busy || status === 'connecting';

  async function enter(event: React.FormEvent) {
    event.preventDefault();
    const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (cleanCode.length < 3) {
      setError('El código de sala debe tener al menos 3 caracteres.');
      return;
    }
    if (pin.trim().length < 3) {
      setError('Escribe el PIN del profesorado.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const response = await fetch(`/api/teacher/check?pin=${encodeURIComponent(pin.trim())}`);
      if (!response.ok) {
        setError('PIN incorrecto. Revísalo con quien administre el juego.');
        setBusy(false);
        return;
      }
      window.history.pushState({}, '', `/profesor?sala=${cleanCode}`);
      connect({ code: cleanCode, name: 'Profesor/a', role: 'teacher', pin: pin.trim(), avatar: 0 });
    } catch {
      setError('No se pudo comprobar el PIN. Revisa la conexión.');
      setBusy(false);
    }
  }

  return (
    <div className="teacher-page is-gate">
      <div className="landing-bg" aria-hidden="true">
        <div className="landing-orb landing-orb-a" />
        <div className="landing-orb landing-orb-b" />
        <div className="landing-grid" />
      </div>
      <header className="site-header">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>
            <strong>La Torre</strong>
            <em>del Lavado Verde</em>
          </span>
        </a>
        <nav className="site-nav">
          <a href="/">Vista del alumnado</a>
          <a href="#guia">Guía rápida</a>
        </nav>
      </header>

      <main className="gate-main">
        <section className="gate-copy">
          <p className="eyebrow">
            <span className="live-dot" /> Panel del profesorado
          </p>
          <h1 className="display">
            Dirige la cumbre.
            <br />
            <span>Sin tocar la terminal.</span>
          </h1>
          <p className="lead">
            Crea la sala, comparte el código o el QR, observa cómo avanza cada planta y decide cuándo
            prorrogar, desbloquear o cerrar la partida. Todo el estado vive en el servidor y sobrevive
            a recargas.
          </p>
          <div className="gate-features">
            <article>
              <span>01</span>
              <strong>Progreso en directo</strong>
              <p>Plantas, aportaciones, aciertos y tiempo restante, actualizados cada pocos segundos.</p>
            </article>
            <article>
              <span>02</span>
              <strong>Control de la sesión</strong>
              <p>Iniciar, prorrogar, desbloquear una planta, reiniciar o cerrar la partida.</p>
            </article>
            <article>
              <span>03</span>
              <strong>Informe de clase</strong>
              <p>Preguntas que más cuestan y exportación CSV al terminar.</p>
            </article>
          </div>
          <a className="gate-back" href="/">
            ← Volver a la página del alumnado
          </a>
        </section>

        <form className="gate-card" onSubmit={enter}>
          <div className="join-head">
            <div>
              <p className="eyebrow">Acceso restringido</p>
              <h2>Abrir panel</h2>
            </div>
            <span className="lock-chip">🔒 Solo profesorado</span>
          </div>

          <label className="field">
            <span>Sala de clase</span>
            <div className="code-field">
              <span aria-hidden="true">#</span>
              <input
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))
                }
                placeholder="CLASE"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={8}
                required
              />
            </div>
            <em className="field-note">
              Escribe un código nuevo para crear otra sala. Se crea sola al entrar.
            </em>
          </label>

          <label className="field">
            <span>PIN del profesorado</span>
            <input
              type="password"
              value={pin}
              onChange={(event) => setPin(event.target.value.slice(0, 40))}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
            <em className="field-note">
              Se configura con la variable <code>TEACHER_PIN</code> en Cloudflare.
              {import.meta.env.DEV && ' En desarrollo el PIN es PROFE2026.'}
            </em>
          </label>

          {(error || connectionError) && (
            <p className="form-error" role="alert">
              {error || connectionError}
            </p>
          )}

          <button className="btn btn-primary btn-join" type="submit" disabled={connecting}>
            {connecting ? (
              <>
                <span className="spinner" /> Conectando…
              </>
            ) : (
              <>
                Abrir panel de control <span aria-hidden="true">→</span>
              </>
            )}
          </button>
          <p className="join-foot">
            El PIN no se guarda en el navegador. La sesión del profesorado solo dura esta pestaña.
          </p>
        </form>
      </main>

      <section className="gate-guide" id="guia">
        <div>
          <p className="eyebrow">Antes de empezar</p>
          <h2>Guía rápida para dirigir la partida</h2>
        </div>
        <ol>
          <li>
            <strong>Comparte el enlace.</strong> Proyecta el QR o dicta el código de 4–8 caracteres.
            El alumnado entra sin cuenta.
          </li>
          <li>
            <strong>Comprueba la presencia.</strong> Cuando esté toda la clase en línea, pulsa
            «Iniciar partida». Empiezan juntos en la planta 1.
          </li>
          <li>
            <strong>Observa sin intervenir.</strong> Las plantas se completan cuando el grupo resuelve
            todos los retos. El ascensor se enciende solo.
          </li>
          <li>
            <strong>Usa los salvavidas.</strong> Prórroga el tiempo, desbloquea una planta o reinicia
            si la dinámica se atasca. Nada elimina al alumnado.
          </li>
          <li>
            <strong>Cierra y descarga.</strong> Al terminar, revisad juntos las preguntas falladas y
            exporta los CSV para llevarlos a tu registro.
          </li>
        </ol>
      </section>
    </div>
  );
}

type ConfirmState = {
  title: string;
  body: string;
  label: string;
  danger?: boolean;
  action: () => void;
} | null;

export function TeacherPage() {
  const you = useRoom((state) => state.you);
  const status = useRoom((state) => state.status);
  const teacher = useRoom((state) => state.teacher);
  const game = useRoom((state) => state.game);
  const disconnect = useRoom((state) => state.disconnect);
  const teacherAction = useRoom((state) => state.teacherAction);
  const send = useRoom((state) => state.send);
  const addToast = useRoom((state) => state.addToast);
  const [now, setNow] = useState(() => Date.now());
  const offset = useRef(0);
  const [qr, setQr] = useState('');
  const [search, setSearch] = useState('');
  const [broadcast, setBroadcast] = useState('');
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [debriefTab, setDebriefTab] = useState<'resumen' | 'preguntas'>('resumen');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (you?.role !== 'teacher' || status !== 'open') return;
    const timer = window.setInterval(() => send({ t: 'sync' }), 4000);
    return () => window.clearInterval(timer);
  }, [you?.role, status, send]);

  const room = teacher?.room;
  const code = room?.code ?? '';

  useEffect(() => {
    if (!room) return;
    offset.current = room.serverTime - Date.now();
  }, [room?.serverTime]);

  useEffect(() => {
    if (!code) return;
    const link = `${window.location.origin}/jugar?sala=${code}`;
    QRCode.toDataURL(link, {
      margin: 1,
      width: 240,
      color: { dark: '#07110f', light: '#eafff7' },
    })
      .then(setQr)
      .catch(() => setQr(''));
  }, [code]);

  if (you?.role !== 'teacher' || !teacher || !game) {
    return <TeacherGate />;
  }

  const finished = room?.phase === 'ended';
  const playing = room?.phase === 'playing';
  const remaining =
    room?.phase === 'playing' && room.endsAt ? (room.endsAt - (now + offset.current)) / 1000 : null;
  const totalAttempts = teacher.itemStats.reduce((sum, item) => sum + item.attempts, 0);
  const totalCorrect = teacher.itemStats.reduce((sum, item) => sum + item.correct, 0);
  const accuracy = totalAttempts ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const online = teacher.players.filter((player) => player.online).length;
  const joinLink = `${window.location.origin}/jugar?sala=${code}`;
  const currentFloor = game.floors[room?.maxUnlocked ?? 0] ?? game.floors[0];
  const floors = game.floors;
  const failedItems = teacher.itemStats
    .filter((item) => item.attempts > 0)
    .map((item) => ({
      ...item,
      errors: item.attempts - item.correct,
      rate: item.attempts ? Math.round((item.correct / item.attempts) * 100) : 0,
    }))
    .filter((item) => item.errors > 0)
    .sort((a, b) => b.errors - a.errors || b.attempts - a.attempts)
    .slice(0, 10);
  const filteredPlayers = teacher.players.filter((player) =>
    player.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const teacherData = teacher;

  function copyLink() {
    navigator.clipboard
      .writeText(joinLink)
      .then(() => addToast('success', 'Enlace copiado. Ya puedes compartirlo.'))
      .catch(() => addToast('info', joinLink));
  }

  function requestConfirm(next: NonNullable<ConfirmState>) {
    setConfirm(next);
  }

  function exportPlayers() {
    const rows: unknown[][] = [
      ['Sala', code, 'Fecha', new Date().toISOString()],
      [],
      [
        'Jugador/a',
        'Conectado/a',
        'Planta',
        'Puntos',
        'Aciertos',
        'Intentos',
        'Fallos',
        'Precisión %',
        'Pistas',
        'Aportaciones totales',
        ...floors.map((floor) => `Aportaciones P${floor.id + 1}`),
      ],
      ...teacherData.players.map((player) => [
        player.name,
        player.online ? 'Sí' : 'No',
        player.floor + 1,
        player.score,
        player.correct,
        player.attempts,
        player.wrong,
        player.attempts ? Math.round((player.correct / player.attempts) * 100) : 0,
        player.hints,
        Object.values(player.contributions).reduce((sum, value) => sum + value, 0),
        ...floors.map((floor) => player.contributions[floor.id] ?? 0),
      ]),
    ];
    downloadFile(`torre-${code}-jugadores.csv`, csvRows(rows));
  }

  function exportItems() {
    const rows: unknown[][] = [
      ['Sala', code, 'Fecha', new Date().toISOString()],
      [],
      ['Planta', 'Terminal', 'Reto', 'Intentos', 'Aciertos', 'Fallos', 'Precisión %'],
      ...teacherData.itemStats.map((item) => {
        const station = floors
          .flatMap((floor) => floor.stations)
          .find((candidate) => candidate.id === item.stationId);
        return [
          item.floor + 1,
          station?.title ?? item.stationId,
          item.label,
          item.attempts,
          item.correct,
          item.attempts - item.correct,
          item.attempts ? Math.round((item.correct / item.attempts) * 100) : 0,
        ];
      }),
    ];
    downloadFile(`torre-${code}-retos.csv`, csvRows(rows));
  }

  function exportSummary() {
    const rows: unknown[][] = [
      ['La Torre del Lavado Verde · informe de clase'],
      ['Sala', code],
      ['Fecha', new Date().toISOString()],
      ['Estado', phaseLabel(room?.phase ?? 'lobby')],
      ['Personas registradas', teacherData.players.length],
      ['Puntos de clase', room?.totalScore ?? 0],
      ['Aciertos', totalCorrect],
      ['Intentos', totalAttempts],
      ['Precisión %', accuracy],
      [],
      ['Planta', 'Nombre', 'Sello', 'Retos resueltos', 'Retos totales', 'Aportaciones', 'Precisión %'],
      ...floors.map((floor) => {
        const progress = room?.floors[floor.id];
        const solved = Object.values(progress?.solved ?? {}).reduce(
          (sum, items) => sum + items.length,
          0,
        );
        const attempts = teacherData.itemStats
          .filter((item) => item.floor === floor.id)
          .reduce((sum, item) => sum + item.attempts, 0);
        const correct = teacherData.itemStats
          .filter((item) => item.floor === floor.id)
          .reduce((sum, item) => sum + item.correct, 0);
        return [
          floor.id + 1,
          floor.name,
          progress?.complete ? floor.word : '',
          solved,
          floor.total,
          progress?.contributors.length ?? 0,
          attempts ? Math.round((correct / attempts) * 100) : 0,
        ];
      }),
      [],
      ['Pregunta más fallada', 'Planta', 'Intentos', 'Aciertos', 'Fallos'],
      ...failedItems.slice(0, 8).map((item) => [item.label, item.floor + 1, item.attempts, item.correct, item.errors]),
    ];
    downloadFile(`torre-${code}-informe.csv`, csvRows(rows));
  }

  function exportDebriefMarkdown() {
    const lines = [
      `# La Torre del Lavado Verde — Informe de la sala ${code}`,
      '',
      `- Estado: ${phaseLabel(room?.phase ?? 'lobby')}`,
      `- Alumnado: ${teacherData.players.length} (${online} en línea)`,
      `- Puntos de clase: ${room?.totalScore ?? 0}`,
      `- Precisión global: ${accuracy}% (${totalCorrect}/${totalAttempts})`,
      '',
      '## Progreso por planta',
      '',
      ...floors.map((floor) => {
        const progress = room?.floors[floor.id];
        const solved = Object.values(progress?.solved ?? {}).reduce((sum, items) => sum + items.length, 0);
        return `- **${floor.name}**: ${solved}/${floor.total}${progress?.complete ? ` · sello ${floor.word}` : ''}`;
      }),
      '',
      '## Preguntas que más cuestan',
      '',
      ...failedItems.slice(0, 8).map(
        (item) => `- [Planta ${item.floor + 1}] ${item.label} — ${item.errors} fallo(s) en ${item.attempts} intento(s)`,
      ),
      '',
    ];
    downloadFile(`torre-${code}-debrief.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
  }

  const actionConfirm = (kind: 'reset' | 'end' | 'kick', playerName?: string, playerId?: string) => {
    if (kind === 'reset') {
      requestConfirm({
        title: 'Reiniciar toda la sala',
        body: 'Se borrarán el progreso, las puntuaciones y el chat. El alumnado volverá a la sala de espera. Esta acción no se puede deshacer.',
        label: 'Sí, reiniciar la sala',
        danger: true,
        action: () => teacherAction({ kind: 'reset' }),
      });
    } else if (kind === 'end') {
      requestConfirm({
        title: 'Cerrar la partida',
        body: 'El alumnado verá la pantalla de resultados. Podrás seguir consultando el informe y exportar los CSV.',
        label: 'Cerrar la partida',
        action: () => teacherAction({ kind: 'end' }),
      });
    } else if (kind === 'kick' && playerId) {
      requestConfirm({
        title: `Sacar a ${playerName ?? 'esta persona'}`,
        body: 'Se cerrará su conexión y desaparecerá de la lista. Podrá volver a entrar con el código de la sala.',
        label: 'Sacar de la sala',
        danger: true,
        action: () => teacherAction({ kind: 'kick', playerId }),
      });
    }
  };

  return (
    <div className="teacher-page is-panel">
      <header className="teacher-topbar">
        <a className="brand brand-small" href="/">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>
            <strong>La Torre</strong>
            <em>panel del profesorado</em>
          </span>
        </a>
        <div className="teacher-topbar-meta">
          <span className={`connection-pill ${status === 'open' ? 'is-online' : 'is-offline'}`}>
            <span className="live-dot" /> {status === 'open' ? 'Sala conectada' : 'Reconectando…'}
          </span>
          <span className="room-pill">Sala #{code}</span>
          <a className="btn btn-ghost btn-small" href={`/jugar?sala=${code}`} target="_blank" rel="noreferrer">
            Ver vista del alumnado ↗
          </a>
          <button
            className="btn btn-ghost btn-small"
            onClick={() => {
              if (window.confirm('¿Cerrar la sesión del panel? La sala seguirá existiendo.')) {
                disconnect();
                window.history.pushState({}, '', '/profesor');
              }
            }}
          >
            Salir
          </button>
        </div>
      </header>

      <div className="teacher-grid">
        <aside className="teacher-side">
          <section className="teacher-card room-card">
            <div className="card-head">
              <span className="eyebrow">Sala de clase</span>
              <span className={`phase-pill phase-${room?.phase ?? 'lobby'}`}>{phaseLabel(room?.phase ?? 'lobby')}</span>
            </div>
            <div className="room-code-big">{code}</div>
            <div className="qr-wrap">
              {qr ? <img src={qr} alt={`QR para entrar en la sala ${code}`} /> : <div className="qr-placeholder">QR</div>}
            </div>
            <p className="room-link">{joinLink}</p>
            <div className="room-card-actions">
              <button className="btn btn-primary btn-small" onClick={copyLink}>
                Copiar enlace
              </button>
              <button
                className="btn btn-ghost btn-small"
                onClick={() => window.open(`/jugar?sala=${code}`, '_blank', 'noopener')}
              >
                Abrir en otra pestaña
              </button>
            </div>
            <p className="mini-note">
              Comparte el enlace o el QR. El alumnado solo necesita un apodo; no hay cuentas.
            </p>
          </section>

          <section className="teacher-card">
            <div className="card-head">
              <span className="eyebrow">Control de la partida</span>
            </div>
            <div className="teacher-controls">
              <button
                className="btn btn-primary"
                disabled={playing}
                onClick={() => teacherAction({ kind: 'start' })}
              >
                {room?.phase === 'ended' ? 'Volver a jugar' : playing ? 'Partida en curso' : 'Iniciar partida'}
              </button>
              <button
                className="btn btn-ghost"
                disabled={!playing}
                onClick={() => teacherAction({ kind: 'extend', minutes: 10 })}
              >
                +10 minutos
              </button>
              <button
                className="btn btn-ghost"
                disabled={(room?.maxUnlocked ?? 0) >= floors.length - 1}
                onClick={() => teacherAction({ kind: 'unlock' })}
                title="Desbloquea la siguiente planta y entrega su sello"
              >
                Desbloquear planta
              </button>
              <button className="btn btn-ghost" onClick={() => actionConfirm('reset')}>
                Reiniciar sala
              </button>
              <button
                className="btn btn-danger"
                disabled={!playing}
                onClick={() => actionConfirm('end')}
              >
                Terminar partida
              </button>
            </div>
            <p className="mini-note">
              Las acciones se aplican al instante en todos los dispositivos. «Desbloquear» también
              entrega el sello de la planta actual.
            </p>
          </section>

          <section className="teacher-card">
            <div className="card-head">
              <span className="eyebrow">Ajustes</span>
            </div>
            <label className="toggle-row">
              <span>
                <strong>Respetar las tareas asignadas</strong>
                <em>
                  Cada persona termina primero su tarea; si su responsable no está activo, el grupo
                  puede ayudar.
                </em>
              </span>
              <input
                type="checkbox"
                checked={room?.settings.participationGate ?? true}
                onChange={(event) =>
                  teacherAction({ kind: 'settings', participationGate: event.target.checked })
                }
              />
            </label>
            <label className="toggle-row">
              <span>
                <strong>Mostrar puntos al alumnado</strong>
                <em>Si se desactiva, el alumnado ve su progreso pero no la puntuación.</em>
              </span>
              <input
                type="checkbox"
                checked={room?.settings.showScores ?? true}
                onChange={(event) =>
                  teacherAction({ kind: 'settings', showScores: event.target.checked })
                }
              />
            </label>
          </section>

          <section className="teacher-card">
            <div className="card-head">
              <span className="eyebrow">Mensaje a la clase</span>
            </div>
            <form
              className="broadcast-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!broadcast.trim()) return;
                teacherAction({ kind: 'broadcast', text: broadcast.trim() });
                setBroadcast('');
                addToast('success', 'Mensaje enviado al chat de la clase.');
              }}
            >
              <textarea
                value={broadcast}
                onChange={(event) => setBroadcast(event.target.value.slice(0, 180))}
                placeholder="Ej.: Repartíos los terminales de la fábrica; quedan 8 minutos."
                rows={3}
                maxLength={180}
              />
              <button className="btn btn-primary btn-small" type="submit" disabled={!broadcast.trim()}>
                Enviar al chat
              </button>
            </form>
          </section>
        </aside>

        <main className="teacher-main">
          {status !== 'open' && (
            <div className="teacher-offline">
              <span className="spinner" /> Conexión perdida. El servidor conserva la partida; el panel
              se reconecta automáticamente.
            </div>
          )}

          <section className="teacher-hero">
            <div>
              <p className="eyebrow">Cumbre en directo · {currentFloor.name}</p>
              <h1>
                {playing ? 'La clase está dentro.' : finished ? 'Partida finalizada.' : 'Sala preparada para empezar.'}
              </h1>
              <p>
                {playing
                  ? `Ahora mismo hay ${online} personas conectadas. La planta actual es la ${paddedFloor(room?.maxUnlocked ?? 0)} y ${room?.maxUnlocked ? 'el ascensor y las escaleras ya permiten subir' : 'el ascensor y las escaleras siguen cerrados'}.`
                  : finished
                    ? 'Revisa el informe, descarga los CSV y comentad juntos las preguntas que más han costado.'
                    : 'Cuando toda la clase esté en línea, pulsa «Iniciar partida». Todos empezaréis en la planta 1.'}
              </p>
            </div>
            <div className={`teacher-clock ${remaining !== null && remaining < 300 ? 'is-low' : ''}`}>
              <span>{playing ? 'Tiempo restante' : finished ? 'Duración' : 'Duración prevista'}</span>
              <strong>
                {playing && remaining !== null
                  ? formatClock(remaining)
                  : finished && room?.startedAt && room.endedAt
                    ? formatClock((room.endedAt - room.startedAt) / 1000)
                    : `${room?.durationMin ?? 60}:00`}
              </strong>
              <em>
                {room?.endsAt
                  ? `Fin previsto: ${new Date(room.endsAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Todavía sin empezar'}
              </em>
            </div>
          </section>

          <section className="stat-grid">
            <div className="stat-card">
              <span>En línea</span>
              <strong>{online}<em>/{teacher.players.length}</em></strong>
              <p>{teacher.players.length - online} desconectadas</p>
            </div>
            <div className="stat-card">
              <span>Puntos de clase</span>
              <strong>{room?.totalScore ?? 0}</strong>
              <p>Suma de todas las aportaciones</p>
            </div>
            <div className="stat-card">
              <span>Precisión</span>
              <strong>{accuracy}<em>%</em></strong>
              <p>{totalCorrect} aciertos de {totalAttempts} intentos</p>
            </div>
            <div className="stat-card">
              <span>Sellos</span>
              <strong>
                {floors.filter((floor) => room?.floors[floor.id]?.complete).length}
                <em>/{floors.length}</em>
              </strong>
              <p>
                {(room?.maxUnlocked ?? 0) >= floors.length - 1
                  ? 'Azotea desbloqueada'
                  : `Siguiente: planta ${(room?.maxUnlocked ?? 0) + 1}`}
              </p>
            </div>
          </section>

          <section className="teacher-card progress-card">
            <div className="card-head">
              <div>
                <span className="eyebrow">Progreso de la torre</span>
                <h2>Cinco plantas, una salida</h2>
              </div>
              <span className="mini-note">Actualizado en directo</span>
            </div>
            <div className="floor-progress-list">
              {floors.map((floor) => {
                const progress = room?.floors[floor.id];
                const solved = Object.values(progress?.solved ?? {}).reduce(
                  (sum, items) => sum + items.length,
                  0,
                );
                const complete = progress?.complete;
                const active = floor.id === room?.maxUnlocked && playing;
                const locked = floor.id > (room?.maxUnlocked ?? 0);
                const floorPlayers = teacher.players.filter((player) => player.floor === floor.id);
                return (
                  <div key={floor.id} className={`floor-progress-row ${complete ? 'is-complete' : ''} ${active ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}>
                    <span className="floor-progress-number">{paddedFloor(floor.id)}</span>
                    <div className="floor-progress-main">
                      <div className="floor-progress-title">
                        <strong>{floor.name}</strong>
                        <span className={`floor-state ${complete ? 'is-done' : locked ? 'is-locked' : 'is-open'}`}>
                          {complete
                            ? solved < floor.total
                              ? 'Desbloqueada por el profesor'
                              : `Sello · ${floor.word}`
                            : locked
                              ? 'Bloqueada'
                              : active
                                ? 'En curso'
                                : 'Disponible'}
                        </span>
                      </div>
                      <div className="progress-track">
                        <span style={{ width: `${percent(solved, floor.total)}%` }} />
                      </div>
                      <div className="floor-progress-meta">
                        <span>{solved}/{floor.total} retos</span>
                        <span>{progress?.contributors.length ?? 0} personas han aportado</span>
                        <span>{floorPlayers.length} en la planta</span>
                        <span className="floor-players">
                          {floorPlayers.slice(0, 6).map((player) => (
                            <i key={player.id} style={{ background: player.color }} title={player.name} />
                          ))}
                        </span>
                      </div>
                    </div>
                    <span className="floor-progress-word">{complete ? floor.word : '•••'}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="teacher-card players-card">
            <div className="card-head">
              <div>
                <span className="eyebrow">Alumnado</span>
                <h2>Presencia y aportaciones</h2>
              </div>
              <div className="table-tools">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por apodo…"
                  aria-label="Buscar alumnado"
                />
                <span className="mini-note">{filteredPlayers.length} personas</span>
              </div>
            </div>
            <div className="table-wrap">
              <table className="teacher-table">
                <thead>
                  <tr>
                    <th>Jugador/a</th>
                    <th>Estado</th>
                    <th>Planta</th>
                    <th>Puntos</th>
                    <th>Aciertos</th>
                    <th>Fallos</th>
                    <th>Pistas</th>
                    <th>Aportaciones</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredPlayers.map((player) => (
                    <tr key={player.id} className={player.online ? '' : 'is-offline'}>
                      <td>
                        <span className="player-name">
                          <i style={{ background: player.color }} />
                          {player.name}
                        </span>
                      </td>
                      <td>
                        <span className={`online-dot ${player.online ? 'is-online' : ''}`}>
                          {player.online ? 'En línea' : 'Desconectado/a'}
                        </span>
                      </td>
                      <td>{paddedFloor(player.floor)}</td>
                      <td><strong>{player.score}</strong></td>
                      <td>{player.correct}</td>
                      <td>{player.wrong}</td>
                      <td>{player.hints}</td>
                      <td>{Object.values(player.contributions).reduce((sum, value) => sum + value, 0)}</td>
                      <td>
                        <button
                          className="link-danger"
                          onClick={() => actionConfirm('kick', player.name, player.id)}
                          disabled={!player.online}
                        >
                          Sacar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredPlayers.length === 0 && (
                    <tr>
                      <td colSpan={9} className="table-empty">
                        Todavía no se ha conectado nadie. Comparte el código o el QR de la sala.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="teacher-card debrief-card">
            <div className="card-head">
              <div>
                <span className="eyebrow">Informe y repaso</span>
                <h2>{finished ? 'Lo que ha aprendido la clase' : 'Seguimiento de la partida'}</h2>
              </div>
              <div className="export-buttons">
                <button className="btn btn-ghost btn-small" onClick={exportSummary}>
                  CSV resumen
                </button>
                <button className="btn btn-ghost btn-small" onClick={exportPlayers}>
                  CSV jugadores
                </button>
                <button className="btn btn-ghost btn-small" onClick={exportItems}>
                  CSV retos
                </button>
                <button className="btn btn-ghost btn-small" onClick={exportDebriefMarkdown}>
                  Markdown
                </button>
              </div>
            </div>

            <div className="debrief-tabs">
              <button className={debriefTab === 'resumen' ? 'is-active' : ''} onClick={() => setDebriefTab('resumen')}>
                Resumen por planta
              </button>
              <button className={debriefTab === 'preguntas' ? 'is-active' : ''} onClick={() => setDebriefTab('preguntas')}>
                Preguntas que más cuestan
              </button>
            </div>

            {debriefTab === 'resumen' ? (
              <div className="debrief-summary">
                <div className="debrief-kpis">
                  <div><span>Precisión global</span><strong>{accuracy}%</strong></div>
                  <div><span>Intentos totales</span><strong>{totalAttempts}</strong></div>
                  <div>
                    <span>Sellos</span>
                    <strong>
                      {floors.filter((floor) => room?.floors[floor.id]?.complete).length}/
                      {floors.length}
                    </strong>
                  </div>
                  <div><span>Personas</span><strong>{teacher.players.length}</strong></div>
                </div>
                <div className="debrief-floors">
                  {floors.map((floor) => {
                    const items = teacher.itemStats.filter((item) => item.floor === floor.id);
                    const attempts = items.reduce((sum, item) => sum + item.attempts, 0);
                    const correct = items.reduce((sum, item) => sum + item.correct, 0);
                    const solved = Object.values(room?.floors[floor.id]?.solved ?? {}).reduce(
                      (sum, ids) => sum + ids.length,
                      0,
                    );
                    return (
                      <div key={floor.id} className="debrief-floor">
                        <div>
                          <span>{paddedFloor(floor.id)}</span>
                          <strong>{floor.short}</strong>
                          <em>
                            {solved}/{floor.total} retos · {attempts ? Math.round((correct / attempts) * 100) : 0}% de precisión
                          </em>
                        </div>
                        <div className="progress-track">
                          <span style={{ width: `${percent(solved, floor.total)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mini-note">
                  Para el repaso en clase: empezad por las plantas con más fallos y pedid a alguien que
                  explique el concepto con sus palabras antes de dar la solución.
                </p>
              </div>
            ) : (
              <div className="failed-list">
                {failedItems.length === 0 ? (
                  <p className="muted">
                    Aún no hay fallos registrados. Las preguntas aparecerán aquí cuando alguien falle.
                  </p>
                ) : (
                  failedItems.map((item, index) => (
                    <article key={item.itemId} className="failed-row">
                      <span className="failed-index">{index + 1}</span>
                      <div>
                        <span>Planta {item.floor + 1} · {item.stationId}</span>
                        <strong>{item.label}</strong>
                        <div className="failed-bar">
                          <span style={{ width: `${item.rate}%` }} />
                        </div>
                      </div>
                      <div className="failed-numbers">
                        <strong>{item.errors}</strong>
                        <span>fallos</span>
                        <em>{item.rate}% acierto</em>
                      </div>
                    </article>
                  ))
                )}
                {failedItems.length > 0 && (
                  <p className="mini-note">
                    Los intentos incluyen respuestas correctas e incorrectas. Una pregunta con muchos
                    fallos es una buena oportunidad para volver al concepto, no para repetir la respuesta.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="teacher-card session-summary">
            <div className="card-head">
              <span className="eyebrow">Ficha de la sesión</span>
            </div>
            <div className="session-lines">
              <div><span>Profesor/a</span><strong>{you.name}</strong></div>
              <div><span>Sala</span><strong>#{code}</strong></div>
              <div><span>Inicio</span><strong>{room?.startedAt ? new Date(room.startedAt).toLocaleString('es-ES') : 'Sin iniciar'}</strong></div>
              <div><span>Fin</span><strong>{room?.endedAt ? new Date(room.endedAt).toLocaleString('es-ES') : 'En curso / sin cerrar'}</strong></div>
              <div><span>Tiempo previsto</span><strong>{room?.durationMin ?? 60} min</strong></div>
              <div><span>Puntos de clase</span><strong>{room?.totalScore ?? 0}</strong></div>
            </div>
          </section>
        </main>
      </div>

      <Toasts />

      {confirm && (
        <div className="modal-scrim confirm-scrim" onMouseDown={(event) => event.target === event.currentTarget && setConfirm(null)}>
          <div className="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <p className="eyebrow">Confirmación</p>
            <h2 id="confirm-title">{confirm.title}</h2>
            <p>{confirm.body}</p>
            <div className="confirm-actions">
              <button className="btn btn-ghost" onClick={() => setConfirm(null)}>
                Cancelar
              </button>
              <button
                className={`btn ${confirm.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  confirm.action();
                  setConfirm(null);
                }}
              >
                {confirm.label}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
