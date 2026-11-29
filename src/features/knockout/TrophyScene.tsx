import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createStage } from '../three/stage.ts';

// The champion's trophy in 3D: a gold cup (turned from a profile, like on a lathe) with two
// handles, on a black two-step base with a gold band. It turns by itself and can be dragged
// (see three/stage.ts). Loaded lazily with three.js, only where there is a champion.

/** Profile of the cup, from the foot up to the rim (radius, height). */
const CUP_PROFILE: [number, number][] = [
  [0, 0],
  [0.62, 0],
  [0.62, 0.08],
  [0.32, 0.16],
  [0.16, 0.3],
  [0.13, 0.75],
  [0.2, 0.9],
  [0.32, 0.98],
  [0.3, 1.04],
  [0.52, 1.18],
  [0.78, 1.5],
  [0.92, 1.9],
  [0.98, 2.3],
  [1.02, 2.42],
  [0.96, 2.42],
  [0.9, 2.3],
  [0.84, 1.95],
  [0.7, 1.58],
  [0.4, 1.3],
  [0, 1.24],
];

function buildTrophy(): THREE.Group {
  const gold = new THREE.MeshStandardMaterial({ color: 0xf4c542, metalness: 1, roughness: 0.22 });
  const black = new THREE.MeshStandardMaterial({ color: 0x14161d, metalness: 0.3, roughness: 0.4 });
  const trophy = new THREE.Group();

  // Base: two black steps and a thin gold band between them.
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 1.9), black);
  lower.position.y = 0.21;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 1.62), gold);
  band.position.y = 0.45;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 1.5), black);
  upper.position.y = 0.65;
  trophy.add(lower, band, upper);

  // The cup, turned from its profile.
  const profile = CUP_PROFILE.map(([radius, height]) => new THREE.Vector2(radius, height));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), gold);
  cup.position.y = 0.82;
  trophy.add(cup);

  // Two handles: half rings on each side of the bowl.
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 16, 48, Math.PI), gold);
    handle.rotation.z = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    handle.position.set(side * 0.86, 2.8, 0);
    trophy.add(handle);
  }

  // A star on the front of the cup.
  const star = new THREE.Shape();
  for (let point = 0; point < 10; point++) {
    const radius = point % 2 === 0 ? 0.22 : 0.09;
    const angle = (point / 10) * Math.PI * 2 + Math.PI / 2;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (point === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  const starMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.25 }),
  );
  starMesh.position.set(0, 2.55, 0.88);
  starMesh.rotation.x = -0.22;
  trophy.add(starMesh);

  // Centred on its middle, so it turns on itself.
  trophy.position.y = -1.6;
  return trophy;
}

export default function TrophyScene({ className = '' }: { className?: string }) {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = mount.current;
    if (!element) return;
    const stage = createStage(element, { distance: 7.2, autoTurn: 0.45, cameraY: 0.6 });
    const { scene, group, renderer } = stage;

    // Gold needs something to reflect: a soft studio room, plus a warm key and a cobalt rim.
    const environment = new THREE.PMREMGenerator(renderer);
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    environment.dispose();
    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(3, 5, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x3d4ff0, 3);
    rim.position.set(-4, 2, -4);
    scene.add(rim);

    const trophy = buildTrophy();
    group.add(trophy);
    // It floats a little.
    stage.onFrame((_delta, time) => {
      trophy.position.y = -1.6 + Math.sin(time * 1.2) * 0.06;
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
