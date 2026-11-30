// Textures of the home page's 3D balls, painted pixel by pixel on a canvas (no image files).
// Each painter gets the direction on the sphere of a pixel of an equirectangular map (the UV
// layout of three.js' SphereGeometry) and returns its colour.

type Rgb = readonly [number, number, number];
type Painter = (x: number, y: number, z: number) => Rgb;

const WIDTH = 1024;
const HEIGHT = 512;

/** Paints a whole equirectangular texture with `painter`. */
function paint(painter: Painter): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const image = context.createImageData(WIDTH, HEIGHT);
  for (let row = 0; row < HEIGHT; row++) {
    // Same mapping as SphereGeometry: the top row is the north pole (+y).
    const theta = ((row + 0.5) / HEIGHT) * Math.PI;
    const sinTheta = Math.sin(theta);
    const y = Math.cos(theta);
    for (let column = 0; column < WIDTH; column++) {
      const phi = ((column + 0.5) / WIDTH) * Math.PI * 2;
      const [r, g, b] = painter(-Math.cos(phi) * sinTheta, y, Math.sin(phi) * sinTheta);
      const at = (row * WIDTH + column) * 4;
      image.data[at] = r;
      image.data[at + 1] = g;
      image.data[at + 2] = b;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** A colour a little darker or lighter (a grain of leather or rubber). */
function grain([r, g, b]: Rgb, amount: number): Rgb {
  const shift = (Math.random() - 0.5) * amount;
  return [r + shift, g + shift, b + shift];
}

const SEAM: Rgb = [24, 24, 28];

// Soccer: a truncated icosahedron. Its 12 black pentagons face the icosahedron's vertices and
// its 20 white hexagons face the centres of its faces. A point of the sphere belongs to the face
// whose plane it reaches first (its dot with the face's direction over the face's distance).
const GOLDEN = (1 + Math.sqrt(5)) / 2;
const ICOSAHEDRON = [
  [0, 1, GOLDEN],
  [0, -1, GOLDEN],
  [0, 1, -GOLDEN],
  [0, -1, -GOLDEN],
  [1, GOLDEN, 0],
  [-1, GOLDEN, 0],
  [1, -GOLDEN, 0],
  [-1, -GOLDEN, 0],
  [GOLDEN, 0, 1],
  [-GOLDEN, 0, 1],
  [GOLDEN, 0, -1],
  [-GOLDEN, 0, -1],
].map(([x, y, z]) => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length] as const;
});

type Vector = readonly [number, number, number];

const normalize = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** Centres of the icosahedron's 20 faces: the three vertices of each are neighbours. */
function faceCentres(): Vector[] {
  const neighbours = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.4;
  const centres: Vector[] = [];
  ICOSAHEDRON.forEach((a, i) => {
    ICOSAHEDRON.forEach((b, j) => {
      ICOSAHEDRON.forEach((c, k) => {
        if (i < j && j < k && neighbours(a, b) && neighbours(b, c) && neighbours(a, c)) {
          centres.push(normalize([a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]]));
        }
      });
    });
  });
  return centres;
}

/** Distances of the pentagon and hexagon planes from the centre (edge 1). */
const PENTAGON_DISTANCE = 2.32744;
const HEXAGON_DISTANCE = 2.26728;

export function soccerTexture(): HTMLCanvasElement {
  const faces = [
    ...ICOSAHEDRON.map((normal) => ({ normal, distance: PENTAGON_DISTANCE, black: true })),
    ...faceCentres().map((normal) => ({ normal, distance: HEXAGON_DISTANCE, black: false })),
  ];
  return paint((x, y, z) => {
    let first = -1;
    let second = -1;
    let black = false;
    for (const face of faces) {
      const { normal } = face;
      const score = (x * normal[0] + y * normal[1] + z * normal[2]) / face.distance;
      if (score > first) {
        second = first;
        first = score;
        black = face.black;
      } else if (score > second) {
        second = score;
      }
    }
    // Seams where two faces meet.
    if (first - second < 0.0025) return SEAM;
    return black ? grain([30, 30, 36], 10) : grain([238, 238, 232], 8);
  });
}

export function basketballTexture(): HTMLCanvasElement {
  const width = 0.022;
  return paint((x, y, z) => {
    const curved = Math.abs(Math.abs(z) - (0.62 + 0.3 * y * y));
    if (Math.abs(x) < width || Math.abs(y) < width || curved < width) return SEAM;
    // Pebbled orange leather.
    return grain([214, 104, 38], 26);
  });
}

/** Volleyball: six panels (one per side of a cube), each of three strips. */
export function volleyballTexture(): HTMLCanvasElement {
  const blue: Rgb = [32, 72, 196];
  const yellow: Rgb = [242, 192, 36];
  const white: Rgb = [240, 240, 236];
  return paint((x, y, z) => {
    const parts = [x, y, z];
    const sizes = parts.map(Math.abs);
    const axis = sizes.indexOf(Math.max(...sizes));
    // Strips run across the next axis (x → y, y → z, z → x), as on a real ball.
    const across = parts[(axis + 1) % 3] / sizes[axis];
    const other = Math.max(sizes[(axis + 1) % 3], sizes[(axis + 2) % 3]);
    if (sizes[axis] - other < 0.012) return SEAM;
    if (Math.abs(Math.abs(across) - 1 / 3) < 0.015) return [180, 180, 176];
    if (Math.abs(across) < 1 / 3) return grain(white, 6);
    return grain(axis === 1 ? yellow : blue, 8);
  });
}

/** Table tennis: a plain white ball with a faint printed band. */
export function tableTennisTexture(): HTMLCanvasElement {
  return paint((_x, y) => (Math.abs(y - 0.35) < 0.012 ? [214, 214, 210] : [248, 248, 244]));
}

/**
 * Tennis: fluorescent yellow felt with its white curved seam. The seam is where the sphere
 * meets a saddle (z = k·(x² − y²)): a closed line that goes up and down twice around the ball,
 * like the real one.
 */
export function tennisTexture(): HTMLCanvasElement {
  return paint((x, y, z) => {
    if (Math.abs(z - 0.95 * (x * x - y * y)) < 0.03) return grain([246, 246, 238], 6);
    return grain([206, 230, 58], 22);
  });
}
