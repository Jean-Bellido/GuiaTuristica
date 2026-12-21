import { Router } from "express";
import { filas, ejecutar } from "../db/pool.js";
import { SELECT_LUGAR, obtenerLugar, obtenerResenas, obtenerResena, ERR_DUPLICADO } from "../db/consultas.js";
import { validar, idNumerico } from "../middleware/validar.js";
import { autenticar, exigirRol } from "../middleware/auth.js";
import { lugarSchema, resenaSchema } from "../schemas.js";

const router = Router();
const soloAdmin = [autenticar, exigirRol("admin")];

// Convierte los campos del cuerpo (camelCase) en parámetros de INSERT/UPDATE
const paramsLugar = (d) => [
  d.nombre, d.categoria, d.provincia, d.distritoId, d.descripcion,
  d.lat, d.lng, d.imagen, d.horario, d.precio, d.rating, d.destacado,
];

// En LIKE, los símbolos % y _ son comodines: se escapan para que se busquen tal cual
const escaparLike = (t) => t.replace(/[\\%_]/g, "\\$&");

// GET /api/lugares?categoria=&q=&destacado=true&ids=1,2
router.get("/", async (req, res) => {
  const { categoria, q, destacado, ids } = req.query;
  const condiciones = [];
  const params = [];

  if (categoria && categoria !== "todos") {
    condiciones.push("l.categoria_id = ?");
    params.push(String(categoria));
  }
  if (destacado === "true") condiciones.push("l.destacado = TRUE");
  if (ids) {
    const lista = String(ids).split(",").filter((x) => /^\d{1,9}$/.test(x)).map(Number);
    if (lista.length) {
      condiciones.push("l.id IN (?)"); // mysql2 expande el arreglo: IN (1, 2)
      params.push(lista);
    } else {
      condiciones.push("1 = 0");
    }
  }
  if (q) {
    // La colación utf8mb4_unicode_ci ignora mayúsculas y tildes: "sondor" encuentra "Sóndor"
    const patron = `%${escaparLike(String(q).slice(0, 80))}%`;
    condiciones.push("(l.nombre LIKE ? OR d.nombre LIKE ?)");
    params.push(patron, patron);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
  res.json(await filas(`${SELECT_LUGAR} ${where} ORDER BY l.id`, params));
});

router.get("/:id", idNumerico(), async (req, res) => {
  const lugar = await obtenerLugar(req.params.id);
  if (!lugar) return res.status(404).json({ error: "Lugar no encontrado." });
  res.json({ ...lugar, resenas: await obtenerResenas(lugar.id) });
});

// ---- CRUD protegido: solo administradores ----
router.post("/", soloAdmin, validar(lugarSchema), async (req, res) => {
  const { insertId } = await ejecutar(
    `INSERT INTO lugares (nombre, categoria_id, provincia, distrito_id, descripcion, lat, lng, imagen, horario, precio, rating, destacado)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    paramsLugar(req.body)
  );
  res.status(201).json({ ...(await obtenerLugar(insertId)), resenas: [] });
});

router.put("/:id", idNumerico(), soloAdmin, validar(lugarSchema), async (req, res) => {
  if (!(await obtenerLugar(req.params.id))) return res.status(404).json({ error: "Lugar no encontrado." });
  await ejecutar(
    `UPDATE lugares SET nombre=?, categoria_id=?, provincia=?, distrito_id=?, descripcion=?,
                        lat=?, lng=?, imagen=?, horario=?, precio=?, rating=?, destacado=?
     WHERE id = ?`,
    [...paramsLugar(req.body), req.params.id]
  );
  res.json({ ...(await obtenerLugar(req.params.id)), resenas: await obtenerResenas(req.params.id) });
});

router.delete("/:id", idNumerico(), soloAdmin, async (req, res) => {
  const { affectedRows } = await ejecutar("DELETE FROM lugares WHERE id = ?", [req.params.id]);
  if (!affectedRows) return res.status(404).json({ error: "Lugar no encontrado." });
  res.status(204).end();
});

// ---- Reseñas de un lugar ----
router.get("/:id/resenas", idNumerico(), async (req, res) => {
  const lugar = await obtenerLugar(req.params.id);
  if (!lugar) return res.status(404).json({ error: "Lugar no encontrado." });
  res.json(await obtenerResenas(lugar.id));
});

// Cualquier usuario con sesión puede reseñar (una vez por lugar)
router.post("/:id/resenas", idNumerico(), autenticar, validar(resenaSchema), async (req, res) => {
  const lugar = await obtenerLugar(req.params.id);
  if (!lugar) return res.status(404).json({ error: "Lugar no encontrado." });

  const { comentario, puntaje } = req.body;
  let resultado;
  try {
    resultado = await ejecutar(
      "INSERT INTO resenas (lugar_id, usuario_id, autor, comentario, puntaje) VALUES (?, ?, ?, ?, ?)",
      [lugar.id, req.usuario.id, req.usuario.nombre, comentario, puntaje]
    );
  } catch (err) {
    // UNIQUE (lugar_id, usuario_id): ya existe una reseña de este usuario en este lugar
    if (err.errno === ERR_DUPLICADO)
      return res.status(409).json({ error: "Ya reseñaste este lugar. Edita o elimina tu reseña." });
    throw err;
  }
  res.status(201).json(await obtenerResena(resultado.insertId));
});

export default router;
