import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import TabLugares from "../components/admin/TabLugares";
import TabSugerencias from "../components/admin/TabSugerencias";
import TabUsuarios from "../components/admin/TabUsuarios";
import TabReservas from "../components/admin/TabReservas";

const PESTANAS = [
  { id: "lugares", nombre: "Lugares" },
  { id: "sugerencias", nombre: "Sugerencias" },
  { id: "reservas", nombre: "Reservas" },
  { id: "usuarios", nombre: "Usuarios" },
];

export default function Admin() {
  useSeo({ ...PAGINAS.admin, noindex: true });
  const [pestana, setPestana] = useState("lugares");
  // Datos de una sugerencia para precargar el formulario de "Nuevo lugar"
  const [borrador, setBorrador] = useState(null);

  const usarComoBase = (datos) => {
    setBorrador(datos);
    setPestana("lugares");
  };

  return (
    <section>
      <h1>Panel de administración</h1>
      <p className="subtitulo">Gestiona los lugares, revisa las reservas y pagos, atiende sugerencias y administra los roles.</p>

      <div className="filtros">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            className={`filtro ${pestana === p.id ? "filtro--activo" : ""}`}
            onClick={() => setPestana(p.id)}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      {pestana === "lugares" && (
        // key: si llega un borrador nuevo, el componente se reinicia con él
        <TabLugares key={borrador ? JSON.stringify(borrador) : "lista"} borrador={borrador} onBorradorUsado={() => setBorrador(null)} />
      )}
      {pestana === "sugerencias" && <TabSugerencias onUsarComoBase={usarComoBase} />}
      {pestana === "reservas" && <TabReservas />}
      {pestana === "usuarios" && <TabUsuarios />}
    </section>
  );
}
