// Validación de los datos que llegan del cliente, con la librería zod.
import { z } from "zod";

const texto = (min, max, mensaje) =>
  z.string({ required_error: "Campo obligatorio.", invalid_type_error: "Debe ser texto." })
    .trim()
    .min(min, mensaje || `Debe tener al menos ${min} caracteres.`)
    .max(max, `No puede superar los ${max} caracteres.`);

const numero = (min, max, mensaje) =>
  z.coerce.number({ invalid_type_error: mensaje }).min(min, mensaje).max(max, mensaje);

export const registroSchema = z.object({
  nombre: texto(2, 80),
  email: z.string().trim().toLowerCase().email("Correo no válido.").max(120),
  password: z
    .string({ required_error: "Campo obligatorio." })
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72, "La contraseña no puede superar los 72 caracteres.")
    .regex(/[A-Za-z]/, "Debe incluir al menos una letra.")
    .regex(/\d/, "Debe incluir al menos un número."),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido."),
  password: z.string().min(1, "Escribe tu contraseña."),
});

export const lugarSchema = z.object({
  nombre: texto(3, 120),
  categoria: texto(1, 30, "Selecciona una categoría."),
  provincia: texto(1, 80, "La provincia es obligatoria."),
  distritoId: z.string().regex(/^\d{6}$/, "Selecciona un distrito válido."),
  descripcion: texto(20, 2000),
  lat: numero(-90, 90, "Latitud no válida."),
  lng: numero(-180, 180, "Longitud no válida."),
  imagen: z
    .string()
    .trim()
    .regex(/^https?:\/\/\S+$/, "La imagen debe ser una URL http(s).")
    .max(500)
    .optional()
    .or(z.literal("").transform(() => undefined))
    .transform((v) => v ?? "https://picsum.photos/seed/apurimac/800/500"),
  horario: z.string().trim().max(120).optional().transform((v) => v || "Consultar horario"),
  precio: numero(0, 100000, "El precio no puede ser negativo.").default(0),
  rating: numero(0, 5, "La valoración debe estar entre 0 y 5.").default(0),
  destacado: z.boolean().default(false),
});

export const resenaSchema = z.object({
  comentario: texto(10, 1000),
  puntaje: z.coerce
    .number({ invalid_type_error: "Puntaje no válido." })
    .int("El puntaje debe ser un número entero.")
    .min(1, "El puntaje mínimo es 1.")
    .max(5, "El puntaje máximo es 5."),
});

export const sugerenciaSchema = z.object({
  nombre: texto(3, 120),
  categoria: texto(1, 30, "Selecciona una categoría."),
  distritoId: z.string().regex(/^\d{6}$/, "Selecciona un distrito válido."),
  descripcion: texto(20, 2000),
  email: z.string().trim().toLowerCase().email("Escribe un correo válido.").max(120),
});

export const estadoSugerenciaSchema = z.object({
  estado: z.enum(["pendiente", "aprobada", "rechazada"], {
    errorMap: () => ({ message: "Estado no válido." }),
  }),
});

export const rolSchema = z.object({
  rol: z.enum(["usuario", "admin"], { errorMap: () => ({ message: "Rol no válido." }) }),
});

// La fecha se revisa aquí solo en su forma (AAAA-MM-DD); que exista y esté en el rango permitido lo valida la ruta.
// Los montos NO se reciben: el servidor los calcula con el precio guardado en la base de datos.
export const reservaSchema = z.object({
  lugarId: z.coerce.number({ invalid_type_error: "Lugar no válido." }).int("Lugar no válido.").positive("Lugar no válido."),
  fecha: z.string({ required_error: "Elige la fecha de tu visita." }).regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha válida."),
  personas: z.coerce
    .number({ invalid_type_error: "Indica cuántas personas." })
    .int("Indica un número entero de personas.")
    .min(1, "Debe ir al menos 1 persona.")
    .max(20, "Máximo 20 personas por reserva."),
});
