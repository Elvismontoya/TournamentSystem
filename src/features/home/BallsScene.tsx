import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { createStage } from '../three/stage.ts';
import {
  basketballTexture,
  soccerTexture,
  tableTennisTexture,
  tennisTexture,
  volleyballTexture,
} from './ballTextures.ts';

// The home page's 3D model: the balls of the platform's sports and two table tennis rackets
// crossed with their ball, floating together. They turn slowly by themselves and can be dragged to turn them (see
// three/stage.ts). Loaded lazily (three.js is big), so the rest of the page doesn't wait for it.
// `progress` (0..1, the hero's scroll) shrinks and lifts the whole set as the page scrolls.

interface Floating {
  position: [number, number, number];
  /** Own spin (radians per second) and bobbing phase. */
  spin: number;
  phase: number;
}

interface Ball extends Floating {
  texture: () => HTMLCanvasElement;
  radius: number;
  roughness: number;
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
    roughness: 0.75,
    spin: 0.35,
    phase: 0,
  },
  {
    texture: soccerTexture,
    radius: 1.05,
    position: [1.45, 0.85, -0.5],
    roughness: 0.45,
    spin: -0.45,
    phase: 1.7,
  },
  {
    texture: volleyballTexture,
    radius: 0.95,
    position: [0.55, -1.3, 0.55],
    roughness: 0.5,
    spin: 0.5,
    phase: 3.1,
  },
  {
    texture: tennisTexture,
    radius: 0.55,
    position: [0.15, 1.85, 0.9],
    roughness: 0.95,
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

const RUBBER = { red: 0xc8102e, black: 0x141416 } as const;
const BLADE = 0.62;

/**
 * A table tennis racket: a round wooden blade with a rubber on each side (`front` facing
 * front, the other colour behind) and its handle below, flared at the end, with a coloured
 * strip on each side as the photo's.
 */
function racketMesh(front: 'red' | 'black'): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: 0.7 });
  const strip = new THREE.MeshStandardMaterial({ color: 0xe0572a, roughness: 0.6 });
  const rubber = (color: number) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });

  // Blade and rubbers: flat cylinders facing front (rotated onto the z axis), a bit taller
  // than wide, as a real blade.
  const disc = (radius: number, depth: number) => {
    const geometry = new THREE.CylinderGeometry(radius, radius, depth, 64);
    geometry.rotateX(Math.PI / 2);
    geometry.scale(1, 1.05, 1);
    return geometry;
  };
  group.add(new THREE.Mesh(disc(BLADE, 0.05), wood));
  const face = new THREE.Mesh(disc(BLADE - 0.012, 0.03), rubber(RUBBER[front]));
  face.position.z = 0.035;
  group.add(face);
  const back = new THREE.Mesh(
    disc(BLADE - 0.012, 0.03),
    rubber(RUBBER[front === 'red' ? 'black' : 'red']),
  );
  back.position.z = -0.035;
  group.add(back);

  // Handle: a wooden bar below the blade, wider at the end, with a strip on each side.
  const top = -BLADE * 1.05;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.8, 0.17), wood);
  handle.position.y = top - 0.36;
  group.add(handle);
  const end = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.2, 0.19), wood);
  end.position.y = top - 0.68;
  group.add(end);
  for (const side of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.74, 0.175), strip);
    line.position.set(side * 0.105, top - 0.4, 0);
    group.add(line);
  }
  return group;
}

/** The set: the red racket below, the black one crossing over it, the ball resting on it. */
function racketSetMesh(ball: THREE.Mesh): THREE.Group {
  const set = new THREE.Group();
  const red = racketMesh('red');
  red.position.set(-0.25, 0.3, -0.07);
  red.rotation.z = -0.5;
  set.add(red);
  const black = racketMesh('black');
  black.position.set(0.35, -0.1, 0.07);
  black.rotation.z = -0.95;
  set.add(black);
  // Resting on the black rubber: its surface is at z = 0.07 + 0.035 + 0.015 = 0.12, so the
  // ball (radius 0.3) touches it with its center at 0.42, over the blade's middle.
  ball.position.set(0.3, 0.05, 0.42);
  set.add(ball);
  set.rotation.set(...RACKET_SET.tilt);
  set.position.set(...RACKET_SET.position);
  set.scale.setScalar(0.85);
  return set;
}

export default function BallsScene({
  className = '',
  progress,
}: {
  className?: string;
  /** The hero's scroll progress (0..1), read every frame. */
  progress?: RefObject<number>;
}) {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    const stage = createStage(element, { distance: 10.5, autoTurn: 0.18 });
    const { scene, group, renderer } = stage;

    // A white key light, a cobalt rim from behind and a green glow from below (the app's colours).
    scene.add(new THREE.HemisphereLight(0xc7d2ff, 0x0a0d18, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x3d4ff0, 3.2);
    rim.position.set(-5, 2, -5);
    scene.add(rim);
    const glow = new THREE.PointLight(0x22c55e, 18, 12);
    glow.position.set(2.5, -3, 3);
    scene.add(glow);

    const ballMesh = (
      texturePainter: () => HTMLCanvasElement,
      radius: number,
      roughness: number,
    ) => {
      const texture = new THREE.CanvasTexture(texturePainter());
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return new THREE.Mesh(
        new THREE.SphereGeometry(radius, 64, 48),
        new THREE.MeshStandardMaterial({ map: texture, roughness }),
      );
    };
    const balls = BALLS.map((ball) => {
      const mesh = ballMesh(ball.texture, ball.radius, ball.roughness);
      mesh.position.set(...ball.position);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      group.add(mesh);
      return { object: mesh, floating: ball };
    });
    const set = racketSetMesh(ballMesh(tableTennisTexture, 0.3, 0.3));
    group.add(set);
    const items = [...balls, { object: set as THREE.Object3D, floating: RACKET_SET as Floating }];

    // Each one spins on itself and bobs a little, as if floating.
    stage.onFrame((delta, time) => {
      for (const { object, floating } of items) {
        object.rotation.y += floating.spin * delta;
        object.position.y = floating.position[1] + Math.sin(time * 1.1 + floating.phase) * 0.12;
      }
      // With the scroll the set gets smaller and rises a little (the wordmark comes up below).
      const scrolled = progress?.current ?? 0;
      group.scale.setScalar(1 - scrolled * 0.4);
      group.position.y = scrolled * 0.8;
    });

    return stage.dispose;
  }, [progress]);

  return (
    <div
      ref={mount}
      aria-hidden="true"
      className={`cursor-grab touch-pan-y active:cursor-grabbing ${className}`}
    />
  );
}
