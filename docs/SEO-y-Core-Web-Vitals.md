# SEO y Core Web Vitals — Guía Turística de Apurímac

Aplicación al proyecto de la lista de revisión y las correcciones del laboratorio de la Semana 13 (AIS84).

> **Importante:** las puntuaciones de la sección 4 las medí yo en un entorno de pruebas (Lighthouse 13, móvil simulado,
> mediana de 3 corridas). **Tus capturas deben ser las de tu computadora**: sigue la sección 5 y reemplaza estos
> números por los tuyos.

## 1. Lista de revisión (Paso 1 de la práctica)

| Pregunta | Home — antes | Home — después | Detalle de lugar — antes | Detalle — después |
|---|---|---|---|---|
| ¿Tiene `<html lang="es">`? | No cumple (`lang="en"`) | Cumple | No cumple | Cumple |
| ¿Tiene meta viewport? | Cumple | Cumple | Cumple | Cumple |
| ¿El `<title>` describe la página? | No cumple (`guia-turistica-apurimac`) | Cumple (60 car.) | No cumple (mismo título en todas las páginas) | Cumple (propio por lugar, ≤ 60 car.) |
| ¿Tiene meta description? | No cumple | Cumple (151 car.) | No cumple | Cumple (extracto de la descripción, ≤ 155 car.) |
| ¿Un solo `<h1>` y subtítulos `<h2>`/`<h3>`? | Cumple | Cumple | Cumple | Cumple |
| ¿Imágenes con `alt` descriptivo? | No cumple (la imagen principal era un fondo CSS, sin alt; en las tarjetas el alt repetía el título) | Cumple («Paisaje de montañas andinas al atardecer», «Fotografía de …») | Parcial (el alt repetía el nombre) | Cumple («Fotografía de Choquequirao») |
| ¿Los enlaces dicen a dónde llevan? | Cumple | Cumple | Cumple | Cumple |

Elementos adicionales del laboratorio:

| Elemento | Antes | Después |
|---|---|---|
| URL canónica (`rel="canonical"`) | No existía | En cada página (ruta sin parámetros) |
| Open Graph (`og:title`, `og:description`, `og:image`, `og:type`) | No existían | En `index.html` y actualizados por página |
| Datos estructurados JSON-LD | No existían | `WebSite` en todo el sitio; `TouristAttraction` + `BreadcrumbList` en cada lugar |
| `robots.txt` | Inválido (el servidor devolvía el `index.html`) | Creado |
| `sitemap.xml` | No existía | Creado (14 páginas: 4 generales + 10 lugares) |
| Páginas privadas fuera de Google | No | `noindex` en login, registro, favoritos, admin y 404 |

## 2. Correcciones de SEO realizadas

- **Cabecera:** `lang="es"`, título y descripción propios por página (`src/seo/paginas.js`). Largo verificado por código:
  títulos de 54 a 60 caracteres y descripciones de 145 a 155.
- **Una app React tiene un solo HTML:** por eso se creó el hook `src/seo/useSeo.js`, que cambia título, descripción,
  canónica, Open Graph, `robots` y JSON-LD cada vez que se navega.
- **Jerarquía y semántica:** ya había un solo `<h1>` por página. Se agregó `<article>` en las tarjetas, `aria-label` en
  el menú y en los buscadores, y un enlace «Saltar al contenido».
- **Tarjetas:** el botón de favorito estaba dentro de un enlace (HTML inválido). Ahora la tarjeta es un `<article>`
  y el enlace va en el título (`<h3><a>`), extendido a toda la tarjeta con CSS.
- **Datos estructurados del lugar:** `TouristAttraction` con nombre, descripción, imagen, dirección, coordenadas y, solo si
  hay reseñas reales, `aggregateRating`.
- **robots.txt y sitemap.xml:** se generan con `npm run seo:generar` (en `backend/`), que lee los lugares de la base de datos.

## 3. Correcciones de Core Web Vitals realizadas

| Problema encontrado | Corrección |
|---|---|
| **LCP:** la imagen principal era un `background` CSS desde un sitio externo; el navegador no la descubría hasta ejecutar el JavaScript | `<img>` con WebP en 3 tamaños (`srcset` 640/1200/1920), `sizes="100vw"`, `width`/`height`, `fetchpriority="high"`, sin `loading="lazy"`, y `<link rel="preload">` en `index.html` |
| Imágenes de tarjetas sin `width`/`height` | `width`/`height`, `loading="lazy"` y `decoding="async"` |
| **CLS** (0.11 en el detalle): el pie de página saltaba cuando llegaba el contenido | El aviso «Cargando…» ocupa la pantalla completa, así el pie queda fuera de la vista y no se mueve |
| **Recursos que bloquean el renderizado:** fuentes de Google con `@import` en el CSS | Fuente Poppins alojada en el sitio (`public/fonts`), con `<link rel="preload">` de los pesos 400 y 600 |
| Todo el JavaScript se descargaba en la portada, incluido Leaflet (mapa) y el panel admin | Carga diferida (`React.lazy`) de `MapPage` y `Admin`: el JS inicial bajó de 138 kB a 91 kB (gzip) |

Para tus propias fotos: copia el JPG a `frontend/imagenes-originales/` (la principal debe llamarse `hero.jpg`) y ejecuta
`npm run imagenes` dentro de `frontend/`. Genera los WebP y la imagen para redes sociales (`og-hero.jpg`, 1200×630).
**La imagen principal actual es un paisaje de ejemplo generado por código: reemplázala por una foto real.**

## 4. Resultados (medición en entorno de pruebas, mediana de 3 corridas, móvil)

**Página de inicio**

| Indicador | Antes | Después | ¿Qué cambio lo explica? |
|---|---|---|---|
| Performance | 86 | 97 | Imagen principal prioritaria, fuentes propias, menos JS inicial |
| Accessibility | 100 | 100 | Ya cumplía; se mantuvo |
| Best Practices | 100 | 100 | — |
| SEO | 83 | **100** | Meta description y `robots.txt` válido |
| FCP | 1.55 s | 0.76 s | Se eliminó el CSS de Google Fonts que bloqueaba el primer pintado |
| LCP | 4.07 s | 2.11 s | Hero como `<img>` con `fetchpriority="high"`, WebP y preload |
| TBT | 49 ms | 166 ms | Sube porque ahora la página se pinta antes y el JavaScript queda después del FCP (sigue ≤ 200 ms) |
| CLS | 0.016 | 0 | Dimensiones reservadas y fuentes precargadas |

**Detalle de un lugar (`/lugares/1`)**

| Indicador | Antes | Después |
|---|---|---|
| Performance | 84 | 93 |
| Accessibility | 100 | 100 |
| Best Practices | 96 | 100 |
| SEO | 83 | **100** |
| FCP | 1.55 s | 0.82 s |
| LCP | 3.69 s | 2.84 s |
| TBT | 105 ms | 182 ms |
| CLS | **0.111** (necesita mejora) | **0** |

Peso de la imagen principal: de ~231 kB (JPG de 1600 px, tal como lo simulé) a 7.5 kB en la imagen de ejemplo. **Con una foto real pesará
bastante más** (calcula 60–150 kB); lo que importa es que se sirve en WebP y en el tamaño que corresponde.

El LCP del detalle (2.84 s) sigue por encima de 2.5 s: la foto del lugar viene de un sitio externo y la app solo sabe cuál es
después de pedirla a la API. Es una limitación de las apps de una sola página; se resolvería con renderizado en servidor.

## 5. Cómo medir en tu computadora (Paso 3 y 9 del laboratorio)

Mide una **versión de producción**: `npm run dev` da puntajes mucho peores y no sirven.

1. Terminal 1: `cd backend` → `npm run dev` (en `backend/.env` deja `CORS_ORIGIN` con el puerto 4173, como en `.env.example`).
2. Terminal 2: `cd frontend` → `npm run medir` (compila y sirve en **http://localhost:4173**).
3. Chrome en **ventana de incógnito** → abre `http://localhost:4173` → F12 → Lighthouse → modo *Navigation*, dispositivo *Mobile*, las 4 categorías → *Analizar carga de página*.
4. Repite en `http://localhost:4173/lugares/1` y toma capturas.
5. Para el **«antes»**: haz lo mismo con la carpeta anterior del proyecto (la entrega previa). Esa versión no tiene `npm run medir`; usa
   `VITE_API_URL=http://localhost:4000/api npm run build` y luego `npx vite preview --port 4173`
   (en PowerShell: `$env:VITE_API_URL="http://localhost:4000/api"; npm run build`).
6. Las imágenes de lugares vienen de `picsum.photos`: si tu conexión es lenta, el LCP del detalle variará. Mide 3 veces y usa la mediana.

## 6. Validación de datos estructurados

- Abre `http://localhost:4173/lugares/1`, F12 → Elements → busca `<script id="jsonld-pagina">` y copia su contenido.
- Pégalo en **validator.schema.org** (Schema Markup Validator): debe leerse como `TouristAttraction` y `BreadcrumbList`.
- Nota: la **prueba de resultados enriquecidos de Google** solo reconoce ciertos tipos (Producto, Receta, etc.). Un `TouristAttraction`
  es válido en schema.org pero puede aparecer como «sin elementos detectados» en esa herramienta; no es un error.

## 7. Limitaciones y qué hacer al publicar

- **Dominio:** el sitio usa `https://guia-apurimac.pe` como dominio de **ejemplo**. Al publicar, cámbialo en
  `frontend/.env.production` (`VITE_SITE_URL`), en `backend/.env` (`SITE_URL`), vuelve a ejecutar `npm run seo:generar` y compila de nuevo.
- **Redes sociales:** WhatsApp y Facebook no ejecutan JavaScript, así que al compartir *cualquier* página verán la imagen y el título
  de la portada. Para vistas previas distintas por lugar hace falta renderizado en servidor o pre-renderizado (por ejemplo, Next.js).
- **Google Search Console:** al publicar, envía `https://TU-DOMINIO/sitemap.xml`. Google sí ejecuta JavaScript, pero el rastreo de apps React es más lento que el de HTML estático.
- **Páginas inexistentes:** en el hosting devuelven código 200 (con la página 404 dentro); por eso llevan `noindex`.
- **Fotos de los lugares:** siguen siendo marcadores de `picsum.photos`. Cuando subas fotos reales, conviértelas a WebP.
