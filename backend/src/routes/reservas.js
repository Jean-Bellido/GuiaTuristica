import { Router } from "express";
import rateLimit from "express-rate-limit";
import { filas, ejecutar } from "../db/pool.js";
import { config } from "../config.js";
import { validar, idNumerico } from "../middleware/validar.js";
import { autenticar, exigirRol } from "../middleware/auth.js";
import { reservaSchema } from "../schemas.js";

const { comisionPct, tipoCambio, diasCancelacion } = config.pagos;
const MAX_DIAS_ADELANTE = 365;

// ---------- Fechas (siempre en hora de Perú: una reserva "para mañana" no depende del servidor) ----------
const hoyLima = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date()); // AAAA-MM-DD
const aDias = (fecha) => Math.floor(Date.UTC(...fecha.split("-").map((n, i) => (i === 1 ? n - 1 : +n))) / 86_400_000);
const esFechaReal = (f) => {
  const [a, m, d] = f.split("-").map(Number);
  const x = new Date(Date.UTC(a, m - 1, d));
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
};

// ---------- Salida ----------
const SELECT_RESERVA = `
  SELECT r.id, r.lugar_id AS lugarId, r.lugar_nombre AS lugarNombre,
         DATE_FORMAT(r.fecha_visita, '%Y-%m-%d') AS fechaVisita, r.personas,
         r.precio_unitario AS precioUnitario, r.monto, r.comision, r.monto_operador AS montoOperador,
         r.tipo_cambio AS tipoCambio, r.monto_usd AS montoUsd, r.estado,
         r.paypal_order_id AS paypalOrderId, r.paypal_capture_id AS paypalCaptureId,
         r.creado_en AS creadoEn, r.pagado_en AS pagadoEn, r.liquidado_en AS liquidadoEn, r.reembolsado_en AS reembolsadoEn,
         r.usuario_id AS usuarioId
  FROM reservas r`;

const conCodigo = (r) => ({ ...r, codigo: `RES-${String(r.id).padStart(6, "0")}` });

async function obtenerReserva(id) {
  const [r] = await filas(`${SELECT_RESERVA} WHERE r.id = ?`, [id]);
  return r ? conCodigo(r) : null;
}

// Solo el dueño de la reserva puede verla o cambiarla
async function cargarReservaPropia(req, res, next) {
  const reserva = await obtenerReserva(req.params.id);
  if (!reserva || reserva.usuarioId !== req.usuario.id) return res.status(404).json({ error: "Reserva no encontrada." });
  req.reserva = reserva;
  next();
}

// ---------- Rutas ----------
// El cliente de PayPal viene de app.locals para poder cambiarlo en las pruebas (sin llamar a PayPal de verdad)
export default function reservasRouter() {
  const router = Router();
  const paypal = (req) => req.app.locals.paypal;

  const limitarCreacion = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos de reserva. Espera unos minutos." },
  });

  // GET /api/reservas/config -> datos públicos para dibujar el botón de pago (nunca el secreto)
  router.get("/config", (req, res) => {
    const p = paypal(req);
    res.json({ habilitado: p.configurado, paypalClientId: p.configurado ? p.clientId : null, modo: p.modo, tipoCambio, diasCancelacion });
  });

  // GET /api/reservas/mias -> reservas del usuario con sesión
  router.get("/mias", autenticar, async (req, res) => {
    const lista = await filas(`${SELECT_RESERVA} WHERE r.usuario_id = ? ORDER BY r.id DESC`, [req.usuario.id]);
    res.json(lista.map(conCodigo));
  });

  // GET /api/reservas -> todas (admin) + resumen de ingresos y comisiones
  router.get("/", autenticar, exigirRol("admin"), async (req, res) => {
    const lista = await filas(
      `SELECT x.*, u.nombre AS usuarioNombre, u.email AS usuarioEmail
       FROM (${SELECT_RESERVA}) x LEFT JOIN usuarios u ON u.id = x.usuarioId ORDER BY x.id DESC`
    );
    const [resumen] = await filas(
      `SELECT
         COALESCE(SUM(CASE WHEN estado IN ('pagado','liquidado') THEN monto END), 0)          AS ingresosBrutos,
         COALESCE(SUM(CASE WHEN estado IN ('pagado','liquidado') THEN comision END), 0)       AS comisiones,
         COALESCE(SUM(CASE WHEN estado = 'pagado' THEN monto_operador END), 0)                AS porLiquidar,
         COALESCE(SUM(CASE WHEN estado = 'reembolsado' THEN monto END), 0)                    AS reembolsado,
         COALESCE(SUM(estado IN ('pagado','liquidado')), 0)                                   AS reservasPagadas,
         COUNT(*)                                                                             AS totalReservas
       FROM reservas`
    );
    res.json({ resumen, reservas: lista.map(conCodigo) });
  });

  // POST /api/reservas -> crea la reserva (pendiente) y la orden de PayPal. El monto lo calcula el SERVIDOR.
  router.post("/", autenticar, limitarCreacion, validar(reservaSchema), async (req, res) => {
    const { lugarId, fecha, personas } = req.body;
    const errores = {};

    const hoy = hoyLima();
    if (!esFechaReal(fecha)) errores.fecha = "Elige una fecha válida.";
    else if (aDias(fecha) <= aDias(hoy)) errores.fecha = "La visita debe ser desde mañana en adelante.";
    else if (aDias(fecha) - aDias(hoy) > MAX_DIAS_ADELANTE) errores.fecha = "Solo se puede reservar con hasta un año de anticipación.";
    if (errores.fecha) return res.status(400).json({ error: "Datos no válidos.", errores });

    const [lugar] = await filas("SELECT id, nombre, precio FROM lugares WHERE id = ?", [lugarId]);
    if (!lugar) return res.status(404).json({ error: "Lugar no encontrado." });
    if (lugar.precio <= 0) {
      return res.status(400).json({ error: "Datos no válidos.", errores: { lugarId: "Este lugar es de entrada libre: no necesita reserva." } });
    }

    if (!paypal(req).configurado) {
      return res.status(503).json({ error: "Los pagos aún no están disponibles. Inténtalo más tarde." });
    }

    // Aritmética en céntimos (enteros) para no arrastrar errores de decimales
    const unitarioC = Math.round(lugar.precio * 100);
    const totalC = unitarioC * personas;
    const comisionC = Math.round((totalC * comisionPct) / 100);
    const usdC = Math.round(totalC / tipoCambio);
    const aSoles = (c) => c / 100;

    const { insertId } = await ejecutar(
      `INSERT INTO reservas (usuario_id, lugar_id, lugar_nombre, fecha_visita, personas, precio_unitario,
                             monto, comision, monto_operador, tipo_cambio, monto_usd)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [req.usuario.id, lugar.id, lugar.nombre, fecha, personas, aSoles(unitarioC),
       aSoles(totalC), aSoles(comisionC), aSoles(totalC - comisionC), tipoCambio, aSoles(usdC)]
    );

    try {
      const orden = await paypal(req).crearOrden({
        montoUsd: aSoles(usdC),
        referencia: `RES-${insertId}`,
        descripcion: `${lugar.nombre} - ${personas} persona(s) - ${fecha}`,
      });
      await ejecutar("UPDATE reservas SET paypal_order_id = ? WHERE id = ?", [orden.id, insertId]);
      res.status(201).json({ reserva: await obtenerReserva(insertId), orderId: orden.id });
    } catch (err) {
      // Si PayPal falla, la reserva no queda "colgada" como pendiente
      await ejecutar("UPDATE reservas SET estado = 'cancelado' WHERE id = ?", [insertId]);
      throw err;
    }
  });

  // POST /api/reservas/:id/capturar -> el turista aprobó en PayPal; aquí se cobra de verdad y se confirma la reserva
  router.post("/:id/capturar", idNumerico(), autenticar, cargarReservaPropia, async (req, res) => {
    const { reserva } = req;
    // Si se repite la petición (doble clic, red lenta), responde lo mismo sin cobrar otra vez
    if (reserva.estado === "pagado" || reserva.estado === "liquidado") return res.json(reserva);
    if (reserva.estado !== "pendiente" || !reserva.paypalOrderId) {
      return res.status(409).json({ error: "Esta reserva ya no se puede pagar." });
    }

    const pago = await paypal(req).capturarOrden(reserva.paypalOrderId);
    if (!pago.completado) return res.status(402).json({ error: "El pago no se completó. No se te cobró nada." });

    // Defensa extra: lo cobrado debe coincidir con lo que la reserva dice en la base de datos
    if (pago.moneda !== "USD" || pago.montoCentavos !== Math.round(reserva.montoUsd * 100)) {
      console.error(`Reserva ${reserva.id}: PayPal cobró ${pago.montoCentavos} ${pago.moneda}, se esperaba ${reserva.montoUsd} USD.`);
      return res.status(409).json({ error: "El monto cobrado no coincide con la reserva. Contacta a soporte." });
    }

    await ejecutar(
      "UPDATE reservas SET estado = 'pagado', paypal_capture_id = ?, pagado_en = UTC_TIMESTAMP() WHERE id = ? AND estado = 'pendiente'",
      [pago.captureId, reserva.id]
    );
    res.json(await obtenerReserva(reserva.id));
  });

  // POST /api/reservas/:id/cancelar -> pendiente: se anula; pagada: reembolso total si hay anticipación suficiente
  router.post("/:id/cancelar", idNumerico(), autenticar, cargarReservaPropia, async (req, res) => {
    const { reserva } = req;

    if (reserva.estado === "pendiente") {
      await ejecutar("UPDATE reservas SET estado = 'cancelado' WHERE id = ? AND estado = 'pendiente'", [reserva.id]);
      return res.json(await obtenerReserva(reserva.id));
    }
    if (reserva.estado !== "pagado") return res.status(409).json({ error: "Esta reserva ya no se puede cancelar." });

    const diasFaltan = aDias(reserva.fechaVisita) - aDias(hoyLima());
    if (diasFaltan < diasCancelacion) {
      return res.status(409).json({ error: `Solo se puede cancelar con reembolso hasta ${diasCancelacion} días antes de la visita.` });
    }

    await paypal(req).reembolsar(reserva.paypalCaptureId, { montoUsd: reserva.montoUsd });
    await ejecutar(
      "UPDATE reservas SET estado = 'reembolsado', reembolsado_en = UTC_TIMESTAMP() WHERE id = ? AND estado = 'pagado'",
      [reserva.id]
    );
    res.json(await obtenerReserva(reserva.id));
  });

  // PATCH /api/reservas/:id/liquidar -> el admin ya le transfirió al operador su parte
  router.patch("/:id/liquidar", idNumerico(), autenticar, exigirRol("admin"), async (req, res) => {
    const { affectedRows } = await ejecutar(
      "UPDATE reservas SET estado = 'liquidado', liquidado_en = UTC_TIMESTAMP() WHERE id = ? AND estado = 'pagado'",
      [req.params.id]
    );
    if (!affectedRows) {
      return (await obtenerReserva(req.params.id))
        ? res.status(409).json({ error: "Solo se pueden liquidar reservas pagadas." })
        : res.status(404).json({ error: "Reserva no encontrada." });
    }
    res.json(await obtenerReserva(req.params.id));
  });

  return router;
}
