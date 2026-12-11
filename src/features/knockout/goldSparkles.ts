// Gold sparkles for the champion's celebration, drawn on a 2D canvas: a burst from the trophy
// when it lands, then a few embers rising around it for a while. Each sparkle is a small
// four-pointed star that twinkles and fades; they add up (blend "lighter") so where they cross
// they glow. No library: one requestAnimationFrame loop, stopped by the returned function.

const GOLDS = ['#fff6d6', '#ffe8a3', '#ffd66b', '#f4c542', '#e0a526'];
/** Pull down, in CSS pixels per second squared. */
const GRAVITY = 380;
/** How long the embers keep rising after the burst, in milliseconds. */
const EMBERS_FOR = 6000;

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  /** Seconds lived and seconds it lives. */
  age: number;
  life: number;
  /** Phase of its twinkle, so they don't blink together. */
  phase: number;
  /** Embers float up slowly instead of falling. */
  ember: boolean;
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** A four-pointed star centred on (x, y): long points up/down/sides, thin waist. */
function drawStar(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const waist = size * 0.22;
  context.beginPath();
  context.moveTo(x, y - size);
  context.quadraticCurveTo(x + waist, y - waist, x + size, y);
  context.quadraticCurveTo(x + waist, y + waist, x, y + size);
  context.quadraticCurveTo(x - waist, y + waist, x - size, y);
  context.quadraticCurveTo(x - waist, y - waist, x, y - size);
  context.fill();
}

/**
 * Starts the sparkles on `canvas` (sized to its box, sharp on high-density screens), bursting
 * from `origin` (0..1 of the canvas, x and y). Returns a function that stops and clears them.
 */
export function startGoldSparkles(
  canvas: HTMLCanvasElement,
  origin: { x: number; y: number },
): () => void {
  const context = canvas.getContext('2d');
  if (!context) return () => undefined;

  let width = 0;
  let height = 0;
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const sparkles: Sparkle[] = [];
  const centre = () => ({ x: origin.x * width, y: origin.y * height });

  // The burst: a ring of sparkles thrown up and out, faster ones smaller.
  const { x, y } = centre();
  for (let index = 0; index < 160; index++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.7;
    const speed = 220 + Math.random() * 520;
    sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * (speed < 450 ? 6 : 3),
      color: pick(GOLDS),
      age: 0,
      life: 1.2 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      ember: false,
    });
  }

  let frame = 0;
  let last = performance.now();
  const started = last;
  let toEmit = 0;

  const tick = (now: number) => {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Embers: a steady trickle rising around the trophy, thinning out towards the end.
    const elapsed = now - started;
    if (elapsed < EMBERS_FOR) {
      toEmit += delta * 38 * (1 - elapsed / EMBERS_FOR);
      while (toEmit >= 1) {
        toEmit -= 1;
        const from = centre();
        sparkles.push({
          x: from.x + (Math.random() - 0.5) * Math.min(width, 520),
          y: from.y + Math.random() * 140,
          vx: (Math.random() - 0.5) * 30,
          vy: -40 - Math.random() * 70,
          size: 1.5 + Math.random() * 4,
          color: pick(GOLDS),
          age: 0,
          life: 1.8 + Math.random() * 1.6,
          phase: Math.random() * Math.PI * 2,
          ember: true,
        });
      }
    }

    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    for (let index = sparkles.length - 1; index >= 0; index--) {
      const sparkle = sparkles[index];
      sparkle.age += delta;
      if (sparkle.age >= sparkle.life) {
        sparkles.splice(index, 1);
        continue;
      }
      if (!sparkle.ember) {
        sparkle.vy += GRAVITY * delta;
        sparkle.vx *= 1 - 1.2 * delta;
      }
      sparkle.x += sparkle.vx * delta;
      sparkle.y += sparkle.vy * delta;

      const left = 1 - sparkle.age / sparkle.life;
      const twinkle = 0.55 + 0.45 * Math.sin(sparkle.age * 14 + sparkle.phase);
      const alpha = Math.max(0, left * twinkle);
      const size = sparkle.size * (0.6 + 0.4 * left);
      context.fillStyle = sparkle.color;
      // A faint halo (cheaper than shadowBlur), then the star itself.
      context.globalAlpha = alpha * 0.18;
      context.beginPath();
      context.arc(sparkle.x, sparkle.y, size * 1.6, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = alpha;
      drawStar(context, sparkle.x, sparkle.y, size);
    }
    context.globalAlpha = 1;

    if (sparkles.length > 0 || elapsed < EMBERS_FOR) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    context.clearRect(0, 0, width, height);
  };
}
