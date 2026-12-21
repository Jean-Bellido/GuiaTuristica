// Consultas SQL reutilizables
import { filas } from "./pool.js";

// La valoración es el promedio de las reseñas; si el lugar aún no tiene, se usa la editorial.
export const SELECT_LUGAR = `
  SELECT l.id, l.nombre, l.categoria_id AS categoria, l.provincia,
         l.distrito_id AS distritoId, d.nombre AS distrito,
         l.descripcion, l.lat, l.lng, l.imagen, l.horario,
         l.precio, l.destacado,
         COALESCE((SELECT ROUND(AVG(r.puntaje), 1) FROM resenas r WHERE r.lugar_id = l.id), l.rating) AS rating,
         (SELECT COUNT(*) FROM resenas r WHERE r.lugar_id = l.id) AS totalResenas
  FROM lugares l
  JOIN distritos d ON d.id = l.distrito_id`;

export async function obtenerLugar(id) {
  const [lugar] = await filas(`${SELECT_LUGAR} WHERE l.id = ?`, [id]);
  return lugar ?? null;
}

const COLUMNAS_RESENA = "id, autor, comentario, puntaje, creado_en AS fecha, usuario_id AS usuarioId";

export const obtenerResenas = (lugarId) =>
  filas(`SELECT ${COLUMNAS_RESENA} FROM resenas WHERE lugar_id = ? ORDER BY creado_en DESC, id DESC`, [lugarId]);

export async function obtenerResena(id) {
  const [resena] = await filas(`SELECT ${COLUMNAS_RESENA} FROM resenas WHERE id = ?`, [id]);
  return resena ?? null;
}

// Códigos de error de MySQL que el servidor sabe traducir
export const ERR_DUPLICADO = 1062; // ER_DUP_ENTRY
export const ERR_REFERENCIA = 1452; // ER_NO_REFERENCED_ROW_2 (la categoría o el distrito no existe)
export const ERR_CHECK = 3819; // ER_CHECK_CONSTRAINT_VIOLATED
