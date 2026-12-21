import { luminance } from '../live/overlayDesign.ts';

// The colours of a logo, for the overlay's design: read in the browser from the image chosen
// (never uploaded: it is drawn small on a canvas and its pixels counted), and the colour pairs
// they make (rows, accent).

/** The logo is read at this size: enough for its colours, quick to count. */
const SIDE = 80;
/** Colours closer than this (in RGB) count as one. */
const DISTINCT = 70;
/** At most this many colours. */
const MAX_COLOURS = 6;

type Rgb = [number, number, number];

const hexOf = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;

const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * The logo's main colours (#rrggbb), the most used first: transparent pixels, the white
 * background and the greys of soft edges are left out.
 */
export async function logoColours(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = SIDE;
    canvas.height = SIDE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return [];
    context.drawImage(image, 0, 0, SIDE, SIDE);
    const { data } = context.getImageData(0, 0, SIDE, SIDE);

    // Pixels in buckets of similar colour (16 levels a channel): their sum and count.
    const buckets = new Map<number, { sum: Rgb; count: number }>();
    for (let index = 0; index < data.length; index += 4) {
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      const alpha = data[index + 3] ?? 0;
      if (alpha < 200) continue;
      const high = Math.max(r, g, b);
      const low = Math.min(r, g, b);
      // White and near-white (the background), and light greys (the edges' blending).
      if (low > 225 || (high - low < 18 && high > 150)) continue;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key) ?? { sum: [0, 0, 0], count: 0 };
      bucket.sum = [bucket.sum[0] + r, bucket.sum[1] + g, bucket.sum[2] + b];
      bucket.count += 1;
      buckets.set(key, bucket);
    }

    const ranked = [...buckets.values()]
      .sort((a, b) => b.count - a.count)
      .map(({ sum, count }): Rgb => [sum[0] / count, sum[1] / count, sum[2] / count]);
    const picked: Rgb[] = [];
    for (const colour of ranked) {
      if (picked.every((other) => distance(other, colour) > DISTINCT)) picked.push(colour);
      if (picked.length === MAX_COLOURS) break;
    }
    return picked.map(hexOf);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Colour pairs from a logo's colours for the overlay: the darker of two as the rows, the other
 * as the accent (the most used colours first). At most six.
 */
export function logoPairs(colours: string[]): { base: string; accent: string }[] {
  const pairs: { base: string; accent: string }[] = [];
  const top = colours.slice(0, 4);
  for (const [index, first] of top.entries()) {
    for (const second of top.slice(index + 1)) {
      const [base, accent] =
        luminance(first) <= luminance(second) ? [first, second] : [second, first];
      pairs.push({ base, accent });
    }
  }
  return pairs.slice(0, 6);
}
