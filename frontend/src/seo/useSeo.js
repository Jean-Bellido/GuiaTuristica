import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Dominio público del sitio (sin "/" final). Viene de VITE_SITE_URL.
export const SITE_URL = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
const IMAGEN_POR_DEFECTO = `${SITE_URL}/img/og-hero.jpg`;

// Busca una etiqueta del <head> (o la crea) y le cambia el valor
function poner(selector, crear, atributo, valor) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = crear();
    document.head.appendChild(el);
  }
  el.setAttribute(atributo, valor);
}
const meta = (clave, nombre) => (valor) =>
  poner(`meta[${clave}="${nombre}"]`, () => {
    const m = document.createElement("meta");
    m.setAttribute(clave, nombre);
    return m;
  }, "content", valor);

/**
 * Actualiza el <head> para la página actual (una app React es una sola página HTML,
 * así que el título y los metadatos deben cambiarse con código al navegar).
 *
 *   useSeo({ title, description, image?, noindex?, jsonLd? })
 *
 * La URL canónica se arma sola con la ruta actual, sin parámetros (?q=, ?cat=).
 */
export function useSeo({ title, description, image, noindex = false, jsonLd }) {
  const { pathname } = useLocation();
  const url = `${SITE_URL}${pathname === "/" ? "/" : pathname.replace(/\/$/, "")}`;
  const imagen = image || IMAGEN_POR_DEFECTO;
  const datos = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    document.title = title;
    meta("name", "description")(description);
    meta("name", "robots")(noindex ? "noindex, nofollow" : "index, follow");
    poner('link[rel="canonical"]', () => {
      const l = document.createElement("link");
      l.rel = "canonical";
      return l;
    }, "href", url);

    meta("property", "og:title")(title);
    meta("property", "og:description")(description);
    meta("property", "og:url")(url);
    meta("property", "og:image")(imagen);
    meta("name", "twitter:card")("summary_large_image");

    // Datos estructurados propios de la página (se reemplazan al navegar)
    let script = document.head.querySelector("script#jsonld-pagina");
    if (datos) {
      if (!script) {
        script = document.createElement("script");
        script.id = "jsonld-pagina";
        script.type = "application/ld+json";
        document.head.appendChild(script);
      }
      script.textContent = datos;
    } else {
      script?.remove();
    }
  }, [title, description, noindex, url, imagen, datos]);
}
