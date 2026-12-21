// Genera robots.txt y sitemap.xml para el frontend.  Uso:  npm run seo:generar
// Lee SITE_URL (dominio público del sitio) y los lugares de la base de datos, así el sitemap
// siempre incluye todos los lugares. Escribe en ../frontend/public (o en la carpeta que indiques).
import fs from "node:fs/promises";
import path from "node:path";
import "dotenv/config";
import { pool, filas } from "../db/pool.js";

const sitio = (process.env.SITE_URL || "https://guia-apurimac.pe").replace(/\/$/, "");
if (!process.env.SITE_URL) {
  console.warn(`⚠️  SITE_URL no está definido en .env: se usa el dominio de ejemplo ${sitio}`);
}
const destino = path.resolve(process.argv[2] || path.join(import.meta.dirname, "../../../frontend/public"));

const escapar = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

try {
  const lugares = await filas("SELECT id FROM lugares ORDER BY id");
  const rutas = ["/", "/mapa", "/lugares", "/sugerir", "/privacidad", ...lugares.map((l) => `/lugares/${l.id}`)];

  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    rutas.map((r) => `  <url><loc>${escapar(sitio + r)}</loc></url>`).join("\n") +
    `\n</urlset>\n`;

  // Las páginas privadas no aportan a buscadores; el resto se puede rastrear
  const robots =
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /mis-reservas\n\nSitemap: ${sitio}/sitemap.xml\n`;

  await fs.mkdir(destino, { recursive: true });
  await fs.writeFile(path.join(destino, "sitemap.xml"), sitemap);
  await fs.writeFile(path.join(destino, "robots.txt"), robots);
  console.log(`✅ robots.txt y sitemap.xml (${rutas.length} páginas) generados en ${destino}`);
} catch (err) {
  console.error("❌ No se pudo generar el SEO:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
