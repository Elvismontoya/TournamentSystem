import * as THREE from 'three';

// A small three.js stage shared by the app's 3D models (the home page's balls, the champion's
// trophy): a transparent canvas filling `element`, a camera, a group that turns by itself and
// can be dragged (with inertia), and a loop that only runs while the canvas is on screen and the
// tab is visible. Under reduced motion nothing moves by itself.

export interface Stage {
  scene: THREE.Scene;
  /** What turns: add the model here. */
  group: THREE.Group;
  renderer: THREE.WebGLRenderer;
  /** True when the visitor asked for less motion. */
  still: boolean;
  /** Called every frame with the seconds since the last one and the time running. */
  onFrame: (update: (delta: number, time: number) => void) => void;
  /** Frees everything (geometries, materials and textures of the scene too). */
  dispose: () => void;
}

interface StageOptions {
  /** Camera distance (it steps back on narrow boxes so the model still fits). */
  distance: number;
  /** Turn of the group per second when nobody drags it. */
  autoTurn: number;
  /** Camera height and where it looks. */
  lookAt?: [number, number, number];
  cameraY?: number;
}

export function createStage(element: HTMLElement, options: StageOptions): Stage {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  element.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const target = new THREE.Vector3(...(options.lookAt ?? [0, 0, 0]));
  const group = new THREE.Group();
  scene.add(group);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = element;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const ratio = width / height;
    camera.position.set(
      0,
      options.cameraY ?? 0,
      ratio < 1 ? options.distance / ratio ** 0.6 : options.distance,
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(element);

  // Dragging turns the group; letting go keeps the turn going and slows it down.
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let velocity = 0;
  let tilt = 0;
  const onPointerDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    element.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    velocity = (event.clientX - lastX) * 0.006;
    tilt = Math.max(-0.5, Math.min(0.5, tilt + (event.clientY - lastY) * 0.004));
    group.rotation.y += velocity;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerUp = (event: PointerEvent) => {
    dragging = false;
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
  };
  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', onPointerUp);
  element.addEventListener('pointercancel', onPointerUp);

  let onScreen = true;
  const visibility = new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting);
  });
  visibility.observe(element);

  const updates: ((delta: number, time: number) => void)[] = [];
  let frame = 0;
  let last = performance.now();
  let time = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Seconds since the last frame (capped, so a frame after a pause doesn't jump).
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!onScreen || document.hidden) return;
    time += delta;
    if (!dragging) {
      group.rotation.y += velocity + (still ? 0 : options.autoTurn * delta);
      velocity *= 0.94;
      tilt *= 0.97;
    }
    group.rotation.x += (tilt - group.rotation.x) * 0.1;
    if (!still) {
      for (const update of updates) update(delta, time);
    }
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(loop);

  return {
    scene,
    group,
    renderer,
    still,
    onFrame: (update) => {
      updates.push(update);
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerUp);
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const mesh = object as THREE.Mesh;
        mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose();
          material.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
