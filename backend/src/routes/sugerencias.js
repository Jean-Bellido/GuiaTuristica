import { Router } from "express";
import { filas, ejecutar } from "../db/pool.js";
import { validar, idNumerico } from "../middleware/validar.js";
import { autenticar, autenticarOpcional, exigirRol } from "../middleware/auth.js";
import { sugerenciaSchema, estadoSugerenciaSchema } from "../schemas.js";

const router = Router();

const COLUMNAS = `s.id, s.nombre, s.categoria_id AS categoria, s.distrito_id AS distritoId,
  d.nombre AS distrito, s.descripcion, s.email, s.estado, s.creado_en AS fecha`;

// Cualquiera puede sugerir (con o sin sesión)
router.post("/", autenticarOpcional, validar(sugerenciaSchema), async (req, res) => {
  const { nombre, categoria, distritoId, descripcion, email } = req.body;
  const { insertId } = await ejecutar(
    `INSERT INTO sugerencias (nombre, categoria_id, distrito_id, descripcion, email, usuario_id)
     VALUES (?,?,?,?,?,?)`,
    [nombre, categoria, distritoId, descripcion, email, req.usuario?.id ?? null]
  );
  res.status(201).json({ id: insertId, estado: "pendiente" });
});

// El resto es solo para administradores
router.use(autenticar, exigirRol("admin"));

router.get("/", async (req, res) => {
  res.json(
    await filas(`SELECT ${COLUMNAS} FROM sugerencias s JOIN distritos d ON d.id = s.distrito_id ORDER BY s.creado_en DESC, s.id DESC`)
  );
});

router.patch("/:id", idNumerico(), validar(estadoSugerenciaSchema), async (req, res) => {
  const existe = await filas("SELECT 1 FROM sugerencias WHERE id = ?", [req.params.id]);
  if (!existe.length) return res.status(404).json({ error: "Sugerencia no encontrada." });
  await ejecutar("UPDATE sugerencias SET estado = ? WHERE id = ?", [req.body.estado, req.params.id]);
  res.json({ id: Number(req.params.id), estado: req.body.estado });
});

router.delete("/:id", idNumerico(), async (req, res) => {
  const { affectedRows } = await ejecutar("DELETE FROM sugerencias WHERE id = ?", [req.params.id]);
  if (!affectedRows) return res.status(404).json({ error: "Sugerencia no encontrada." });
  res.status(204).end();
});

export default router;
