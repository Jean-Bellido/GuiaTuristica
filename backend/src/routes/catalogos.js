import { Router } from "express";
import { filas } from "../db/pool.js";
import { SELECT_LUGAR } from "../db/consultas.js";

// Las columnas JSON llegan ya convertidas en MySQL, pero MariaDB las entrega como texto
const comoJson = (v) => (typeof v === "string" ? JSON.parse(v) : v);

export const categoriasRouter = Router();
categoriasRouter.get("/", async (req, res) => {
  res.json(await filas("SELECT id, nombre FROM categorias ORDER BY nombre"));
});

export const distritosRouter = Router();

// GET /api/distritos -> lista liviana (sin geometrías)
distritosRouter.get("/", async (req, res) => {
  res.json(await filas("SELECT id, nombre, provincia, capital FROM distritos ORDER BY nombre"));
});

// GET /api/distritos/geojson -> FeatureCollection para pintar el mapa
distritosRouter.get("/geojson", async (req, res) => {
  const distritos = await filas("SELECT id, nombre, provincia, capital, geometria FROM distritos ORDER BY id");
  res.json({
    type: "FeatureCollection",
    features: distritos.map(({ geometria, ...propiedades }) => ({
      type: "Feature",
      properties: propiedades,
      geometry: comoJson(geometria),
    })),
  });
});

// GET /api/distritos/:id -> ficha completa
distritosRouter.get("/:id", async (req, res) => {
  if (!/^\d{6}$/.test(req.params.id)) return res.status(404).json({ error: "Distrito no encontrado." });
  const [distrito] = await filas(
    `SELECT d.id, d.nombre, d.provincia, d.capital, d.recursos, d.verificar, p.celebraciones
     FROM distritos d JOIN provincias p ON p.nombre = d.provincia WHERE d.id = ?`,
    [req.params.id]
  );
  if (!distrito) return res.status(404).json({ error: "Distrito no encontrado." });
  const lugares = await filas(`${SELECT_LUGAR} WHERE l.distrito_id = ? ORDER BY l.id`, [req.params.id]);
  res.json({ ...distrito, recursos: comoJson(distrito.recursos), lugares });
});
