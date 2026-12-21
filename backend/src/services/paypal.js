// Cliente mínimo de la API REST de PayPal (Orders v2 y Payments v2). Solo habla con PayPal desde el SERVIDOR:
// el CLIENT_SECRET nunca llega al navegador.
//   crearOrden  -> el servidor define el monto y PayPal devuelve el id de la orden
//   capturarOrden -> después de que el turista aprobó el pago, aquí es cuando realmente se mueve el dinero
//   reembolsar  -> devuelve el pago (cancelación con anticipación)

export class PagoError extends Error {
  constructor(mensaje, status = 502) {
    super(mensaje);
    this.name = "PagoError";
    this.status = status;
  }
}

const centavos = (valor) => Math.round(Number(valor) * 100);

export function crearClientePaypal({ clientId, secret, modo }) {
  const base = modo === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const configurado = Boolean(clientId && secret);
  let cache = { token: null, expira: 0 };

  function exigirConfiguracion() {
    if (!configurado) {
      throw new PagoError("Los pagos aún no están configurados en el servidor (faltan PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET).", 503);
    }
  }

  async function obtenerToken() {
    if (cache.token && Date.now() < cache.expira) return cache.token;
    const credenciales = Buffer.from(`${clientId}:${secret}`).toString("base64");
    const r = await fetch(`${base}/v1/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${credenciales}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    }).catch(() => null);
    if (!r?.ok) throw new PagoError("No se pudo conectar con PayPal. Revisa las credenciales PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET.", 502);
    const datos = await r.json();
    // Se renueva un minuto antes de que venza
    cache = { token: datos.access_token, expira: Date.now() + (datos.expires_in - 60) * 1000 };
    return cache.token;
  }

  async function llamar(ruta, cuerpo, requestId) {
    const token = await obtenerToken();
    const r = await fetch(`${base}${ruta}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        // Si la misma operación se repite (doble clic, reintento de red), PayPal devuelve el mismo resultado
        ...(requestId && { "PayPal-Request-Id": requestId }),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    }).catch(() => null);
    if (!r) throw new PagoError("No se pudo conectar con PayPal.", 502);
    const datos = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, datos };
  }

  return {
    configurado,
    clientId,
    modo,

    async crearOrden({ montoUsd, referencia, descripcion }) {
      exigirConfiguracion();
      const { ok, datos } = await llamar(
        "/v2/checkout/orders",
        {
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: referencia,
              custom_id: referencia,
              description: descripcion.slice(0, 120),
              amount: { currency_code: "USD", value: montoUsd.toFixed(2) },
            },
          ],
        },
        `orden-${referencia}`
      );
      if (!ok || !datos.id) throw new PagoError("PayPal no pudo crear la orden de pago.", 502);
      return { id: datos.id };
    },

    async capturarOrden(orderId) {
      exigirConfiguracion();
      const { ok, status, datos } = await llamar(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, null, `captura-${orderId}`);
      if (!ok) {
        // 422: el pagador no aprobó la orden o su método de pago fue rechazado
        if (status === 422) throw new PagoError("PayPal rechazó el pago o aún no fue aprobado. No se te cobró nada.", 402);
        throw new PagoError("PayPal no pudo completar el pago.", 502);
      }
      const captura = datos.purchase_units?.[0]?.payments?.captures?.[0];
      return {
        completado: datos.status === "COMPLETED" && captura?.status === "COMPLETED",
        captureId: captura?.id ?? null,
        montoCentavos: captura ? centavos(captura.amount?.value) : null,
        moneda: captura?.amount?.currency_code ?? null,
      };
    },

    async reembolsar(captureId, { montoUsd }) {
      exigirConfiguracion();
      const { ok, datos } = await llamar(
        `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`,
        { amount: { currency_code: "USD", value: montoUsd.toFixed(2) } },
        `reembolso-${captureId}`
      );
      if (!ok || !["COMPLETED", "PENDING"].includes(datos.status)) throw new PagoError("PayPal no pudo hacer el reembolso.", 502);
      return { estado: datos.status };
    },
  };
}
