// Composición Bauhaus en three.js: esfera azul, cubo rojo, pirámide amarilla.
// Gira lento, se inclina hacia el puntero y se detiene con prefers-reduced-motion.
import * as THREE from "three";

export function mount(host) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return; // sin WebGL: queda el SVG
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.4, 9);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 5, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);

  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 });
  const group = new THREE.Group();
  scene.add(group);

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.95, 64, 32), mat(0x1d4f9e));
  sphere.position.set(-0.9, 0.75, 0);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), mat(0xd42a1e));
  cube.position.set(0.95, -0.15, 0.2);
  cube.rotation.set(0.35, 0.6, 0);
  const pyramid = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 3, 1), mat(0xf0b414));
  pyramid.position.set(-0.55, -1.15, 0.6);
  pyramid.rotation.y = 0.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: 0x141414 }));
  ring.rotation.x = Math.PI / 2.25;
  for (const m of [sphere, cube, pyramid]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
  group.add(ring);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.14 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.95;
  floor.receiveShadow = true;
  scene.add(floor);

  const size = () => {
    const s = host.clientWidth;
    renderer.setSize(s, s, false);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
  };
  size();
  new ResizeObserver(size).observe(host);

  const target = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    target.x = (e.clientX / innerWidth - 0.5) * 0.6;
    target.y = (e.clientY / innerHeight - 0.5) * 0.35;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(host);

  const clock = new THREE.Clock();
  const frame = () => {
    const t = clock.getElapsedTime();
    group.rotation.y += (target.x + Math.sin(t * 0.25) * 0.25 - group.rotation.y) * 0.04;
    group.rotation.x += (target.y - group.rotation.x) * 0.04;
    cube.rotation.y = 0.6 + t * 0.22;
    pyramid.rotation.y = 0.4 - t * 0.3;
    sphere.position.y = 0.75 + Math.sin(t * 0.9) * 0.08;
    renderer.render(scene, camera);
  };

  host.classList.add("is-live");
  if (reduce) { frame(); return; }
  renderer.setAnimationLoop(() => { if (visible && !document.hidden) frame(); });
}
