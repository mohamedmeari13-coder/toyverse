// Browser page used by scripts/render-library.mjs: draws toys from the library with studio
// lighting so they can be photographed (contact sheets for review, poster images for the store).
//   ?ids=a,b,c&cols=4&size=360   a grid of toys (one cell each)
//   &variant=key  &detail=0|1|2  &bg=transparent|#rrggbb  &yaw=0.6  &time=0.4 (seconds into the first clip)
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildToyById, materialCache, type Detail } from "../../packages/toys3d/src/index";

declare global {
  interface Window {
    __done?: boolean;
    __error?: string;
  }
}

const q = new URLSearchParams(location.search);
const ids = (q.get("ids") ?? "teddy-bear").split(",").filter(Boolean);
const cols = Number(q.get("cols") ?? Math.min(ids.length, 4));
const size = Number(q.get("size") ?? 360);
const rows = Math.ceil(ids.length / cols);
const detail = Number(q.get("detail") ?? 2) as Detail;
const bg = q.get("bg") ?? "#f4efe6";
const yaw = Number(q.get("yaw") ?? 0.55);
const time = Number(q.get("time") ?? 0);
const labels = q.get("labels") === "1";

try {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: bg === "transparent", preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(cols * size, rows * size + (labels ? rows * 22 : 0));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setScissorTest(true);
  document.body.style.margin = "0";
  document.body.style.background = bg === "transparent" ? "transparent" : bg;
  document.body.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const materials = materialCache();

  ids.forEach((id, i) => {
    const toy = buildToyById(id, { detail, variant: q.get("variant") ?? undefined, materials });
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    if (bg !== "transparent") scene.background = new THREE.Color(bg);
    scene.add(new THREE.HemisphereLight("#fff8ee", "#c9b8a6", 0.9));
    const sun = new THREE.DirectionalLight("#fff4e0", 2.4);
    const s = Math.max(toy.size.x, toy.size.y, toy.size.z);
    sun.position.set(s * 1.5, s * 3, s * 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -s * 1.5;
    sun.shadow.camera.right = sun.shadow.camera.top = s * 1.5;
    sun.shadow.camera.far = s * 10;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    scene.add(sun);
    const fill = new THREE.DirectionalLight("#dbe8ff", 0.6);
    fill.position.set(-s * 2, s, -s);
    scene.add(fill);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(s * 3, 48), new THREE.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    scene.add(toy.root);
    if (time > 0 && toy.clips[0]) {
      const mixer = new THREE.AnimationMixer(toy.root);
      mixer.clipAction(toy.clips[0]).play();
      mixer.update(time);
    }
    const box = new THREE.Box3().setFromObject(toy.root);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const cam = new THREE.PerspectiveCamera(30, 1, sphere.radius / 50, sphere.radius * 50);
    const dist = sphere.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.02;
    cam.position.set(Math.sin(yaw) * dist * 0.94, sphere.center.y + dist * 0.34, Math.cos(yaw) * dist * 0.94);
    cam.lookAt(sphere.center);
    const x = (i % cols) * size;
    const y = Math.floor(i / cols) * (size + (labels ? 22 : 0));
    const h = renderer.domElement.height;
    renderer.setViewport(x, h - y - size, size, size);
    renderer.setScissor(x, h - y - size, size, size);
    renderer.render(scene, cam);
    if (labels) {
      const tag = document.createElement("div");
      tag.textContent = `${id} · ${Math.round(toy.triangles)} tris`;
      Object.assign(tag.style, { position: "absolute", left: `${x}px`, top: `${y + size}px`, width: `${size}px`, font: "12px system-ui", textAlign: "center", color: "#333" });
      document.body.appendChild(tag);
    }
  });
  window.__done = true;
} catch (e) {
  window.__error = String((e as Error).stack ?? e);
}
