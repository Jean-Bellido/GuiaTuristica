import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useAuth } from "../hooks/useAuth";
import { cargarPaypal } from "../pagos/paypal";
import { evento, itemDeLugar } from "../analitica/analitica";
import { soles, dolares, fechaLarga, fechaLimaEnDias } from "../utils/formato";

// Reserva y pago de un lugar con entrada de pago.
// Flujo en 3 fases:  datos (fecha y personas)  ->  pago (botones de PayPal)  ->  pagada (confirmación)
// Los montos que se muestran aquí son solo informativos: el servidor los vuelve a calcular con el precio de la base de datos.
export default function ReservaForm({ lugar }) {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const ubicacion = useLocation();
  const { datos: config } = useApi(api.reservasConfig, []);

  const [fecha, setFecha] = useState("");
  const [personas, setPersonas] = useState(1);
  const [errores, setErrores] = useState({});
  const [fase, setFase] = useState("datos");
  const [pagada, setPagada] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const contenedor = useRef(null);
  const reservaActual = useRef(null); // reserva pendiente creada al pulsar el botón de PayPal

  const minima = fechaLimaEnDias(1); // desde mañana
  const cantidad = Number(personas) || 0;
  const total = lugar.precio * cantidad;
  const totalUsd = config ? Math.round((Math.round(lugar.precio * 100) * cantidad) / config.tipoCambio) / 100 : 0;

  // Dibuja los botones de PayPal cuando se pasa a la fase "pago"
  useEffect(() => {
    if (fase !== "pago" || !config?.paypalClientId) return;
    let cancelado = false;
    let botones = null;
    let ultimoError = "";

    // Si el turista cierra la ventana de PayPal, la reserva pendiente se anula para no dejarla colgada
    const anularPendiente = async () => {
      const r = reservaActual.current;
      reservaActual.current = null;
      if (r) await api.cancelarReserva(r.id).catch(() => {});
    };

    cargarPaypal(config.paypalClientId)
      .then((paypal) => {
        if (cancelado || !contenedor.current) return;
        botones = paypal.Buttons({
          style: { layout: "vertical", shape: "rect", label: "pay" },
          // 1) El servidor crea la reserva y la orden de PayPal con el monto correcto
          createOrder: async () => {
            setMensaje("");
            ultimoError = "";
            await anularPendiente();
            try {
              const { reserva, orderId } = await api.crearReserva({ lugarId: lugar.id, fecha, personas: cantidad });
              reservaActual.current = reserva;
              return orderId;
            } catch (err) {
              ultimoError = err.message;
              throw err;
            }
          },
          // 2) El turista aprobó el pago en PayPal: el servidor cobra de verdad y confirma la reserva
          onApprove: async () => {
            try {
              const reserva = await api.capturarReserva(reservaActual.current.id);
              reservaActual.current = null;
              // Medición: la compra se registra SOLO cuando el servidor confirmó el pago
              evento("purchase", {
                transaction_id: reserva.paypalCaptureId,
                currency: "PEN",
                value: reserva.monto,
                comision: reserva.comision,
                items: [itemDeLugar({ ...lugar, precio: reserva.precioUnitario }, reserva.personas)],
              });
              setPagada(reserva);
              setFase("pagada");
            } catch (err) {
              setMensaje(err.message);
            }
          },
          onCancel: async () => {
            await anularPendiente();
            setMensaje("Cancelaste el pago. No se te cobró nada.");
          },
          onError: async () => {
            await anularPendiente();
            setMensaje(ultimoError || "Ocurrió un problema con PayPal. No se te cobró nada; inténtalo de nuevo.");
          },
        });
        return botones.render(contenedor.current);
      })
      .catch((err) => !cancelado && setMensaje(err.message));

    return () => {
      cancelado = true;
      botones?.close?.();
      anularPendiente();
    };
  }, [fase, config, lugar, fecha, cantidad]);

  const continuar = (e) => {
    e.preventDefault();
    if (!usuario) {
      navigate("/login", { state: { desde: ubicacion.pathname, mensaje: "Inicia sesión para reservar y pagar." } });
      return;
    }
    const nuevos = {};
    if (!fecha) nuevos.fecha = "Elige la fecha de tu visita.";
    else if (fecha < minima) nuevos.fecha = "La visita debe ser desde mañana en adelante.";
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) nuevos.personas = "Indica de 1 a 20 personas.";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    // Medición: el turista inició el pago (paso del embudo entre "ver el lugar" y "comprar")
    evento("begin_checkout", { currency: "PEN", value: total, items: [itemDeLugar(lugar, cantidad)] });
    setMensaje("");
    setFase("pago");
  };

  if (fase === "pagada" && pagada) {
    return (
      <section className="reserva reserva--ok" aria-live="polite">
        <h2>✅ ¡Reserva confirmada!</h2>
        <p>
          Código <strong>{pagada.codigo}</strong> · {pagada.lugarNombre}
        </p>
        <p>
          {fechaLarga(pagada.fechaVisita)} · {pagada.personas} persona(s) · {soles(pagada.monto)}
        </p>
        <p className="reserva__nota">Pagaste {dolares(pagada.montoUsd)} con PayPal. Guarda tu código; también lo verás en tu lista de reservas.</p>
        <Link to="/mis-reservas" className="boton">Ver mis reservas</Link>
      </section>
    );
  }

  // Sin credenciales de PayPal en el servidor no se ofrece la reserva
  if (config && !config.habilitado) {
    return (
      <section className="reserva">
        <h2>Reserva tu visita</h2>
        <p className="vacio">Las reservas en línea estarán disponibles muy pronto.</p>
      </section>
    );
  }

  const bloqueado = fase === "pago";
  return (
    <section className="reserva" aria-labelledby="titulo-reserva">
      <h2 id="titulo-reserva">Reserva tu visita</h2>

      <form className="formulario reserva__form" onSubmit={continuar} noValidate>
        <div className="formulario__fila">
          <label>
            Fecha de la visita
            <input type="date" value={fecha} min={minima} disabled={bloqueado} onChange={(e) => setFecha(e.target.value)} />
            {errores.fecha && <span className="error">{errores.fecha}</span>}
          </label>
          <label>
            Personas
            <input
              type="number"
              min="1"
              max="20"
              value={personas}
              disabled={bloqueado}
              onChange={(e) => setPersonas(e.target.value)}
            />
            {errores.personas && <span className="error">{errores.personas}</span>}
          </label>
        </div>

        <p className="reserva__total">
          {soles(lugar.precio)} × {cantidad || 0} = <strong>{soles(total)}</strong>
          {config && cantidad > 0 && (
            <small> · PayPal cobra en dólares: aprox. {dolares(totalUsd)} (S/ {config.tipoCambio} por US$ 1)</small>
          )}
        </p>

        {!bloqueado && (
          <button type="submit" className="boton">
            {usuario ? "Continuar al pago" : "Inicia sesión para reservar"}
          </button>
        )}
      </form>

      {bloqueado && (
        <div className="reserva__pago">
          <div ref={contenedor} className="reserva__botones" />
          <button type="button" className="boton boton--gris" onClick={() => setFase("datos")}>
            ← Cambiar fecha o personas
          </button>
        </div>
      )}

      {mensaje && <p className="error error--bloque" role="alert">⚠️ {mensaje}</p>}

      <p className="reserva__nota">
        {config ? `Cancelación con reembolso hasta ${config.diasCancelacion} días antes de la visita. ` : ""}
        {config?.modo === "sandbox" && "Modo de pruebas: no se cobra dinero real."}
      </p>
    </section>
  );
}
