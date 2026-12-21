import { useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { aceptarCookies, rechazarCookies, leerConsentimiento, suscribirConsentimiento, analiticaActiva } from "../analitica/analitica";

// Aviso de cookies: se muestra hasta que la persona acepta o rechaza la medición con Google Analytics.
// Es una barra fija en la parte inferior (no mueve el contenido, así no empeora el CLS).
export default function BannerCookies() {
  const decision = useSyncExternalStore(suscribirConsentimiento, leerConsentimiento, () => null);
  if (!analiticaActiva || decision) return null;

  return (
    <div className="cookies" role="dialog" aria-label="Aviso de cookies">
      <p>
        Usamos cookies de <strong>Google Analytics</strong> para saber qué lugares interesan más y mejorar la guía. Solo se activan si
        aceptas. Puedes cambiar tu decisión cuando quieras. <Link to="/privacidad">Política de privacidad</Link>
      </p>
      <div className="cookies__botones">
        <button type="button" className="boton boton--gris" onClick={rechazarCookies}>Rechazar</button>
        <button type="button" className="boton" onClick={aceptarCookies}>Aceptar</button>
      </div>
    </div>
  );
}
