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

/** Every photo of a sport (one or more), for pages that show several of its tournaments. */
function sportPhotos(sport: string): string[] {
  const key = sport.toLocaleLowerCase('es');
  if (key.includes('mesa')) {
    return [
      'hero-sala-tenis-de-mesa.jpg',
      'saque-tenis-de-mesa.jpg',
      'tenis-de-mesa-raquetas.jpg',
      'tenismesa-raquetas.jpg',
    ].map(photo);
  }
  if (key.includes('baloncesto') || key.includes('básquet')) {
    return ['baloncesto-clavada.jpg', 'baloncesto-aro.jpg'].map(photo);
  }
  if (key.includes('tenis')) return [photo('tenis-de-campo-arcilla.jpg')];
  return [sportPhoto(sport)];
}

/**
 * A photo of the sport picked by `seed` (a tournament's code): tournaments of the same sport
 * side by side don't all show the same one, and each one always shows its own.
 */
export function sportPhotoFor(sport: string, seed: string): string {
  const photos = sportPhotos(sport);
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return photos.at(hash % photos.length) ?? sportPhoto(sport);
}
