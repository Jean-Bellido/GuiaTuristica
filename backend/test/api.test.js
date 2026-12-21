// Pruebas de integración de la API (necesita MySQL).
// Usan una base SEPARADA (GuiaTuristicaBD_test) con las mismas credenciales de tu .env.
// Puedes cambiar el nombre con TEST_DB_NAME (debe contener "test": la prueba la borra y la recrea).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import mysql from "mysql2/promise";

const NOMBRE_PRUEBAS = process.env.TEST_DB_NAME || "GuiaTuristicaBD_test";
if (!/test/i.test(NOMBRE_PRUEBAS)) {
  throw new Error("Por seguridad, la base de pruebas debe tener 'test' en su nombre.");
}
process.env.DB_NAME = NOMBRE_PRUEBAS;
// Valores aleatorios en cada ejecución: no hay secretos escritos en el código
const ADMIN_PASS = randomBytes(9).toString("hex") + "A1";
const CLAVE = randomBytes(6).toString("hex") + "Aa1"; // contraseña de los usuarios de prueba
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.ADMIN_EMAIL = "admin@test.pe";
process.env.ADMIN_PASSWORD = ADMIN_PASS;
process.env.RATE_LIMIT_AUTH = "1000";

const { config } = await import("../src/config.js");
const { pool, filas, opciones } = await import("../src/db/pool.js");
const { inicializarBD } = await import("../src/db/init.js");
const { crearApp } = await import("../src/app.js");
const { PagoError } = await import("../src/services/paypal.js");

// PayPal falso: las pruebas nunca llaman a PayPal de verdad. Guarda lo que el servidor le pide.
const paypalFalso = {
  configurado: true,
  clientId: "cliente-publico-de-prueba",
  modo: "sandbox",
  ordenes: new Map(),
  reembolsos: [],
  rechazar: false, // true = simula que el pagador no aprobó / su tarjeta fue rechazada
  fallarAlCrear: false,
  async crearOrden({ montoUsd, referencia }) {
    if (this.fallarAlCrear) throw new PagoError("PayPal no pudo crear la orden de pago.", 502);
    const id = `ORDEN-${referencia}`;
    this.ordenes.set(id, { montoUsd });
    return { id };
  },
  async capturarOrden(id) {
    if (this.rechazar) throw new PagoError("PayPal rechazó el pago o aún no fue aprobado. No se te cobró nada.", 402);
    const o = this.ordenes.get(id);
    return { completado: true, captureId: `CAP-${id}`, montoCentavos: Math.round(o.montoUsd * 100), moneda: "USD" };
  },
  async reembolsar(captureId, { montoUsd }) {
    this.reembolsos.push({ captureId, montoUsd });
    return { estado: "COMPLETED" };
  },
};

let server, base;
before(async () => {
  // Base limpia: se borra y se vuelve a crear con el mismo código de producción (db:init)
  const servidor = await mysql.createConnection(opciones);
  await servidor.query(`DROP DATABASE IF EXISTS \`${config.db.nombre}\``);
  await servidor.end();
  await inicializarBD();
  server = crearApp({ paypal: paypalFalso }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await pool.end();
});

const pedir = (ruta, { metodo = "GET", body, token, headers } = {}) =>
  fetch(base + ruta, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

const registrar = async (nombre, email, password = CLAVE) => {
  const r = await pedir("/auth/registro", { metodo: "POST", body: { nombre, email, password } });
  return { status: r.status, ...(await r.json()) };
};
const loginAdmin = async () =>
  (await (await pedir("/auth/login", { metodo: "POST", body: { email: "admin@test.pe", password: ADMIN_PASS } })).json()).token;

const lugarValido = {
  nombre: "Mirador de prueba",
  categoria: "naturaleza",
  provincia: "Abancay",
  distritoId: "030101",
  descripcion: "Un mirador de prueba con vista a toda la ciudad.",
  lat: -13.63,
  lng: -72.88,
  precio: 5,
};

// ---------- Autenticación ----------
test("registro crea usuario con rol 'usuario' y guarda el hash, no la contraseña", async () => {
  const r = await registrar("Ana", "ana@test.pe");
  assert.equal(r.status, 201);
  assert.equal(r.usuario.rol, "usuario");
  assert.ok(r.token);
  const [fila] = await filas("SELECT password_hash FROM usuarios WHERE email = 'ana@test.pe'");
  assert.notEqual(fila.password_hash, CLAVE);
  assert.match(fila.password_hash, /^\$2[aby]\$10\$/); // formato bcrypt
});

test("registro no permite elegirse el rol admin", async () => {
  const r = await pedir("/auth/registro", {
    metodo: "POST",
    body: { nombre: "Hacker", email: "hacker@test.pe", password: CLAVE, rol: "admin" },
  });
  assert.equal((await r.json()).usuario.rol, "usuario");
});

test("registro valida datos y rechaza correos repetidos", async () => {
  const debil = await registrar("Bo", "bo@test.pe", "corta");
  assert.equal(debil.status, 400);
  assert.ok(debil.errores.password);
  const repetido = await registrar("Ana 2", "ANA@test.pe");
  assert.equal(repetido.status, 409);
});

test("login correcto, incorrecto y /me", async () => {
  const ok = await pedir("/auth/login", { metodo: "POST", body: { email: "ana@test.pe", password: CLAVE } });
  assert.equal(ok.status, 200);
  const { token } = await ok.json();
  const me = await (await pedir("/auth/me", { token })).json();
  assert.equal(me.usuario.email, "ana@test.pe");
  assert.equal(me.usuario.password_hash, undefined);

  const mala = await pedir("/auth/login", { metodo: "POST", body: { email: "ana@test.pe", password: "otra" } });
  const noExiste = await pedir("/auth/login", { metodo: "POST", body: { email: "nadie@test.pe", password: "otra" } });
  assert.equal(mala.status, 401);
  assert.equal(noExiste.status, 401);
  assert.equal((await mala.json()).error, (await noExiste.json()).error); // mismo mensaje
});

test("token falso o ausente da 401", async () => {
  assert.equal((await pedir("/auth/me")).status, 401);
  assert.equal((await pedir("/auth/me", { token: "abc.def.ghi" })).status, 401);
});

// ---------- Lugares ----------
test("lectura pública: lista, filtros y detalle", async () => {
  const todos = await (await pedir("/lugares")).json();
  assert.equal(todos.length, 10);
  assert.equal(typeof todos[0].precio, "number");
  assert.equal(typeof todos[0].destacado, "boolean"); // MySQL guarda 0/1; la API devuelve true/false
  const nat = await (await pedir("/lugares?categoria=naturaleza")).json();
  assert.ok(nat.length > 0 && nat.every((l) => l.categoria === "naturaleza"));
  assert.equal((await (await pedir("/lugares?q=choquequ")).json()).length, 1);
  assert.equal((await (await pedir("/lugares?q=" + encodeURIComponent("Sóndor"))).json()).length, 1);
  assert.equal((await (await pedir("/lugares?q=sondor")).json()).length, 1); // sin tilde también
  assert.equal((await (await pedir("/lugares?ids=1,2,abc")).json()).length, 2);
  const detalle = await (await pedir("/lugares/1")).json();
  assert.equal(detalle.nombre, "Choquequirao");
  assert.equal(detalle.distrito, "San Pedro de Cachora");
  assert.ok(detalle.resenas.length >= 1);
  assert.equal((await pedir("/lugares/9999")).status, 404);
  assert.equal((await pedir("/lugares/abc")).status, 404);
});

test("búsqueda resiste inyección SQL", async () => {
  const r = await pedir("/lugares?q=" + encodeURIComponent("'; DROP TABLE lugares; --"));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), []);
  assert.equal((await (await pedir("/lugares")).json()).length, 10); // la tabla sigue ahí
});

test("CRUD de lugares: sin sesión 401, usuario normal 403, admin OK", async () => {
  assert.equal((await pedir("/lugares", { metodo: "POST", body: lugarValido })).status, 401);

  const { token: tokenUsuario } = await registrar("Luis", "luis@test.pe");
  assert.equal((await pedir("/lugares", { metodo: "POST", body: lugarValido, token: tokenUsuario })).status, 403);
  assert.equal((await pedir("/lugares/1", { metodo: "DELETE", token: tokenUsuario })).status, 403);

  const admin = await loginAdmin();
  const crear = await pedir("/lugares", { metodo: "POST", body: lugarValido, token: admin });
  assert.equal(crear.status, 201);
  const nuevo = await crear.json();
  assert.equal(nuevo.distrito, "Abancay");

  const edit = await pedir(`/lugares/${nuevo.id}`, { metodo: "PUT", body: { ...lugarValido, nombre: "Mirador editado", precio: 8.5 }, token: admin });
  const editado = await edit.json();
  assert.equal(editado.nombre, "Mirador editado");
  assert.equal(editado.precio, 8.5);

  assert.equal((await pedir(`/lugares/${nuevo.id}`, { metodo: "DELETE", token: admin })).status, 204);
  assert.equal((await pedir(`/lugares/${nuevo.id}`)).status, 404);
  assert.equal((await pedir(`/lugares/${nuevo.id}`, { metodo: "DELETE", token: admin })).status, 404);
});

test("validación de lugares: datos malos y referencias inexistentes", async () => {
  const admin = await loginAdmin();
  const mal = await pedir("/lugares", { metodo: "POST", body: { ...lugarValido, nombre: "ab", lat: "x", precio: -5 }, token: admin });
  assert.equal(mal.status, 400);
  const { errores } = await mal.json();
  assert.ok(errores.nombre && errores.lat && errores.precio);

  const sinCategoria = await pedir("/lugares", { metodo: "POST", body: { ...lugarValido, categoria: "inventada" }, token: admin });
  assert.equal(sinCategoria.status, 400);
});

// ---------- Reseñas ----------
test("reseñas: requieren sesión, una por usuario, recalculan valoración y se pueden borrar", async () => {
  const sinSesion = await pedir("/lugares/5/resenas", { metodo: "POST", body: { comentario: "Muy buen lugar", puntaje: 4 } });
  assert.equal(sinSesion.status, 401);

  const { token: t1 } = await registrar("Rosa", "rosa@test.pe");
  const { token: t2 } = await registrar("Pedro", "pedro@test.pe");
  const body = { comentario: "Excelente lugar para visitar.", puntaje: 2 };

  const r = await pedir("/lugares/5/resenas", { metodo: "POST", body, token: t1 });
  assert.equal(r.status, 201);
  const resena = await r.json();
  assert.equal(resena.autor, "Rosa"); // el autor sale de la sesión, no del cuerpo
  assert.equal((await (await pedir("/lugares/5")).json()).rating, 2);

  assert.equal((await pedir("/lugares/5/resenas", { metodo: "POST", body, token: t1 })).status, 409);
  assert.equal((await pedir("/lugares/5/resenas", { metodo: "POST", body: { comentario: "x", puntaje: 9 }, token: t2 })).status, 400);

  // otro usuario no puede editar ni borrar la reseña ajena
  assert.equal((await pedir(`/resenas/${resena.id}`, { metodo: "PUT", body, token: t2 })).status, 403);
  assert.equal((await pedir(`/resenas/${resena.id}`, { metodo: "DELETE", token: t2 })).status, 403);

  // el autor sí puede editar
  const edit = await pedir(`/resenas/${resena.id}`, { metodo: "PUT", body: { comentario: "Ahora me gustó mucho más.", puntaje: 5 }, token: t1 });
  assert.equal((await edit.json()).puntaje, 5);

  // el admin puede borrar reseñas ajenas
  const admin = await loginAdmin();
  assert.equal((await pedir(`/resenas/${resena.id}`, { metodo: "DELETE", token: admin })).status, 204);
  assert.equal((await (await pedir("/lugares/5")).json()).totalResenas, 0);
});

// ---------- Favoritos ----------
test("favoritos son privados por usuario", async () => {
  assert.equal((await pedir("/favoritos")).status, 401);
  const { token: t1 } = await registrar("Fav Uno", "fav1@test.pe");
  const { token: t2 } = await registrar("Fav Dos", "fav2@test.pe");

  assert.equal((await pedir("/favoritos/3", { metodo: "PUT", token: t1 })).status, 204);
  assert.equal((await pedir("/favoritos/3", { metodo: "PUT", token: t1 })).status, 204); // idempotente
  assert.equal((await pedir("/favoritos/9999", { metodo: "PUT", token: t1 })).status, 404);
  assert.deepEqual(await (await pedir("/favoritos", { token: t1 })).json(), [3]);
  assert.deepEqual(await (await pedir("/favoritos", { token: t2 })).json(), []);
  assert.equal((await pedir("/favoritos/3", { metodo: "DELETE", token: t1 })).status, 204);
  assert.deepEqual(await (await pedir("/favoritos", { token: t1 })).json(), []);
});

// ---------- Sugerencias y usuarios (admin) ----------
test("sugerencias: cualquiera envía, solo admin revisa", async () => {
  const body = { nombre: "Cascada oculta", categoria: "naturaleza", distritoId: "030101", descripcion: "Una cascada poco conocida cerca de la ciudad.", email: "a@b.com" };
  const ok = await pedir("/sugerencias", { metodo: "POST", body });
  assert.equal(ok.status, 201);
  const { id } = await ok.json();
  assert.equal((await pedir("/sugerencias", { metodo: "POST", body: { nombre: "x" } })).status, 400);

  assert.equal((await pedir("/sugerencias")).status, 401);
  const { token: tUsuario } = await registrar("Curioso", "curioso@test.pe");
  assert.equal((await pedir("/sugerencias", { token: tUsuario })).status, 403);

  const admin = await loginAdmin();
  const lista = await (await pedir("/sugerencias", { token: admin })).json();
  assert.ok(lista.some((s) => s.id === id && s.estado === "pendiente"));
  const patch = await pedir(`/sugerencias/${id}`, { metodo: "PATCH", body: { estado: "aprobada" }, token: admin });
  assert.equal((await patch.json()).estado, "aprobada");
  assert.equal((await pedir(`/sugerencias/${id}`, { metodo: "PATCH", body: { estado: "otra" }, token: admin })).status, 400);
  assert.equal((await pedir(`/sugerencias/${id}`, { metodo: "DELETE", token: admin })).status, 204);
});

test("usuarios: solo admin lista y cambia roles; no puede cambiarse a sí mismo", async () => {
  const { token: tUsuario, usuario } = await registrar("Nuevo Admin", "nuevoadmin@test.pe");
  assert.equal((await pedir("/usuarios", { token: tUsuario })).status, 403);

  const admin = await loginAdmin();
  const lista = await (await pedir("/usuarios", { token: admin })).json();
  assert.ok(lista.length >= 2 && lista.every((u) => u.password_hash === undefined));

  const cambio = await pedir(`/usuarios/${usuario.id}/rol`, { metodo: "PATCH", body: { rol: "admin" }, token: admin });
  assert.equal((await cambio.json()).rol, "admin");
  // el rol se lee de la BD en cada petición: el permiso aplica de inmediato
  assert.equal((await pedir("/usuarios", { token: tUsuario })).status, 200);

  const yo = lista.find((u) => u.email === "admin@test.pe");
  assert.equal((await pedir(`/usuarios/${yo.id}/rol`, { metodo: "PATCH", body: { rol: "usuario" }, token: admin })).status, 400);
});

// ---------- Distritos, CORS y errores ----------
test("distritos: lista, geojson y ficha", async () => {
  assert.equal((await (await pedir("/distritos")).json()).length, 80);
  const geo = await (await pedir("/distritos/geojson")).json();
  assert.equal(geo.features.length, 80);
  assert.equal(geo.features[0].geometry.type, "Polygon");
  const ficha = await (await pedir("/distritos/030104")).json();
  assert.equal(ficha.nombre, "Curahuasi");
  assert.ok(ficha.celebraciones);
  assert.ok(ficha.lugares.some((l) => l.nombre === "Saywite"));
  assert.equal((await pedir("/distritos/000000")).status, 404);
});

test("CORS: solo el frontend autorizado recibe la cabecera", async () => {
  const bueno = await fetch(base + "/health", { headers: { Origin: "http://localhost:5173" } });
  assert.equal(bueno.headers.get("access-control-allow-origin"), "http://localhost:5173");
  const malo = await fetch(base + "/health", { headers: { Origin: "http://sitio-malo.com" } });
  assert.equal(malo.headers.get("access-control-allow-origin"), null); // el navegador bloqueará la respuesta
});

test("helmet agrega encabezados de seguridad; JSON roto y rutas inexistentes", async () => {
  const r = await fetch(base + "/health");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-powered-by"), null);
  const roto = await fetch(base + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{malo" });
  assert.equal(roto.status, 400);
  assert.equal((await pedir("/no-existe")).status, 404);
});

// ---------- Reservas y pagos (PayPal simulado) ----------
// Fecha en hora de Perú, N días a partir de hoy (AAAA-MM-DD)
const fechaEnDias = (n) => {
  const [a, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date()).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
};

// Lugar de pago creado por el admin: S/ 40 por persona
async function crearLugarDePago(precio = 40) {
  const admin = await loginAdmin();
  const r = await pedir("/lugares", { metodo: "POST", token: admin, body: { ...lugarValido, nombre: `Tour de prueba ${precio}-${Math.random()}`, precio } });
  return (await r.json()).id;
}
const reservar = async (token, lugarId, fecha, personas = 1) => {
  const r = await pedir("/reservas", { metodo: "POST", token, body: { lugarId, fecha, personas } });
  return { status: r.status, ...(await r.json()) };
};

test("reservas/config es público y nunca expone el secreto", async () => {
  const r = await (await pedir("/reservas/config")).json();
  assert.equal(r.habilitado, true);
  assert.equal(r.paypalClientId, "cliente-publico-de-prueba");
  assert.equal(r.tipoCambio, 3.75);
  assert.equal(JSON.stringify(r).includes("secret"), false);
});

test("reservar exige sesión y valida fecha, personas y lugar", async () => {
  const lugarId = await crearLugarDePago();
  assert.equal((await reservar(undefined, lugarId, fechaEnDias(5))).status, 401);

  const { token } = await registrar("Turista Uno", "turista1@test.pe");
  const hoy = await reservar(token, lugarId, fechaEnDias(0));
  assert.equal(hoy.status, 400);
  assert.ok(hoy.errores.fecha); // debe ser desde mañana
  assert.equal((await reservar(token, lugarId, fechaEnDias(-3))).status, 400);
  assert.ok((await reservar(token, lugarId, "2027-02-31")).errores.fecha); // fecha que no existe
  assert.ok((await reservar(token, lugarId, fechaEnDias(400))).errores.fecha); // más de un año

  assert.ok((await reservar(token, lugarId, fechaEnDias(5), 0)).errores.personas);
  assert.ok((await reservar(token, lugarId, fechaEnDias(5), 21)).errores.personas);
  assert.equal((await reservar(token, 999999, fechaEnDias(5))).status, 404);

  // Un lugar de entrada libre no se reserva
  const gratis = await crearLugarDePago(0);
  assert.ok((await reservar(token, gratis, fechaEnDias(5))).errores.lugarId);
});

test("el servidor calcula monto, comisión y dólares (ignora lo que mande el navegador)", async () => {
  const lugarId = await crearLugarDePago(40);
  const { token } = await registrar("Turista Dos", "turista2@test.pe");
  const r = await pedir("/reservas", {
    metodo: "POST", token,
    body: { lugarId, fecha: fechaEnDias(10), personas: 3, monto: 1, comision: 0, montoUsd: 0.01 }, // intento de trampa
  });
  const { reserva, orderId } = await r.json();
  assert.equal(r.status, 201);
  assert.equal(reserva.estado, "pendiente");
  assert.equal(reserva.monto, 120); // 3 x S/ 40
  assert.equal(reserva.comision, 14.4); // 12 %
  assert.equal(reserva.montoOperador, 105.6);
  assert.equal(reserva.comision + reserva.montoOperador, reserva.monto);
  assert.equal(reserva.montoUsd, 32); // 120 / 3.75
  assert.match(reserva.codigo, /^RES-\d{6}$/);
  assert.equal(paypalFalso.ordenes.get(orderId).montoUsd, 32); // a PayPal se le pidió el monto correcto
});

test("pago aprobado: la reserva queda pagada y repetir la captura no cobra otra vez", async () => {
  const lugarId = await crearLugarDePago(25);
  const { token } = await registrar("Turista Tres", "turista3@test.pe");
  const { reserva } = await reservar(token, lugarId, fechaEnDias(7), 2);

  const ok = await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token });
  const pagada = await ok.json();
  assert.equal(ok.status, 200);
  assert.equal(pagada.estado, "pagado");
  assert.ok(pagada.paypalCaptureId);
  assert.ok(pagada.pagadoEn);

  const repetida = await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token });
  assert.equal(repetida.status, 200);
  assert.equal((await repetida.json()).paypalCaptureId, pagada.paypalCaptureId);

  const mias = await (await pedir("/reservas/mias", { token })).json();
  assert.ok(mias.some((m) => m.id === reserva.id && m.estado === "pagado"));
});

test("cada usuario solo ve y paga sus reservas", async () => {
  const lugarId = await crearLugarDePago();
  const { token: dueno } = await registrar("Dueña", "duena@test.pe");
  const { token: otro } = await registrar("Intruso", "intruso@test.pe");
  const { reserva } = await reservar(dueno, lugarId, fechaEnDias(6));

  assert.equal((await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token: otro })).status, 404);
  assert.equal((await pedir(`/reservas/${reserva.id}/cancelar`, { metodo: "POST", token: otro })).status, 404);
  assert.equal((await (await pedir("/reservas/mias", { token: otro })).json()).length, 0);
  assert.equal((await pedir("/reservas/mias")).status, 401);
});

test("pago rechazado: no se confirma, no se cobra y la reserva sigue pendiente", async () => {
  const lugarId = await crearLugarDePago();
  const { token } = await registrar("Turista Cuatro", "turista4@test.pe");
  const { reserva } = await reservar(token, lugarId, fechaEnDias(8));

  paypalFalso.rechazar = true;
  const r = await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token });
  paypalFalso.rechazar = false;
  assert.equal(r.status, 402);
  const [fila] = await filas("SELECT estado, paypal_capture_id FROM reservas WHERE id = ?", [reserva.id]);
  assert.equal(fila.estado, "pendiente");
  assert.equal(fila.paypal_capture_id, null);

  // Después puede intentar de nuevo y funciona
  assert.equal((await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token })).status, 200);
});

test("si PayPal falla al crear la orden, la reserva no queda pendiente", async () => {
  const lugarId = await crearLugarDePago();
  const { token } = await registrar("Turista Cinco", "turista5@test.pe");
  paypalFalso.fallarAlCrear = true;
  const r = await reservar(token, lugarId, fechaEnDias(9));
  paypalFalso.fallarAlCrear = false;
  assert.equal(r.status, 502);
  const mias = await (await pedir("/reservas/mias", { token })).json();
  assert.equal(mias.length, 1);
  assert.equal(mias[0].estado, "cancelado");
});

test("sin credenciales de PayPal, reservar responde 503 y no crea nada", async () => {
  const sinPaypal = crearApp({ paypal: { configurado: false, clientId: "", modo: "sandbox" } }).listen(0);
  try {
    const url = `http://localhost:${sinPaypal.address().port}/api`;
    const lugarId = await crearLugarDePago();
    const { token } = await registrar("Turista Seis", "turista6@test.pe");
    const cfg = await (await fetch(`${url}/reservas/config`)).json();
    assert.equal(cfg.habilitado, false);
    assert.equal(cfg.paypalClientId, null);
    const r = await fetch(`${url}/reservas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ lugarId, fecha: fechaEnDias(5), personas: 1 }),
    });
    assert.equal(r.status, 503);
    assert.equal((await filas("SELECT id FROM reservas WHERE usuario_id = (SELECT id FROM usuarios WHERE email = 'turista6@test.pe')")).length, 0);
  } finally {
    sinPaypal.close();
  }
});

test("cancelar: con anticipación se reembolsa; muy cerca de la fecha no; pendiente se anula", async () => {
  const lugarId = await crearLugarDePago(50);
  const { token } = await registrar("Turista Siete", "turista7@test.pe");

  // Pagada y con tiempo de sobra -> reembolso total
  const lejos = (await reservar(token, lugarId, fechaEnDias(10), 1)).reserva;
  await pedir(`/reservas/${lejos.id}/capturar`, { metodo: "POST", token });
  const antes = paypalFalso.reembolsos.length;
  const c1 = await pedir(`/reservas/${lejos.id}/cancelar`, { metodo: "POST", token });
  assert.equal(c1.status, 200);
  assert.equal((await c1.json()).estado, "reembolsado");
  assert.equal(paypalFalso.reembolsos.length, antes + 1);
  assert.equal(paypalFalso.reembolsos.at(-1).montoUsd, lejos.montoUsd);
  assert.equal((await pedir(`/reservas/${lejos.id}/cancelar`, { metodo: "POST", token })).status, 409); // ya reembolsada

  // Visita mañana (faltan menos de 2 días) -> no se reembolsa
  const cerca = (await reservar(token, lugarId, fechaEnDias(1), 1)).reserva;
  await pedir(`/reservas/${cerca.id}/capturar`, { metodo: "POST", token });
  const c2 = await pedir(`/reservas/${cerca.id}/cancelar`, { metodo: "POST", token });
  assert.equal(c2.status, 409);
  assert.equal(paypalFalso.reembolsos.length, antes + 1);

  // Pendiente (nunca pagó) -> simplemente se anula
  const pend = (await reservar(token, lugarId, fechaEnDias(12), 1)).reserva;
  const c3 = await pedir(`/reservas/${pend.id}/cancelar`, { metodo: "POST", token });
  assert.equal((await c3.json()).estado, "cancelado");
  assert.equal((await pedir(`/reservas/${pend.id}/capturar`, { metodo: "POST", token })).status, 409); // ya no se puede pagar
});

test("admin: ve todas las reservas con resumen y liquida solo las pagadas", async () => {
  const lugarId = await crearLugarDePago(100);
  const { token } = await registrar("Turista Ocho", "turista8@test.pe");
  const pagada = (await reservar(token, lugarId, fechaEnDias(20), 2)).reserva; // S/ 200
  await pedir(`/reservas/${pagada.id}/capturar`, { metodo: "POST", token });
  const pendiente = (await reservar(token, lugarId, fechaEnDias(21), 1)).reserva;

  assert.equal((await pedir("/reservas", { token })).status, 403); // un usuario común no entra
  assert.equal((await pedir("/reservas")).status, 401);

  const admin = await loginAdmin();
  const { resumen, reservas } = await (await pedir("/reservas", { token: admin })).json();
  assert.ok(reservas.some((r) => r.id === pagada.id && r.usuarioEmail === "turista8@test.pe"));
  assert.ok(resumen.ingresosBrutos >= 200 && resumen.comisiones >= 24 && resumen.porLiquidar >= 176);
  assert.ok(resumen.reservasPagadas >= 1 && resumen.totalReservas >= reservas.length);

  assert.equal((await pedir(`/reservas/${pagada.id}/liquidar`, { metodo: "PATCH", token })).status, 403);
  assert.equal((await pedir(`/reservas/${pendiente.id}/liquidar`, { metodo: "PATCH", token: admin })).status, 409);
  assert.equal((await pedir("/reservas/999999/liquidar", { metodo: "PATCH", token: admin })).status, 404);
  const l = await pedir(`/reservas/${pagada.id}/liquidar`, { metodo: "PATCH", token: admin });
  const liquidada = await l.json();
  assert.equal(liquidada.estado, "liquidado");
  assert.ok(liquidada.liquidadoEn);
  assert.equal((await pedir(`/reservas/${pagada.id}/liquidar`, { metodo: "PATCH", token: admin })).status, 409); // no se liquida dos veces
});

test("si el admin borra un lugar, la reserva pagada se conserva con su nombre", async () => {
  const lugarId = await crearLugarDePago(30);
  const { token } = await registrar("Turista Nueve", "turista9@test.pe");
  const { reserva } = await reservar(token, lugarId, fechaEnDias(15));
  await pedir(`/reservas/${reserva.id}/capturar`, { metodo: "POST", token });
  const admin = await loginAdmin();
  assert.equal((await pedir(`/lugares/${lugarId}`, { metodo: "DELETE", token: admin })).status, 204);
  const mia = (await (await pedir("/reservas/mias", { token })).json()).find((m) => m.id === reserva.id);
  assert.equal(mia.lugarId, null);
  assert.equal(mia.lugarNombre, reserva.lugarNombre);
  assert.equal(mia.estado, "pagado");
});
