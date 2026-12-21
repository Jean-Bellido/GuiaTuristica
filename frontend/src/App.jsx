import { lazy, Suspense } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import RutaProtegida from "./components/RutaProtegida";
import BannerCookies from "./components/BannerCookies";
import SeguimientoPaginas from "./components/SeguimientoPaginas";
import { useAuth } from "./hooks/useAuth";
import { useFavoritos } from "./hooks/useFavoritos";

import Home from "./pages/Home";
import Places from "./pages/Places";
import PlaceDetail from "./pages/PlaceDetail";
import Favorites from "./pages/Favorites";
import Suggest from "./pages/Suggest";
import Login from "./pages/Login";
import Registro from "./pages/Registro";
import NoEncontrada from "./pages/NoEncontrada";
import Privacidad from "./pages/Privacidad";
import MisReservas from "./pages/MisReservas";

// Páginas pesadas o poco visitadas: se descargan solo cuando se entra a ellas
const MapPage = lazy(() => import("./pages/MapPage"));
const Admin = lazy(() => import("./pages/Admin"));

export default function App() {
  const { usuario } = useAuth();
  const { ids: favoritos, alternar } = useFavoritos(usuario);
  const navigate = useNavigate();
  const ubicacion = useLocation();

  // Guardar favoritos requiere cuenta: si no hay sesión, lleva al login y vuelve después
  const alternarFavorito = (id) => {
    if (!usuario) {
      navigate("/login", {
        state: {
          desde: ubicacion.pathname,
          mensaje: "Inicia sesión para guardar tus lugares favoritos.",
        },
      });
      return;
    }
    alternar(id);
  };

  return (
    <div className="app">
      <a href="#contenido" className="saltar">Saltar al contenido</a>
      <ScrollToTop />
      <SeguimientoPaginas />
      <Navbar totalFavoritos={favoritos.length} />

      <main className="contenido" id="contenido" tabIndex={-1}>
        <Suspense fallback={<p className="cargando cargando--pagina">Cargando…</p>}>
        <Routes>
          <Route path="/" element={<Home favoritos={favoritos} onToggleFavorito={alternarFavorito} />} />
          <Route path="/mapa" element={<MapPage />} />
          <Route path="/lugares" element={<Places favoritos={favoritos} onToggleFavorito={alternarFavorito} />} />
          <Route path="/lugares/:id" element={<PlaceDetail favoritos={favoritos} onToggleFavorito={alternarFavorito} />} />
          <Route
            path="/favoritos"
            element={
              <RutaProtegida>
                <Favorites favoritos={favoritos} onToggleFavorito={alternarFavorito} />
              </RutaProtegida>
            }
          />
          <Route
            path="/mis-reservas"
            element={
              <RutaProtegida>
                <MisReservas />
              </RutaProtegida>
            }
          />
          <Route path="/sugerir" element={<Suggest />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route
            path="/admin"
            element={
              <RutaProtegida rol="admin">
                <Admin />
              </RutaProtegida>
            }
          />
          <Route path="*" element={<NoEncontrada />} />
        </Routes>
        </Suspense>
      </main>

      <Footer />
      <BannerCookies />
    </div>
  );
}
