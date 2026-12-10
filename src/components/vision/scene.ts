// The 3D neighbourhood on /vision. Browser only: Neighbourhood.tsx imports it when it is needed, so three.js
// is never part of any other page. The model is built by docs/vision/swap (see its scripts).
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const SKY = 0xbce4f3; // horizon and haze share one colour, so the far land melts into the sky

export type View = "all" | "top" | "street";

export interface Neighbourhood {
  setPlaying(playing: boolean): void;
  view(view: View): void;
  /** Move close to the marker of one problem type. */
  focus(category: string): void;
  dispose(): void;
}

export interface Options {
  /** Address of the gzipped model. */
  url: string;
  /** The box the picture fills. Elements inside it with data-pin="<category>" are placed over their spot. */
  box: HTMLElement;
  playing: boolean;
  signal: AbortSignal;
}

/** The file is gzipped so it stays small on any host. If the server already unpacked it, it is used as it is. */
async function download(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`model: HTTP ${res.status}`);
  const bytes = await res.arrayBuffer();
  const head = new Uint8Array(bytes, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

/** Sun, sky and drifting clouds in one shader: nothing to download. */
function makeSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        sun: { value: new THREE.Vector3(-0.839, 0.052, -0.545).normalize() }, // low, ahead of the opening view
        time: { value: 0 },
        horizon: { value: new THREE.Color(SKY) },
        middle: { value: new THREE.Color(0x93ceef) },
        top: { value: new THREE.Color(0x4d9ad8) },
      },
      vertexShader: `
        varying vec3 direction;
        void main() {
          direction = position;
          gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww;
        }`,
      fragmentShader: `
        uniform vec3 sun, horizon, middle, top;
        uniform float time;
        varying vec3 direction;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(direction);
          float height = max(d.y, 0.0);
          vec3 colour = mix(horizon, middle, smoothstep(0.0, 0.14, height));
          colour = mix(colour, top, smoothstep(0.1, 0.8, height));
          vec2 p = d.xz / (height + 0.14) * 1.5 + vec2(time * 0.008, 0.0);
          float n = noise(p) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.15;
          colour = mix(colour, vec3(0.95, 0.97, 1.0), smoothstep(0.52, 0.78, n) * smoothstep(0.012, 0.07, d.y) * 0.9);
          float towards = max(dot(d, sun), 0.0);
          float above = smoothstep(0.0, 0.025, d.y);
          colour += vec3(1.0, 0.6, 0.2) * (pow(towards, 80.0) * 0.3 + pow(towards, 900.0) * 0.45) * above;
          colour = mix(colour, vec3(1.0, 0.75, 0.22), smoothstep(0.99968, 0.99980, towards) * above);
          gl_FragColor = vec4(colour, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

export async function createNeighbourhood({ url, box, playing, signal }: Options): Promise<Neighbourhood> {
  const loader = new GLTFLoader();
  // Load textures through <img>, which the content security policy allows for blob: addresses (fetch is not allowed them).
  loader.register((parser) => {
    (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: "jk_image_textures" };
  });
  const gltf = await loader.parseAsync(await download(url, signal), "");
  signal.throwIfAborted();

  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true"); // the box around it carries the description
  renderer.domElement.style.display = "block";
  box.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  const fog = new THREE.Fog(SKY, 150, 400);
  scene.fog = fog;
  const sky = makeSky();
  scene.add(sky);

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 900);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 200;
  controls.maxPolarAngle = Math.PI / 2 - 0.012;

  scene.add(new THREE.HemisphereLight(0xe4f6ff, 0x778b4b, 2.0));
  const sun = new THREE.DirectionalLight(0xffedcc, 3.0);
  sun.position.set(-38, 68, 42);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd4f1ff, 0.8);
  fill.position.set(40, 28, -45);
  scene.add(fill);

  const spots = new Map<string, THREE.Object3D>();
  gltf.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    if (o.name.startsWith("HOTSPOT_")) spots.set(String(o.userData.category ?? o.name.slice(8)), o);
  });
  // the countryside lies outside the shadow map, so it casts none (much cheaper)
  gltf.scene.getObjectByName("OUTER__countryside")?.traverse((o) => { o.castShadow = false; });
  scene.add(gltf.scene);

  const mixer = new THREE.AnimationMixer(gltf.scene);
  if (gltf.animations[0]) mixer.clipAction(gltf.animations[0]).play();
  mixer.update(0);

  const look = (position: [number, number, number], target: [number, number, number]) => {
    camera.position.set(...position);
    controls.target.set(...target);
    controls.update();
  };
  const view = (v: View) => {
    const upright = camera.aspect < 0.8;
    if (v === "top") look([0, upright ? 190 : 120, 0.01], [0, 0, 0]);
    else if (v === "street") look([-48, 5, 0], [0, 2, 0]);
    // an upright phone is narrow, so the camera stands further back and looks more down
    else if (upright) look([85, 105, 85], [0, 0, 0]);
    else look([72, 34, 72], [0, 4, 0]);
  };

  let width = 0, height = 0;
  const resize = () => {
    width = box.clientWidth;
    height = box.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  view("all");
  const resizer = new ResizeObserver(resize);
  resizer.observe(box);

  const point = new THREE.Vector3();
  const placePins = () => {
    const shown: { pin: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
    for (const pin of box.querySelectorAll<HTMLElement>("[data-pin]")) {
      const spot = spots.get(pin.dataset.pin ?? "");
      if (!spot) continue;
      spot.getWorldPosition(point).project(camera);
      const seen = point.z < 1 && Math.abs(point.x) < 0.98 && Math.abs(point.y) < 0.98;
      pin.style.visibility = seen ? "visible" : "hidden";
      if (!seen) continue;
      const w = pin.offsetWidth, h = pin.offsetHeight;
      const x = Math.min(Math.max(((point.x + 1) / 2) * width - w / 2, 4), width - w - 4); // never cut off at the side
      shown.push({ pin, w, h, x, y: ((1 - point.y) / 2) * height - h });
    }
    // markers close together are stacked so none hides another: the lowest keeps its place, the others move up
    shown.sort((a, b) => b.y - a.y);
    shown.forEach((s, i) => {
      const below = shown.slice(0, i);
      let other: (typeof shown)[number] | undefined;
      while ((other = below.find((o) => s.x < o.x + o.w + 2 && o.x < s.x + s.w + 2 && s.y < o.y + o.h + 2 && o.y < s.y + s.h + 2))) {
        s.y = other.y - s.h - 2;
      }
      s.pin.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`;
    });
  };

  const clock = new THREE.Clock();
  const frame = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    if (playing) {
      mixer.update(delta);
      sky.material.uniforms.time.value += delta;
    }
    controls.update();
    // the neighbourhood stays clear at any zoom; the land beyond it fades into the sky
    const reach = camera.position.distanceTo(controls.target);
    fog.near = reach + 55;
    fog.far = reach + 270;
    placePins();
    renderer.render(scene, camera);
  };
  // nothing is drawn while the picture is scrolled away (the browser already stops it in a hidden tab)
  const watcher = new IntersectionObserver(([entry]) => {
    clock.getDelta();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  });
  watcher.observe(box);

  return {
    setPlaying(value) { playing = value; },
    view,
    focus(category) {
      const spot = spots.get(category);
      if (!spot) return;
      const p = spot.getWorldPosition(new THREE.Vector3());
      look([p.x + 18, p.y + 14, p.z + 18], [p.x, 1, p.z]);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      resizer.disconnect();
      controls.dispose();
      mixer.stopAllAction();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
