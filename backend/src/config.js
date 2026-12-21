import "dotenv/config";

const produccion = process.env.NODE_ENV === "production";

function requerida(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    console.error(`Falta la variable de entorno ${nombre}. Revisa tu archivo .env (mira .env.example).`);
    process.exit(1);
  }
  return valor;
}

const nombreBD = process.env.DB_NAME || "GuiaTuristicaBD";
// El nombre se escribe dentro de sentencias CREATE DATABASE, así que solo se permiten letras, números y _
if (!/^[A-Za-z0-9_]+$/.test(nombreBD)) {
  console.error("DB_NAME solo puede contener letras, números y guion bajo (_).");
  process.exit(1);
}

// Número de una variable de entorno, con valor por defecto y rango permitido
function numeroEnv(nombre, defecto, min, max) {
  const valor = process.env[nombre] === undefined || process.env[nombre] === "" ? defecto : Number(process.env[nombre]);
  if (!Number.isFinite(valor) || valor < min || valor > max) {
    console.error(`${nombre} debe ser un número entre ${min} y ${max}.`);
    process.exit(1);
  }
  return valor;
}

export const config = {
  produccion,
  port: Number(process.env.PORT) || 4000,
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  // Conexión a MySQL
  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "", // en XAMPP el root no tiene clave
    nombre: nombreBD,
    ssl: process.env.DB_SSL === "true", // true para bases en la nube que exigen SSL
  },
  jwtSecret: requerida("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  // Límite de intentos de login/registro por IP cada 15 minutos
  limiteAuth: Number(process.env.RATE_LIMIT_AUTH) || 20,
  // Reservas y pagos
  pagos: {
    comisionPct: numeroEnv("COMISION_PORCENTAJE", 12, 0, 50), // % del total que se queda la plataforma
    tipoCambio: numeroEnv("TIPO_CAMBIO_USD", 3.75, 1, 20), // soles por cada dólar (PayPal cobra en USD)
    diasCancelacion: numeroEnv("DIAS_CANCELACION", 2, 0, 30), // anticipación mínima para cancelar con reembolso
    paypal: {
      clientId: process.env.PAYPAL_CLIENT_ID || "",
      secret: process.env.PAYPAL_CLIENT_SECRET || "",
      modo: process.env.PAYPAL_MODO === "live" ? "live" : "sandbox", // sandbox = dinero de mentira
    },
  },
};

if (produccion && config.jwtSecret.length < 32) {
  console.error("En producción JWT_SECRET debe tener al menos 32 caracteres.");
  process.exit(1);
}
