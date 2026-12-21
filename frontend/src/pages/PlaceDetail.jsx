import { useParams, Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useAuth } from "../hooks/useAuth";
import { useSeo, SITE_URL } from "../seo/useSeo";
import { PAGINAS, resumir, tituloLugar } from "../seo/paginas";
import Estado from "../components/Estado";
import FavoriteButton from "../components/FavoriteButton";
import ReviewForm from "../components/ReviewForm";
import ReservaForm from "../components/ReservaForm";
import { evento, itemDeLugar } from "../analitica/analitica";

// Título, descripción y datos estructurados (schema.org) de un lugar
function seoLugar(lugar) {
  const url = `${SITE_URL}/lugares/${lugar.id}`;
  const ficha = {
    "@type": "TouristAttraction",
    "@id": `${url}#lugar`,
    name: lugar.nombre,
    description: resumir(lugar.descripcion, 300),
    image: [lugar.imagen],
    url,
    isAccessibleForFree: lugar.precio === 0,
    address: {
      "@type": "PostalAddress",
      addressLocality: lugar.distrito,
      addressRegion: "Apurímac",
      addressCountry: "PE",
    },
    geo: { "@type": "GeoCoordinates", latitude: lugar.lat, longitude: lugar.lng },
  };
  // Solo se declara la valoración si hay reseñas reales (Google exige que coincida con lo visible)
  if (lugar.totalResenas > 0) {
    ficha.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: lugar.rating,
      reviewCount: lugar.totalResenas,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return {
    title: tituloLugar(lugar.nombre, lugar.distrito),
    description: resumir(lugar.descripcion, 155),
    image: lugar.imagen,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        ficha,
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Lugares", item: `${SITE_URL}/lugares` },
            { "@type": "ListItem", position: 3, name: lugar.nombre, item: url },
          ],
        },
      ],
    },
  };
}

export default function PlaceDetail({ favoritos, onToggleFavorito }) {
  const { id } = useParams();
  const { datos: lugar, cargando, error } = useApi(() => api.lugar(id), [id]);

  // Mientras carga se usan los datos de la lista; si no existe, la página no debe indexarse
  useSeo(
    lugar
      ? seoLugar(lugar)
      : error
        ? { ...PAGINAS.noEncontrada, noindex: true }
        : PAGINAS.lugares
  );

  if (error) {
    return (
      <section>
        <h1>Lugar no encontrado</h1>
        <p className="error">{error}</p>
        <Link to="/lugares" className="boton">Volver a lugares</Link>
      </section>
    );
  }

  return (
    <Estado cargando={cargando} error={null} pagina>
      {lugar && (
        <Detalle
          key={lugar.id}
          lugar={lugar}
          favoritos={favoritos}
          onToggleFavorito={onToggleFavorito}
        />
      )}
    </Estado>
  );
}

// Se vuelve a crear (key) cada vez que cambia de lugar, así las reseñas arrancan limpias
function Detalle({ lugar, favoritos, onToggleFavorito }) {
  const [resenas, setResenas] = useState(lugar.resenas);
  const [errorBorrado, setErrorBorrado] = useState("");
  const { usuario, esAdmin } = useAuth();
  const ubicacion = useLocation();

  // Medición: la persona miró este lugar (primer paso del embudo hacia la reserva)
  useEffect(() => {
    evento("view_item", { currency: "PEN", value: lugar.precio, items: [itemDeLugar(lugar)] });
  }, [lugar]);

  const yaReseno = usuario && resenas.some((r) => r.usuarioId === usuario.id);

  const agregarResena = async (datos) => {
    // Si el servidor rechaza los datos, el error vuelve al formulario
    const nueva = await api.crearResena(lugar.id, datos);
    setResenas((prev) => [nueva, ...prev]);
  };

  const borrarResena = async (id) => {
    if (!window.confirm("¿Eliminar esta reseña?")) return;
    setErrorBorrado("");
    try {
      await api.borrarResena(id);
      setResenas((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setErrorBorrado(err.message);
    }
  };

  return (
    <section className="detalle">
      <Link to="/lugares" className="volver">← Volver a lugares</Link>

      <div className="detalle__imagen">
        <img
            src={lugar.imagen}
            alt={`Fotografía de ${lugar.nombre}`}
            width="1000"
            height="420"
            fetchPriority="high"
          />
        <FavoriteButton
          activo={favoritos.includes(lugar.id)}
          onClick={() => onToggleFavorito(lugar.id)}
        />
      </div>

      <span className="card__categoria">{lugar.categoria}</span>
      <h1>{lugar.nombre}</h1>
      <p className="card__provincia">
        📍 {lugar.distrito ? `Distrito de ${lugar.distrito}, ` : ""}
        provincia de {lugar.provincia}
      </p>

      <div className="detalle__datos">
        <div><strong>🕒 Horario</strong><span>{lugar.horario}</span></div>
        <div>
          <strong>💰 Precio</strong>
          <span>{lugar.precio === 0 ? "Gratis" : `S/ ${lugar.precio}`}</span>
        </div>
        <div><strong>⭐ Valoración</strong><span>{lugar.rating} / 5</span></div>
        <div>
          <strong>🧭 Coordenadas</strong>
          <span>{lugar.lat}, {lugar.lng}</span>
        </div>
      </div>

      <p className="detalle__descripcion">{lugar.descripcion}</p>

      <Link to="/mapa" className="boton boton--tierra">🗺️ Ver en el mapa</Link>

      {lugar.precio > 0 && <ReservaForm lugar={lugar} />}

      <h2>Reseñas ({resenas.length})</h2>
      {resenas.length === 0 ? (
        <p className="vacio">Aún no hay reseñas. ¡Sé el primero!</p>
      ) : (
        <ul className="resenas">
          {resenas.map((r) => (
            <li key={r.id}>
              <strong>{r.autor}</strong>
              <span> · {"⭐".repeat(r.puntaje)}</span>
              {usuario && (r.usuarioId === usuario.id || esAdmin) && (
                <button type="button" className="resenas__borrar" onClick={() => borrarResena(r.id)}>
                  Eliminar
                </button>
              )}
              <p>{r.comentario}</p>
            </li>
          ))}
        </ul>
      )}

      {errorBorrado && <p className="error">{errorBorrado}</p>}

      {!usuario ? (
        <p className="aviso-login">
          <Link to="/login" state={{ desde: ubicacion.pathname }}>Inicia sesión</Link> para dejar tu reseña.
        </p>
      ) : yaReseno ? (
        <p className="aviso-login">Ya dejaste tu reseña en este lugar. ¡Gracias!</p>
      ) : (
        <ReviewForm onAgregar={agregarResena} />
      )}
    </section>
  );
}
