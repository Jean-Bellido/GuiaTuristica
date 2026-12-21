# Modelo de negocio, embudo y analítica

Este documento explica **qué cobra el software**, cómo se mide el recorrido del turista y cómo comprobar que todo funciona.
Los números de metas son **hipótesis de partida**: se reemplazan con los datos reales que muestre Google Analytics.

## 1. Qué cobra la plataforma

La guía es gratuita para el turista. El negocio está en las **reservas de visitas y experiencias** de pago:

- El turista reserva una fecha para un lugar con entrada (por ejemplo Choquequirao) y paga en línea con PayPal.
- La plataforma se queda con una **comisión (12 % por defecto, `COMISION_PORCENTAJE`)** y le transfiere el resto al operador del servicio.

Ejemplo con los valores por defecto: 3 personas × S/ 40 = **S/ 120** → comisión S/ 14.40 → al operador S/ 105.60.
PayPal cobra en dólares: S/ 120 ÷ 3.75 (`TIPO_CAMBIO_USD`) = **US$ 32.00**.

| Estado | Significa |
|---|---|
| `pendiente` | Se creó la reserva, el turista aún no terminó de pagar |
| `pagado` | PayPal confirmó el pago; la reserva está confirmada |
| `liquidado` | El admin ya le transfirió su parte al operador |
| `cancelado` | Se anuló antes de pagar |
| `reembolsado` | El turista canceló con anticipación y PayPal le devolvió el pago |

El panel `/admin → Reservas` muestra ingresos brutos, comisión de la plataforma y cuánto falta transferir a los operadores.

> Pendiente de decidir con tu docente: si la comisión (12 %), el tipo de cambio y la política de cancelación (2 días) son los que quieres presentar. Se cambian en `backend/.env`, sin tocar el código.

## 2. Cliente y embudo

**Cliente objetivo (buyer persona, a validar con encuestas):** turista nacional o extranjero que planifica su viaje desde el celular y quiere reservar con anticipación sin coordinar por teléfono.

| Etapa del embudo | Qué hace la persona | Evento de GA4 |
|---|---|---|
| Atracción | Llega a la guía (buscador, redes, mapa) | `page_view` |
| Interés | Busca y filtra lugares | `search` |
| Consideración | Abre la ficha de un lugar | `view_item` |
| Intención | Elige fecha y personas, pulsa «Continuar al pago» | `begin_checkout` |
| Compra | PayPal confirma el pago | `purchase` (**evento clave**) |
| Postventa | Cancela con reembolso | `refund` |
| Otros | Crea cuenta / inicia sesión / sugiere un lugar | `sign_up`, `login`, `sugerir_lugar` |

## 3. KPIs

| KPI | Fórmula | Meta inicial (hipótesis) | Dónde se mide |
|---|---|---|---|
| Usuarios activos | usuarios con al menos una sesión | crecer semana a semana | GA4 → Informes → Adquisición |
| Tasa de interés | sesiones con `view_item` ÷ sesiones | ≥ 40 % | GA4 → Exploraciones (embudo) |
| Tasa de inicio de pago | `begin_checkout` ÷ `view_item` | ≥ 8 % | GA4 → Exploraciones (embudo) |
| Tasa de conversión | `purchase` ÷ sesiones | ≥ 2 % | GA4 → Eventos clave |
| Ticket promedio | ingresos ÷ reservas pagadas | ≈ S/ 100 | GA4 (ingresos) / `/admin → Reservas` |
| Comisión generada | suma de comisiones de reservas pagadas | según ventas | `/admin → Reservas` |
| Canal principal | sesiones por origen/medio | identificar el mejor | GA4 → Adquisición de tráfico |

## 4. Google Analytics 4: puesta en marcha

1. En [analytics.google.com](https://analytics.google.com) crea una **propiedad** y un **flujo de datos web** con la URL de tu sitio. Copia el **ID de medición** (`G-XXXXXXXXXX`).
2. En Vercel (frontend) agrega la variable `VITE_GA_ID` con ese ID y vuelve a desplegar. Para probar en tu PC, ponla en `frontend/.env.development`.
3. Abre el sitio, **acepta las cookies** del banner y navega.
4. En GA4 → **Administrar → DebugView** (o Informes → Tiempo real) comprueba que llegan `page_view`, `view_item`, `begin_checkout` y `purchase`. Haz una compra de prueba con PayPal Sandbox.
5. En **Administrar → Eventos**, marca `purchase` como **evento clave**.
6. Crea un tablero (Informes → Biblioteca o Looker Studio) con 4 a 6 KPI de la tabla anterior y déjalo recolectar datos una semana.

Cómo está implementado (carpeta `frontend/src/analitica/`):

- `gtag.js` **solo se descarga si la persona acepta** el banner de cookies; antes de decidir, el consentimiento está en `denied` (modo de consentimiento de Google).
- `page_view` se envía en cada cambio de ruta (`SeguimientoPaginas`), porque React es una sola página HTML.
- `purchase` se envía **solo cuando el servidor confirmó el pago**, con `transaction_id` (código de la captura de PayPal), `value`, `currency: "PEN"` e `items`.
- Sin `VITE_GA_ID` no se mide nada; en desarrollo los eventos aparecen en la consola del navegador (`[analítica]`).

## 5. Cumplimiento y velocidad

- **Ley 29733:** banner de consentimiento, página `/privacidad` y derechos ARCO. El pago lo procesa PayPal: la app nunca ve ni guarda datos de tarjeta.
- **Core Web Vitals:** el SDK de PayPal se descarga recién al pulsar «Continuar al pago», el banner es una barra fija (no mueve el contenido) y el espacio de los botones de pago está reservado para evitar saltos de diseño.
- **SEO:** `/privacidad` está en el `sitemap.xml`; `/mis-reservas` y `/admin` están bloqueadas en `robots.txt` y marcadas `noindex`.

## 6. Pasar a dinero real (solo si el proyecto se vuelve un negocio)

Hoy todo corre en **PayPal Sandbox**. Para cobrar de verdad hace falta una cuenta PayPal Business verificada, usar las credenciales *Live* con `PAYPAL_MODO=live`, y formalizar el negocio (RUC, comprobantes de pago electrónicos, contratos con los operadores). Esos requisitos legales y tributarios hay que consultarlos con un contador o abogado; no están resueltos en el código.

## 7. Lista para la demostración

- [ ] Sitio desplegado (frontend, backend y MySQL en la nube) y `CORS_ORIGIN` con la URL del frontend.
- [ ] Variables `PAYPAL_*` (Sandbox) en el backend y `VITE_GA_ID` en el frontend.
- [ ] Compra de prueba completa: reservar → pagar con la cuenta Sandbox → ver el código de reserva → verla en «Mis reservas».
- [ ] Cancelación con reembolso y reserva pagada vista en `/admin → Reservas` (marcarla como liquidada).
- [ ] `purchase` visible en DebugView; `purchase` marcado como evento clave.
- [ ] Tablero con 4 a 6 KPI y una decisión tomada con esos datos.
- [ ] Capturas de PageSpeed Insights (LCP < 2,5 s, INP < 200 ms, CLS < 0,1) con fecha.
- [ ] `node verificar.js` sin problemas y repositorio de Git con commits y etiquetas `v1.0` a `v4.0`.
