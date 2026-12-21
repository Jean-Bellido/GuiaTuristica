import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  Polygon,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css"; // solo se descarga junto con el mapa

const COLORES = {
  Abancay: "#d91023",
  Andahuaylas: "#f2a900",
  Aymaraes: "#2f8f6b",
  Antabamba: "#3b6fd1",
  Chincheros: "#8a4fbf",
  Cotabambas: "#e0702b",
  Grau: "#1c9bb0",
};

const EMOJIS = {
  arqueologia: "🏛️",
  naturaleza: "🏔️",
  gastronomia: "🍽️",
  festividades: "🎉",
  museos: "⛪",
  artesania: "🧵",
};

// Límites de la región y máscara (se calculan a partir de los distritos que manda la API)
const calcularMapa = (distritos) => {
  const limites = L.geoJSON(distritos).getBounds();
  return {
    limites,
    limitesMax: limites.pad(0.05), // margen pequeño para no quedar pegado al borde
    // Máscara: un rectángulo grande con un hueco por cada distrito.
    // Tapa todo lo que NO es Apurímac. Los puntos van como [lat, lng].
    mascara: [
      [[-25, -85], [-25, -60], [-3, -60], [-3, -85]],
      ...distritos.features.map((f) =>
        f.geometry.coordinates[0].map(([lng, lat]) => [lat, lng])
      ),
    ],
  };
};

const crearIcono = (categoria) =>
  L.divIcon({
    className: "pin",
    html: `<span>${EMOJIS[categoria] || "📍"}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

const estilo = (feature, activo) => ({
  color: activo ? "#222222" : "#ffffff",
  weight: activo ? 3 : 1,
  fillColor: COLORES[feature.properties.provincia] || "#999999",
  fillOpacity: activo ? 0.7 : 0.35,
});

// Acerca el mapa al distrito elegido, o a toda la región si no hay ninguno
function AjustarVista({ seleccionado, distritos, limites, limitesMax }) {
  const map = useMap();

  // Evita que el usuario aleje el mapa más allá de la región completa
  useEffect(() => {
    map.setMinZoom(map.getBoundsZoom(limitesMax));
  }, [map, limitesMax]);

  useEffect(() => {
    const destino = seleccionado
      ? L.geoJSON(
          distritos.features.filter((f) => f.properties.id === seleccionado)
        ).getBounds()
      : limites;
    map.fitBounds(destino, { padding: [20, 20], maxZoom: 12 });
  }, [seleccionado, map, distritos, limites]);

  return null;
}

export default function MapaApurimac({ distritos, lugares, seleccionado, onSeleccionar }) {
  const { limites, limitesMax, mascara } = useMemo(() => calcularMapa(distritos), [distritos]);

  return (
    <div className="mapa-wrap">
      <MapContainer
        bounds={limites}
        maxBounds={limitesMax}
        maxBoundsViscosity={1.0}
        className="mapa"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <AjustarVista
          seleccionado={seleccionado}
          distritos={distritos}
          limites={limites}
          limitesMax={limitesMax}
        />

        {/* Máscara que oculta todo lo que está fuera de Apurímac */}
        <Polygon
          positions={mascara}
          interactive={false}
          pathOptions={{
            stroke: false,
            fillColor: "#f4f1ec",
            fillOpacity: 1,
          }}
        />

        {/* key obliga a redibujar los distritos cuando cambia la selección */}
        <GeoJSON
          key={seleccionado || "todos"}
          data={distritos}
          style={(f) => estilo(f, f.properties.id === seleccionado)}
          onEachFeature={(feature, layer) => {
            const activo = feature.properties.id === seleccionado;
            layer.bindTooltip(
              `${feature.properties.nombre} · ${feature.properties.provincia}`,
              { sticky: true }
            );
            layer.on({
              click: () => onSeleccionar(feature.properties.id),
              mouseover: (e) => e.target.setStyle({ weight: 3, fillOpacity: 0.65 }),
              mouseout: (e) => e.target.setStyle(estilo(feature, activo)),
            });
          }}
        />

        {lugares.map((lugar) => (
          <Marker
            key={lugar.id}
            position={[lugar.lat, lugar.lng]}
            icon={crearIcono(lugar.categoria)}
          >
            <Popup>
              <strong>{lugar.nombre}</strong>
              <br />
              <span className="popup__cat">{lugar.categoria}</span>
              <br />
              ⭐ {lugar.rating} ·{" "}
              {lugar.precio === 0 ? "Gratis" : `S/ ${lugar.precio}`}
              <br />
              <Link to={`/lugares/${lugar.id}`}>Ver detalle →</Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      <ul className="leyenda">
        {Object.entries(COLORES).map(([provincia, color]) => (
          <li key={provincia}>
            <span style={{ background: color }} /> {provincia}
          </li>
        ))}
      </ul>
    </div>
  );
}