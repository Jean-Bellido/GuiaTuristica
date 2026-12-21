import { useSeo } from "../seo/useSeo";
import { PAGINAS } from "../seo/paginas";

const CORREO = import.meta.env.VITE_CORREO_CONTACTO || "contacto@guia-apurimac.pe";

// Texto pensado para la Ley N.º 29733 (Protección de Datos Personales) y su reglamento.
// Es una plantilla razonable para un proyecto académico; si el sitio se usa con fines comerciales conviene revisarla con un abogado.
export default function Privacidad() {
  useSeo(PAGINAS.privacidad);
  return (
    <section className="texto-legal">
      <h1>Política de privacidad y cookies</h1>
      <p className="subtitulo">Guía Turística de Apurímac · Proyecto académico</p>

      <h2>Qué datos guardamos</h2>
      <ul>
        <li><strong>Cuenta:</strong> nombre, correo y contraseña (la contraseña se guarda cifrada, nunca en texto).</li>
        <li><strong>Uso de la guía:</strong> tus favoritos, reseñas y sugerencias.</li>
        <li><strong>Reservas:</strong> lugar, fecha, número de personas, monto y estado del pago.</li>
      </ul>

      <h2>Pagos con PayPal</h2>
      <p>
        El pago se hace en PayPal. <strong>Nosotros nunca vemos ni guardamos los datos de tu tarjeta</strong>; solo recibimos de PayPal la
        confirmación del pago y su código de transacción. PayPal trata tus datos según su propia política de privacidad.
      </p>

      <h2>Cookies y Google Analytics</h2>
      <p>
        Si aceptas, usamos Google Analytics 4 para medir cuántas personas visitan la guía, qué lugares miran y cuántas reservas se
        completan. Esos datos se usan para mejorar el sitio. Si rechazas, no se carga Google Analytics ni se mide tu visita. Puedes
        cambiar de decisión en cualquier momento desde «Preferencias de cookies», al final de cualquier página.
      </p>
      <p>Para mantener tu sesión iniciada guardamos un código de sesión en tu navegador; es necesario para que la cuenta funcione.</p>

      <h2>Para qué usamos tus datos</h2>
      <p>
        Para darte acceso a tu cuenta, gestionar tus reservas y pagos, y mejorar la guía. No vendemos tus datos ni los usamos para
        publicidad.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Según la Ley N.º 29733 puedes pedir acceso, rectificación, cancelación u oposición sobre tus datos personales (derechos ARCO).
        Escríbenos a <a href={`mailto:${CORREO}`}>{CORREO}</a> y te responderemos.
      </p>
    </section>
  );
}
