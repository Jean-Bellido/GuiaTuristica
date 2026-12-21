import { Router } from "express";
import { filas, ejecutar } from "../db/pool.js";
import { idNumerico } from "../middleware/validar.js";
import { autenticar } from "../middleware/auth.js";

const router = Router();
router.use(autenticar);

// GET /api/favoritos -> ids de los lugares favoritos del usuario
router.get("/", async (req, res) => {
  const resultado = await filas("SELECT lugar_id FROM favoritos WHERE usuario_id = ? ORDER BY creado_en", [req.usuario.id]);
  res.json(resultado.map((r) => r.lugar_id));
});

// PUT /api/favoritos/:lugarId -> agregar (si ya estaba, no pasa nada)
router.put("/:lugarId", idNumerico("lugarId"), async (req, res) => {
  const existe = await filas("SELECT 1 FROM lugares WHERE id = ?", [req.params.lugarId]);
  if (!existe.length) return res.status(404).json({ error: "Lugar no encontrado." });
  await ejecutar(
    "INSERT INTO favoritos (usuario_id, lugar_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE usuario_id = usuario_id",
    [req.usuario.id, req.params.lugarId]
  );
  res.status(204).end();
});

// DELETE /api/favoritos/:lugarId -> quitar
router.delete("/:lugarId", idNumerico("lugarId"), async (req, res) => {
  await ejecutar("DELETE FROM favoritos WHERE usuario_id = ? AND lugar_id = ?", [req.usuario.id, req.params.lugarId]);
  res.status(204).end();
});

export default router;
