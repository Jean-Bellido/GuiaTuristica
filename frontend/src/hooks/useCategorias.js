import { api } from "../api/client";
import { useApi } from "./useApi";

// Lista de categorías (sin "Todos") para selects de formularios
export function useCategorias() {
  const { datos } = useApi(api.categorias, []);
  return datos || [];
}
