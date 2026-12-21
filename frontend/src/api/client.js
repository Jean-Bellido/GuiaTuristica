// Capa de acceso a la API. Todas las páginas llaman al servidor desde aquí,
// así la URL base, el token y el manejo de errores viven en un solo lugar.
// La URL de la API viene de una variable de entorno (archivos .env.development / .env.production)
const BASE = import.meta.env.VITE_API_URL;
if (!BASE) {
  throw new Error("Falta VITE_API_URL. Copia frontend/.env.example como .env.development (ver README).");
}
const CLAVE_TOKEN = "apurimac_token";

export class ApiError extends Error {
  constructor(mensaje, status, errores = {}) {
    super(mensaje);
    this.status = status;
    this.errores = errores; // errores por campo, ej. { nombre: "Muy corto" }
  }
}

// ---- Token de sesión (JWT) guardado en el navegador ----
export const token = {
  leer: () => localStorage.getItem(CLAVE_TOKEN),
  guardar: (t) => localStorage.setItem(CLAVE_TOKEN, t),
  borrar: () => localStorage.removeItem(CLAVE_TOKEN),
};

// La app registra aquí qué hacer cuando el servidor dice "sesión inválida o vencida"
let alSesionVencida = () => {};
export const registrarSesionVencida = (fn) => {
  alSesionVencida = fn;
};

async function pedir(ruta, { method = "GET", body } = {}) {
  const jwt = token.leer();
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (jwt) headers.Authorization = `Bearer ${jwt}`;

  let respuesta;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor. ¿Está encendido?", 0);
  }

  if (respuesta.status === 204) return null;
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    // 401 con token guardado = sesión vencida (en el login, un 401 es "clave incorrecta")
    if (respuesta.status === 401 && jwt && !ruta.startsWith("/auth/login")) alSesionVencida();
    throw new ApiError(datos.error || "Error inesperado.", respuesta.status, datos.errores);
  }
  return datos;
}

const query = (params) => {
  const limpio = Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== "todos");
  return limpio.length ? `?${new URLSearchParams(limpio)}` : "";
};

export const api = {
  // Autenticación
  registro: (datos) => pedir("/auth/registro", { method: "POST", body: datos }),
  login: (datos) => pedir("/auth/login", { method: "POST", body: datos }),
  me: () => pedir("/auth/me"),

  // Lugares (lectura pública; crear/editar/borrar solo admin)
  categorias: () => pedir("/categorias"),
  lugares: (filtros = {}) => pedir(`/lugares${query(filtros)}`),
  lugar: (id) => pedir(`/lugares/${id}`),
  crearLugar: (datos) => pedir("/lugares", { method: "POST", body: datos }),
  editarLugar: (id, datos) => pedir(`/lugares/${id}`, { method: "PUT", body: datos }),
  borrarLugar: (id) => pedir(`/lugares/${id}`, { method: "DELETE" }),

  // Reseñas
  crearResena: (lugarId, datos) => pedir(`/lugares/${lugarId}/resenas`, { method: "POST", body: datos }),
  borrarResena: (id) => pedir(`/resenas/${id}`, { method: "DELETE" }),

  // Favoritos (por usuario)
  favoritos: () => pedir("/favoritos"),
  agregarFavorito: (lugarId) => pedir(`/favoritos/${lugarId}`, { method: "PUT" }),
  quitarFavorito: (lugarId) => pedir(`/favoritos/${lugarId}`, { method: "DELETE" }),

  // Distritos
  distritos: () => pedir("/distritos"),
  distritosGeoJSON: () => pedir("/distritos/geojson"),
  distrito: (id) => pedir(`/distritos/${id}`),

  // Sugerencias
  crearSugerencia: (datos) => pedir("/sugerencias", { method: "POST", body: datos }),
  sugerencias: () => pedir("/sugerencias"),
  cambiarEstadoSugerencia: (id, estado) => pedir(`/sugerencias/${id}`, { method: "PATCH", body: { estado } }),
  borrarSugerencia: (id) => pedir(`/sugerencias/${id}`, { method: "DELETE" }),

  // Reservas y pagos (PayPal)
  reservasConfig: () => pedir("/reservas/config"),
  misReservas: () => pedir("/reservas/mias"),
  crearReserva: (datos) => pedir("/reservas", { method: "POST", body: datos }),
  capturarReserva: (id) => pedir(`/reservas/${id}/capturar`, { method: "POST" }),
  cancelarReserva: (id) => pedir(`/reservas/${id}/cancelar`, { method: "POST" }),
  reservas: () => pedir("/reservas"), // admin: todas + resumen
  liquidarReserva: (id) => pedir(`/reservas/${id}/liquidar`, { method: "PATCH" }),

  // Usuarios (admin)
  usuarios: () => pedir("/usuarios"),
  cambiarRol: (id, rol) => pedir(`/usuarios/${id}/rol`, { method: "PATCH", body: { rol } }),
};
