// One stand in 3D, turned with the mouse or a finger. Loaded only when somebody wants to turn it.
import { Box3, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// onLost: the phone took the graphics memory away (camera, many tabs) – the page goes back to the picture
export async function startViewer(host, url, onLost) {
  const { scene: model } = await new GLTFLoader().loadAsync(url);
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.72; // the print keeps its real colours instead of washing out
  scene.add(model);
  const height = new Box3().setFromObject(model).max.y;
  const camera = new PerspectiveCamera(32, 1, 0.05, 50);
  camera.position.set(height * 1.1, height * 0.85, height * 1.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false; // the wheel and two fingers belong to the page
  controls.maxPolarAngle = Math.PI / 2;
  controls.target.set(0, height / 2, 0);
  controls.update();
  // a finger moving up or down scrolls the page, left and right turns the stand
  renderer.domElement.style.touchAction = "pan-y";
  // drawn only when something changes: no battery use while nobody touches it
  const draw = () => renderer.render(scene, camera);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  };
  controls.addEventListener("change", draw);
  const observer = new ResizeObserver(resize);
  host.append(renderer.domElement);
  observer.observe(host);
  resize();
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  return {
    stop() {
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material ?? []].flat()) {
          m.map?.dispose();
          m.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // give the graphics memory back at once: the camera needs it
      renderer.domElement.remove();
    },
  };
}
