import { Link } from "react-router-dom";
import { reabrirBanner, analiticaActiva } from "../analitica/analitica";

export default function Footer() {
  return (
    <footer className="footer">
      <p>Guía Turística Interactiva de Apurímac · Proyecto académico</p>
      <p>Mapas © OpenStreetMap contributors</p>
      <p className="footer__creditos">
        Fotografías: Wikimedia Commons (autores según licencia CC) y archivo propio.
      </p>
      <p className="footer__legal">
        <Link to="/privacidad">Privacidad y cookies</Link>
        {analiticaActiva && (
          <>
            {" · "}
            <button type="button" className="footer__enlace" onClick={reabrirBanner}>Preferencias de cookies</button>
          </>
        )}
      </p>
    </footer>
  );
}
