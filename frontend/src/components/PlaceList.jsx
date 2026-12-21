import PlaceCard from "./PlaceCard";

export default function PlaceList({ lugares, favoritos, onToggleFavorito }) {
  if (lugares.length === 0) {
    return <p className="vacio">No se encontraron lugares con esos criterios.</p>;
  }

  return (
    <div className="grid">
      {lugares.map((lugar) => (
        <PlaceCard
          key={lugar.id}
          lugar={lugar}
          esFavorito={favoritos.includes(lugar.id)}
          onToggleFavorito={onToggleFavorito}
        />
      ))}
    </div>
  );
}