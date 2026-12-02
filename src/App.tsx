import { useEffect, useRef, useState } from 'react';
import { useRoom, savedAvatar, savedName } from './store';
import { Landing } from './components/Landing';
import { GamePage } from './components/GamePage';
import { TeacherPage } from './components/TeacherPage';

function usePathname(): string {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  return path;
}

export default function App() {
  const path = usePathname();
  const you = useRoom((state) => state.you);
  const status = useRoom((state) => state.status);
  const autoTried = useRef(false);

  useEffect(() => {
    if (autoTried.current) return;
    if (!path.startsWith('/jugar')) return;
    if (status !== 'idle') return;
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('sala') || sessionStorage.getItem('torre-last-code') || '').toUpperCase();
    const name = savedName().trim();
    if (!code || !name) return;
    autoTried.current = true;
    useRoom.getState().connect({ code, name, role: 'student', avatar: savedAvatar() });
  }, [path, status]);

  if (path.startsWith('/profesor')) return <TeacherPage />;

  if (you && you.role === 'student') return <GamePage />;

  if (path.startsWith('/jugar') && status === 'connecting') {
    return (
      <div className="loading-screen">
        <div className="loading-tower" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <span key={index} style={{ animationDelay: `${index * 120}ms` }} />
          ))}
        </div>
        <p className="eyebrow">Abriendo la torre</p>
        <h1>Conectando con la sala…</h1>
        <p className="muted">Preparando avatares, ascensor, escaleras y cinco plantas.</p>
      </div>
    );
  }

  if (path.startsWith('/jugar') && (status === 'error' || status === 'closed')) {
    return (
      <div className="loading-screen">
        <p className="eyebrow">Conexión interrumpida</p>
        <h1>No se pudo entrar en la sala</h1>
        <p className="muted">
          Revisa el código de sala y vuelve a intentarlo. Si el profesor ha cambiado el PIN no afecta
          al alumnado.
        </p>
        <button className="btn btn-primary" onClick={() => window.history.pushState({}, '', '/')}>
          Volver al inicio
        </button>
      </div>
    );
  }

  return <Landing />;
}
