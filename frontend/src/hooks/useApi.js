import { useEffect, useState } from "react";

// Ejecuta una llamada a la API cada vez que cambian las dependencias y
// devuelve { datos, cargando, error }.
// "clave" identifica la petición actual: mientras el último resultado guardado
// no corresponda a esa clave, se considera que sigue cargando. Así se ignoran
// las respuestas viejas si el usuario cambia de filtro antes de que lleguen.
export function useApi(llamada, dependencias = []) {
  const clave = JSON.stringify(dependencias);
  const [resultado, setResultado] = useState({ clave: null, datos: null, error: null });

  useEffect(() => {
    let vigente = true;
    llamada()
      .then((datos) => vigente && setResultado({ clave, datos, error: null }))
      .catch((err) => vigente && setResultado({ clave, datos: null, error: err.message }));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  const cargando = resultado.clave !== clave;
  return {
    datos: resultado.datos,
    cargando,
    error: cargando ? null : resultado.error,
  };
}
