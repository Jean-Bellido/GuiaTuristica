import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { paginaVista } from "../analitica/analitica";

// Una app React es una sola página HTML: Google no ve que la persona "cambió de página" si no se lo decimos.
// Aquí se envía un page_view cada vez que cambia la ruta.
export default function SeguimientoPaginas() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    // Se espera un instante para que cada página ya haya puesto su propio título (useSeo)
    const t = setTimeout(() => paginaVista(pathname + search), 250);
    return () => clearTimeout(t);
  }, [pathname, search]);
  return null;
}
