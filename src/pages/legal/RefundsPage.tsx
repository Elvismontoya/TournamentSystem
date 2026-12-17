import { SITE_NAME } from '../../constants/legal.ts';
import { ContactEmail, LegalDocument, LegalLink, type LegalSection } from './LegalDocument.tsx';

// Política de reembolsos. Today nothing is charged; it already says what the Estatuto del
// Consumidor (Ley 1480 de 2011) gives when the paid plans come: retracto (art. 47), reversión del
// pago (art. 51, Decreto 587 de 2016) and the service's guarantee (art. 7). Check it with the
// payment gateway and the plans' conditions before charging.

const SECTIONS: LegalSection[] = [
  {
    id: 'hoy',
    title: 'Hoy no cobramos',
    content: (
      <p>
        {SITE_NAME} es gratuito mientras está en construcción: no te pedimos datos de pago ni te
        cobramos nada, así que no hay nada que reembolsar. Nunca te cobraremos sin que antes veas el
        precio y lo aceptes de forma expresa.
      </p>
    ),
  },
  {
    id: 'planes',
    title: 'Cuando haya planes de pago',
    content: (
      <p>
        Antes de pagar verás el precio con impuestos, lo que incluye cada plan, cada cuánto se cobra
        y cómo cancelarlo. Desde ese momento se aplican los puntos siguientes, además de los
        derechos que te da el Estatuto del Consumidor (Ley 1480 de 2011).
      </p>
    ),
  },
  {
    id: 'retracto',
    title: 'Derecho de retracto',
    content: (
      <p>
        Puedes arrepentirte de una compra dentro de los <strong>5 días hábiles</strong> siguientes a
        hacerla, sin dar explicaciones (artículo 47 de la Ley 1480 de 2011). Te devolvemos todo lo
        pagado, sin descuentos, en un plazo máximo de 30 días calendario.
      </p>
    ),
  },
  {
    id: 'reversion',
    title: 'Reversión del pago',
    content: (
      <>
        <p>
          Si pagaste con tarjeta u otro medio electrónico, puedes pedir que se reverse el pago
          (artículo 51 de la Ley 1480 de 2011) cuando:
        </p>
        <ul>
          <li>fuiste víctima de fraude o el cobro no lo hiciste tú;</li>
          <li>no recibiste el servicio que pagaste;</li>
          <li>el servicio no corresponde a lo que se ofreció o tiene fallas.</li>
        </ul>
        <p>
          Tienes 5 días hábiles desde que te enteraste para avisarnos y avisar al emisor de tu medio
          de pago (tu banco), que es quien reversa el cobro.
        </p>
      </>
    ),
  },
  {
    id: 'cancelacion',
    title: 'Cancelar un plan',
    content: (
      <p>
        Puedes cancelar cuando quieras: no se vuelve a cobrar y conservas el plan hasta el final del
        periodo que ya pagaste. Pasado el plazo de retracto no reembolsamos la parte no usada de un
        periodo, salvo en los casos de los dos puntos siguientes.
      </p>
    ),
  },
  {
    id: 'errores',
    title: 'Cobros por error y fallas del servicio',
    content: (
      <ul>
        <li>
          Si te cobramos dos veces o un valor equivocado, te devolvemos la diferencia completa.
        </li>
        <li>
          Si el servicio pagado no funciona como se ofreció por causas nuestras, puedes pedir que lo
          corrijamos o que te devolvamos la parte proporcional (garantía del artículo 7 de la Ley
          1480 de 2011).
        </li>
      </ul>
    ),
  },
  {
    id: 'como-pedirlo',
    title: 'Cómo pedir un reembolso',
    content: (
      <>
        <p>
          Escríbenos a <ContactEmail /> desde el correo de tu cuenta, con la fecha y el valor del
          cobro y el motivo. Respondemos en un máximo de 15 días hábiles. El dinero vuelve por el
          mismo medio con que pagaste; el tiempo en que se ve reflejado depende de tu banco.
        </p>
        <p>
          Si no quedas satisfecho con la respuesta, puedes acudir a la Superintendencia de Industria
          y Comercio. Las demás condiciones están en los{' '}
          <LegalLink to="/terminos">Términos y condiciones</LegalLink>.
        </p>
      </>
    ),
  },
];

export function RefundsPage() {
  return (
    <LegalDocument
      title="Política de reembolsos"
      intro={<p>Qué pasa con tu dinero si te arrepientes, si algo falla o si cancelas un plan.</p>}
      summary={[
        'Hoy el servicio es gratuito: no hay cobros ni reembolsos.',
        'Cuando haya planes de pago, podrás retractarte en 5 días hábiles y recuperar todo.',
        'Los cobros por error se devuelven completos.',
      ]}
      sections={SECTIONS}
    />
  );
}
