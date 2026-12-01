import { useRoom } from '../store';

export function Banner() {
  const banner = useRoom((state) => state.banner);
  const dismiss = useRoom((state) => state.dismissBanner);
  if (!banner) return null;

  const celebratory = banner.kind === 'floor' || banner.kind === 'game';

  return (
    <div className={`event-banner banner-${banner.kind} ${celebratory ? 'is-celebratory' : ''}`}>
      <div className="banner-inner">
        {banner.word && (
          <div className="banner-seal">
            <span>SELLO CONSEGUIDO</span>
            <strong>{banner.word}</strong>
          </div>
        )}
        <p>{banner.text}</p>
        <button onClick={dismiss} aria-label="Cerrar aviso">
          {celebratory ? 'Continuar' : '×'}
        </button>
      </div>
    </div>
  );
}
