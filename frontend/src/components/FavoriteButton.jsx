export default function FavoriteButton({ activo, onClick }) {
  return (
    <button
      className={`favorito ${activo ? "favorito--activo" : ""}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      aria-label={activo ? "Quitar de favoritos" : "Agregar a favoritos"}
      title={activo ? "Quitar de favoritos" : "Agregar a favoritos"}
    >
      {activo ? "❤️" : "🤍"}
    </button>
  );
}