import { useState } from "react";
import { api } from "../../api/client";
import { useApi } from "../../hooks/useApi";
import { soles, fechaCorta } from "../../utils/formato";
import Estado from "../Estado";

const ETIQUETA = { pendiente: "Pendiente", pagado: "Pagado", liquidado: "Liquidado", cancelado: "Cancelado", reembolsado: "Reembolsado" };

// Resumen del negocio: cuánto entró, cuánto es comisión de la plataforma y cuánto falta transferir a los operadores
export default function TabReservas() {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const { datos, cargando, error: errorCarga } = useApi(api.reservas, [version]);

  const liquidar = async (r) => {
    if (!window.confirm(`¿Confirmas que ya transferiste ${soles(r.montoOperador)} al operador de «${r.lugarNombre}»?`)) return;
    setError("");
    try {
      await api.liquidarReserva(r.id);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  const reservas = (datos?.reservas || []).filter((r) => filtro === "todas" || r.estado === filtro);
  const resumen = datos?.resumen;

  return (
    <Estado cargando={cargando && !datos} error={errorCarga}>
      {resumen && (
        <div className="kpis">
          <div className="kpi"><span>Ingresos brutos</span><strong>{soles(resumen.ingresosBrutos)}</strong></div>
          <div className="kpi"><span>Comisión de la plataforma</span><strong>{soles(resumen.comisiones)}</strong></div>
          <div className="kpi"><span>Por transferir a operadores</span><strong>{soles(resumen.porLiquidar)}</strong></div>
          <div className="kpi"><span>Reservas pagadas</span><strong>{resumen.reservasPagadas}</strong></div>
          <div className="kpi"><span>Reembolsado</span><strong>{soles(resumen.reembolsado)}</strong></div>
        </div>
      )}

      <div className="admin__barra">
        <label>
          Estado:{" "}
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="todas">Todas</option>
            {Object.entries(ETIQUETA).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <span>{reservas.length} reserva(s)</span>
      </div>

      {error && <p className="error error--bloque">⚠️ {error}</p>}
      {reservas.length === 0 ? (
        <p className="vacio">No hay reservas con ese estado.</p>
      ) : (
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Código</th><th>Turista</th><th>Lugar</th><th>Visita</th><th>Pers.</th>
                <th>Total</th><th>Comisión</th><th>Operador</th><th>Estado</th><th />
              </tr>
            </thead>
            <tbody>
              {reservas.map((r) => (
                <tr key={r.id}>
                  <td>{r.codigo}</td>
                  <td>{r.usuarioNombre ?? "(cuenta eliminada)"}<br /><small>{r.usuarioEmail}</small></td>
                  <td>{r.lugarNombre}</td>
                  <td>{fechaCorta(`${r.fechaVisita}T12:00:00`)}</td>
                  <td>{r.personas}</td>
                  <td>{soles(r.monto)}</td>
                  <td>{soles(r.comision)}</td>
                  <td>{soles(r.montoOperador)}</td>
                  <td>{ETIQUETA[r.estado]}</td>
                  <td className="tabla__acciones">
                    {r.estado === "pagado" && <button type="button" onClick={() => liquidar(r)}>Marcar liquidada</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Estado>
  );
}
