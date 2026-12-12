// Textures of the home page's 3D balls and rackets, painted pixel by pixel on a canvas (no
// image files). Each painter returns, for every point, its colour, its height (0 sunken .. 1
// raised: the seams, the leather's pebbles, the felt's fuzz) and its roughness (0 glossy .. 1
// matte). They become three maps: the colour (`map`), the relief (`bumpMap`) and the shine
// (`roughnessMap`), so the relief always matches the painted seams.
// The balls' painters get the direction on the sphere of a pixel of an equirectangular map (the
// UV layout of three.js' SphereGeometry); the rackets' get the flat texture's u and v (0..1).

type Rgb = readonly [number, number, number];

export interface SurfaceMaps {
  color: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
}

const WIDTH = 1024;
const HEIGHT = 512;

/**
 * The surface of the pixel being painted: red, green, blue, height (0..1), roughness (0..1).
 * One shared array the painters fill and return (`surface`), so painting half a million pixels
 * doesn't create half a million arrays.
 */
type Surface = Float64Array;
const SURFACE: Surface = new Float64Array(5);

/**
 * Sets the pixel's surface: `color` scaled by `scale` (0.9 = 10 % darker), with a random
 * grain of up to `grain` lighter or darker (leather, rubber), its height and roughness.
 */
function surface(color: Rgb, height: number, roughness: number, scale = 1, grain = 0): Surface {
  const shift = grain ? (Math.random() - 0.5) * grain : 0;
  SURFACE[0] = color[0] * scale + shift;
  SURFACE[1] = color[1] * scale + shift;
  SURFACE[2] = color[2] * scale + shift;
  SURFACE[3] = height;
  SURFACE[4] = roughness;
  return SURFACE;
}

/** Paints the three maps, `sample` giving the surface of each pixel (column, row). */
function fill(
  width: number,
  height: number,
  sample: (column: number, row: number) => Surface,
): SurfaceMaps {
  const canvases = [0, 1, 2].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  });
  const [color, bump, roughness] = canvases;
  const contexts = canvases
    .map((canvas) => canvas.getContext('2d'))
    .filter((context) => context !== null);
  if (contexts.length < canvases.length) return { color, bump, roughness };
  const images = contexts.map((context) => context.createImageData(width, height));
  const [colors, heights, shines] = images.map((image) => image.data);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const pixel = sample(column, row);
      const at = (row * width + column) * 4;
      const lift = pixel[3] * 255;
      const rough = pixel[4] * 255;
      colors[at] = pixel[0];
      colors[at + 1] = pixel[1];
      colors[at + 2] = pixel[2];
      heights[at] = heights[at + 1] = heights[at + 2] = lift;
      shines[at] = shines[at + 1] = shines[at + 2] = rough;
      colors[at + 3] = heights[at + 3] = shines[at + 3] = 255;
    }
  }
  contexts.forEach((context, index) => {
    context.putImageData(images[index], 0, 0);
  });
  return { color, bump, roughness };
}

/** Paints a ball's maps with `painter`, which gets the direction on the sphere. */
function paint(painter: (x: number, y: number, z: number) => Surface): SurfaceMaps {
  // Same mapping as SphereGeometry: the top row is the north pole (+y). The angles of every
  // row and column are worked out once.
  const angles = (count: number, turn: number, trig: (angle: number) => number) =>
    Float64Array.from({ length: count }, (_, index) => trig(((index + 0.5) / count) * turn));
  const sinTheta = angles(HEIGHT, Math.PI, Math.sin);
  const cosTheta = angles(HEIGHT, Math.PI, Math.cos);
  const sinPhi = angles(WIDTH, Math.PI * 2, Math.sin);
  const cosPhi = angles(WIDTH, Math.PI * 2, Math.cos);
  return fill(WIDTH, HEIGHT, (column, row) =>
    painter(-cosPhi[column] * sinTheta[row], cosTheta[row], sinPhi[column] * sinTheta[row]),
  );
}

/** 0 below `edge0`, 1 above `edge1`, smooth in between. */
function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * The height across a seam: `floor` at its middle (`distance` 0), rising smoothly to 1 at
 * `width` from it, so the groove is rounded instead of a hard step.
 */
const groove = (distance: number, width: number, floor: number) =>
  floor + (1 - floor) * smoothstep(0, width, distance);

// Noise computed in 3D (from the point on the sphere, or from u and v), so it doesn't stretch
// at the poles as a noise painted on the flat map would.

/** A repeatable pseudo-random number (0..1) for a lattice point. */
function hash(x: number, y: number, z: number, seed = 0): number {
  let h =
    Math.imul(x, 374761393) +
    Math.imul(y, 668265263) +
    Math.imul(z, 1274126177) +
    Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth value noise (0..1). */
function noise(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const u = fade(x - ix);
  const v = fade(y - iy);
  const w = fade(z - iz);
  const x1 = ix + 1;
  const y1 = iy + 1;
  const z1 = iz + 1;
  return mix(
    mix(mix(hash(ix, iy, iz), hash(x1, iy, iz), u), mix(hash(ix, y1, iz), hash(x1, y1, iz), u), v),
    mix(mix(hash(ix, iy, z1), hash(x1, iy, z1), u), mix(hash(ix, y1, z1), hash(x1, y1, z1), u), v),
    w,
  );
}

/** The neighbouring cells, the point's own first, so most of the others can be skipped. */
const ORDER = [0, -1, 1] as const;

/** Nearest distance from a point to a neighbouring cell along one axis (0 for its own). */
const gap = (offset: number, fraction: number) =>
  offset < 0 ? fraction : offset > 0 ? 1 - fraction : 0;

/**
 * Pebbles: the distance to the nearest of points scattered one per unit cube (Worley noise).
 * Each point is the top of a round pebble: the distance is 0 there and grows toward the
 * valleys between them. The points keep away from their cube's sides, so the pebbles are
 * even, as a ball's are, and don't merge.
 */
function nearest(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const scatter = (cell: number, axis: number, cx: number, cy: number, cz: number) =>
    cell + 0.2 + hash(cx, cy, cz, axis) * 0.6;
  // Squared distances.
  let first = Infinity;
  for (const dx of ORDER) {
    const gx = gap(dx, fx);
    for (const dy of ORDER) {
      const gy = gap(dy, fy);
      for (const dz of ORDER) {
        const gz = gap(dz, fz);
        // No point of this cell can be nearer than the nearest found.
        if (gx * gx + gy * gy + gz * gz >= first) continue;
        const cx = ix + dx;
        const cy = iy + dy;
        const cz = iz + dz;
        const ox = scatter(cx, 1, cx, cy, cz) - x;
        const oy = scatter(cy, 2, cx, cy, cz) - y;
        const oz = scatter(cz, 3, cx, cy, cz) - z;
        first = Math.min(first, ox * ox + oy * oy + oz * oz);
      }
    }
  }
  return Math.sqrt(first);
}

const SEAM: Rgb = [24, 24, 28];

/**
 * `over` laid on `base`, fully where `edge` is 0 and not at all where it is 1: seams drawn
 * with a soft edge instead of a hard one, so they don't look jagged on screen.
 */
const blend = (over: Rgb, base: Rgb, edge: number): Rgb =>
  edge >= 1
    ? base
    : [mix(over[0], base[0], edge), mix(over[1], base[1], edge), mix(over[2], base[2], edge)];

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

const BLACK_PANEL: Rgb = [30, 30, 36];
const WHITE_PANEL: Rgb = [238, 238, 232];

/**
 * Soccer: the panels a little puffed (they round off toward the seams, which are sunken and
 * matte), glossy synthetic leather with a faint texture.
 */
export function soccerTexture(): SurfaceMaps {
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
    const gap = first - second;
    const texture = noise(x * 25, y * 25, z * 25);
    const height = groove(gap, 0.014, 0.1) - texture * 0.06;
    // Seams where two faces meet, fading into the panels (0 on the seam, 1 on the panel).
    const edge = smoothstep(0.0018, 0.0042, gap);
    const panel = black ? BLACK_PANEL : WHITE_PANEL;
    const shine = (black ? 0.38 : 0.32) + texture * 0.1;
    return surface(
      blend(SEAM, panel, edge),
      height,
      mix(0.8, shine, edge),
      1,
      (black ? 10 : 8) * edge,
    );
  });
}

/** A deep orange, a little brown, as a real ball's leather. */
const LEATHER: Rgb = [188, 80, 27];

/**
 * Basketball: deep orange leather covered in small pebbles packed against each other (so
 * densely that from afar they read as a fine grain, mostly in how the light breaks on them:
 * their tops a little glossier, the valleys matte), a few large soft patches of tone, and
 * its wide black rubber seams, sunken.
 */
export function basketballTexture(): SurfaceMaps {
  const width = 0.028;
  return paint((x, y, z) => {
    const curved = Math.abs(Math.abs(z) - (0.62 + 0.3 * y * y));
    const seam = Math.min(Math.abs(x), Math.abs(y), curved);
    const sunk = groove(seam, width * 1.6, 0);
    // The seams fade into the leather (0 on the seam, 1 on the leather).
    const edge = smoothstep(width - 0.004, width + 0.002, seam);
    if (edge <= 0) return surface(SEAM, sunk, 0.55);
    // 1 at a pebble's top, 0 in the narrow valleys: rounded domes almost touching.
    const pebble = smoothstep(0.52, 0.1, nearest(x * 32, y * 32, z * 32));
    const patch = noise(x * 2.5 + 7, y * 2.5, z * 2.5);
    return surface(
      blend(SEAM, LEATHER, edge),
      (0.55 + pebble * 0.45) * sunk,
      mix(0.55, 0.84 - pebble * 0.22, edge),
      0.92 + patch * 0.12,
      4,
    );
  });
}

/** Volleyball: six panels (one per side of a cube), each of three strips. */
export function volleyballTexture(): SurfaceMaps {
  const blue: Rgb = [32, 72, 196];
  const yellow: Rgb = [242, 192, 36];
  const white: Rgb = [240, 240, 236];
  const stripLine: Rgb = [180, 180, 176];
  return paint((x, y, z) => {
    // The largest coordinate picks the panel; its strips run across the next axis (x → y,
    // y → z, z → x), as on a real ball.
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const az = Math.abs(z);
    let axis: number, size: number, next: number, rest: number;
    if (ax >= ay && ax >= az) [axis, size, next, rest] = [0, ax, y, az];
    else if (ay >= az) [axis, size, next, rest] = [1, ay, z, ax];
    else [axis, size, next, rest] = [2, az, x, ay];
    const across = next / size;
    const gap = size - Math.max(Math.abs(next), rest);
    // The panels' seams are deep; the lines between their strips, shallow.
    const strip = Math.abs(Math.abs(across) - 1 / 3);
    const texture = noise(x * 30, y * 30, z * 30);
    const height = groove(gap, 0.035, 0.1) * groove(strip, 0.045, 0.65) - texture * 0.05;
    // Seams and strip lines fade into the panel (0 on the line, 1 on the panel).
    const seamEdge = smoothstep(0.009, 0.015, gap);
    const stripEdge = smoothstep(0.012, 0.018, strip);
    const panel = Math.abs(across) < 1 / 3 ? white : axis === 1 ? yellow : blue;
    const color = blend(SEAM, blend(stripLine, panel, stripEdge), seamEdge);
    const roughness = mix(0.8, mix(0.6, 0.42 + texture * 0.12, stripEdge), seamEdge);
    return surface(color, height, roughness, 1, 7 * seamEdge * stripEdge);
  });
}

/** Table tennis: a smooth, half-glossy white ball with a faint printed band. */
export function tableTennisTexture(): SurfaceMaps {
  const band: Rgb = [214, 214, 210];
  const white: Rgb = [248, 248, 244];
  return paint((_x, y) =>
    Math.abs(y - 0.35) < 0.012 ? surface(band, 1, 0.42) : surface(white, 1, 0.32),
  );
}

/**
 * Tennis: fluorescent yellow felt, fuzzy and fully matte, with its white curved seam, sunken
 * and smoother. The seam is where the sphere meets a saddle (z = k·(x² − y²)): a closed line
 * that goes up and down twice around the ball, like the real one.
 */
export function tennisTexture(): SurfaceMaps {
  const seamColor: Rgb = [246, 246, 238];
  const felt: Rgb = [190, 226, 22];
  return paint((x, y, z) => {
    const seam = Math.abs(z - 0.95 * (x * x - y * y));
    const fuzz = noise(x * 45, y * 45, z * 45) * 0.6 + noise(x * 90, y * 90, z * 90) * 0.4;
    const height = groove(seam, 0.06, 0.2) * (0.6 + fuzz * 0.4);
    // The seam fades into the felt (0 on the seam, 1 on the felt).
    const edge = smoothstep(0.026, 0.034, seam);
    if (edge <= 0) return surface(seamColor, height, 0.55, 1, 6);
    return surface(
      blend(seamColor, felt, edge),
      height,
      mix(0.55, 1, edge),
      mix(1, 0.88 + fuzz * 0.2, edge),
      10,
    );
  });
}

/** The rackets are small on screen: a smaller texture is enough. */
const RACKET_SIZE = 256;

/**
 * The sides of the rackets' handles: layers of light wood across the thickness (v), with thin
 * dark glue lines between them and a fine grain along the handle (u), interrupted at regular
 * steps by glossy black inlays across the middle layers, as a modern handle's.
 */
export function laminateTexture(): SurfaceMaps {
  const light: Rgb = [222, 186, 134];
  const dark: Rgb = [194, 152, 100];
  const glue: Rgb = [70, 52, 36];
  const inlay: Rgb = [20, 20, 24];
  const LAYERS = 7;
  return fill(RACKET_SIZE, RACKET_SIZE, (column, row) => {
    const u = column / RACKET_SIZE;
    const v = row / RACKET_SIZE;
    const layer = Math.floor(v * LAYERS);
    const within = v * LAYERS - layer;
    // Rounded inlays: across the three middle layers, a fifth of each step along the handle.
    const step = (u * 4.5 + 0.1) % 1;
    const across = Math.abs(v - 0.5) / 0.3;
    const along = Math.abs(step - 0.11) / 0.11;
    if (across ** 4 + along ** 4 < 1) return surface(inlay, 1, 0.3);
    if (within < 0.07) return surface(glue, 0.6, 0.7);
    const grain = noise(u * 60, v * 4, layer * 3);
    return surface(layer % 2 ? dark : light, 0.9 + grain * 0.1, 0.55, 0.92 + grain * 0.1, 6);
  });
}

/**
 * The rackets' rubber: a fine, even grain, mostly matte with a faint sheen (more shine
 * washes its colour out). Only relief and shine: its colour comes from the material.
 */
export function rubberTexture(): SurfaceMaps {
  const white: Rgb = [255, 255, 255];
  return fill(RACKET_SIZE, RACKET_SIZE, (column, row) => {
    const u = column / RACKET_SIZE;
    const v = row / RACKET_SIZE;
    const fine = noise(u * 70, v * 70, 0) * 0.7 + noise(u * 140, v * 140, 3) * 0.3;
    const patch = noise(u * 6, v * 6, 7);
    return surface(white, 0.6 + fine * 0.4, 0.7 + fine * 0.1 + patch * 0.1);
  });
}
