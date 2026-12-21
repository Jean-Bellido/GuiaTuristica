import { Router } from "express";
import bcrypt from "bcryptjs";
import { filas, ejecutar } from "../db/pool.js";
import { ERR_DUPLICADO } from "../db/consultas.js";
import { validar } from "../middleware/validar.js";
import { autenticar, firmarToken } from "../middleware/auth.js";
import { registroSchema, loginSchema } from "../schemas.js";

const router = Router();
const COSTO_HASH = 10; // rondas de bcrypt: más alto = más seguro pero más lento

// Hash de relleno para que el login tarde igual exista o no el correo
const HASH_FALSO = bcrypt.hashSync("relleno-contra-timing", COSTO_HASH);

const publico = ({ id, nombre, email, rol }) => ({ id, nombre, email, rol });

// POST /api/auth/registro  -> siempre crea usuarios con rol "usuario"
router.post("/registro", validar(registroSchema), async (req, res) => {
  const { nombre, email, password } = req.body;
  const hash = await bcrypt.hash(password, COSTO_HASH);

  let resultado;
  try {
    resultado = await ejecutar("INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)", [nombre, email, hash]);
  } catch (err) {
    // La columna email es UNIQUE: MySQL rechaza el correo repetido
    if (err.errno === ERR_DUPLICADO) {
      return res.status(409).json({ error: "Datos no válidos.", errores: { email: "Ese correo ya está registrado." } });
    }
    throw err;
  }
  const usuario = { id: resultado.insertId, nombre, email, rol: "usuario" };
  res.status(201).json({ token: firmarToken(usuario), usuario });
});

// POST /api/auth/login
router.post("/login", validar(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const [usuario] = await filas("SELECT * FROM usuarios WHERE email = ?", [email]);

  const correcta = await bcrypt.compare(password, usuario?.password_hash ?? HASH_FALSO);
  // Mismo mensaje si falla el correo o la contraseña: no revelamos qué correos existen
  if (!usuario || !correcta) return res.status(401).json({ error: "Correo o contraseña incorrectos." });

  res.json({ token: firmarToken(usuario), usuario: publico(usuario) });
});

// GET /api/auth/me -> datos del usuario de la sesión
router.get("/me", autenticar, (req, res) => res.json({ usuario: req.usuario }));

export default router;
