import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import Estado from "../components/Estado";
import PlaceList from "../components/PlaceList";

export default function Favorites({ favoritos, onToggleFavorito }) {
  useSeo({ ...PAGINAS.favoritos, noindex: true });
  const ids = favoritos.join(",");

  // Sin favoritos no hace falta molestar al servidor
  const { datos, cargando, error } = useApi(
    () => (ids ? api.lugares({ ids }) : Promise.resolve([])),
    [ids]
  );
  const lugaresFavoritos = datos || [];

  return (
    <section>
      <h1>Mis favoritos</h1>

      <Estado cargando={cargando && !datos} error={error}>
        {favoritos.length === 0 ? (
          <div className="vacio">
            <p>Aún no has guardado lugares.</p>
            <Link to="/lugares" className="boton">Explorar lugares</Link>
          </div>
        ) : (
          <>
            <p className="subtitulo">{favoritos.length} lugar(es) guardado(s)</p>
            <PlaceList
              lugares={lugaresFavoritos}
              favoritos={favoritos}
              onToggleFavorito={onToggleFavorito}
            />
          </>
        )}
      </Estado>
    </section>
  );
}
