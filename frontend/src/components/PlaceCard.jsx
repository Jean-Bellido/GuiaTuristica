import { Link } from "react-router-dom";
import FavoriteButton from "./FavoriteButton";

export default function PlaceCard({ lugar, esFavorito, onToggleFavorito }) {
  return (
    <article className="card">
      <img
        src={lugar.imagen}
        alt={`Fotografía de ${lugar.nombre}`}
        width="560"
        height="380"
        loading="lazy"
        decoding="async"
      />
      <FavoriteButton
        activo={esFavorito}
        onClick={() => onToggleFavorito(lugar.id)}
      />
      <div className="card__texto">
        <span className="card__categoria">{lugar.categoria}</span>
        {/* El enlace cubre toda la tarjeta (ver .card__enlace::after) */}
        <h3>
          <Link to={`/lugares/${lugar.id}`} className="card__enlace">
            {lugar.nombre}
          </Link>
        </h3>
        <p>📍 {lugar.distrito ? `${lugar.distrito}, ` : ""}{lugar.provincia}</p>
        <div className="card__pie">
          <span>⭐ {lugar.rating}</span>
          <span>{lugar.precio === 0 ? "Gratis" : `S/ ${lugar.precio}`}</span>
        </div>
      </div>
    </article>
  );
}
