import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import authRouter from "./routes/auth.js";
import lugaresRouter from "./routes/lugares.js";
import resenasRouter from "./routes/resenas.js";
import favoritosRouter from "./routes/favoritos.js";
import sugerenciasRouter from "./routes/sugerencias.js";
import usuariosRouter from "./routes/usuarios.js";
import reservasRouter from "./routes/reservas.js";
import { categoriasRouter, distritosRouter } from "./routes/catalogos.js";
import { crearClientePaypal } from "./services/paypal.js";

// "paypal" se puede reemplazar (las pruebas usan uno falso para no tocar PayPal de verdad)
export function crearApp({ paypal = crearClientePaypal(config.pagos.paypal) } = {}) {
  const app = express();
  app.locals.paypal = paypal;

  // Detrás de un proxy (Render, Railway...) hace falta para ver la IP real del visitante
  if (config.produccion) app.set("trust proxy", 1);

  app.use(helmet()); // encabezados de seguridad HTTP
  app.use(
    cors({
      origin(origin, callback) {
        // Solo los orígenes de la lista reciben la cabecera Access-Control-Allow-Origin;
        // a los demás el navegador les bloquea la respuesta.
        callback(null, !origin || config.corsOrigins.includes(origin));
      },
    })
  );
  app.use(express.json({ limit: "100kb" }));

  // Freno contra fuerza bruta en login y registro
  const limitarAuth = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.limiteAuth,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." },
  });

  app.get("/api/health", (req, res) => res.json({ ok: true, version: "1.0.0" }));
  app.use("/api/auth", limitarAuth, authRouter);
  app.use("/api/categorias", categoriasRouter);
  app.use("/api/lugares", lugaresRouter);
  app.use("/api/resenas", resenasRouter);
  app.use("/api/distritos", distritosRouter);
  app.use("/api/favoritos", favoritosRouter);
  app.use("/api/sugerencias", sugerenciasRouter);
  app.use("/api/usuarios", usuariosRouter);
  app.use("/api/reservas", reservasRouter());

  app.use("/api", (req, res) => res.status(404).json({ error: "Ruta no encontrada." }));

  // Manejador central de errores (Express 5 envía aquí también los errores de funciones async)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    // Errores de PayPal (no configurado, rechazado, sin conexión): se explican al usuario
    if (err.name === "PagoError") return res.status(err.status).json({ error: err.message });
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "El cuerpo de la petición no es un JSON válido." });
    // Errores de MySQL más comunes
    if (err.errno === 1452)
      return res.status(400).json({ error: "Datos no válidos.", errores: { referencia: "La categoría o el distrito indicado no existe." } });
    if (err.errno === 3819) return res.status(400).json({ error: "Datos no válidos." });
    if (err.errno === 1062) return res.status(409).json({ error: "Ese registro ya existe." });

    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  });

  return app;
}
