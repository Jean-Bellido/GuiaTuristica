import { useState } from "react";
import { api } from "../../api/client";

const vacio = {
  nombre: "", categoria: "arqueologia", distritoId: "", provincia: "",
  descripcion: "", lat: "", lng: "", imagen: "", horario: "",
  precio: "0", rating: "0", destacado: false,
};

const CAMPOS = [
  "nombre", "categoria", "distritoId", "provincia", "descripcion",
  "lat", "lng", "imagen", "horario", "precio", "rating", "destacado",
];

// Formulario para crear o editar un lugar. "inicial" trae los datos si se está editando.
export default function FormLugar({ inicial, categorias, distritos, onGuardado, onCancelar }) {
  const editando = Boolean(inicial?.id);
  const [datos, setDatos] = useState({ ...vacio, ...inicial });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => {
    const { name, value, type, checked } = e.target;
    setDatos((d) => ({ ...d, [name]: type === "checkbox" ? checked : value }));
  };

  // Al elegir el distrito se sugiere su provincia (se puede corregir a mano)
  const cambiarDistrito = (e) => {
    const distrito = distritos.find((d) => d.id === e.target.value);
    setDatos((d) => ({ ...d, distritoId: e.target.value, provincia: distrito?.provincia ?? d.provincia }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setErrores({});
    setErrorGeneral("");
    // Solo se envían los campos que acepta la API
    const cuerpo = Object.fromEntries(CAMPOS.map((c) => [c, datos[c]]));
    try {
      const guardado = editando ? await api.editarLugar(inicial.id, cuerpo) : await api.crearLugar(cuerpo);
      onGuardado(guardado);
    } catch (err) {
      setErrores(err.errores || {});
      setErrorGeneral(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const Campo = ({ nombre, etiqueta, ...props }) => (
    <label>
      {etiqueta}
      <input name={nombre} value={datos[nombre]} onChange={cambiar} {...props} />
      {errores[nombre] && <span className="error">{errores[nombre]}</span>}
    </label>
  );

  return (
    <form className="formulario formulario--ancho" onSubmit={enviar} noValidate>
      <h2>{editando ? `Editar: ${inicial.nombre}` : "Nuevo lugar"}</h2>

      {Campo({ nombre: "nombre", etiqueta: "Nombre" })}

      <div className="formulario__fila">
        <label>
          Categoría
          <select name="categoria" value={datos.categoria} onChange={cambiar}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          {errores.categoria && <span className="error">{errores.categoria}</span>}
        </label>
        <label>
          Distrito
          <select name="distritoId" value={datos.distritoId} onChange={cambiarDistrito}>
            <option value="">Selecciona…</option>
            {distritos.map((d) => <option key={d.id} value={d.id}>{d.nombre} ({d.provincia})</option>)}
          </select>
          {errores.distritoId && <span className="error">{errores.distritoId}</span>}
        </label>
      </div>

      {Campo({ nombre: "provincia", etiqueta: "Provincia (texto que se muestra)" })}

      <label>
        Descripción
        <textarea name="descripcion" rows="4" value={datos.descripcion} onChange={cambiar} />
        {errores.descripcion && <span className="error">{errores.descripcion}</span>}
      </label>

      <div className="formulario__fila">
        {Campo({ nombre: "lat", etiqueta: "Latitud", type: "number", step: "any", placeholder: "-13.6339" })}
        {Campo({ nombre: "lng", etiqueta: "Longitud", type: "number", step: "any", placeholder: "-72.8814" })}
      </div>

      <div className="formulario__fila">
        {Campo({ nombre: "precio", etiqueta: "Precio (S/)", type: "number", min: "0", step: "0.5" })}
        {Campo({ nombre: "rating", etiqueta: "Valoración inicial (0–5)", type: "number", min: "0", max: "5", step: "0.1" })}
      </div>

      {Campo({ nombre: "horario", etiqueta: "Horario", placeholder: "08:00 - 17:00" })}
      {Campo({ nombre: "imagen", etiqueta: "URL de la imagen (opcional)", placeholder: "https://..." })}

      <label className="formulario__check">
        <input type="checkbox" name="destacado" checked={datos.destacado} onChange={cambiar} />
        Mostrar en «Lugares en tendencia»
      </label>

      {errorGeneral && <p className="error error--bloque">⚠️ {errorGeneral}</p>}

      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={enviando}>
          {enviando ? "Guardando…" : editando ? "Guardar cambios" : "Crear lugar"}
        </button>
        <button type="button" className="boton boton--gris" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}
