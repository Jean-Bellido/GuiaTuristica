// Título y descripción de cada página (cada una tiene los suyos).
// Reglas: título de 50 a 60 caracteres (lo que busca la persona primero y la marca al final);
//         descripción de 140 a 160 caracteres, invitando a hacer clic.
export const MARCA = "Guía Apurímac";

export const PAGINAS = {
  inicio: {
    title: "Turismo en Apurímac: lugares, fiestas y mapa | Guía Apurímac",
    description:
      "Descubre Choquequirao, el Ampay y la laguna de Pacucha. Explora los 80 distritos de Apurímac en un mapa interactivo con lugares, fiestas y tradiciones.",
  },
  mapa: {
    title: "Mapa turístico de Apurímac por distritos | Guía Apurímac",
    description:
      "Toca un distrito en el mapa interactivo de Apurímac y conoce sus atractivos, festividades, gastronomía y tradiciones. Planifica tu próximo viaje.",
  },
  lugares: {
    title: "Lugares turísticos y fiestas de Apurímac | Guía Apurímac",
    description:
      "Explora atractivos arqueológicos, naturales y gastronómicos de Apurímac. Busca por nombre o categoría y lee las reseñas de otros viajeros antes de visitar.",
  },
  sugerir: {
    title: "Sugerir un lugar turístico de Apurímac | Guía Apurímac",
    description:
      "¿Conoces un atractivo o una fiesta que falta en la guía? Envíanos tu sugerencia y ayuda a que más viajeros descubran la región Apurímac. ¡Participa!",
  },
  // Páginas privadas o sin valor para buscadores (se marcan noindex)
  login: { title: "Iniciar sesión | Guía Apurímac", description: "Inicia sesión para guardar tus lugares favoritos y dejar reseñas." },
  registro: { title: "Crear cuenta | Guía Apurímac", description: "Crea tu cuenta para guardar tus lugares favoritos y dejar reseñas." },
  favoritos: { title: "Mis lugares favoritos | Guía Apurímac", description: "Tus lugares favoritos de Apurímac." },
  misReservas: { title: "Mis reservas | Guía Apurímac", description: "Tus reservas de visitas y experiencias en Apurímac." },
  privacidad: {
    title: "Política de privacidad y cookies | Guía Apurímac",
    description:
      "Qué datos guarda la Guía Apurímac, para qué los usa, cómo se pagan las reservas con PayPal y cómo ejercer tus derechos según la Ley 29733.",
  },
  admin: { title: "Panel de administración | Guía Apurímac", description: "Administración de la guía turística." },
  noEncontrada: { title: "Página no encontrada | Guía Apurímac", description: "La dirección que buscas no existe." },
};

// Recorta un texto al largo máximo sin cortar palabras
export function resumir(texto, max = 155) {
  const limpio = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(" "))}…`;
}

// Título de un lugar: usa la versión más completa que quepa en 60 caracteres
export function tituloLugar(nombre, distrito) {
  const candidatos = [
    distrito && `${nombre} en ${distrito}, Apurímac | ${MARCA}`,
    distrito && `${nombre} en ${distrito} | ${MARCA}`,
    `${nombre}, Apurímac | ${MARCA}`,
    `${nombre} | ${MARCA}`,
  ].filter(Boolean);
  return candidatos.find((t) => t.length <= 60) ?? candidatos.at(-1);
}
