import { LEGAL_OWNER, LEGAL_UPDATED, SITE_NAME } from '../../constants/legal.ts';
import {
  ContactEmail,
  Fill,
  LegalDocument,
  LegalLink,
  type LegalSection,
} from './LegalDocument.tsx';

// Términos y condiciones de uso. Colombian law: Ley 527 de 1999 (electronic contracts), Ley 1480
// de 2011 (consumers), Ley 1581 de 2012 (data), Ley 23 de 1982 and Decisión 486 de la CAN (author's
// rights and trademarks: the logos the organizers will upload).

const SECTIONS: LegalSection[] = [
  {
    id: 'aceptacion',
    title: 'Qué son estos términos',
    content: (
      <>
        <p>
          Estos términos son el acuerdo entre tú y <Fill>{LEGAL_OWNER.name}</Fill> (
          <Fill>{LEGAL_OWNER.id}</Fill>), que presta {SITE_NAME}. Al crear una cuenta marcas una
          casilla con la que los aceptas, junto con la{' '}
          <LegalLink to="/privacidad">Política de privacidad</LegalLink>; es un acuerdo válido por
          medios electrónicos (Ley 527 de 1999). Si no estás de acuerdo, no crees la cuenta.
        </p>
        <p>
          Puedes ver las páginas públicas (como el marcador en vivo) sin cuenta: al usarlas también
          se aplican estos términos en lo que corresponda.
        </p>
      </>
    ),
  },
  {
    id: 'servicio',
    title: 'El servicio',
    content: (
      <>
        <p>
          {SITE_NAME} sirve para organizar torneos de tenis de mesa: inscripciones, sorteos, grupos,
          llaves, programación, resultados, clasificación, planillas para imprimir y marcador en
          vivo para transmisiones.
        </p>
        <p>
          La plataforma está en construcción: hoy es gratuita y sus funciones pueden cambiar, crecer
          o dejar de existir. Si una función de la que dependes va a desaparecer, intentaremos
          avisarte con tiempo.
        </p>
      </>
    ),
  },
  {
    id: 'cuenta',
    title: 'Tu cuenta',
    content: (
      <ul>
        <li>Debes ser mayor de edad para crear una cuenta de organizador.</li>
        <li>
          Da datos reales y mantén tu correo al día: por él te llegan los enlaces de la cuenta.
        </li>
        <li>
          Cuida tu contraseña. Eres responsable de lo que se haga con tu cuenta; si crees que
          alguien entró en ella, cambia tu contraseña y cierra las otras sesiones en Mi perfil.
        </li>
        <li>
          Los enlaces de transmisión y de árbitro dan acceso a tus mesas a quien los tenga:
          compártelos solo con personas de confianza y renuévalos si se filtran.
        </li>
      </ul>
    ),
  },
  {
    id: 'datos-de-jugadores',
    title: 'Los datos de tus jugadores',
    content: (
      <>
        <p>
          Cuando inscribes jugadores, tú eres el responsable del tratamiento de sus datos y nosotros
          los tratamos por cuenta tuya (Ley 1581 de 2012). Por eso te comprometes a:
        </p>
        <ul>
          <li>
            Tener la autorización de cada jugador para registrar sus datos y mostrar sus resultados
            y, si es menor de edad, la de su madre, padre o representante legal.
          </li>
          <li>
            Registrar solo los datos necesarios para el torneo y no escribir datos sensibles (de
            salud, por ejemplo) en los campos de texto libre.
          </li>
          <li>
            Atender las solicitudes de los jugadores que quieran consultar, corregir o retirar sus
            datos.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'contenido',
    title: 'Lo que subes: nombres, logos e imágenes',
    content: (
      <>
        <p>
          Lo que pones en la plataforma (nombres de torneos, de equipos y delegaciones, y sus logos
          o imágenes cuando se puedan subir) sigue siendo tuyo o de sus dueños.
        </p>
        <ul>
          <li>
            Nos das permiso, gratuito y no exclusivo, para guardarlo, mostrarlo y reproducirlo solo
            para prestar el servicio: en tu torneo, en el marcador en vivo, en las planillas e
            informes y en las páginas que compartas. El permiso termina cuando lo borras, salvo en
            lo que ya hayas compartido o impreso.
          </li>
          <li>
            Garantizas que tienes derecho a usarlo: que el logo es de tu club o liga, o que su dueño
            te autorizó. No subas marcas, logos, fotos ni obras de otros sin permiso (Ley 23 de 1982
            y Decisión 486 de la Comunidad Andina).
          </li>
          <li>
            Si alguien nos avisa con fundamento que un contenido infringe sus derechos, podemos
            retirarlo y te lo diremos. Para avisarnos de una infracción, escribe a <ContactEmail />{' '}
            diciendo qué contenido es, en qué torneo está y por qué te pertenece.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'uso-aceptable',
    title: 'Lo que no se puede hacer',
    content: (
      <ul>
        <li>Usar la plataforma para algo ilegal, ofensivo o engañoso.</li>
        <li>Hacerte pasar por otra persona, club o liga.</li>
        <li>
          Intentar entrar en cuentas o torneos ajenos, saltarte los límites de seguridad o atacar el
          servicio.
        </li>
        <li>Extraer datos de forma masiva o automatizada.</li>
        <li>Revender o explotar comercialmente el servicio sin nuestro permiso.</li>
      </ul>
    ),
  },
  {
    id: 'propiedad',
    title: 'Nuestra propiedad intelectual',
    content: (
      <p>
        El software, el diseño, el nombre y la marca {SITE_NAME} son nuestros o de quienes nos
        dieron licencia. Puedes usarlos solo para usar el servicio. Las fotos del sitio son de
        Unsplash, con su licencia; sus autores se nombran en el pie de la página de inicio.
      </p>
    ),
  },
  {
    id: 'precio',
    title: 'Precio',
    content: (
      <p>
        Hoy el servicio es gratuito. Si más adelante hay planes de pago, verás el precio, lo que
        incluye y sus condiciones antes de contratarlo, y nunca te cobraremos sin que lo aceptes de
        forma expresa. Los reembolsos se rigen por la{' '}
        <LegalLink to="/reembolsos">Política de reembolsos</LegalLink>.
      </p>
    ),
  },
  {
    id: 'resultados',
    title: 'Resultados y disponibilidad',
    content: (
      <>
        <p>
          La plataforma calcula tablas, clasificados y llaves con las reglas que tú configuras y los
          resultados que tú cargas. Revisa los resultados oficiales de tu torneo: las decisiones
          deportivas y los reclamos de los jugadores son responsabilidad del organizador.
        </p>
        <p>
          Hacemos lo posible para que el servicio esté siempre disponible y sin errores, pero puede
          haber interrupciones por mantenimiento, fallas de los proveedores o causas fuera de
          nuestro control. Te recomendamos imprimir o descargar las planillas importantes antes del
          torneo.
        </p>
      </>
    ),
  },
  {
    id: 'responsabilidad',
    title: 'Responsabilidad',
    content: (
      <p>
        En la medida en que la ley lo permita, no respondemos por daños indirectos, como el lucro
        cesante, derivados del uso del servicio o de no poder usarlo, ni por el contenido que suban
        los usuarios. Nada de esto limita los derechos que te da el Estatuto del Consumidor (Ley
        1480 de 2011) ni nuestra responsabilidad por dolo o culpa grave.
      </p>
    ),
  },
  {
    id: 'terminacion',
    title: 'Suspensión y cierre de la cuenta',
    content: (
      <>
        <p>
          Puedes dejar de usar el servicio cuando quieras y pedirnos que borremos tu cuenta,
          escribiendo a <ContactEmail />.
        </p>
        <p>
          Podemos suspender o cerrar una cuenta que incumpla estos términos o ponga en riesgo a
          otros usuarios o al servicio. Salvo en casos graves o urgentes, te avisaremos antes y te
          daremos la oportunidad de explicarte y de descargar tu información.
        </p>
      </>
    ),
  },
  {
    id: 'cambios',
    title: 'Cambios en los términos',
    content: (
      <p>
        Si cambiamos estos términos publicaremos la nueva versión con su fecha. Si el cambio es
        importante te avisaremos por correo antes de que rija; si no estás de acuerdo, puedes dejar
        de usar el servicio y pedir que borremos tu cuenta.
      </p>
    ),
  },
  {
    id: 'ley',
    title: 'Ley aplicable y contacto',
    content: (
      <>
        <p>
          Estos términos se rigen por las leyes de la República de Colombia. Antes de acudir a una
          autoridad, escríbenos: intentaremos resolverlo directamente. Como consumidor también
          puedes acudir a la Superintendencia de Industria y Comercio.
        </p>
        <p>
          Contacto: <ContactEmail />, teléfono <Fill>{LEGAL_OWNER.phone}</Fill>,{' '}
          <Fill>{LEGAL_OWNER.address}</Fill>, <Fill>{LEGAL_OWNER.city}</Fill>, Colombia.
        </p>
        <p>Vigentes desde el {LEGAL_UPDATED}.</p>
      </>
    ),
  },
];

export function TermsPage() {
  return (
    <LegalDocument
      title="Términos y condiciones"
      intro={
        <p>
          Las reglas para usar {SITE_NAME}: qué ofrecemos, qué te pedimos y qué pasa si algo sale
          mal.
        </p>
      }
      summary={[
        'El servicio es gratuito mientras está en construcción.',
        'Eres responsable de tu cuenta y de tener la autorización de los jugadores que inscribes.',
        'Lo que subes (nombres, logos) sigue siendo tuyo; solo súbelo si tienes derecho a usarlo.',
        'Se rige por la ley colombiana y respeta tus derechos como consumidor.',
      ]}
      sections={SECTIONS}
    />
  );
}
