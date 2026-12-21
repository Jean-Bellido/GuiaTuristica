// Analítica web con Google Analytics 4 (GA4) y consentimiento de cookies.
//
// Cómo funciona:
//  1. Nada se mide ni se descarga de Google hasta que la persona pulsa "Aceptar" en el banner de cookies.
//  2. Si acepta: se avisa a Google con el "modo de consentimiento" (analytics_storage = granted), se descarga gtag.js y se
//     envían los eventos. Si rechaza (o aún no decide), evento() no hace nada.
//  3. Sin VITE_GA_ID (por ejemplo en desarrollo) no hay medición real: en `npm run dev` los eventos se muestran en la consola.
//
// Eventos que usa la app (nombres recomendados de GA4 para comercio electrónico):
//   page_view, view_item, begin_checkout, purchase, refund, search, login, sign_up  + sugerir_lugar (propio)
const ID = import.meta.env.VITE_GA_ID;
const CLAVE = "apurimac_cookies";
const EVENTO_CAMBIO = "apurimac:cookies";

export const analiticaActiva = Boolean(ID);

function leerGuardado() {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null; // navegación privada o almacenamiento bloqueado
  }
}
function guardar(valor) {
  try {
    if (valor) localStorage.setItem(CLAVE, valor);
    else localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento: la decisión vale solo en esta visita */
  }
  window.dispatchEvent(new Event(EVENTO_CAMBIO));
}

/** "aceptado", "rechazado" o null (todavía no decidió) */
export const leerConsentimiento = () => leerGuardado();

/** Para que un componente se entere cuando la persona decide o cambia de opinión */
export function suscribirConsentimiento(fn) {
  window.addEventListener(EVENTO_CAMBIO, fn);
  return () => window.removeEventListener(EVENTO_CAMBIO, fn);
}

function gtag() {
  window.dataLayer.push(arguments); // gtag.js exige "arguments", no un arreglo normal
}

let scriptCargado = false;
function activarGA() {
  if (!ID) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || gtag;
  window[`ga-disable-${ID}`] = false;
  gtag("consent", "update", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  if (scriptCargado) return;
  scriptCargado = true;
  gtag("js", new Date());
  // Las vistas de página las enviamos nosotros en cada cambio de ruta (la app es de una sola página)
  gtag("config", ID, { send_page_view: false, anonymize_ip: true });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

function desactivarGA() {
  if (!ID) return;
  window[`ga-disable-${ID}`] = true; // orden oficial de Google para dejar de medir
  if (window.gtag) gtag("consent", "update", { analytics_storage: "denied" });
}

/** Se llama una vez al arrancar la app (main.jsx) */
export function iniciarAnalitica() {
  if (!ID) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || gtag;
  // Por defecto TODO denegado, hasta que la persona acepte
  gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  if (leerGuardado() === "aceptado") activarGA();
}

export function aceptarCookies() {
  guardar("aceptado");
  activarGA();
  // Es la primera medición permitida: se registra la página en la que está
  paginaVista(window.location.pathname + window.location.search);
}
export function rechazarCookies() {
  guardar("rechazado");
  desactivarGA();
}
/** Vuelve a mostrar el banner (enlace "Preferencias de cookies" del pie de página) */
export function reabrirBanner() {
  guardar(null);
  desactivarGA();
}

/** Envía un evento a GA4 (solo si hay consentimiento) */
export function evento(nombre, parametros = {}) {
  if (!ID) {
    if (import.meta.env.DEV) console.debug("[analítica]", nombre, parametros);
    return;
  }
  if (leerGuardado() !== "aceptado" || !window.gtag) return;
  window.gtag("event", nombre, parametros);
}

export function paginaVista(ruta) {
  evento("page_view", {
    page_location: window.location.origin + ruta,
    page_path: ruta.split("?")[0], // sin ?q= para no llenar los informes de variantes
    page_title: document.title,
  });
}

/** Producto en el formato que pide GA4 para sus informes de comercio electrónico */
export const itemDeLugar = (lugar, cantidad = 1) => ({
  item_id: String(lugar.id),
  item_name: lugar.nombre,
  item_category: lugar.categoria,
  price: lugar.precio,
  quantity: cantidad,
});
