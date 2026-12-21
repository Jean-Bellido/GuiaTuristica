import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";

export default function Navbar({ totalFavoritos }) {
  const [abierto, setAbierto] = useState(false);
  const { usuario, esAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const cerrar = () => setAbierto(false);
  const salir = () => {
    cerrar();
    logout();
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="navbar__contenedor">
        <NavLink to="/" className="navbar__logo" onClick={cerrar}>
          🏔️ Apurímac Turismo
        </NavLink>

        <button
          className="navbar__toggle"
          onClick={() => setAbierto(!abierto)}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          aria-controls="menu-principal"
        >
          ☰
        </button>

        <nav id="menu-principal" aria-label="Principal" className={`navbar__links ${abierto ? "abierto" : ""}`}>
          <NavLink to="/" onClick={cerrar}>Inicio</NavLink>
          <NavLink to="/mapa" onClick={cerrar}>Mapa</NavLink>
          <NavLink to="/lugares" onClick={cerrar}>Lugares</NavLink>
          {usuario && (
            <NavLink to="/favoritos" onClick={cerrar}>
              Favoritos ({totalFavoritos})
            </NavLink>
          )}
          {usuario && <NavLink to="/mis-reservas" onClick={cerrar}>Mis reservas</NavLink>}
          <NavLink to="/sugerir" onClick={cerrar}>Sugerir</NavLink>
          {esAdmin && <NavLink to="/admin" onClick={cerrar}>Admin</NavLink>}

          {usuario ? (
            <>
              <span className="navbar__usuario">👤 {usuario.nombre.split(" ")[0]}</span>
              <button type="button" className="navbar__salir" onClick={salir}>Salir</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={cerrar}>Ingresar</NavLink>
              <NavLink to="/registro" onClick={cerrar}>Registrarse</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
