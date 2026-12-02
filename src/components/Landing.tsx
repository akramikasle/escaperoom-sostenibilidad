import { useMemo, useState } from 'react';
import { savedAvatar, savedName, useRoom } from '../store';

const AVATARS = ['🧑‍🔬', '🧑‍💼', '🧑‍🔧', '🧑‍🎨', '🧑‍🚀', '🧑‍🌾'];

const TOWER = [
  { name: 'Azotea del Consejo', tag: 'Consejo y jefe final' },
  { name: 'Laboratorio ASG', tag: 'ASG y greenwashing' },
  { name: 'Oficinas RSC', tag: 'Grupos de interés' },
  { name: 'Fábrica Circular', tag: 'Ecodiseño' },
  { name: 'Vertedero Lineal', tag: 'Punto de partida' },
];

function initialCode(): string {
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('sala')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) ||
    sessionStorage.getItem('torre-last-code') ||
    'CLASE'
  );
}

export function Landing() {
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(initialCode());
  const [avatar, setAvatar] = useState(savedAvatar());
  const [localError, setLocalError] = useState('');
  const status = useRoom((state) => state.status);
  const connectionError = useRoom((state) => state.connectionError);
  const connect = useRoom((state) => state.connect);
  const connecting = status === 'connecting';

  const windows = useMemo(() => Array.from({ length: 6 }), []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 20);
    const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (cleanName.length < 2) {
      setLocalError('Escribe un apodo de al menos 2 caracteres.');
      return;
    }
    if (cleanCode.length < 3) {
      setLocalError('El código de sala debe tener al menos 3 caracteres.');
      return;
    }
    setLocalError('');
    window.history.pushState({}, '', `/jugar?sala=${cleanCode}`);
    connect({ code: cleanCode, name: cleanName, role: 'student', avatar });
  }

  return (
    <div className="landing">
      <div className="landing-bg" aria-hidden="true">
        <div className="landing-orb landing-orb-a" />
        <div className="landing-orb landing-orb-b" />
        <div className="landing-grid" />
      </div>

      <header className="site-header">
        <a className="brand" href="/" onClick={(event) => event.preventDefault()}>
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
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#contenido">Contenido</a>
          <a className="nav-teacher" href="/profesor">
            Profesorado <span aria-hidden="true">→</span>
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="live-dot" /> Escape room 3D cooperativo · Sostenibilidad empresarial
            </p>
            <h1 className="display">
              La Torre del
              <br />
              <span>Lavado Verde</span>
            </h1>
            <p className="lead">
              Linear Corp os ha invitado a la presentación de su informe de sostenibilidad. Las
              puertas se han cerrado. Cinco plantas, una frase y <strong>60 minutos</strong> para
              descubrir quién está lavando la imagen de la empresa.
            </p>

            <div className="hero-facts">
              <div>
                <strong>5</strong>
                <span>plantas temáticas</span>
              </div>
              <div>
                <strong>45–60</strong>
                <span>minutos de partida</span>
              </div>
              <div>
                <strong>Toda</strong>
                <span>la clase a la vez</span>
              </div>
              <div>
                <strong>0</strong>
                <span>eliminaciones</span>
              </div>
            </div>

            <div className="hero-notes">
              <span>🖥️ Portátil u ordenador</span>
              <span>🎧 Sin voz: hablad en clase</span>
              <span>🌱 Sin cuentas ni datos personales</span>
            </div>
          </div>

          <div className="hero-side">
            <div className="tower-stage" aria-hidden="true">
              <div className="tower-glow" />
              <div className="tower">
                {TOWER.map((level, index) => (
                  <div className={`tower-level level-${index}`} key={level.name}>
                    <span className="tower-number">{String(5 - index).padStart(2, '0')}</span>
                    <div className="tower-windows">
                      {windows.map((_, windowIndex) => (
                        <span
                          key={windowIndex}
                          className={windowIndex % 3 === 0 ? 'window lit' : 'window'}
                          style={{ animationDelay: `${(index * 6 + windowIndex) * 90}ms` }}
                        />
                      ))}
                    </div>
                    <div className="tower-copy">
                      <strong>{level.name}</strong>
                      <em>{level.tag}</em>
                    </div>
                  </div>
                ))}
              </div>
              <div className="tower-door">
                <span />
              </div>
              <div className="float-badge badge-seals">
                <strong>5</strong>
                <span>sellos por descubrir</span>
              </div>
              <div className="float-badge badge-time">
                <span className="badge-pulse" />
                <span>La cumbre empieza en 60:00</span>
              </div>
            </div>

            <form className="join-card" onSubmit={submit}>
              <div className="join-head">
                <div>
                  <p className="eyebrow">Acceso a la torre</p>
                  <h2>Entrar en la sala</h2>
                </div>
                <span className="status-pill">
                  <span className="live-dot" /> En directo
                </span>
              </div>

              <label className="field">
                <span>Tu apodo</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value.slice(0, 20))}
                  placeholder="Ej.: Ada, Núria, EcoTeam"
                  autoComplete="nickname"
                  maxLength={20}
                  required
                />
              </label>

              <div className="field">
                <span>Elige tu avatar</span>
                <div className="avatar-picker" role="radiogroup" aria-label="Avatar">
                  {AVATARS.map((emoji, index) => (
                    <button
                      type="button"
                      key={emoji}
                      role="radio"
                      aria-checked={avatar === index}
                      className={`avatar-option ${avatar === index ? 'is-selected' : ''}`}
                      onClick={() => setAvatar(index)}
                    >
                      <span aria-hidden="true">{emoji}</span>
                      <em>{index + 1}</em>
                    </button>
                  ))}
                </div>
              </div>

              <label className="field">
                <span>Código de sala</span>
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
              </label>

              {(localError || connectionError) && (
                <p className="form-error" role="alert">
                  {localError || connectionError}
                </p>
              )}

              <button className="btn btn-primary btn-join" type="submit" disabled={connecting}>
                {connecting ? (
                  <>
                    <span className="spinner" /> Conectando…
                  </>
                ) : (
                  <>
                    Entrar en la torre <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
              <p className="join-foot">
                El profesor te dará el código. No hace falta registrarse ni instalar nada.
              </p>
            </form>
          </div>
        </section>

        <section className="how" id="como-funciona">
          <div className="section-head">
            <p className="eyebrow">Cómo se juega</p>
            <h2>No es un cuestionario. Es una torre que hay que devolver a la vida.</h2>
            <p>
              Cada planta es un espacio 3D con una mecánica distinta. El grupo avanza junto: no se
              elimina a nadie y todas las explicaciones se quedan en el expediente de la clase.
            </p>
          </div>
          <div className="how-grid">
            <article>
              <span className="step-number">01</span>
              <h3>Entrad y explorad</h3>
              <p>
                Moveos con <kbd>WASD</kbd>, mirad con el ratón y acercaos a los terminales. La tecla{' '}
                <kbd>E</kbd> abre cada reto. También funciona la cámara con las flechas.
              </p>
            </article>
            <article>
              <span className="step-number">02</span>
              <h3>Resolved en equipo</h3>
              <p>
                Cada persona recibe tareas asignadas en cada planta. Hablad, repartíos los
                terminales y compartid las tareas cuando seáis más personas que retos.
              </p>
            </article>
            <article>
              <span className="step-number">03</span>
              <h3>Subid por el ascensor o las escaleras</h3>
              <p>
                Al completar una planta se encienden el ascensor y las escaleras, y se gana un sello
                con una palabra. El ascensor elige cualquier planta desbloqueada; las escaleras, solo
                la de al lado. Las palabras de los sellos abren la azotea y la salida.
              </p>
            </article>
            <article>
              <span className="step-number">04</span>
              <h3>Caed y aprended</h3>
              <p>
                Un fallo no bloquea: explica el concepto, resta puntos y sube el medidor de lavado
                verde. El objetivo es que la clase entienda por qué.
              </p>
            </article>
          </div>
        </section>

        <section className="content-strip" id="contenido">
          <div>
            <p className="eyebrow">Del PDF al juego</p>
            <h2>Todo el temario, convertido en decisiones.</h2>
          </div>
          <ul>
            <li>
              <strong>Economía lineal y circular</strong>
              <span>Obsolescencia, ACV, ecodiseño, Cradle to Cradle y casos reales.</span>
            </li>
            <li>
              <strong>RSC e inversión sostenible</strong>
              <span>Grupos de interés, ISR, UN-PRI, Spainsif y taxonomía verde.</span>
            </li>
            <li>
              <strong>ASG y greenwashing</strong>
              <span>Criterios ambientales, sociales y de gobernanza; marketing engañoso.</span>
            </li>
            <li>
              <strong>Planes, KPIs y liderazgo</strong>
              <span>Materialidad, objetivos SMART, CSRD, MSCI, bonos y digitalización.</span>
            </li>
          </ul>
        </section>
      </main>

      <footer className="landing-footer">
        <div>
          <strong>La Torre del Lavado Verde</strong>
          <span>Un escape room para aprender sostenibilidad empresarial jugando.</span>
        </div>
        <a href="/profesor">Panel del profesorado →</a>
      </footer>
    </div>
  );
}
