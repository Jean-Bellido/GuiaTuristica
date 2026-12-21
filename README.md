# Guía Turística Interactiva de Apurímac

Aplicación web full-stack para explorar los atractivos, festividades y gastronomía de la región Apurímac con un
mapa interactivo por distritos.

```
guia-turistica-apurimac/
├── frontend/   React + Vite + React Router + Leaflet
└── backend/    Node.js + Express + MySQL (API REST, base de datos GuiaTuristicaBD)
```

## Funcionalidades

- Mapa de los 80 distritos con marcadores por categoría y panel de información por distrito.
- Catálogo de lugares con búsqueda, filtros por categoría, detalle, valoración y reseñas.
- Registro e inicio de sesión; favoritos y reseñas por usuario.
- Sugerencias de nuevos lugares enviadas por cualquier visitante.
- Panel de administración (`/admin`, solo rol `admin`): CRUD de lugares, revisión de sugerencias, gestión de roles y **reservas y pagos** (ingresos, comisión y liquidación a operadores).
- **Reservas con pago en línea (PayPal):** los lugares con entrada de pago se reservan por fecha y número de personas; el turista paga con PayPal, recibe un código de reserva y puede cancelar con reembolso si avisa con anticipación (`/mis-reservas`).
- **Modelo de negocio:** la plataforma cobra una comisión (12 % por defecto) sobre cada reserva y transfiere el resto al operador. Ver [`docs/NEGOCIO-Y-ANALITICA.md`](docs/NEGOCIO-Y-ANALITICA.md).
- **Analítica con Google Analytics 4** y banner de consentimiento de cookies (Ley 29733); página de [privacidad](frontend/src/pages/Privacidad.jsx).

## Requisitos

- Node.js 20.11 o superior
- MySQL 8.0.16 o superior (local o en la nube). Con MariaDB (el que trae XAMPP) debería funcionar, pero no lo probé

## Puesta en marcha

**1. Tener MySQL encendido** (MySQL Workbench, XAMPP, o el servicio de MySQL de Windows). No hace falta crear la base a mano:
el siguiente paso la crea con el nombre **`GuiaTuristicaBD`** si no existe (necesita un usuario con permiso para crear bases;
con `root` funciona).

**2. Backend** — `http://localhost:4000`

```bash
cd backend
npm install
copy .env.example .env     # Mac/Linux: cp .env.example .env
# Edita .env: DB_USER y DB_PASSWORD de tu MySQL (en XAMPP: root y clave vacía) y un JWT_SECRET propio
npm run db:init            # crea la base GuiaTuristicaBD, las tablas, los datos iniciales y el usuario administrador
npm run dev
```

Si prefieres crear solo la estructura a mano, importa `backend/src/db/GuiaTuristicaBD.sql` en MySQL Workbench o phpMyAdmin
(crea la base y las 9 tablas vacías; los datos iniciales los carga `npm run db:init`).

**3. Frontend** — `http://localhost:5173` (en otra terminal)

```bash
cd frontend
npm install
npm run dev
```

Administrador inicial: el definido en `backend/.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`; por defecto
`admin@apurimac.test` / `Admin12345`, **cámbialos**). Quien se registra desde la web queda con rol `usuario`;
el admin puede promover usuarios en `/admin → Usuarios`. `npm run db:init` se puede repetir sin duplicar datos.

## Variables de entorno

**backend/.env**

| Variable | Descripción |
|---|---|
| `PORT` | Puerto de la API (4000) |
| `CORS_ORIGIN` | Origen(es) del frontend permitidos, separados por coma |
| `DB_HOST`, `DB_PORT` | Servidor MySQL (por defecto `localhost` y `3306`) |
| `DB_USER`, `DB_PASSWORD` | Usuario y clave de MySQL (en XAMPP: `root` y clave vacía) |
| `DB_NAME` | Nombre de la base de datos: `GuiaTuristicaBD` |
| `DB_SSL` | `true` si la base en la nube exige SSL |
| `JWT_SECRET` | Clave para firmar tokens (en producción, mínimo 32 caracteres) |
| `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `7d`) |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que crea `npm run db:init` |
| `RATE_LIMIT_AUTH` | Intentos de login/registro por IP cada 15 min (20) |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | Credenciales de tu app en developer.paypal.com (en **Sandbox** mientras pruebas). Sin ellas, la web funciona pero las reservas muestran «disponibles muy pronto» |
| `PAYPAL_MODO` | `sandbox` (dinero de prueba, por defecto) o `live` (dinero real) |
| `COMISION_PORCENTAJE` | % del total que se queda la plataforma (12) |
| `TIPO_CAMBIO_USD` | Soles por cada dólar; PayPal cobra en USD (3.75). Actualízalo cuando cambie |
| `DIAS_CANCELACION` | Días de anticipación mínimos para cancelar con reembolso (2) |

**frontend**

| Variable | Descripción |
|---|---|
| `VITE_API_URL` | URL base de la API (termina en `/api`). En desarrollo viene en `.env.development`; en producción se define en el hosting |
| `VITE_SITE_URL` | Dominio público del sitio, sin `/` final. Se usa en la URL canónica, Open Graph y datos estructurados (`.env.production`) |
| `VITE_GA_ID` | ID de medición de Google Analytics 4 (`G-XXXXXXXXXX`). Vacío = no se mide nada |
| `VITE_CORREO_CONTACTO` | Correo que aparece en la página de privacidad |

**backend** (además de las anteriores): `SITE_URL` — mismo dominio público; lo usa `npm run seo:generar`.

## Arquitectura

```
Navegador ──► frontend (React) ──fetch + JWT──► backend (Express) ──SQL──► MySQL (GuiaTuristicaBD)
```

### Frontend (`frontend/src`)

```
api/client.js        todas las llamadas HTTP y el manejo del token
seo/                 useSeo (título y metadatos por página) y textos SEO de cada página
analitica/           Google Analytics 4: consentimiento de cookies y eventos (view_item, begin_checkout, purchase...)
pagos/               carga del SDK de PayPal solo cuando se necesita
utils/               formatos de dinero y fechas
context/             AuthContext + AuthProvider (sesión del usuario)
hooks/               useApi (cargando/error/datos), useAuth, useFavoritos, useCategorias
components/          Navbar, PlaceCard, MapaApurimac, PanelDistrito, RutaProtegida, Estado ...
components/admin/    FormLugar, TabLugares, TabSugerencias, TabUsuarios, TabReservas
components/          ... ReservaForm (reserva + botones de PayPal), BannerCookies, SeguimientoPaginas
pages/               Home, MapPage, Places, PlaceDetail, Favorites, Suggest, Login, Registro, Admin, MisReservas, Privacidad
```

Fuera de `src/`: `public/fonts` (fuente Poppins propia), `public/img` (imágenes WebP), `imagenes-originales/` (fotos
de origen) y `scripts/optimizar-imagenes.mjs`.

Rutas: `/`, `/mapa`, `/lugares`, `/lugares/:id`, `/favoritos` (sesión), `/mis-reservas` (sesión), `/sugerir`, `/privacidad`, `/login`, `/registro`,
`/admin` (rol admin), y una página 404.

### Backend (`backend/src`)

```
server.js  app.js  config.js
db/          pool.js  GuiaTuristicaBD.sql  init.js  consultas.js
middleware/  auth.js (JWT + roles)  validar.js
schemas.js   reglas de validación (zod)
routes/      auth  lugares  resenas  favoritos  sugerencias  usuarios  catalogos  reservas
services/    paypal.js (cliente de la API de PayPal: crear orden, capturar, reembolsar)
seed/        datos iniciales (JSON) que carga db:init
test/        pruebas de integración
```

## Modelo de datos

```
usuarios ──< resenas >── lugares >── distritos >── provincias
    │                       │  ╲
    └──< favoritos >────────┘   categorias
    └──< sugerencias >── distritos / categorias
    └──< reservas >── lugares            (pagos con PayPal)
```

| Tabla | Contenido |
|---|---|
| `usuarios` | nombre, email único, `password_hash`, `rol` (`usuario` / `admin`) |
| `categorias`, `provincias` | catálogos (las provincias guardan el texto de celebraciones) |
| `distritos` | 80 distritos (código UBIGEO), recursos, bandera `verificar` y polígono GeoJSON |
| `lugares` | atractivos; FK a categoría y distrito; `CHECK` en lat/lng/precio/rating |
| `resenas` | FK a lugar (`CASCADE`) y usuario (`SET NULL`); una por usuario y lugar |
| `favoritos` | clave compuesta (usuario, lugar) |
| `sugerencias` | estado `pendiente` / `aprobada` / `rechazada` |
| `reservas` | lugar, fecha, personas, monto en soles, comisión, monto del operador, dólares cobrados y estado (`pendiente` → `pagado` → `liquidado`; o `cancelado` / `reembolsado`). Guarda el nombre del lugar por si el admin lo borra |

Esquema completo: `backend/src/db/GuiaTuristicaBD.sql` (9 tablas, motor InnoDB, claves foráneas y restricciones `CHECK`). La valoración de un lugar es el promedio de sus reseñas; si no tiene,
se usa la valoración inicial.

## API REST

Base: `/api`. Rutas protegidas: cabecera `Authorization: Bearer <token>`. Errores: `{ "error": "...", "errores": { "campo": "detalle" } }`.

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| GET | `/health` | público | Estado de la API |
| POST | `/auth/registro` | público | Crea cuenta (siempre rol `usuario`) → `{ token, usuario }` |
| POST | `/auth/login` | público | Inicia sesión → `{ token, usuario }` |
| GET | `/auth/me` | sesión | Usuario actual |
| GET | `/lugares` | público | Filtros `?categoria=` `?q=` `?destacado=true` `?ids=1,2` |
| GET | `/lugares/:id` | público | Detalle con reseñas |
| POST / PUT / DELETE | `/lugares[/:id]` | admin | Crear / reemplazar / eliminar |
| GET | `/lugares/:id/resenas` | público | Reseñas del lugar |
| POST | `/lugares/:id/resenas` | sesión | `{comentario, puntaje}`; 409 si ya reseñó |
| PUT | `/resenas/:id` | autor | Editar su reseña |
| DELETE | `/resenas/:id` | autor o admin | Eliminar |
| GET | `/favoritos` | sesión | Ids de favoritos |
| PUT / DELETE | `/favoritos/:lugarId` | sesión | Agregar / quitar |
| POST | `/sugerencias` | público | Enviar sugerencia |
| GET / PATCH / DELETE | `/sugerencias[/:id]` | admin | Listar / cambiar estado / eliminar |
| GET | `/usuarios` | admin | Listar usuarios |
| PATCH | `/usuarios/:id/rol` | admin | Cambiar rol (no el propio) |
| GET | `/categorias`, `/distritos`, `/distritos/geojson`, `/distritos/:id` | público | Catálogos y mapa |
| GET | `/reservas/config` | público | Datos para dibujar el botón de pago (ID público de PayPal, tipo de cambio). Nunca el secreto |
| POST | `/reservas` | sesión | `{lugarId, fecha, personas}` → crea la reserva pendiente y la orden de PayPal. El monto lo calcula el servidor |
| POST | `/reservas/:id/capturar` | dueño | Cobra la orden ya aprobada en PayPal y confirma la reserva (repetirlo no cobra dos veces) |
| POST | `/reservas/:id/cancelar` | dueño | Anula una pendiente o reembolsa una pagada (con anticipación mínima) |
| GET | `/reservas/mias` | sesión | Reservas del usuario |
| GET | `/reservas` | admin | Todas las reservas + resumen (ingresos, comisión, por liquidar) |
| PATCH | `/reservas/:id/liquidar` | admin | Marca que ya se transfirió al operador su parte |

Códigos: 200, 201, 204, 400 (validación), 401 (sin sesión), 402 (pago rechazado), 403 (sin permiso), 404, 409 (duplicado o estado no válido), 502/503 (PayPal falló o no está configurado).

## Seguridad

- Contraseñas con `bcryptjs`; mínimo 8 caracteres con letras y números; nunca se devuelven.
- Mismo mensaje si falla el correo o la clave (no revela qué correos existen).
- JWT firmado; el usuario se relee de la base en cada petición, así los cambios de rol aplican al instante.
- Permisos verificados en el servidor (`exigirRol('admin')`); ocultar botones en React es solo comodidad.
- Validación de toda entrada con `zod`; el rol nunca se acepta desde el registro.
- Consultas SQL con marcadores `?` (mysql2 escapa los valores; probado contra inyección SQL).
- **Pagos:** el monto, la comisión y los dólares se calculan en el servidor con el precio guardado (el navegador no puede cambiarlos); `PAYPAL_CLIENT_SECRET` solo vive en el backend; nunca se guardan datos de tarjeta; lo cobrado se compara con lo esperado; capturar dos veces no cobra dos veces; cada usuario solo ve y paga sus reservas.
- `helmet`, CORS limitado al frontend, límite de tamaño del JSON y límite de intentos en `/auth`.

## Pruebas

```bash
cd backend
npm test
```

27 pruebas de integración contra MySQL (las de reservas usan un PayPal simulado: nunca llaman a PayPal de verdad). Usan una base **aparte**, `GuiaTuristicaBD_test`, con las mismas credenciales de tu
`.env`: la prueba la borra y la vuelve a crear en cada corrida (no necesitas crearla tú). Si quieres otro nombre, define
`TEST_DB_NAME`; debe contener "test" para que nunca se borre tu base real.

## SEO y rendimiento

El proyecto aplica la lista de revisión SEO y las correcciones de Core Web Vitals del laboratorio de la Semana 13:
metadatos y título por página, datos estructurados (JSON-LD), `robots.txt`, `sitemap.xml`, imágenes WebP con `srcset`,
carga diferida del mapa y fuentes propias. Detalle, resultados antes/después y cómo medir en tu PC:
**[`docs/SEO-y-Core-Web-Vitals.md`](docs/SEO-y-Core-Web-Vitals.md)**.

Comandos útiles:

| Dónde | Comando | Para qué |
|---|---|---|
| `frontend/` | `npm run imagenes` | Convierte las fotos de `imagenes-originales/` a WebP (640, 1200 y 1920 px) y crea `og-hero.jpg` |
| `frontend/` | `npm run medir` | Compila en modo producción y sirve en `http://localhost:4173` para medir con Lighthouse |
| `backend/` | `npm run seo:generar` | Genera `robots.txt` y `sitemap.xml` (con todos los lugares) en `frontend/public` |

## Despliegue

El proyecto ya incluye `frontend/vercel.json` y `frontend/public/_redirects` (para que F5 en cualquier ruta no dé 404).
Pasos generales:

1. **Base de datos MySQL** en la nube (por ejemplo Railway o Aiven; revisa sus planes gratuitos); anota host, puerto, usuario, clave y nombre, y usa `DB_SSL=true` si lo exige.
2. **Backend** (Render, Railway…): carpeta `backend`, comando de inicio `npm start`, con `NODE_ENV=production`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `JWT_SECRET`, `CORS_ORIGIN` (URL del frontend) y `ADMIN_*`; ejecuta `npm run db:init` una vez.
3. **Frontend** (Vercel, Netlify…): carpeta `frontend`, comando `npm run build`, carpeta de salida `dist`, variables `VITE_API_URL` (URL pública del backend terminada en `/api`) y `VITE_SITE_URL` (tu dominio).
4. Dominio propio: apúntalo al frontend desde el panel del hosting y agrégalo a `CORS_ORIGIN` del backend. Actualiza `SITE_URL`/`VITE_SITE_URL`, ejecuta `npm run seo:generar` y envía el sitemap a Google Search Console.

## Pagos con PayPal: cómo probarlos (modo sandbox, sin dinero real)

1. En [developer.paypal.com](https://developer.paypal.com) entra a **Apps & Credentials**, modo **Sandbox**, y crea una app: te da un *Client ID* y un *Secret*.
2. Ponlos en `backend/.env` (`PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`) y reinicia el backend.
3. En **Sandbox → Accounts** usa la cuenta *Personal* de prueba para pagar; la cuenta *Business* es la que «recibe» el dinero (puedes ver el pago en su actividad).
4. Abre un lugar con precio (por ejemplo, Choquequirao), elige fecha y personas, pulsa **Continuar al pago** y paga con PayPal.

Para cobrar dinero real hay que usar una cuenta PayPal Business verificada, cambiar a `PAYPAL_MODO=live` con las credenciales *Live* y cumplir los requisitos legales de un comercio (ver [`docs/NEGOCIO-Y-ANALITICA.md`](docs/NEGOCIO-Y-ANALITICA.md)).

## Limitaciones conocidas

- Los pagos están configurados para **PayPal Sandbox** (pruebas). La confirmación es inmediata (el servidor captura el pago al volver de PayPal), pero no hay *webhooks* para avisos que lleguen más tarde, ni comprobantes electrónicos (boleta/factura).
- El tipo de cambio soles/dólares es un valor fijo de configuración; la transferencia al operador (liquidación) se hace a mano y el admin solo la registra.
- El reembolso es total y solo hasta `DIAS_CANCELACION` días antes de la visita.

- El token se guarda en `localStorage`: es sencillo, pero un ataque XSS podría leerlo (alternativa: cookies `httpOnly`).
- No hay recuperación de contraseña ni verificación de correo.
- Las imágenes de los lugares son marcadores de posición de `picsum.photos`; no hay subida de archivos.
- Cada lugar tiene un solo distrito; Choquequirao se asignó a San Pedro de Cachora aunque el sitio está en el límite con Cusco.
