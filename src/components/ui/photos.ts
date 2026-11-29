// Photos of the app (Unsplash, free license; credited on the home page's footer). They live in
// public/images/home.

const PHOTOS = '/images/home';

export const photo = (name: string) => `${PHOTOS}/${name}`;

/** Banner photo of a sport (its hall or its ball); a stadium for sports without one. */
export function sportPhoto(sport: string): string {
  const key = sport.toLocaleLowerCase('es');
  if (key.includes('mesa')) return photo('hero-sala-tenis-de-mesa.jpg');
  if (key.includes('fútbol') || key.includes('futbol')) return photo('futbol-balon.jpg');
  if (key.includes('baloncesto') || key.includes('básquet')) return photo('baloncesto-clavada.jpg');
  if (key.includes('voleibol')) return photo('voleibol-saque.jpg');
  return photo('estadio-noche.jpg');
}
