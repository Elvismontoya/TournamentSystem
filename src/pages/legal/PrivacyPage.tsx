import type { ReactNode } from 'react';
import { LEGAL_OWNER, LEGAL_UPDATED, SITE_NAME } from '../../constants/legal.ts';
import {
  ContactEmail,
  Fill,
  LegalDocument,
  LegalLink,
  type LegalSection,
} from './LegalDocument.tsx';

// Política de Tratamiento de Datos Personales (Ley 1581 de 2012; Decreto 1377 de 2013, compiled
// in the Decreto 1074 de 2015, art. 2.2.2.25.3.1, says what it must contain). It describes what
// the site really does: change it whenever the data collected or the providers change.

/** The responsible's details, as a list of label and value. */
function OwnerDetails() {
  const rows: [string, ReactNode][] = [
    ['Nombre o razón social', <Fill key="name">{LEGAL_OWNER.name}</Fill>],
    ['Identificación', <Fill key="id">{LEGAL_OWNER.id}</Fill>],
    [
      'Dirección',
      <span key="address">
        <Fill>{LEGAL_OWNER.address}</Fill>, <Fill>{LEGAL_OWNER.city}</Fill>, Colombia
      </span>,
    ],
    ['Teléfono', <Fill key="phone">{LEGAL_OWNER.phone}</Fill>],
    ['Correo para tus solicitudes', <ContactEmail key="email" />],
  ];
  return (
    <dl className="mt-4 grid gap-x-6 gap-y-2 rounded-2xl border border-white/10 bg-neutral-900/50 p-5 sm:grid-cols-[auto_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-neutral-400">{label}</dt>
          <dd className="text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const SECTIONS: LegalSection[] = [
  {
    id: 'responsable',
    title: 'Quién responde por tus datos',
    content: (
      <>
        <p>
          {SITE_NAME} es una plataforma para organizar torneos de tenis de mesa. La presta, y es
          responsable del tratamiento de los datos de las cuentas, <Fill>{LEGAL_OWNER.name}</Fill>,
          con domicilio en Colombia:
        </p>
        <OwnerDetails />
      </>
    ),
  },
  {
    id: 'a-quien-aplica',
    title: 'A quién se aplica esta política',
    content: (
      <>
        <p>En la plataforma hay dos clases de datos personales, con responsables distintos:</p>
        <ul>
          <li>
            <strong>Los de las cuentas de organizador</strong> (quien se registra para crear
            torneos). Por ellos respondemos nosotros, como responsables del tratamiento.
          </li>
          <li>
            <strong>Los de los jugadores</strong> que un organizador inscribe en su torneo. Por
            ellos responde el organizador, que decide a quién inscribe y con qué datos; nosotros
            solo los guardamos y procesamos por cuenta suya, como encargados del tratamiento, para
            que pueda hacer su torneo.
          </li>
        </ul>
        <p>
          Si eres jugador y quieres consultar, corregir o retirar tus datos de un torneo, pídeselo
          al organizador. También puedes escribirnos: le haremos llegar tu solicitud y te ayudaremos
          a que se atienda.
        </p>
      </>
    ),
  },
  {
    id: 'que-datos',
    title: 'Qué datos tratamos',
    content: (
      <>
        <p>Pedimos solo lo necesario para que la plataforma funcione.</p>
        <h3>De tu cuenta de organizador</h3>
        <ul>
          <li>Tu nombre (o el de tu club) y tu correo electrónico.</li>
          <li>
            Tu contraseña, guardada solo como una huella cifrada (hash): nadie, ni nosotros, puede
            leerla.
          </li>
          <li>
            Si confirmaste tu correo, cuándo creaste la cuenta, y qué versión de estos documentos
            aceptaste y cuándo (es la prueba de tu autorización).
          </li>
          <li>
            Tus sesiones abiertas: un código por sesión, guardado también como huella cifrada, con
            su fecha de vencimiento.
          </li>
          <li>La fecha de tu último acceso (para las estadísticas de uso de la plataforma).</li>
          <li>Si tu cuenta fue suspendida: desde y hasta cuándo, el motivo y quién lo decidió.</li>
        </ul>
        <h3>De seguridad</h3>
        <p>
          Para frenar ataques contamos los intentos de inicio de sesión, de registro y de envío de
          enlaces. No guardamos tu dirección IP ni tu correo: solo una huella cifrada de ellos, que
          se borra cuando termina el periodo de conteo (como máximo, una hora).
        </p>
        <h3>De los torneos</h3>
        <ul>
          <li>
            Los datos del torneo: nombre, fechas, lugar, mesas, reglas, delegaciones o clubes,
            programación, resultados, tarjetas y sus motivos, y el marcador en vivo.
          </li>
          <li>
            De cada jugador inscrito: su nombre, rama, categoría de edad, ranking, delegación o
            club, y su pareja o equipo cuando juega dobles o por equipos.
          </li>
          <li>
            Si el organizador lo escribe, el número de documento de identidad del jugador. Sirve
            solo para no inscribir dos veces a la misma persona cuando llegan las planillas de
            varias ligas: lo ve únicamente el organizador del torneo y nunca se muestra en las
            páginas públicas, la transmisión ni los informes.
          </li>
          <li>
            Cuando se puedan subir, los logos de los equipos o las delegaciones, que se mostrarán
            junto a su nombre.
          </li>
        </ul>
        <h3>Lo que no pedimos</h3>
        <p>
          No pedimos fecha de nacimiento, teléfono, dirección, fotos de personas ni datos de pago
          (el documento del jugador es opcional y solo para lo dicho arriba). Tampoco datos
          sensibles (de salud, origen racial o étnico, religión, orientación política, vida sexual o
          biométricos): te pedimos que no los escribas en los campos de texto libre, como el motivo
          de una tarjeta.
        </p>
      </>
    ),
  },
  {
    id: 'para-que',
    title: 'Para qué los usamos',
    content: (
      <>
        <ul>
          <li>Crear y administrar tu cuenta, e iniciar tu sesión.</li>
          <li>
            Enviarte los correos de la cuenta: confirmar tu correo y elegir una contraseña nueva. No
            enviamos publicidad.
          </li>
          <li>
            Que organices tus torneos: inscripciones, sorteos, grupos, llaves, programación,
            resultados, clasificación, planillas, informes y marcador en vivo.
          </li>
          <li>Mostrar los marcadores y resultados que el organizador decide compartir.</li>
          <li>Proteger la plataforma y a sus usuarios de abusos y accesos no autorizados.</li>
          <li>Atender tus solicitudes y cumplir nuestras obligaciones legales.</li>
        </ul>
        <p>
          No vendemos ni alquilamos datos personales, no hacemos perfiles publicitarios y no los
          usamos para fines distintos de los de esta lista. Si un día hay planes de pago, te diremos
          antes qué datos de pago se tratan y quién los procesa.
        </p>
      </>
    ),
  },
  {
    id: 'autorizacion',
    title: 'Tu autorización',
    content: (
      <>
        <p>
          Al crear tu cuenta marcas una casilla con la que aceptas esta política y los{' '}
          <LegalLink to="/terminos">Términos y condiciones</LegalLink>. Esa es tu autorización
          previa, expresa e informada para tratar tus datos con estas finalidades. La casilla nunca
          viene marcada, y guardamos la fecha y la versión que aceptaste como prueba.
        </p>
        <p>
          Puedes revocar tu autorización cuando quieras (
          <a href="#como-ejercerlos" className="legal-link">
            punto 12
          </a>
          ), salvo en lo que debamos conservar por una obligación legal o contractual.
        </p>
      </>
    ),
  },
  {
    id: 'menores',
    title: 'Jugadores menores de edad',
    content: (
      <>
        <p>
          Muchos torneos tienen categorías por edad, así que puede haber jugadores menores de edad.
          Sus datos se tratan solo para organizar el torneo y dar a conocer sus resultados,
          respetando su interés superior y sus derechos fundamentales, como piden el artículo 7 de
          la Ley 1581 de 2012 y el Decreto 1377 de 2013.
        </p>
        <ul>
          <li>
            El organizador debe tener la autorización de la madre, el padre o el representante legal
            de cada menor que inscribe, y escuchar la opinión del menor según su madurez.
          </li>
          <li>
            Solo se registran los datos indispensables para competir: nombre, categoría, delegación
            o club y resultados.
          </li>
          <li>
            Las preguntas sobre datos de menores son de respuesta facultativa: nadie está obligado a
            darlos.
          </li>
          <li>Las cuentas de organizador son solo para personas mayores de edad.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'quien-los-ve',
    title: 'Quién ve los datos',
    content: (
      <>
        <ul>
          <li>
            <strong>Tu torneo</strong> solo lo ves tú y las personas con las que compartes su
            transmisión, mientras no lo hagas público.
          </li>
          <li>
            <strong>Si haces público tu torneo</strong> (su enlace y su QR, en «Compartir»), aparece
            en la página de resultados de {SITE_NAME} y cualquiera puede ver, sin registrarse, su
            nombre, fechas y lugar, y de cada jugador su nombre, delegación, categoría, ranking,
            grupos, partidos y resultados. Nunca se publica el documento ni datos de contacto.
            Puedes desactivarlo cuando quieras: deja de aparecer y su enlace y su QR dejan de
            funcionar. Hazlo público solo si tienes la autorización de los jugadores (o de sus
            padres, si son menores).
          </li>
          <li>
            <strong>El marcador en vivo</strong> (el que se pone en la transmisión) lo ve cualquiera
            que tenga su enlace: muestra los nombres de quienes juegan, su delegación y el marcador.
            El enlace del árbitro permite anotar en una mesa: compártelo solo con quien arbitra.
          </li>
          <li>
            <strong>Las planillas e informes</strong> que imprimas o descargues los repartes tú.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'proveedores',
    title: 'Con quién los compartimos',
    content: (
      <>
        <p>
          Para funcionar usamos proveedores de infraestructura que tratan los datos por nuestra
          cuenta, solo para prestar el servicio y con medidas de seguridad:
        </p>
        <ul>
          <li>
            <strong>Supabase</strong>: la base de datos donde se guarda la información.
          </li>
          <li>
            <strong>Render</strong>: el servidor que atiende la aplicación.
          </li>
          <li>
            <strong>Vercel</strong>: publica el sitio web.
          </li>
          <li>
            <strong>Resend</strong>: envía los correos de la cuenta.
          </li>
        </ul>
        <p>
          Sus servidores están fuera de Colombia, principalmente en Estados Unidos. Al aceptar esta
          política autorizas esa transferencia y transmisión internacional de datos (artículo 26 de
          la Ley 1581 de 2012), que hacemos con proveedores que ofrecen niveles adecuados de
          protección.
        </p>
        <p>
          Fuera de eso, solo entregaremos datos a una autoridad que los pida en ejercicio de sus
          funciones legales.
        </p>
      </>
    ),
  },
  {
    id: 'conservacion',
    title: 'Cuánto tiempo los guardamos',
    content: (
      <ul>
        <li>
          <strong>Tu cuenta</strong>, mientras la tengas. Si pides eliminarla, la borramos con sus
          torneos, salvo lo que la ley nos obligue a conservar.
        </li>
        <li>
          <strong>Las sesiones</strong> duran 12 horas, o 30 días si marcas «Recordarme», o hasta
          que cierres la sesión.
        </li>
        <li>
          <strong>Los enlaces de los correos</strong> vencen en 48 horas (confirmar el correo) y en
          1 hora (contraseña nueva).
        </li>
        <li>
          <strong>Los contadores de intentos</strong> se borran en como máximo una hora.
        </li>
        <li>
          <strong>Los torneos y sus jugadores</strong>, hasta que el organizador los borre o borre
          su cuenta.
        </li>
      </ul>
    ),
  },
  {
    id: 'seguridad',
    title: 'Cómo los protegemos',
    content: (
      <>
        <ul>
          <li>Toda la comunicación viaja cifrada (HTTPS).</li>
          <li>
            Las contraseñas y los códigos de sesión y de los enlaces se guardan solo como huellas
            cifradas.
          </li>
          <li>
            La base de datos no se puede consultar desde fuera: solo la aplicación accede a ella, y
            cada organizador solo a lo suyo.
          </li>
          <li>Los enlaces de los correos son de un solo uso y vencen.</li>
          <li>Limitamos los intentos para frenar ataques de fuerza bruta.</li>
        </ul>
        <p>
          Ningún sistema es infalible. Si hubiera un incidente que afectara tus datos, lo
          informaremos a la Superintendencia de Industria y Comercio y a las personas afectadas.
        </p>
      </>
    ),
  },
  {
    id: 'derechos',
    title: 'Tus derechos',
    content: (
      <>
        <p>Como titular de tus datos (artículo 8 de la Ley 1581 de 2012), puedes:</p>
        <ul>
          <li>Conocer, actualizar y rectificar tus datos.</li>
          <li>Pedir prueba de la autorización que nos diste.</li>
          <li>Saber, si lo pides, qué uso les hemos dado.</li>
          <li>
            Revocar la autorización o pedir que borremos tus datos, cuando no haya un deber legal o
            contractual de conservarlos.
          </li>
          <li>Acceder gratis a tus datos.</li>
          <li>
            Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), después de
            haber hecho tu consulta o reclamo ante nosotros.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'como-ejercerlos',
    title: 'Cómo ejercerlos',
    content: (
      <>
        <p>
          Tu nombre y tu contraseña los cambias tú mismo en{' '}
          <LegalLink to="/perfil">Mi perfil</LegalLink>. Para todo lo demás, incluido borrar tu
          cuenta, escríbenos a <ContactEmail /> desde el correo de tu cuenta, diciendo qué
          necesitas.
        </p>
        <ul>
          <li>
            <strong>Consultas</strong> (conocer tus datos o su uso): respondemos en 10 días hábiles,
            prorrogables 5 más avisándote el motivo.
          </li>
          <li>
            <strong>Reclamos</strong> (corregir, actualizar, borrar, revocar o denunciar un
            incumplimiento): respondemos en 15 días hábiles, prorrogables 8 más avisándote el
            motivo. Si falta información, te la pedimos en los 5 días siguientes; si no la recibimos
            en 2 meses, entenderemos que desististe.
          </li>
        </ul>
        <p>
          Las solicitudes las atiende <Fill>{LEGAL_OWNER.name}</Fill>, en el correo <ContactEmail />
          .
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies y almacenamiento del navegador',
    content: (
      <p>
        El sitio solo guarda en tu navegador lo necesario para mantener tu sesión abierta. No usa
        cookies de analítica ni de publicidad. Los detalles están en la{' '}
        <LegalLink to="/cookies">Política de cookies</LegalLink>.
      </p>
    ),
  },
  {
    id: 'cambios',
    title: 'Cambios y vigencia',
    content: (
      <>
        <p>
          Esta política rige desde el {LEGAL_UPDATED}. Si la cambiamos, publicaremos la nueva
          versión con su fecha. Si el cambio es importante (por ejemplo, nuevas finalidades o un
          nuevo responsable), te avisaremos por correo antes de aplicarlo y, cuando haga falta, te
          pediremos una nueva autorización.
        </p>
        <p>
          Las bases de datos se conservan mientras la plataforma preste el servicio y existan las
          finalidades descritas.
        </p>
      </>
    ),
  },
];

export function PrivacyPage() {
  return (
    <LegalDocument
      title="Política de privacidad"
      intro={
        <p>
          Cómo tratamos los datos personales en {SITE_NAME}: qué datos, para qué, quién los ve,
          cuánto tiempo los guardamos y cómo ejerces tus derechos. Es nuestra política de
          tratamiento de datos personales, conforme a la Ley 1581 de 2012.
        </p>
      }
      summary={[
        'Pedimos solo lo necesario: tu nombre, tu correo y una contraseña, y los datos de tus torneos.',
        'Los datos de los jugadores los decide el organizador, que debe tener su autorización (o la de sus padres, si son menores).',
        'No vendemos datos, no hacemos publicidad y no usamos cookies de seguimiento.',
        'Puedes consultar, corregir o borrar tus datos escribiéndonos.',
      ]}
      sections={SECTIONS}
    />
  );
}
