import { useState } from "react";

// Formulario de reseña: el autor sale de la sesión (lo pone el servidor), solo se pide puntaje y comentario
export default function ReviewForm({ onAgregar }) {
  const [comentario, setComentario] = useState("");
  const [puntaje, setPuntaje] = useState(5);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const manejarEnvio = async (e) => {
    e.preventDefault();

    if (comentario.trim().length < 10) {
      setError("El comentario debe tener al menos 10 caracteres.");
      return;
    }

    setEnviando(true);
    try {
      await onAgregar({ comentario: comentario.trim(), puntaje: Number(puntaje) });
      setComentario("");
      setPuntaje(5);
      setError("");
    } catch (err) {
      setError(Object.values(err.errores || {})[0] || err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="formulario" onSubmit={manejarEnvio}>
      <h3>Deja tu reseña</h3>

      <label>
        Puntaje
        <select value={puntaje} onChange={(e) => setPuntaje(e.target.value)}>
          <option value={5}>⭐⭐⭐⭐⭐ (5)</option>
          <option value={4}>⭐⭐⭐⭐ (4)</option>
          <option value={3}>⭐⭐⭐ (3)</option>
          <option value={2}>⭐⭐ (2)</option>
          <option value={1}>⭐ (1)</option>
        </select>
      </label>

      <label>
        Comentario
        <textarea
          rows="4"
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="Cuéntanos tu experiencia"
        />
      </label>

      {error && <p className="error">{error}</p>}

      <button type="submit" className="boton" disabled={enviando}>
        {enviando ? "Publicando…" : "Publicar reseña"}
      </button>
    </form>
  );
}
