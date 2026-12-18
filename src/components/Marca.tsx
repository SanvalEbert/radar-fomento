/**
 * Identidade do Radar de Fomento: tela de radar com a varredura e um sinal âmbar,
 * a oportunidade encontrada. Sem dependência de arquivo externo.
 */
export function Simbolo({ tamanho = 40, titulo }: { tamanho?: number; titulo?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 48 48" role={titulo ? "img" : undefined} aria-hidden={titulo ? undefined : true} aria-label={titulo}>
      <defs>
        <linearGradient id="rf-varredura" x1="24" y1="24" x2="40" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2cc4b0" stopOpacity="0" />
          <stop offset="1" stopColor="#2cc4b0" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill="#0c2430" stroke="#2cc4b0" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="14" fill="none" stroke="#2cc4b0" strokeOpacity="0.35" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="7" fill="none" stroke="#2cc4b0" strokeOpacity="0.3" strokeWidth="1.2" />
      <path d="M24 24 L24 3 A21 21 0 0 1 42.19 13.5 Z" fill="url(#rf-varredura)" />
      <line x1="24" y1="24" x2="42.19" y2="13.5" stroke="#5fe3cf" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="24" r="2.4" fill="#5fe3cf" />
      <circle cx="33.5" cy="11.5" r="5.5" fill="#ffbe5c" fillOpacity="0.22" />
      <circle cx="33.5" cy="11.5" r="2.8" fill="#ffbe5c" />
    </svg>
  );
}

export function Marca({ tamanho = 44, subtitulo }: { tamanho?: number; subtitulo?: string }) {
  return (
    <div className="marca">
      <Simbolo tamanho={tamanho} />
      <div>
        <div className="marca-nome"><strong>Radar</strong> de Fomento</div>
        {subtitulo && <div className="marca-sub">{subtitulo}</div>}
      </div>
    </div>
  );
}
