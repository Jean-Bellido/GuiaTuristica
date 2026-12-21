// Convierte las fotos de /imagenes-originales a WebP liviano y con varios tamaños.
//   1. Copia tu foto (JPG o PNG) a frontend/imagenes-originales/  (ej. hero.jpg)
//   2. Ejecuta:  npm run imagenes
//   3. Se generan en public/img/:  hero-640.webp, hero-1200.webp, hero-1920.webp
//      (y, para la portada, og-hero.jpg de 1200x630 para compartir en redes)
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ORIGEN = path.resolve(import.meta.dirname, "../imagenes-originales");
const DESTINO = path.resolve(import.meta.dirname, "../public/img");
const ANCHOS = [640, 1200, 1920];

await fs.mkdir(DESTINO, { recursive: true });
const archivos = (await fs.readdir(ORIGEN)).filter((f) => /\.(jpe?g|png)$/i.test(f));
if (!archivos.length) {
  console.log("No hay imágenes en imagenes-originales/ (usa .jpg o .png).");
  process.exit(0);
}

const kb = async (ruta) => `${((await fs.stat(ruta)).size / 1024).toFixed(1)} kB`;

for (const archivo of archivos) {
  const nombre = path.parse(archivo).name;
  const entrada = path.join(ORIGEN, archivo);
  const { width } = await sharp(entrada).metadata();
  console.log(`\n${archivo} (${await kb(entrada)}, ${width} px de ancho)`);

  for (const ancho of ANCHOS) {
    if (width && ancho > width) continue; // nunca agrandar una foto
    const salida = path.join(DESTINO, `${nombre}-${ancho}.webp`);
    await sharp(entrada).resize({ width: ancho }).webp({ quality: 72, effort: 5 }).toFile(salida);
    console.log(`  → ${path.basename(salida)}  ${await kb(salida)}`);
  }

  if (nombre === "hero") {
    const og = path.join(DESTINO, "og-hero.jpg");
    await sharp(entrada).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 80, mozjpeg: true }).toFile(og);
    console.log(`  → og-hero.jpg  ${await kb(og)}  (imagen para redes sociales, 1200x630)`);
  }
}
