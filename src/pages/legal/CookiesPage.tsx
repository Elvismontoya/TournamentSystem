import { SITE_NAME } from '../../constants/legal.ts';
import { ContactEmail, LegalDocument, LegalLink, type LegalSection } from './LegalDocument.tsx';

// Política de cookies. What the site keeps in the browser is only the session (api/sessionToken.ts):
// strictly necessary, so no consent banner is needed. If analytics, ads or embedded third-party
// content (a YouTube player, a map) are added, this page changes and consent is asked first.

/** What the site keeps in the browser, as a table. */
function StorageTable() {
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <caption className="sr-only">Lo que el sitio guarda en tu navegador</caption>
        <thead className="bg-neutral-900/70 text-white">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              Nombre
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Tipo
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Para qué
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Duración
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10 text-neutral-200">
          <tr>
            <th
              scope="row"
              className="px-4 py-3 align-top font-mono text-xs font-normal text-white"
            >
              torneos.sesion
            </th>
            <td className="px-4 py-3 align-top">
              Almacenamiento local o de sesión del navegador. Propio, estrictamente necesario.
            </td>
            <td className="px-4 py-3 align-top">Mantener abierta tu sesión de organizador.</td>
            <td className="px-4 py-3 align-top">
              Hasta cerrar la pestaña o, con «Recordarme», hasta 30 días o hasta que cierres sesión.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const SECTIONS: LegalSection[] = [
  {
    id: 'que-son',
    title: 'Qué son las cookies',
    content: (
      <p>
        Las cookies y el almacenamiento del navegador son pequeños datos que un sitio guarda en tu
        dispositivo para recordar algo entre una página y otra, como que ya iniciaste sesión. Unos
        son imprescindibles para que el sitio funcione; otros sirven para medir visitas o mostrar
        publicidad.
      </p>
    ),
  },
  {
    id: 'que-usamos',
    title: 'Qué usamos',
    content: (
      <>
        <p>
          {SITE_NAME} no usa cookies. Solo guarda en el almacenamiento de tu navegador el código de
          tu sesión cuando inicias sesión, y nada si solo visitas el sitio:
        </p>
        <StorageTable />
        <p>
          Con «Recordarme» se guarda en el almacenamiento local y sigue ahí al cerrar el navegador;
          sin esa opción, en el de la sesión, y se borra al cerrar la pestaña.
        </p>
      </>
    ),
  },
  {
    id: 'que-no-usamos',
    title: 'Qué no usamos',
    content: (
      <>
        <ul>
          <li>Cookies ni herramientas de analítica o estadísticas de visitas.</li>
          <li>Cookies de publicidad o de redes sociales.</li>
          <li>
            Contenido de terceros incrustado en las páginas: las fuentes tipográficas se sirven
            desde nuestro propio sitio, y las transmisiones de YouTube se abren con un enlace, no
            dentro de nuestras páginas.
          </li>
        </ul>
        <p>
          Al abrir un enlace a YouTube u otro sitio, ese sitio aplica sus propias cookies y su
          propia política.
        </p>
      </>
    ),
  },
  {
    id: 'consentimiento',
    title: 'Por qué no te pedimos consentimiento',
    content: (
      <>
        <p>
          Lo único que guardamos es estrictamente necesario para darte el servicio que pides
          (iniciar sesión), y no sirve para seguirte ni para identificarte fuera del sitio. Este
          tipo de almacenamiento no requiere consentimiento, así que no mostramos un aviso de
          cookies.
        </p>
        <p>
          Si algún día agregamos analítica, publicidad o contenido de terceros, actualizaremos esta
          política y te pediremos permiso antes de activarlos, con la opción de rechazarlos.
        </p>
      </>
    ),
  },
  {
    id: 'borrar',
    title: 'Cómo borrarlo',
    content: (
      <p>
        Al cerrar sesión borramos el código de tu navegador. También puedes borrarlo desde la
        configuración de tu navegador, en «Borrar datos de navegación» o «Datos de sitios web»; si
        lo haces, tendrás que volver a iniciar sesión.
      </p>
    ),
  },
  {
    id: 'contacto',
    title: 'Más información',
    content: (
      <p>
        Cómo tratamos tus datos está en la{' '}
        <LegalLink to="/privacidad">Política de privacidad</LegalLink>. Si tienes preguntas,
        escríbenos a <ContactEmail />.
      </p>
    ),
  },
];

export function CookiesPage() {
  return (
    <LegalDocument
      title="Política de cookies"
      intro={<p>Qué guarda {SITE_NAME} en tu navegador y por qué.</p>}
      summary={[
        'No usamos cookies de analítica, publicidad ni redes sociales.',
        'Solo guardamos el código de tu sesión cuando inicias sesión: es imprescindible y no te sigue.',
        'Por eso no te mostramos un aviso de cookies.',
      ]}
      sections={SECTIONS}
    />
  );
}
