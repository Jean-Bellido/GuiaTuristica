import mysql from "mysql2/promise";
import { config } from "../config.js";

// Opciones comunes de conexión a MySQL
export const opciones = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,
  charset: "utf8mb4",
  timezone: "Z", // las fechas se guardan y leen en UTC
  decimalNumbers: true, // los DECIMAL (precio, rating) llegan como número y no como texto
  // MySQL no tiene tipo booleano: guarda TINYINT(1). Aquí lo devolvemos como true/false.
  typeCast(campo, siguiente) {
    if (campo.type === "TINY" && campo.length === 1) {
      const v = campo.string();
      return v === null ? null : v === "1";
    }
    return siguiente();
  },
};

export const pool = mysql.createPool({
  ...opciones,
  database: config.db.nombre,
  waitForConnections: true,
  connectionLimit: 10,
});

// Cada conexión trabaja en UTC, igual que las fechas que lee el servidor
pool.pool.on("connection", (conexion) => conexion.query("SET time_zone = '+00:00'"));

// Siempre consultas con marcadores "?":   filas("... WHERE id = ?", [id])
// mysql2 escapa los valores; nunca se concatenan datos del usuario dentro del texto SQL (evita inyección SQL).

// SELECT: devuelve el arreglo de filas
export async function filas(sql, params) {
  const [resultado] = await pool.query(sql, params);
  return resultado;
}

// INSERT / UPDATE / DELETE: devuelve { insertId, affectedRows }
export async function ejecutar(sql, params) {
  const [resultado] = await pool.query(sql, params);
  return resultado;
}
