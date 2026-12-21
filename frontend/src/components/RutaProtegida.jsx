import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

// Envuelve una página que exige sesión (y, opcionalmente, un rol)
export default function RutaProtegida({ rol, children }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) return <p className="cargando">Cargando…</p>;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (rol && usuario.rol !== rol) {
    return (
      <section className="vacio">
        <h1>Acceso denegado</h1>
        <p>No tienes permiso para ver esta página.</p>
      </section>
    );
  }
  return children;
}
