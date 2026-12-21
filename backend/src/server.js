import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { crearApp } from "./app.js";

try {
  await pool.query("SELECT 1");
} catch (err) {
  console.error("❌ No se pudo conectar a MySQL:", err.message);
  console.error("   Revisa DB_HOST, DB_USER, DB_PASSWORD y DB_NAME en tu .env, que MySQL esté encendido, y ejecuta: npm run db:init.");
  process.exit(1);
}

const servidor = crearApp().listen(config.port, () => {
  console.log(`API lista en http://localhost:${config.port}/api`);
});

// Cierre ordenado cuando el hosting reinicia o detiene el servicio
for (const senal of ["SIGINT", "SIGTERM"]) {
  process.on(senal, () => servidor.close(() => pool.end().then(() => process.exit(0))));
}
