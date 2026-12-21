import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import Estado from "../components/Estado";
import PlaceList from "../components/PlaceList";

export default function Home({ favoritos, onToggleFavorito }) {
  useSeo({ ...PAGINAS.inicio });
  const [busqueda, setBusqueda] = useState("");
  const navigate = useNavigate();

  // Solo los lugares en tendencia (destacado = true en el servidor)
  const { datos: tendencias, cargando, error } = useApi(
    () => api.lugares({ destacado: true }),
    []
  );

  const buscar = (e) => {
    e.preventDefault();
    navigate(`/lugares?q=${encodeURIComponent(busqueda.trim())}`);
  };

  return (
    <>
      <section className="hero-full">
        {/* Imagen principal (LCP): WebP en 3 tamaños, con prioridad alta y sin loading="lazy" */}
        <img
          className="hero-full__imagen"
          src="/img/hero-1200.webp"
          srcSet="/img/hero-640.webp 640w, /img/hero-1200.webp 1200w, /img/hero-1920.webp 1920w"
          sizes="100vw"
          width="1920"
          height="1080"
          fetchPriority="high"
          alt="Paisaje de montañas andinas al atardecer"
        />
        <div className="hero-full__contenido">
          <p className="hero-full__sobre">Región Apurímac · Perú</p>
          <h1>Tierra de cañones, nevados y leyendas</h1>
          <p>Descubre Choquequirao, el Ampay y la laguna de Pacucha.</p>

          <form className="hero-full__buscador" onSubmit={buscar}>
            <input
              type="search"
              aria-label="¿Qué quieres descubrir?"
              placeholder="¿Qué quieres descubrir?"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <button type="submit">Buscar</button>
          </form>

          <Link to="/mapa" className="boton boton--blanco">
            🗺️ Explorar el mapa por distritos
          </Link>
        </div>
      </section>

      <section className="seccion">
        <p className="seccion__sobre">Lo más visitado</p>
        <h2 className="seccion__titulo">Lugares en tendencia</h2>
        <Estado cargando={cargando} error={error}>
          <PlaceList
            lugares={tendencias || []}
            favoritos={favoritos}
            onToggleFavorito={onToggleFavorito}
          />
        </Estado>
      </section>

      <section className="banner">
        <h2>Descubre los 80 distritos de Apurímac</h2>
        <p>
          Elige un distrito en el mapa y conoce sus lugares, festividades,
          gastronomía y tradiciones.
        </p>
        <Link to="/mapa" className="boton boton--blanco">🗺️ Abrir el mapa</Link>
      </section>
    </>
  );
}
