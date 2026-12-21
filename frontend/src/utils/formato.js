// Formatos de dinero y fechas que se repiten en varias pantallas
const moneda = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const dolar = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const soles = (n) => moneda.format(n);
export const dolares = (n) => dolar.format(n);

// "2026-12-24" -> "jueves, 24 de diciembre de 2026" (se fija el mediodía para que la zona horaria no cambie el día)
export const fechaLarga = (aaaammdd) =>
  new Date(`${aaaammdd}T12:00:00`).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const fechaCorta = (valor) => new Date(valor).toLocaleDateString("es-PE");

// Fecha de hoy en Perú (AAAA-MM-DD) más N días; sirve para el mínimo del calendario de reservas
export function fechaLimaEnDias(n) {
  const [a, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date()).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
