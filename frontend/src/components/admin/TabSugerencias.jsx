import { useState } from "react";
import { api } from "../../api/client";
import { useApi } from "../../hooks/useApi";
import Estado from "../Estado";

const ETIQUETAS = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada" };

export default function TabSugerencias({ onUsarComoBase }) {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const { datos, cargando, error: errorCarga } = useApi(api.sugerencias, [version]);

  const ejecutar = async (accion) => {
    setError("");
    try {
      await accion();
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Estado cargando={cargando && !datos} error={errorCarga}>
      {error && <p className="error error--bloque">⚠️ {error}</p>}
      {datos?.length === 0 && <p className="vacio">No hay sugerencias todavía.</p>}
      <ul className="admin__lista">
        {(datos || []).map((s) => (
          <li key={s.id} className={`sugerencia sugerencia--${s.estado}`}>
            <div>
              <strong>{s.nombre}</strong>
              <span className="etiqueta">{ETIQUETAS[s.estado]}</span>
              <p className="sugerencia__meta">
                {s.categoria} · {s.distrito} · {s.email} · {new Date(s.fecha).toLocaleDateString("es-PE")}
              </p>
              <p>{s.descripcion}</p>
            </div>
            <div className="tabla__acciones">
              <button onClick={() => onUsarComoBase({ nombre: s.nombre, categoria: s.categoria, distritoId: s.distritoId, descripcion: s.descripcion })}>
                Crear lugar
              </button>
              {s.estado !== "aprobada" && (
                <button onClick={() => ejecutar(() => api.cambiarEstadoSugerencia(s.id, "aprobada"))}>Aprobar</button>
              )}
              {s.estado !== "rechazada" && (
                <button onClick={() => ejecutar(() => api.cambiarEstadoSugerencia(s.id, "rechazada"))}>Rechazar</button>
              )}
              <button
                className="peligro"
                onClick={() => window.confirm("¿Eliminar esta sugerencia?") && ejecutar(() => api.borrarSugerencia(s.id))}
              >
                Eliminar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Estado>
  );
}
