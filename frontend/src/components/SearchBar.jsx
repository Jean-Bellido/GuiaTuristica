export default function SearchBar({ valor, onChange }) {
  return (
    <input
      type="search"
      aria-label="Buscar lugar"
      className="buscador"
      placeholder="🔍 Buscar lugar (ej. Choquequirao)"
      value={valor}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}