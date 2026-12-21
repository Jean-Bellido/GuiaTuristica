import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { evento } from "../analitica/analitica";

export default function Login() {
  useSeo({ ...PAGINAS.login, noindex: true });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();

  const manejarEnvio = async (e) => {
    e.preventDefault();

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Escribe un correo válido.");
      return;
    }
    if (password.length < 1) {
      setError("Escribe tu contraseña.");
      return;
    }

    setEnviando(true);
    setError("");
    try {
      await login({ email, password });
      evento("login", { method: "email" });
      navigate(state?.desde || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section>
      <h1>Iniciar sesión</h1>
      {state?.mensaje && <p className="subtitulo">{state.mensaje}</p>}

      <form className="formulario" onSubmit={manejarEnvio} noValidate>
        <label>
          Correo
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tucorreo@ejemplo.com"
            autoComplete="email"
          />
        </label>

        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>

        {error && <p className="error">{error}</p>}

        <button type="submit" className="boton" disabled={enviando}>
          {enviando ? "Ingresando…" : "Ingresar"}
        </button>
        <p className="formulario__pie">
          ¿No tienes cuenta? <Link to="/registro" state={state}>Regístrate</Link>
        </p>
      </form>
    </section>
  );
}
