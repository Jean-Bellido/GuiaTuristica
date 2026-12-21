import { Link } from "react-router-dom";
import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";

export default function NoEncontrada() {
  useSeo({ ...PAGINAS.noEncontrada, noindex: true });

  return (
    <section className="vacio">
      <h1>404 - Página no encontrada</h1>
      <p>La dirección que buscas no existe.</p>
      <Link to="/" className="boton">Volver al inicio</Link>
    </section>
  );
}
