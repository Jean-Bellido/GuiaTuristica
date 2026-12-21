// Muestra "Cargando…" o el mensaje de error; si todo está bien muestra a sus hijos.
// "pagina": el aviso ocupa toda la pantalla para que el pie de página no "salte"
// cuando llega el contenido (evita desplazamientos de diseño, CLS).
export default function Estado({ cargando, error, pagina = false, children }) {
  if (cargando) return <p className={`cargando ${pagina ? "cargando--pagina" : ""}`}>Cargando…</p>;
  if (error) return <p className="error error--bloque">⚠️ {error}</p>;
  return children;
}
