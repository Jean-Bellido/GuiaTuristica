// Descarga el SDK de PayPal solo cuando hace falta (al pulsar "Continuar al pago"), no al abrir la página:
// así no empeora la velocidad de carga (LCP) de las páginas que solo se leen.
let promesa = null;

export function cargarPaypal(clientId) {
  if (window.paypal) return Promise.resolve(window.paypal);
  if (!promesa) {
    promesa = new Promise((resolver, rechazar) => {
      const s = document.createElement("script");
      // PayPal cobra en dólares (USD); la conversión desde soles la hace el servidor
      s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons`;
      s.onload = () => resolver(window.paypal);
      s.onerror = () => {
        promesa = null; // permite reintentar
        s.remove();
        rechazar(new Error("No se pudo cargar PayPal. Revisa tu conexión e inténtalo de nuevo."));
      };
      document.head.appendChild(s);
    });
  }
  return promesa;
}
