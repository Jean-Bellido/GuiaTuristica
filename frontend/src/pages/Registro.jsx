import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { evento } from "../analitica/analitica";

export default function Registro() {
  useSeo({ ...PAGINAS.registro, noindex: true });
  const [datos, setDatos] = useState({ nombre: "", email: "", password: "" });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { registro } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  const validar = () => {
    const nuevos = {};
    if (datos.nombre.trim().length < 2) nuevos.nombre = "Escribe tu nombre (mínimo 2 letras).";
    if (!/^\S+@\S+\.\S+$/.test(datos.email)) nuevos.email = "Escribe un correo válido.";
    if (datos.password.length < 8) nuevos.password = "La contraseña debe tener al menos 8 caracteres.";
    else if (!/[A-Za-z]/.test(datos.password) || !/\d/.test(datos.password))
      nuevos.password = "Debe incluir letras y números.";
    return nuevos;
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);
    setErrorGeneral("");
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    try {
      await registro(datos);
      evento("sign_up", { method: "email" });
      navigate(state?.desde || "/", { replace: true });
    } catch (err) {
      setErrores(err.errores || {});
      if (!err.errores || !Object.keys(err.errores).length) setErrorGeneral(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section>
      <h1>Crear cuenta</h1>
      <p className="subtitulo">Guarda tus favoritos y deja reseñas de los lugares que visites.</p>

      <form className="formulario" onSubmit={manejarEnvio} noValidate>
        <label>
          Nombre
          <input name="nombre" value={datos.nombre} onChange={cambiar} autoComplete="name" />
          {errores.nombre && <span className="error">{errores.nombre}</span>}
        </label>

        <label>
          Correo
          <input type="email" name="email" value={datos.email} onChange={cambiar} autoComplete="email" />
          {errores.email && <span className="error">{errores.email}</span>}
        </label>

        <label>
          Contraseña
          <input
            type="password"
            name="password"
            value={datos.password}
            onChange={cambiar}
            placeholder="Mínimo 8 caracteres, con letras y números"
            autoComplete="new-password"
          />
          {errores.password && <span className="error">{errores.password}</span>}
        </label>

        {errorGeneral && <p className="error">{errorGeneral}</p>}

        <button type="submit" className="boton" disabled={enviando}>
          {enviando ? "Creando cuenta…" : "Registrarme"}
        </button>
        <p className="formulario__pie">
          ¿Ya tienes cuenta? <Link to="/login" state={state}>Inicia sesión</Link>
        </p>
      </form>
    </section>
  );
}
