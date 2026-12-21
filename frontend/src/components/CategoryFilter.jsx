import { useApi } from "../hooks/useApi";
import { api } from "../api/client";

export default function CategoryFilter({ seleccionada, onChange }) {
  const { datos } = useApi(api.categorias, []);
  const categorias = [{ id: "todos", nombre: "Todos" }, ...(datos || [])];

  return (
    <div className="filtros">
      {categorias.map((cat) => (
        <button
          key={cat.id}
          className={`filtro ${seleccionada === cat.id ? "filtro--activo" : ""}`}
          onClick={() => onChange(cat.id)}
        >
          {cat.nombre}
        </button>
      ))}
    </div>
  );
}
