import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";

// Favoritos del usuario con sesión: viven en el servidor (tabla favoritos).
// Se actualiza la pantalla al instante y, si el servidor falla, se deshace el cambio.
export function useFavoritos(usuario) {
  // Se guarda de quién son los ids para no mostrar los de otra cuenta
  const [estado, setEstado] = useState({ usuarioId: null, ids: [] });
  const usuarioId = usuario?.id ?? null;

  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    api
      .favoritos()
      .then((ids) => vigente && setEstado({ usuarioId, ids }))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  const ids = useMemo(
    () => (estado.usuarioId === usuarioId && usuarioId ? estado.ids : []),
    [estado, usuarioId]
  );

  const alternar = useCallback(
    async (lugarId) => {
      const eraFavorito = ids.includes(lugarId);
      const cambiar = (lista) =>
        setEstado({ usuarioId, ids: lista });

      cambiar(eraFavorito ? ids.filter((f) => f !== lugarId) : [...ids, lugarId]);
      try {
        await (eraFavorito ? api.quitarFavorito(lugarId) : api.agregarFavorito(lugarId));
      } catch {
        cambiar(ids); // volver al estado anterior
      }
    },
    [ids, usuarioId]
  );

  return { ids, alternar };
}
