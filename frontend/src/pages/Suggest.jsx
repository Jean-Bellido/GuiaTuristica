import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useAuth } from "../hooks/useAuth";
import { useCategorias } from "../hooks/useCategorias";
import { evento } from "../analitica/analitica";

const estadoInicial = {
  nombre: "",
  categoria: "arqueologia",
  distritoId: "",
  descripcion: "",
  email: "",
};

export default function Suggest() {
  useSeo({ ...PAGINAS.sugerir });
  const { usuario } = useAuth();
  const [datos, setDatos] = useState({ ...estadoInicial, email: usuario?.email ?? "" });
  const [errores, setErrores] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState("");

  const categorias = useCategorias();
  const { datos: distritos } = useApi(api.distritos, []);
  const listaDistritos = [...(distritos || [])].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es")
  );

  const manejarCambio = (e) => {
    setDatos({ ...datos, [e.target.name]: e.target.value });
  };

  const validar = () => {
    const nuevos = {};
    if (datos.nombre.trim().length < 3)
      nuevos.nombre = "El nombre debe tener al menos 3 caracteres.";
    if (!datos.distritoId)
      nuevos.distritoId = "Selecciona el distrito donde se encuentra.";
    if (datos.descripcion.trim().length < 20)
      nuevos.descripcion = "Describe el lugar con al menos 20 caracteres.";
    if (!/^\S+@\S+\.\S+$/.test(datos.email))
      nuevos.email = "Escribe un correo válido.";
    return nuevos;
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);
    setErrorServidor("");
    setEnviado(false);
    if (Object.keys(nuevos).length > 0) return;

    setEnviando(true);
    try {
      await api.crearSugerencia(datos);
      evento("sugerir_lugar", { categoria: datos.categoria });
      setEnviado(true);
      setDatos({ ...estadoInicial, email: usuario?.email ?? "" });
    } catch (err) {
      setErrores(err.errores || {});
      setErrorServidor(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section>
      <h1>Sugerir un lugar</h1>
      <p className="subtitulo">
        ¿Conoces un lugar o una fiesta que falta en la guía? Cuéntanos.
      </p>

      {enviado && <p className="exito">✅ ¡Gracias! Tu sugerencia fue enviada y será revisada por un administrador.</p>}
      {errorServidor && <p className="error error--bloque">⚠️ {errorServidor}</p>}

      <form className="formulario" onSubmit={manejarEnvio} noValidate>
        <label>
          Nombre del lugar o fiesta
          <input name="nombre" value={datos.nombre} onChange={manejarCambio} />
          {errores.nombre && <span className="error">{errores.nombre}</span>}
        </label>

        <label>
          Categoría
          <select name="categoria" value={datos.categoria} onChange={manejarCambio}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>

        <label>
          Distrito
          <select name="distritoId" value={datos.distritoId} onChange={manejarCambio}>
            <option value="">Selecciona un distrito</option>
            {listaDistritos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre} ({d.provincia})
              </option>
            ))}
          </select>
          {errores.distritoId && <span className="error">{errores.distritoId}</span>}
        </label>

        <label>
          Descripción
          <textarea
            name="descripcion"
            rows="4"
            value={datos.descripcion}
            onChange={manejarCambio}
          />
          {errores.descripcion && <span className="error">{errores.descripcion}</span>}
        </label>

        <label>
          Tu correo
          <input type="email" name="email" value={datos.email} onChange={manejarCambio} />
          {errores.email && <span className="error">{errores.email}</span>}
        </label>

        <button type="submit" className="boton" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar sugerencia"}
        </button>
      </form>
    </section>
  );
}
