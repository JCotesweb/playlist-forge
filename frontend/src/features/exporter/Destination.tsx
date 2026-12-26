import { useEffect, useRef } from "react";

interface Props {
  count: number;
  onBack: () => void;
  onExport: () => void;
}

export function Destination({ count, onBack, onExport }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="panel" aria-labelledby="destination-title">
      <h2 id="destination-title" ref={heading} tabIndex={-1}>
        Elegir destino
      </h2>
      <p>
        {count} {count === 1 ? "canción preparada" : "canciones preparadas"}.
      </p>
      <div className="destination-option">
        <h3>Exportar lista</h3>
        <p>
          Descarga un CSV o TXT, o copia la lista al portapapeles. No necesitas
          conectar Spotify.
        </p>
        <button
          type="button"
          className="primary"
          disabled={!count}
          onClick={onExport}
        >
          Exportar lista
        </button>
      </div>
      <div className="destination-option">
        <h3>Crear en Spotify</h3>
        <p>
          La conexión directa todavía no está habilitada; estará limitada a
          usuarios autorizados.
        </p>
      </div>
      <div className="actions">
        <button type="button" onClick={onBack}>
          Atrás
        </button>
      </div>
    </section>
  );
}
