import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createStage } from '../three/stage.ts';
import {
  basketballTexture,
  laminateTexture,
  rubberTexture,
  soccerTexture,
  tableTennisTexture,
  tennisTexture,
  volleyballTexture,
  type SurfaceMaps,
} from './ballTextures.ts';

// The home page's 3D model: the balls of the platform's sports and two table tennis rackets
// crossed with their ball, floating together. They turn slowly by themselves and can be dragged to turn them (see
// three/stage.ts). Loaded lazily (three.js is big), so the rest of the page doesn't wait for it.
// `progress` (0..1, the hero's scroll) moves the set as the page scrolls:
// - the set follows the scroll with some inertia (a wheel's steps don't jerk it), eased in and
//   out, and reports that motion (`onMotion`) so the page moves its frame along with it;
// - it gets smaller, rises and tilts back a little, as if seen from above;
// - the nearer balls rise more than the farther ones (depth);
// - each one rolls forward as the page scrolls (back when it scrolls up), alternately one
//   way and the other;
// - a fast scroll makes them spin much faster for a moment;
// - in the last stretch they spread apart a little.

interface Floating {
  position: [number, number, number];
  /** Own spin (radians per second) and bobbing phase. */
  spin: number;
  phase: number;
}

interface Ball extends Floating {
  /** Its colour, relief and shine (see ballTextures.ts). */
  texture: () => SurfaceMaps;
  radius: number;
  /** How deep its relief looks (bumpScale). */
  bump: number;
}

/** Two table tennis rackets crossed with a ball beside them, floating as one. */
interface RacketSet extends Floating {
  /** Tilt of the whole set (radians around x, y, z). */
  tilt: [number, number, number];
}

const BALLS: Ball[] = [
  {
    texture: basketballTexture,
    radius: 1.15,
    position: [-1.45, 0.55, 0],
    bump: 0.7,
    spin: 0.35,
    phase: 0,
  },
  {
    texture: soccerTexture,
    radius: 1.05,
    position: [1.45, 0.85, -0.5],
    bump: 0.8,
    spin: -0.45,
    phase: 1.7,
  },
  {
    texture: volleyballTexture,
    radius: 0.95,
    position: [0.55, -1.3, 0.55],
    bump: 0.8,
    spin: 0.5,
    phase: 3.1,
  },
  {
    texture: tennisTexture,
    radius: 0.55,
    position: [0.15, 1.85, 0.9],
    bump: 1,
    spin: -0.8,
    phase: 2.3,
  },
];

/** The rackets lying crossed (the red one under the black one) and the ball beside them. */
const RACKET_SET: RacketSet = {
  position: [-1.55, -1.55, 1],
  tilt: [-0.55, 0.3, 0],
  spin: 0.25,
  phase: 4.4,
};

/** Slow at both ends, faster in the middle (0..1 → 0..1). */
const easeInOut = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2);

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** How far (radians) each ball rolls forward across the hero's scroll: over half a turn. */
const ROLL = 3.6;

const RUBBER = { red: 0xc8102e, black: 0x141416 } as const;

/** The rackets' materials, shared by both. */
interface RacketMaterials {
  rubber: Record<keyof typeof RUBBER, THREE.Material>;
  /** The handle's glossy black lacquer, and the tape around the blade's edge. */
  lacquer: THREE.Material;
  tape: THREE.Material;
  /** The handle's sides: layers of wood with black inlays. */
  laminate: THREE.Material;
}

// The blade's outline, as a modern racket's: an oval wider at the top than at the bottom,
// whose bottom edge (where the rubber ends) is straight (1.24 × 1.27).
const ARC = { y: 0.08, radius: 0.62 } as const;
const BOTTOM = -0.565;

/**
 * Traces the blade's outline scaled by `scale` (the rubber is a little smaller), from its
 * bottom-left corner over the top to its bottom-right corner; `start` moves there first.
 */
function traceBlade(path: THREE.Shape, scale: number, start: boolean) {
  const at = (x: number, y: number): [number, number] => [x * scale, y * scale];
  if (start) path.moveTo(...at(-0.34, BOTTOM));
  path.quadraticCurveTo(...at(-0.46, BOTTOM), ...at(-0.5, BOTTOM + 0.1));
  path.quadraticCurveTo(...at(-ARC.radius, -0.2), ...at(-ARC.radius, ARC.y));
  path.absarc(0, ARC.y * scale, ARC.radius * scale, Math.PI, 0, true);
  path.quadraticCurveTo(...at(ARC.radius, -0.2), ...at(0.5, BOTTOM + 0.1));
  path.quadraticCurveTo(...at(0.46, BOTTOM), ...at(0.34, BOTTOM));
}

/** A flat piece of `shape`, `depth` thick plus its rounded edges, centred on z = 0. */
function slab(shape: THREE.Shape, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 32,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/**
 * A table tennis racket, as a modern one: an oval blade with dark tape around its edge, a
 * rubber covering each side (`front` facing front, the other colour behind), a black curved
 * flare at its neck reaching up to the rubbers, and a glossy black handle, a little wider at
 * its end, whose sides show layers of light wood with black inlays.
 * Extruded pieces have two materials: their faces' and their sides'.
 */
function racketMesh(front: 'red' | 'black', materials: RacketMaterials): THREE.Group {
  const group = new THREE.Group();
  const { lacquer, tape, laminate } = materials;

  // Blade: the outline plus a narrow neck below it (hidden under the flare); its faces are
  // under the rubbers, its edge is taped.
  const blade = new THREE.Shape();
  blade.moveTo(-0.09, -0.9);
  blade.quadraticCurveTo(-0.1, -0.6, -0.34, BOTTOM);
  traceBlade(blade, 1, false);
  blade.quadraticCurveTo(0.1, -0.6, 0.09, -0.9);
  blade.closePath();
  group.add(new THREE.Mesh(slab(blade, 0.04, 0.005), [lacquer, tape]));

  // Rubbers, up to the edge: their faces are at ±(0.025 + 0.028) = ±0.053.
  const rubber = new THREE.Shape();
  traceBlade(rubber, 0.994, true);
  rubber.closePath();
  const rubberGeometry = slab(rubber, 0.018, 0.005);
  for (const [color, z] of [
    [front, 0.039],
    [front === 'red' ? 'black' : 'red', -0.039],
  ] as const) {
    const face = new THREE.Mesh(rubberGeometry, materials.rubber[color]);
    face.position.z = z;
    group.add(face);
  }

  // Flare: from the handle, curving out to the rubbers' straight bottom edge, just under
  // their faces.
  const flare = new THREE.Shape();
  flare.moveTo(-0.09, -0.88);
  flare.quadraticCurveTo(-0.11, -0.62, -0.3, BOTTOM);
  flare.lineTo(0.3, BOTTOM);
  flare.quadraticCurveTo(0.11, -0.62, 0.09, -0.88);
  flare.closePath();
  group.add(new THREE.Mesh(slab(flare, 0.08, 0.01), lacquer));

  // Handle: thicker than the blade, widening a little toward its rounded end.
  const top = -0.8;
  const bottom = -1.62;
  const handle = new THREE.Shape();
  handle.moveTo(-0.095, top);
  handle.lineTo(-0.11, bottom + 0.05);
  handle.quadraticCurveTo(-0.11, bottom, -0.06, bottom);
  handle.lineTo(0.06, bottom);
  handle.quadraticCurveTo(0.11, bottom, 0.11, bottom + 0.05);
  handle.lineTo(0.095, top);
  handle.closePath();
  group.add(new THREE.Mesh(slab(handle, 0.09, 0.03), [lacquer, laminate]));
  return group;
}

/** The set: the red racket below, the black one crossing over it, the ball resting on it. */
function racketSetMesh(ball: THREE.Mesh, materials: RacketMaterials): THREE.Group {
  const set = new THREE.Group();
  const red = racketMesh('red', materials);
  red.position.set(-0.25, 0.3, -0.07);
  red.rotation.z = -0.5;
  set.add(red);
  const black = racketMesh('black', materials);
  black.position.set(0.35, -0.1, 0.07);
  black.rotation.z = -0.95;
  set.add(black);
  // Resting on the black rubber: its surface is at z = 0.07 + 0.053 = 0.123, so the ball
  // (radius 0.3) touches it with its center at 0.423, over the blade's middle.
  ball.position.set(0.3, 0.05, 0.423);
  set.add(ball);
  set.rotation.set(...RACKET_SET.tilt);
  set.position.set(...RACKET_SET.position);
  set.scale.setScalar(0.85);
  return set;
}

export default function BallsScene({
  className = '',
  progress,
  onMotion,
}: {
  className?: string;
  /** The hero's scroll progress (0..1), read every frame. */
  progress?: RefObject<number>;
  /** The scroll as the set follows it (with inertia and easing, 0..1), when it changes. */
  onMotion?: (motion: number) => void;
}) {
  // The latest callback, so the scene isn't rebuilt when the page re-renders.
  const motionCallback = useRef(onMotion);
  useEffect(() => {
    motionCallback.current = onMotion;
  }, [onMotion]);
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    const stage = createStage(element, { distance: 10.5, autoTurn: 0.18 });
    const { scene, group, renderer } = stage;

    // A soft room around them (three.js's built-in RoomEnvironment): every material picks up
    // its reflections, so the leather, felt, rubber and lacquer read as real. Dimmed to under
    // half, so the lights below still shape them and the colours stay deep instead of washed
    // out; stage.ts disposes it.
    const environment = new THREE.PMREMGenerator(renderer);
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
    environment.dispose();

    // A white key light, a cobalt rim from behind and a green glow from below (the app's
    // colours), a little softer than without the room, which already lights them.
    scene.add(new THREE.HemisphereLight(0xc7d2ff, 0x0a0d18, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x3d4ff0, 3.2);
    rim.position.set(-5, 2, -5);
    scene.add(rim);
    const glow = new THREE.PointLight(0x22c55e, 18, 12);
    glow.position.set(2.5, -3, 3);
    scene.add(glow);

    // Every texture made here, disposed with the scene (stage.ts only disposes the colour maps).
    const textures: THREE.Texture[] = [];
    const toTexture = (canvas: HTMLCanvasElement, colour = false) => {
      const texture = new THREE.CanvasTexture(canvas);
      // The colour is sRGB; relief and shine are plain data.
      if (colour) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.push(texture);
      return texture;
    };
    /**
     * A material with its colour, relief (`bump`: how deep it looks, 0 for none) and shine maps.
     * The shine map holds the roughness itself, so the material's own is 1.
     */
    const surfaceMaterial = (
      maps: SurfaceMaps,
      bump: number,
      options: { colour?: boolean; repeat?: [number, number]; offset?: [number, number] } = {},
    ) => {
      const { colour = true, repeat = [1, 1], offset = [0, 0] } = options;
      const prepare = (texture: THREE.Texture) => {
        texture.repeat.set(...repeat);
        texture.offset.set(...offset);
        return texture;
      };
      return new THREE.MeshStandardMaterial({
        map: colour ? prepare(toTexture(maps.color, true)) : null,
        roughness: 1,
        roughnessMap: prepare(toTexture(maps.roughness)),
        bumpMap: bump > 0 ? prepare(toTexture(maps.bump)) : null,
        bumpScale: bump,
      });
    };

    const ballMesh = (maps: SurfaceMaps, radius: number, bump: number) =>
      new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), surfaceMaterial(maps, bump));
    const balls = BALLS.map((ball) => {
      const mesh = ballMesh(ball.texture(), ball.radius, ball.bump);
      mesh.position.set(...ball.position);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      group.add(mesh);
      return { object: mesh, floating: ball };
    });

    // The rackets: fine-grained rubber tinted red or black, black lacquer and tape, and the
    // handle's laminated sides. Extruded pieces' texture coordinates are their x and y on the
    // faces (y and the depth on the sides), so the maps are scaled to fit the blade (rubber) or
    // the handle's sides (laminate) inside one copy of the texture, without repeating it.
    const rubber = rubberTexture();
    const rubberMaterial = (color: number) => {
      const material = surfaceMaterial(rubber, 0.35, {
        colour: false,
        repeat: [0.75, 0.75],
        offset: [0.5, 0.5],
      });
      material.color.set(color);
      return material;
    };
    const racketMaterials: RacketMaterials = {
      rubber: { red: rubberMaterial(RUBBER.red), black: rubberMaterial(RUBBER.black) },
      lacquer: new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.3 }),
      tape: new THREE.MeshStandardMaterial({ color: 0x1f1f24, roughness: 0.5 }),
      // Along the handle (y from -1.65 to -0.77) and across its thickness (1 - z, from 0.925
      // to 1.075).
      laminate: surfaceMaterial(laminateTexture(), 0.4, { repeat: [1, 6], offset: [1.7, -5.5] }),
    };
    // The table tennis ball is smooth: shine only, no relief.
    const set = racketSetMesh(ballMesh(tableTennisTexture(), 0.3, 0), racketMaterials);
    group.add(set);
    // Each one also rolls forward with the scroll, alternately one way and the other: the
    // balls a little over half a turn across the hero, the rackets less (turned over they'd
    // look odd). `tilt` is where it starts.
    const items = [
      ...balls.map((ball, index) => ({ ...ball, roll: index % 2 ? -ROLL : ROLL })),
      { object: set as THREE.Object3D, floating: RACKET_SET as Floating, roll: ROLL * 0.35 },
    ].map((item) => ({ ...item, tilt: item.object.rotation.x }));

    // The scroll moves a pivot holding the group: the group itself is turned by dragging (and
    // tilted by it, see stage.ts), so the scroll's tilt doesn't fight it.
    const pivot = new THREE.Group();
    scene.remove(group);
    pivot.add(group);
    scene.add(pivot);

    // The scroll as the set follows it, and the extra spin a fast scroll gives.
    let followed = progress?.current ?? 0;
    let boost = 0;
    let reported = -1;
    stage.onFrame((delta, time) => {
      const target = progress?.current ?? 0;
      const before = followed;
      // Inertia: it closes most of the gap in about half a second.
      followed += (target - followed) * (1 - Math.exp(-delta * 6));
      if (Math.abs(target - followed) < 0.0005) followed = target;
      const motion = easeInOut(followed);
      if (Math.abs(motion - reported) >= 0.0005) {
        reported = motion;
        motionCallback.current?.(motion);
      }
      // Scroll speed (progress per second) → up to 8 times more spin. It picks up quickly and
      // fades out more slowly once the scroll stops, so the burst can be seen.
      const speed = delta > 0 ? Math.abs(followed - before) / delta : 0;
      const aim = Math.min(speed * 14, 8);
      boost += (aim - boost) * (1 - Math.exp(-delta * (aim > boost ? 6 : 2.5)));
      // The last stretch spreads them apart (up to a quarter farther from the centre).
      const spread = 1 + clamp01((motion - 0.55) / 0.45) * 0.25;

      // Each one spins on itself, rolls with the scroll and bobs a little, as if floating; the
      // nearer ones (greater z) rise more with the scroll.
      for (const { object, floating, roll, tilt } of items) {
        const [x, y, z] = floating.position;
        object.rotation.y += floating.spin * delta * (1 + boost);
        object.rotation.x = tilt + roll * motion;
        object.position.x = x * spread;
        object.position.y =
          y * spread + (z + 0.6) * 0.45 * motion + Math.sin(time * 1.1 + floating.phase) * 0.12;
      }
      // The whole set gets smaller, rises a little (the wordmark comes up below) and tilts
      // back, as if seen from above.
      pivot.scale.setScalar(1 - motion * 0.4);
      pivot.position.y = motion * 0.8;
      pivot.rotation.x = motion * 0.3;
    });

    return () => {
      stage.dispose();
      for (const texture of textures) texture.dispose();
    };
  }, [progress]);

  return (
    <div
      ref={mount}
      aria-hidden="true"
      className={`cursor-grab touch-pan-y active:cursor-grabbing ${className}`}
    />
  );
}
