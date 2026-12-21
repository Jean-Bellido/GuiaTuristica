import { Link } from "react-router-dom";

function Item({ lugar }) {
  return (
    <li>
      <Link to={`/lugares/${lugar.id}`}>
        <img src={lugar.imagen} alt="" loading="lazy" />
        <div>
          <strong>{lugar.nombre}</strong>
          <span>
            {lugar.categoria} · ⭐ {lugar.rating}
          </span>
        </div>
      </Link>
    </li>
  );
}

export default function PanelDistrito({
  distrito, // ficha completa que devuelve GET /api/distritos/:id
  cargando,
  error,
  totalDistritos,
  onCerrar,
}) {
  if (cargando || error) {
    return (
      <aside className="panel">
        {cargando && <p className="cargando">Cargando distrito…</p>}
        {error && <p className="error error--bloque">⚠️ {error}</p>}
      </aside>
    );
  }

  if (!distrito) {
    return (
      <aside className="panel">
        <h2>Explora Apurímac</h2>
        <p>
          Haz clic en un distrito del mapa para ver sus lugares, festividades,
          gastronomía y tradiciones.
        </p>
        <p className="panel__dato">
          {totalDistritos} distritos · 7 provincias
        </p>
      </aside>
    );
  }

  const { lugares, recursos, celebraciones } = distrito;
  const festividades = lugares.filter((l) => l.categoria === "festividades");
  const atractivos = lugares.filter((l) => l.categoria !== "festividades");

  return (
    <aside className="panel">
      <button className="panel__cerrar" onClick={onCerrar} aria-label="Cerrar">
        ✕
      </button>

      <span className="panel__provincia">Provincia de {distrito.provincia}</span>
      <h2>{distrito.nombre}</h2>
      <p className="panel__capital">Capital: {distrito.capital}</p>

      {distrito.verificar && (
        <p className="panel__aviso">
          ⚠️ Algunos datos de este distrito están por confirmar.
        </p>
      )}

      {atractivos.length > 0 && (
        <>
          <h3>Atractivos</h3>
          <ul className="panel__lista">
            {atractivos.map((l) => (
              <Item key={l.id} lugar={l} />
            ))}
          </ul>
        </>
      )}

      {festividades.length > 0 && (
        <>
          <h3>Festividades</h3>
          <ul className="panel__lista">
            {festividades.map((l) => (
              <Item key={l.id} lugar={l} />
            ))}
          </ul>
        </>
      )}

      <h3>Recursos del distrito</h3>
      {recursos?.length ? (
        <ul className="panel__recursos">
          {recursos.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="panel__vacio">
          Aún no hay información registrada para este distrito.
        </p>
      )}

      {celebraciones && (
        <>
          <h3>Celebraciones en la provincia</h3>
          <p className="panel__nota">{celebraciones}</p>
        </>
      )}
    </aside>
  );
}
