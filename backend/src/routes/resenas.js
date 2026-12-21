import { Router } from "express";
import { filas, ejecutar } from "../db/pool.js";
import { obtenerResena } from "../db/consultas.js";
import { validar, idNumerico } from "../middleware/validar.js";
import { autenticar } from "../middleware/auth.js";
import { resenaSchema } from "../schemas.js";

const router = Router();
router.use(autenticar);

async function cargarResena(req, res, next) {
  const [resena] = await filas("SELECT id, usuario_id FROM resenas WHERE id = ?", [req.params.id]);
  if (!resena) return res.status(404).json({ error: "Reseña no encontrada." });
  req.resena = resena;
  next();
}

// Solo el autor puede editar; el autor o un admin pueden eliminar
const esAutor = (req) => req.resena.usuario_id === req.usuario.id;

router.put("/:id", idNumerico(), cargarResena, validar(resenaSchema), async (req, res) => {
  if (!esAutor(req)) return res.status(403).json({ error: "Solo puedes editar tus propias reseñas." });
  await ejecutar("UPDATE resenas SET comentario = ?, puntaje = ? WHERE id = ?", [req.body.comentario, req.body.puntaje, req.params.id]);
  res.json(await obtenerResena(req.params.id));
});

router.delete("/:id", idNumerico(), cargarResena, async (req, res) => {
  if (!esAutor(req) && req.usuario.rol !== "admin")
    return res.status(403).json({ error: "No puedes eliminar esta reseña." });
  await ejecutar("DELETE FROM resenas WHERE id = ?", [req.params.id]);
  res.status(204).end();
});

export default router;
