import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import "./style.css";
import { insideFlat, loadAll, type Heightmap, type OsmData } from "./data";
import { buildTerrain, paintGround, type GroundWindow } from "./terrain";
import { buildRoads, buildWalls } from "./roads";
import { buildBuildings } from "./buildings";
import { buildStreetNames, PlaceLabels } from "./labels";
import { buildSeuVella, buildSuda, seuToWorld, setSeuNight } from "./seuVella";
import { buildTrees } from "./trees";
import { Tour, type Shot } from "./tour";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $("loading-status");
let lastStep = performance.now();
const step = async (msg: string) => {
  const now = performance.now();
  console.info(`[lleida] ${((now - lastStep) / 1000).toFixed(2)}s → ${msg}`);
  lastStep = now;
  status.textContent = msg;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};

// ---------- Renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$("stage").appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
scene.fog = new THREE.Fog(0xd9e4ea, 4000, 20000);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 80000);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 12;
controls.maxDistance = 16000;
controls.zoomToCursor = true;
controls.screenSpacePanning = false;

// Sky dome with a vertical gradient (no fog).
const skyUniforms = { top: { value: new THREE.Color(0x6fa3d6) }, bottom: { value: new THREE.Color(0xdce8ee) } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(60000, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `varying vec3 vW;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vW;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
      float t = smoothstep(-0.05, 0.45, vW.y); gl_FragColor = vec4(mix(bottom, top, t), 1.0);
      #include <colorspace_fragment>
      }`,
  }),
);
sky.renderOrder = -1;
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xe3edf5, 0x8d7b5a, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3df, 2.8);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 9000;
scene.add(sun, sun.target);
const sunDir = new THREE.Vector3();

// ---------- Load and build ----------
let hm: Heightmap;
let osm: OsmData;
let labels: PlaceLabels;
let streetNames: THREE.Group;
let trees: THREE.Group;
let buildingUniforms: { uNight: { value: number } };
let roadMat: THREE.MeshStandardMaterial;
let tour: Tour;

async function init() {
  const base = import.meta.env.BASE_URL + "lleida-real/";
  const data = await loadAll(base, (m) => (status.textContent = m));
  hm = data.terrain;
  osm = data.osm;

  await step("Pintant els usos del sòl, l'horta i el Segre…");
  const globalWin: GroundWindow = { x0: hm.x0, n1: hm.n1, w: hm.width, h: hm.depth, px: 4096 };
  const detailWin: GroundWindow = { x0: hm.x0 + 4 * 1280, n1: hm.n1 - 3 * 1280, w: 5 * 1280, h: 5 * 1280, px: 4096 };
  const mkMat = (win: GroundWindow) => {
    const { color, rough } = paintGround(win, osm, data.buildings);
    const map = new THREE.CanvasTexture(color);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const roughnessMap = new THREE.CanvasTexture(rough);
    return new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 1, metalness: 0 });
  };
  const globalMat = mkMat(globalWin);
  await step("Pintant el detall del centre…");
  const detailMat = mkMat(detailWin);

  await step("Aixecant el relleu (LiDAR 5 m de l'IGN)…");
  scene.add(buildTerrain(hm, globalMat, detailMat, globalWin, detailWin));

  await step("Traçant carrers, ponts, vies i canals…");
  const roads = buildRoads(osm, hm);
  roadMat = roads.roadMat;
  scene.add(roads.group);
  scene.add(buildWalls(osm, hm));

  await step("Construint la Seu Vella i la Suda…");
  const seu = buildSeuVella(hm);
  scene.add(seu.group);
  const suda = buildSuda(osm, hm);
  if (suda) scene.add(suda.group);
  // Catastro parts replaced by the hand-made monuments.
  const exclude: number[][] = [];
  if (osm.seu.outline) exclude.push(...osm.seu.outline);
  if (suda) exclude.push(suda.ring);

  await step(`Aixecant ${data.buildings.count.toLocaleString("ca")} edificis del Cadastre…`);
  const b = buildBuildings(data.buildings, hm, exclude);
  buildingUniforms = b.uniforms;
  scene.add(b.group);

  await step("Plantant arbres als parcs i a l'horta…");
  trees = buildTrees(osm, hm, seuToWorld(50, 30));
  scene.add(trees);

  await step("Retolant carrers i barris…");
  streetNames = buildStreetNames(roads.named, osm);
  scene.add(streetNames);
  labels = new PlaceLabels($("labels"));
  labels.addAll(
    osm.labels.filter((l) => l.k !== "industrial" || /^(Polígon|CIM|Parc)/i.test(l.t)).filter((l) => !(l.r === 6 && Math.hypot(l.x - 300, l.n) > 5000)),
    hm,
  );
  labels.addRoadRefs({ ...osm, names: osm.names.map((s) => (/^[A-Z]{1,3}[A-Z0-9]*-[0-9A-Za-z]+$/.test(s) && !/^E-/.test(s) ? s : "")) }, hm);
  const seuTop = seuToWorld(0, 0);
  labels.add("La Seu Vella", "monument", 1, new THREE.Vector3(seuTop.x, seu.base + 72, -seuTop.n), 12000);

  $("stats").textContent = `${data.buildings.count.toLocaleString("ca")} edificis · ${osm.roads.length.toLocaleString("ca")} vies · ${osm.names.length.toLocaleString("ca")} noms`;

  tour = new Tour(camera, controls, $("caption"), buildShots());
  setLight("day");
  goTo(tour.shots[1], false);
  await step("Fet");
  $("loading").classList.add("done");
  buildPlaceMenu();
}

// ---------- Places and the guided tour ----------
function findLabel(re: RegExp): { x: number; n: number } | null {
  const l = osm.labels.find((q) => re.test(q.t));
  return l ? { x: l.x, n: l.n } : null;
}
function roadRefCentre(ref: string, near: { x: number; n: number }): { x: number; n: number } {
  let best = near, bd = Infinity;
  for (const r of osm.roads) {
    if (r.r < 0 || osm.names[r.r] !== ref) continue;
    for (let k = 0; k < r.p.length; k += 2) {
      const d = Math.hypot(r.p[k] - near.x, r.p[k + 1] - near.n);
      if (d < bd) { bd = d; best = { x: r.p[k], n: r.p[k + 1] }; }
    }
  }
  return best;
}

function buildShots(): Shot[] {
  const at = (re: RegExp, fx: number, fn: number) => findLabel(re) ?? { x: fx, n: fn };
  const seu = seuToWorld(55, 35);
  const s = (title: string, sub: string, p: { x: number; n: number }, d: number, elev: number, az: number, spin = 14): Shot => ({
    title, sub, x: p.x, n: p.n, y: hm.at(p.x, p.n), d, elev, az, spin,
  });
  const a2 = roadRefCentre("A-2", { x: 300, n: 0 });
  const a2az = (Math.atan2(a2.x - 300, a2.n) * 180) / Math.PI; // look outwards from the centre
  return [
    s("Lleida", "La ciutat sencera: relleu real, 47.000 edificis del Cadastre i tots els carrers", { x: 700, n: -150 }, 10500, 52, -8, 6),
    s("La Seu Vella", "Catedral (s. XIII) sobre el turó: claustre, campanar de 60 m i castell de la Suda", seu, 300, 24, -45, 40),
    s("La Seu Vella", "El claustre i els seus finestrals oberts sobre la ciutat", seuToWorld(28, 30), 170, 30, -20, 30),
    s("Centre Històric", "Eix Comercial, carrer Major i la Paeria", at(/^la Paeria$/, 268, -290), 520, 38, -25),
    s("Pont Vell i riu Segre", "La canalització del Segre i els ponts del centre", at(/^Parc Fluvial del Segre$/, 589, -336), 700, 32, 70),
    s("Catedral Nova", "La Seu Nova i el Museu de Lleida", at(/^Catedral Nova$/, -57, -435), 380, 35, -40),
    s("Rambla de Ferran · Estació", "Estació de Lleida-Pirineus i l'Auditori Enric Granados", at(/^Estació de Lleida-Pirineus$/, 819, 335), 750, 36, 20),
    s("Cappont", "Campus de Cappont de la Universitat de Lleida i la Llotja", at(/^Cappont$/, 523, -953), 1100, 40, -10),
    s("Gardeny", "El turó i el castell dels Templers, el Parc Científic", at(/^Castell de Gardeny$/, -733, -927), 700, 30, 40),
    s("Universitat · Camp d'Esports · Joc de la Bola", "Els barris de l'oest de la ciutat", at(/^Camp d'Esports$/, -760, 482), 1500, 42, 160),
    s("Balàfia · Secà de Sant Pere", "Els barris del nord, cap a l'Hospital Arnau de Vilanova", at(/^el Secà de Sant Pere$/, 566, 2065), 1700, 42, 190),
    s("Pardinyes · Parc de la Mitjana", "El parc fluvial del Segre i els barris de l'est", at(/^Pardinyes$/, 1128, 706), 1600, 40, 120),
    s("Polígon el Segre", "Indústria i logística a la riba del Segre", at(/^Polígon el Segre$/, 2795, 660), 1800, 40, 80),
    s("Magraners · polígons de l'est", "Lleidaparc, Neoparc, Mecanova i Quatre Pilans", at(/^els Magraners$/, 3284, -1010), 2200, 40, 40),
    s("Autovia A-2", "L'A-2, la variant i els accessos a Lleida", a2, 2600, 32, a2az),
    s("Lleida", "Ciutat Compartida · HackEPS 2026", { x: 700, n: -150 }, 10500, 52, -8, 6),
  ];
}

function goTo(shot: Shot, animate = true) {
  tour.jump(shot, animate);
}

function buildPlaceMenu() {
  const menu = $("places");
  const shots = tour.shots.slice(0, -1);
  shots.forEach((shot, i) => {
    if (i > 0 && shots[i - 1].title === shot.title) return;
    const btn = document.createElement("button");
    btn.textContent = shot.title;
    btn.addEventListener("click", () => goTo(shot));
    menu.appendChild(btn);
  });
}

// ---------- Light modes ----------
type Mode = "day" | "dusk" | "night";
let night = 0;
function setLight(mode: Mode) {
  if (!buildingUniforms) return; // still loading
  const p = {
    day: { el: 52, az: 150, sun: 0xfff2de, si: 2.7, hs: 0xe3edf5, hg: 0x8d7b5a, hi: 1.0, top: 0x6aa0d4, bot: 0xdce8ee, env: 0.35, night: 0, exp: 1.0 },
    dusk: { el: 9, az: 248, sun: 0xffa45c, si: 2.4, hs: 0xffc9a0, hg: 0x5d4a3a, hi: 0.55, top: 0x5b6fa3, bot: 0xf2b27a, env: 0.2, night: 0.35, exp: 1.05 },
    night: { el: 38, az: 200, sun: 0x9fb4ff, si: 0.25, hs: 0x31406a, hg: 0x1d1a18, hi: 0.32, top: 0x0b1530, bot: 0x26304a, env: 0.06, night: 1, exp: 1.15 },
  }[mode];
  const el = (p.el * Math.PI) / 180, az = (p.az * Math.PI) / 180;
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); // az = compass bearing
  sun.color.setHex(p.sun);
  sun.intensity = p.si;
  hemi.color.setHex(p.hs);
  hemi.groundColor.setHex(p.hg);
  hemi.intensity = p.hi;
  skyUniforms.top.value.setHex(p.top);
  skyUniforms.bottom.value.setHex(p.bot);
  (scene.fog as THREE.Fog).color.setHex(p.bot);
  scene.environmentIntensity = p.env;
  renderer.toneMappingExposure = p.exp;
  night = p.night;
  buildingUniforms.uNight.value = night;
  roadMat.emissive.setRGB(0.55, 0.36, 0.16).multiplyScalar(night * 0.22);
  setSeuNight(night);
  document.querySelectorAll<HTMLButtonElement>("[data-light]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.light === mode)));
}

// ---------- UI wiring ----------
document.querySelectorAll<HTMLButtonElement>("[data-light]").forEach((b) => b.addEventListener("click", () => setLight(b.dataset.light as Mode)));
const toggle = (id: string, fn: (on: boolean) => void) => {
  const b = $<HTMLButtonElement>(id);
  b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    fn(on);
  });
};
toggle("t-names", (on) => { streetNames.visible = on; });
toggle("t-labels", (on) => { labels.enabled = on; });
toggle("t-trees", (on) => { trees.visible = on; });
toggle("t-shadows", (on) => { sun.castShadow = on; });
$("t-tour").addEventListener("click", () => tour && (tour.playing ? tour.stop() : tour.play()));
$("t-panel").addEventListener("click", () => document.body.classList.toggle("panel-hidden"));
renderer.domElement.addEventListener("pointerdown", () => tour?.stop());
renderer.domElement.addEventListener("wheel", () => tour?.stop(), { passive: true });
window.addEventListener("keydown", (e) => {
  if (e.key === " " && tour) { e.preventDefault(); tour.playing ? tour.stop() : tour.play(); }
  if (e.key === "h" || e.key === "H") document.body.classList.toggle("panel-hidden");
  if (e.key === "1") setLight("day");
  if (e.key === "2") setLight("dusk");
  if (e.key === "3") setLight("night");
});
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Frame loop ----------
const clock = new THREE.Clock();
let shadowSize = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (tour) tour.update(dt);
  controls.update();
  const dist = camera.position.distanceTo(controls.target);
  // Keep the camera above the ground.
  if (hm) {
    const g = hm.at(camera.position.x, -camera.position.z) + 3;
    if (camera.position.y < g) camera.position.y = g;
  }
  const fog = scene.fog as THREE.Fog;
  fog.near = dist * 0.8 + 1500;
  fog.far = dist * 3.2 + 14000;
  // Shadow frustum follows the view target.
  const size = THREE.MathUtils.clamp(dist * 0.9, 160, 3000);
  if (Math.abs(size - shadowSize) > shadowSize * 0.15) {
    shadowSize = size;
    const c = sun.shadow.camera;
    c.left = c.bottom = -size;
    c.right = c.top = size;
    c.updateProjectionMatrix();
  }
  sun.target.position.copy(controls.target);
  sun.position.copy(controls.target).addScaledVector(sunDir, 4000);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  if (labels) labels.update(camera, window.innerWidth, window.innerHeight);
  requestAnimationFrame(frame);
}

camera.position.set(600, 3000, 3000);
controls.target.set(300, 60, -80);
requestAnimationFrame(frame);
init().catch((err) => {
  console.error(err);
  status.textContent = "No s'han pogut carregar les dades: " + (err as Error).message;
});

// Exposed for debugging in the browser console.
(window as unknown as { __lleida: unknown }).__lleida = { scene, camera, controls, renderer, insideFlat, get tour() { return tour; } };
