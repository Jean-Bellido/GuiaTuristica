import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { filas } from "../db/pool.js";

export const firmarToken = (usuario) =>
  jwt.sign({ sub: usuario.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

// Lee el token del encabezado "Authorization: Bearer <token>" y carga al usuario
// desde la base de datos (así un cambio de rol o una cuenta borrada se notan al instante).
async function cargarUsuario(req) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");
  if (tipo !== "Bearer" || !token) return null;
  try {
    const { sub } = jwt.verify(token, config.jwtSecret);
    const [usuario] = await filas("SELECT id, nombre, email, rol FROM usuarios WHERE id = ?", [sub]);
    return usuario ?? null;
  } catch {
    return null; // token inválido o vencido
  }
}

// Exige sesión iniciada
export async function autenticar(req, res, next) {
  const usuario = await cargarUsuario(req);
  if (!usuario) return res.status(401).json({ error: "Debes iniciar sesión." });
  req.usuario = usuario;
  next();
}

// La sesión es opcional: si hay token válido, req.usuario existe; si no, sigue sin él
export async function autenticarOpcional(req, res, next) {
  req.usuario = (await cargarUsuario(req)) ?? undefined;
  next();
}

// Exige uno de los roles indicados (se usa después de autenticar)
export const exigirRol =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.usuario?.rol)) {
      return res.status(403).json({ error: "No tienes permiso para realizar esta acción." });
    }
    next();
  };
