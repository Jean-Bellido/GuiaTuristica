import { useState } from "react";
import { api } from "../../api/client";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import Estado from "../Estado";

export default function TabUsuarios() {
  const { usuario: yo } = useAuth();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const { datos, cargando, error: errorCarga } = useApi(api.usuarios, [version]);

  const cambiarRol = async (id, rol) => {
    setError("");
    try {
      await api.cambiarRol(id, rol);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Estado cargando={cargando && !datos} error={errorCarga}>
      {error && <p className="error error--bloque">⚠️ {error}</p>}
      <div className="tabla-scroll">
        <table className="tabla">
          <thead>
            <tr><th>Nombre</th><th>Correo</th><th>Registro</th><th>Rol</th></tr>
          </thead>
          <tbody>
            {(datos || []).map((u) => (
              <tr key={u.id}>
                <td>{u.nombre}{u.id === yo.id && " (tú)"}</td>
                <td>{u.email}</td>
                <td>{new Date(u.fecha).toLocaleDateString("es-PE")}</td>
                <td>
                  <select
                    value={u.rol}
                    disabled={u.id === yo.id}
                    onChange={(e) => cambiarRol(u.id, e.target.value)}
                    aria-label={`Rol de ${u.nombre}`}
                  >
                    <option value="usuario">Usuario</option>
                    <option value="admin">Administrador</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Estado>
  );
}
