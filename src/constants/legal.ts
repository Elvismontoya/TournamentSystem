// The site's legal texts: who is responsible for it, their version, and the four documents
// (privacy, terms, cookies, refunds). The pages are in src/pages/legal.

/**
 * Who runs the site and answers for the data (the «Responsable del tratamiento», Ley 1581 de
 * 2012, and the provider's details the Estatuto del Consumidor asks for, Ley 1480 de 2011, art.
 * 50). A value still between brackets is shown marked on the pages: fill them all in before
 * publishing.
 */
export const LEGAL_OWNER = {
  /** Name of the person or company (razón social). */
  name: '[Nombre o razón social del responsable]',
  /** Cédula or NIT. */
  id: '[Cédula o NIT]',
  address: '[Dirección]',
  city: '[Ciudad]',
  /** Where the requests about data, refunds and complaints are sent. */
  email: 'deportivostorneos@gmail.com',
  phone: '[Teléfono]',
} as const;

/** The site's name, as it is shown. */
export const SITE_NAME = 'Tournament System';

/**
 * The texts' version: the date of their last change. The backend keeps the one each account
 * accepted (src/models/legal.ts, TERMS_VERSION): change both together.
 */
export const LEGAL_VERSION = '2026-12-18';
export const LEGAL_UPDATED = '18 de diciembre de 2026';

/** A value still to be filled in (between brackets). */
export const isPending = (value: string) => value.startsWith('[');

export const LEGAL_PAGES = [
  { path: '/privacidad', title: 'Política de privacidad' },
  { path: '/terminos', title: 'Términos y condiciones' },
  { path: '/cookies', title: 'Política de cookies' },
  { path: '/reembolsos', title: 'Política de reembolsos' },
] as const;
