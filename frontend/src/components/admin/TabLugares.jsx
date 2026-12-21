import { useState } from "react";
import { api } from "../../api/client";
import { useApi } from "../../hooks/useApi";
import Estado from "../Estado";
import FormLugar from "./FormLugar";

export default function TabLugares({ borrador, onBorradorUsado }) {
  const [version, setVersion] = useState(0); // al subir este número se vuelve a pedir la lista
  const [formulario, setFormulario] = useState(borrador ? { datos: borrador } : null);
  const [mensaje, setMensaje] = useState("");

  const lugares = useApi(() => api.lugares(), [version]);
  const categorias = useApi(api.categorias, []);
  const distritos = useApi(api.distritos, []);

  const recargar = () => setVersion((v) => v + 1);

  const guardado = (lugar) => {
    setMensaje(`✅ «${lugar.nombre}» guardado.`);
    setFormulario(null);
    onBorradorUsado();
    recargar();
  };

  const eliminar = async (lugar) => {
    if (!window.confirm(`¿Eliminar «${lugar.nombre}»? También se borrarán sus reseñas.`)) return;
    try {
      await api.borrarLugar(lugar.id);
      setMensaje(`🗑️ «${lugar.nombre}» eliminado.`);
      recargar();
    } catch (err) {
      setMensaje(`⚠️ ${err.message}`);
    }
  };

  if (formulario) {
    return (
      <Estado cargando={!categorias.datos || !distritos.datos} error={categorias.error || distritos.error}>
        <FormLugar
          inicial={formulario.datos}
          categorias={categorias.datos || []}
          distritos={[...(distritos.datos || [])].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))}
          onGuardado={guardado}
          onCancelar={() => { setFormulario(null); onBorradorUsado(); }}
        />
      </Estado>
    );
  }

  return (
    <>
      <div className="admin__barra">
        <p>{lugares.datos ? `${lugares.datos.length} lugares` : ""}</p>
        <button className="boton" onClick={() => { setMensaje(""); setFormulario({ datos: null }); }}>
          + Nuevo lugar
        </button>
      </div>
      {mensaje && <p className="exito">{mensaje}</p>}

      <Estado cargando={lugares.cargando && !lugares.datos} error={lugares.error}>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr><th>Nombre</th><th>Categoría</th><th>Distrito</th><th>Precio</th><th>⭐</th><th></th></tr>
            </thead>
            <tbody>
              {(lugares.datos || []).map((l) => (
                <tr key={l.id}>
                  <td>{l.nombre}{l.destacado && " 🔥"}</td>
                  <td>{l.categoria}</td>
                  <td>{l.distrito}</td>
                  <td>{l.precio === 0 ? "Gratis" : `S/ ${l.precio}`}</td>
                  <td>{l.rating}</td>
                  <td className="tabla__acciones">
                    <button onClick={() => { setMensaje(""); setFormulario({ datos: l }); }}>Editar</button>
                    <button className="peligro" onClick={() => eliminar(l)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Estado>
    </>
  );
}
