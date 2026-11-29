import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createStage } from '../three/stage.ts';
import {
  basketballTexture,
  soccerTexture,
  tableTennisTexture,
  volleyballTexture,
} from './ballTextures.ts';

// The home page's 3D model: the balls of the platform's sports floating together. They turn
// slowly by themselves and can be dragged to turn them (see three/stage.ts). Loaded lazily
// (three.js is big), so the rest of the page doesn't wait for it.

interface Ball {
  texture: () => HTMLCanvasElement;
  radius: number;
  position: [number, number, number];
  roughness: number;
  /** Own spin (radians per second) and bobbing phase. */
  spin: number;
  phase: number;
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
    texture: tableTennisTexture,
    radius: 0.4,
    position: [-0.85, -1.25, 1.4],
    roughness: 0.3,
    spin: 1.2,
    phase: 4.4,
  },
];

export default function BallsScene({ className = '' }: { className?: string }) {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    const stage = createStage(element, { distance: 9.5, autoTurn: 0.18 });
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

    const meshes = BALLS.map((ball) => {
      const texture = new THREE.CanvasTexture(ball.texture());
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(ball.radius, 64, 48),
        new THREE.MeshStandardMaterial({ map: texture, roughness: ball.roughness }),
      );
      mesh.position.set(...ball.position);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      group.add(mesh);
      return mesh;
    });

    // Each ball spins on itself and bobs a little, as if floating.
    stage.onFrame((delta, time) => {
      meshes.forEach((mesh, index) => {
        const ball = BALLS[index];
        mesh.rotation.y += ball.spin * delta;
        mesh.position.y = ball.position[1] + Math.sin(time * 1.1 + ball.phase) * 0.12;
      });
    });

    return stage.dispose;
  }, []);

  return (
    <div
      ref={mount}
      aria-hidden="true"
      className={`cursor-grab touch-pan-y active:cursor-grabbing ${className}`}
    />
  );
}
