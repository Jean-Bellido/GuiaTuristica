import { Router } from "express";
import { filas, ejecutar } from "../db/pool.js";
import { validar, idNumerico } from "../middleware/validar.js";
import { autenticar, exigirRol } from "../middleware/auth.js";
import { rolSchema } from "../schemas.js";

const router = Router();
router.use(autenticar, exigirRol("admin"));

router.get("/", async (req, res) => {
  res.json(await filas("SELECT id, nombre, email, rol, creado_en AS fecha FROM usuarios ORDER BY id"));
});

router.patch("/:id/rol", idNumerico(), validar(rolSchema), async (req, res) => {
  // Evita que el último admin se quite el permiso a sí mismo y deje el sistema sin administrador
  if (Number(req.params.id) === req.usuario.id)
    return res.status(400).json({ error: "No puedes cambiar tu propio rol." });
  const [existe] = await filas("SELECT id FROM usuarios WHERE id = ?", [req.params.id]);
  if (!existe) return res.status(404).json({ error: "Usuario no encontrado." });
  await ejecutar("UPDATE usuarios SET rol = ? WHERE id = ?", [req.body.rol, req.params.id]);
  const [usuario] = await filas("SELECT id, nombre, email, rol FROM usuarios WHERE id = ?", [req.params.id]);
  res.json(usuario);
});

export default router;
