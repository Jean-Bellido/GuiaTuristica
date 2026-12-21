import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";
import { useState } from "react";
import { api } from "../api/client";
import { useApi } from "../hooks/useApi";
import Estado from "../components/Estado";
import CategoryFilter from "../components/CategoryFilter";
import MapaApurimac from "../components/MapaApurimac";
import PanelDistrito from "../components/PanelDistrito";

export default function MapPage() {
  useSeo({ ...PAGINAS.mapa });
  const [categoria, setCategoria] = useState("todos");
  const [seleccionado, setSeleccionado] = useState(null);

  // Contornos de los 80 distritos (se piden una sola vez)
  const geo = useApi(api.distritosGeoJSON, []);
  // Marcadores: se vuelven a pedir cuando cambia la categoría
  const lugares = useApi(() => api.lugares({ categoria }), [categoria]);
  // Ficha del distrito elegido (recursos, celebraciones y lugares)
  const ficha = useApi(
    () => (seleccionado ? api.distrito(seleccionado) : Promise.resolve(null)),
    [seleccionado]
  );

  return (
    <section>
      <h1>Mapa de Apurímac</h1>
      <p className="subtitulo">
        Toca un distrito para ver sus lugares, festividades y tradiciones.
      </p>

      <CategoryFilter seleccionada={categoria} onChange={setCategoria} />

      <Estado cargando={geo.cargando} error={geo.error}>
        {geo.datos && (
          <div className="mapa-layout">
            <MapaApurimac
              distritos={geo.datos}
              lugares={lugares.datos || []}
              seleccionado={seleccionado}
              onSeleccionar={setSeleccionado}
            />
            <PanelDistrito
              distrito={seleccionado ? ficha.datos : null}
              cargando={Boolean(seleccionado) && ficha.cargando}
              error={ficha.error}
              totalDistritos={geo.datos.features.length}
              onCerrar={() => setSeleccionado(null)}
            />
          </div>
        )}
      </Estado>
    </section>
  );
}
