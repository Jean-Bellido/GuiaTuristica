import { useCallback, useEffect, useMemo, useState } from "react";
import { api, token, registrarSesionVencida } from "../api/client";
import { AuthContext } from "./AuthContext";

export default function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  // Si hay token guardado, hay que preguntar al servidor quién es antes de pintar la app
  const [cargando, setCargando] = useState(() => Boolean(token.leer()));

  const logout = useCallback(() => {
    token.borrar();
    setUsuario(null);
  }, []);

  useEffect(() => {
    registrarSesionVencida(logout);
    if (!token.leer()) return;
    api
      .me()
      .then(({ usuario }) => setUsuario(usuario))
      .catch(() => token.borrar())
      .finally(() => setCargando(false));
  }, [logout]);

  const iniciar = useCallback((respuesta) => {
    token.guardar(respuesta.token);
    setUsuario(respuesta.usuario);
    return respuesta.usuario;
  }, []);

  const valor = useMemo(
    () => ({
      usuario,
      cargando,
      esAdmin: usuario?.rol === "admin",
      login: async (datos) => iniciar(await api.login(datos)),
      registro: async (datos) => iniciar(await api.registro(datos)),
      logout,
    }),
    [usuario, cargando, iniciar, logout]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
