// Middleware: valida req.body con un esquema de zod.
// Si hay errores responde 400 con un objeto { campo: "mensaje" }.
export const validar = (schema) => (req, res, next) => {
  const resultado = schema.safeParse(req.body ?? {});
  if (!resultado.success) {
    const errores = {};
    for (const problema of resultado.error.issues) {
      const campo = problema.path.join(".") || "cuerpo";
      errores[campo] ??= problema.message;
    }
    return res.status(400).json({ error: "Datos no válidos.", errores });
  }
  req.body = resultado.data; // ya limpio (trim, tipos convertidos, valores por defecto)
  next();
};

// Verifica que un parámetro de la URL (ej. :id) sea un entero positivo
export const idNumerico = (nombre = "id") => (req, res, next) => {
  if (!/^\d{1,9}$/.test(req.params[nombre])) {
    return res.status(404).json({ error: "Recurso no encontrado." });
  }
  next();
};
