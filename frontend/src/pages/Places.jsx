import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import Estado from "../components/Estado";
import SearchBar from "../components/SearchBar";
import CategoryFilter from "../components/CategoryFilter";
import PlaceList from "../components/PlaceList";
import { evento } from "../analitica/analitica";

export default function Places({ favoritos, onToggleFavorito }) {
  useSeo({ ...PAGINAS.lugares });
  const [searchParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(searchParams.get("q") || "");
  const [categoria, setCategoria] = useState(searchParams.get("cat") || "todos");

  // Espera 300 ms después de la última tecla antes de preguntar al servidor
  const [textoFinal, setTextoFinal] = useState(busqueda);
  useEffect(() => {
    const t = setTimeout(() => setTextoFinal(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  // Cada búsqueda terminada de escribir se mide (qué buscan los turistas)
  useEffect(() => {
    if (textoFinal) evento("search", { search_term: textoFinal });
  }, [textoFinal]);

  const { datos: lugares, cargando, error } = useApi(
    () => api.lugares({ categoria, q: textoFinal }),
    [categoria, textoFinal]
  );

  return (
    <section>
      <h1>Lugares de Apurímac</h1>
      <p className="subtitulo">
        {lugares ? `${lugares.length} lugar(es) encontrado(s)` : "Buscando…"}
      </p>

      <SearchBar valor={busqueda} onChange={setBusqueda} />
      <CategoryFilter seleccionada={categoria} onChange={setCategoria} />

      <Estado cargando={cargando && !lugares} error={error}>
        <PlaceList
          lugares={lugares || []}
          favoritos={favoritos}
          onToggleFavorito={onToggleFavorito}
        />
      </Estado>
    </section>
  );
}
