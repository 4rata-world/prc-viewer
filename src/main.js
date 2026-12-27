import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// models フォルダの .glb が、そのまま作品一覧になる（ファイル名 = 作品名）
const files = import.meta.glob("../models/*.glb", { query: "?url", import: "default", eager: true });
const works = Object.entries(files)
  .map(([path, url]) => ({ name: path.split("/").pop().replace(/\.glb$/, ""), url }))
  .sort((a, b) => a.name.localeCompare(b.name, "ja", { numeric: true }));

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const select = $("models");
const status = $("status");

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.8;
stage.append(renderer.domElement);

const scene = new THREE.Scene();
scene.environmentIntensity = 0.6;
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(3, 5, 2);
scene.add(sun);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// 電池を節約するため、変化があったときだけ描画する
const render = () => renderer.render(scene, camera);
controls.addEventListener("change", render);
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = stage;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  render();
}).observe(stage);

let current;
let index = 0;
let requestId = 0;

function dispose(object) {
  object.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat().filter(Boolean)) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}

function frame(object) {
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const fit = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
  const distance = (sphere.radius / Math.sin(fit)) * 1.05;
  camera.near = distance / 100;
  camera.far = distance * 100;
  camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(1, 0.8, 1).normalize(), distance);
  camera.updateProjectionMatrix();
  controls.target.copy(sphere.center);
  controls.update();
}

async function show(i) {
  index = (i + works.length) % works.length;
  select.value = String(index);
  const id = ++requestId;
  status.textContent = "読み込み中…";
  try {
    const gltf = await loader.loadAsync(works[index].url);
    if (id !== requestId) return dispose(gltf.scene);
    if (current) {
      scene.remove(current);
      dispose(current);
    }
    current = gltf.scene;
    current.traverse((o) => {
      if (!o.material) return;
      o.material.side = THREE.DoubleSide;
      o.material.metalness = 0;
      o.material.roughness = 0.6;
      // 真っ白な材質は陰影が分かるように少し落とす
      if (o.material.color.getHex() === 0xffffff && !o.material.map) o.material.color.set(0xc9b899);
    });
    scene.add(current);
    frame(current);
    render();
    status.textContent = "";
  } catch (e) {
    console.error(e);
    if (id === requestId) status.textContent = "読み込めませんでした";
  }
}

select.replaceChildren(...works.map((w, i) => new Option(`${i + 1}. ${w.name}`, i)));
$("prev").addEventListener("click", () => show(index - 1));
$("next").addEventListener("click", () => show(index + 1));
select.addEventListener("change", () => show(Number(select.value)));
if (works.length) show(0);
else status.textContent = "作品がありません";
