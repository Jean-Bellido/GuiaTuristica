import { useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import { evento } from "../analitica/analitica";
import { soles, fechaLarga } from "../utils/formato";
import Estado from "../components/Estado";

// Lo que ve el turista: pagado y liquidado se muestran igual ("confirmada"); liquidar es un asunto interno
const ESTADOS = {
  pendiente: { texto: "Pendiente de pago", clase: "pendiente" },
  pagado: { texto: "Confirmada", clase: "pagado" },
  liquidado: { texto: "Confirmada", clase: "pagado" },
  cancelado: { texto: "Cancelada", clase: "cancelado" },
  reembolsado: { texto: "Reembolsada", clase: "cancelado" },
};

export default function MisReservas() {
  useSeo({ ...PAGINAS.misReservas, noindex: true });
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const { datos, cargando, error: errorCarga } = useApi(api.misReservas, [version]);

  const cancelar = async (r) => {
    const pregunta =
      r.estado === "pagado"
        ? "¿Cancelar esta reserva? Se te devolverá el pago a tu cuenta de PayPal."
        : "¿Anular esta reserva sin pagar?";
    if (!window.confirm(pregunta)) return;
    setError("");
    try {
      await api.cancelarReserva(r.id);
      if (r.estado === "pagado") evento("refund", { transaction_id: r.paypalCaptureId, currency: "PEN", value: r.monto });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section>
      <h1>Mis reservas</h1>
      <p className="subtitulo">Aquí ves tus visitas reservadas y puedes cancelarlas con anticipación.</p>

      {error && <p className="error error--bloque">⚠️ {error}</p>}
      <Estado cargando={cargando && !datos} error={errorCarga}>
        {datos?.length === 0 ? (
          <div className="vacio">
            <p>Todavía no tienes reservas.</p>
            <Link to="/lugares" className="boton">Explorar lugares</Link>
          </div>
        ) : (
          <ul className="reservas">
            {(datos || []).map((r) => {
              const estado = ESTADOS[r.estado];
              return (
                <li key={r.id} className="reservas__item">
                  <div>
                    <strong>
                      {r.lugarId ? <Link to={`/lugares/${r.lugarId}`}>{r.lugarNombre}</Link> : r.lugarNombre}
                    </strong>
                    <span className={`estado estado--${estado.clase}`}>{estado.texto}</span>
                    <p className="reservas__meta">
                      {r.codigo} · {fechaLarga(r.fechaVisita)} · {r.personas} persona(s)
                    </p>
                  </div>
                  <div className="reservas__derecha">
                    <strong>{soles(r.monto)}</strong>
                    {(r.estado === "pendiente" || r.estado === "pagado") && (
                      <button type="button" className="reservas__cancelar" onClick={() => cancelar(r)}>
                        Cancelar
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Estado>
    </section>
  );
}
