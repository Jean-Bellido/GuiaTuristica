// Crea la base de datos GuiaTuristicaBD, sus tablas y carga los datos iniciales.  Uso:  npm run db:init
// Es seguro ejecutarlo varias veces: no duplica datos ni borra lo que ya existe.
import fs from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { config } from "../config.js";
import { pool, opciones } from "./pool.js";

const leerJson = async (nombre) =>
  JSON.parse(await fs.readFile(path.resolve(import.meta.dirname, "../../seed", `${nombre}.json`), "utf8"));

export async function inicializarBD({ crearAdmin = true } = {}) {
  // 1) Crear la base si no existe (se conecta al servidor sin elegir base todavía)
  const servidor = await mysql.createConnection({ ...opciones, multipleStatements: true });
  try {
    await servidor.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.db.nombre}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    // En hostings con la base ya creada, el usuario puede no tener permiso para crearla: se continúa
    console.warn(`⚠️  No se pudo crear la base (${err.message}). Se asume que ya existe.`);
  }

  // 2) Crear las tablas con el archivo GuiaTuristicaBD.sql
  //    (se quitan CREATE DATABASE y USE del archivo para respetar DB_NAME del .env)
  const sql = (await fs.readFile(path.resolve(import.meta.dirname, "GuiaTuristicaBD.sql"), "utf8")).replace(
    /^\s*(CREATE DATABASE|USE)\b[^;]*;/gim,
    ""
  );
  await servidor.query(`USE \`${config.db.nombre}\``);
  await servidor.query(sql);
  await servidor.end();

  // 3) Cargar los datos iniciales
  const [categorias, distritos, geometrias, celebraciones, lugares] = await Promise.all([
    leerJson("categorias"), leerJson("distritos"), leerJson("geometrias"), leerJson("celebraciones"), leerJson("lugares"),
  ]);

  const cn = await pool.getConnection();
  try {
    await cn.beginTransaction();

    for (const c of categorias)
      await cn.query("INSERT INTO categorias (id, nombre) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = id", [c.id, c.nombre]);

    for (const [provincia, texto] of Object.entries(celebraciones))
      await cn.query("INSERT INTO provincias (nombre, celebraciones) VALUES (?, ?) ON DUPLICATE KEY UPDATE nombre = nombre", [provincia, texto]);

    for (const d of distritos)
      await cn.query(
        `INSERT INTO distritos (id, nombre, provincia, capital, recursos, verificar, geometria)
         VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = id`,
        [d.id, d.nombre, d.provincia, d.capital, JSON.stringify(d.recursos), d.verificar, JSON.stringify(geometrias[d.id])]
      );

    // Los lugares solo se cargan si la tabla está vacía (así no reaparecen los que el admin borró)
    const [[{ total }]] = await cn.query("SELECT COUNT(*) AS total FROM lugares");
    if (total === 0) {
      for (const l of lugares) {
        // Se insertan con su id original; MySQL continúa el AUTO_INCREMENT desde el mayor
        await cn.query(
          `INSERT INTO lugares (id, nombre, categoria_id, provincia, distrito_id, descripcion, lat, lng, imagen, horario, precio, rating, destacado)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [l.id, l.nombre, l.categoria, l.provincia, l.distritoId, l.descripcion, l.lat, l.lng, l.imagen, l.horario, l.precio, l.rating, l.destacado]
        );
        for (const r of l.resenas)
          await cn.query(
            "INSERT INTO resenas (lugar_id, autor, comentario, puntaje, creado_en) VALUES (?,?,?,?,?)",
            [l.id, r.autor, r.comentario, r.puntaje, new Date(r.fecha)]
          );
      }
    }

    await cn.commit();
  } catch (err) {
    await cn.rollback();
    throw err;
  } finally {
    cn.release();
  }

  if (crearAdmin) await crearAdministrador();
}

async function crearAdministrador() {
  const { ADMIN_NOMBRE = "Administrador", ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.warn("⚠️  ADMIN_EMAIL / ADMIN_PASSWORD no están definidos: no se creó ningún administrador.");
    return;
  }
  const email = ADMIN_EMAIL.toLowerCase();
  const [existe] = await pool.query("SELECT id FROM usuarios WHERE email = ?", [email]);
  if (existe.length) {
    console.log(`ℹ️  El administrador ${email} ya existía.`);
    return;
  }
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await pool.query("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES (?, ?, ?, 'admin')", [ADMIN_NOMBRE, email, hash]);
  console.log(`✅ Administrador creado: ${email}`);
}

// Se ejecuta solo cuando se llama directamente:  node src/db/init.js
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  inicializarBD()
    .then(() => console.log(`✅ Base de datos ${config.db.nombre} lista.`))
    .catch((err) => {
      console.error("❌ No se pudo inicializar la base de datos:", err.message);
      console.error("   Revisa DB_HOST, DB_USER y DB_PASSWORD en tu .env y que MySQL esté encendido.");
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
