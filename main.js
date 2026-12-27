import { createNanoPRCViewer } from "nanoprc";
import wasmUrl from "nanoprc/mobile_viewer.wasm?url";
import dataUrl from "nanoprc/mobile_viewer.data?url";

const $ = (id) => document.getElementById(id);
const canvas = $("canvas");
const fileInput = $("file");
const drop = $("drop");
const setStatus = (text) => { $("status").textContent = text; };
const assets = { "mobile_viewer.wasm": wasmUrl, "mobile_viewer.data": dataUrl };

let viewer;
let currentName = "";

// nanoprc は読み込み失敗を例外で返さずログに出すだけなので、ログから検知する。
// Emscripten は初期化時の console.log を保持するため、初期化中だけ差し替える。
const originalLog = console.log;
const watchLog = (...args) => {
  if (/Scene::load: prc_api_(new_context|open_contents) failed/.test(String(args[0]))) {
    setStatus(`読み込めませんでした: ${currentName}（有効な PRC データがありません）`);
  }
  originalLog.apply(console, args);
};

let models = [];
let index = 0;
let requestId = 0;
const nav = $("nav");
const select = $("models");

// 読み込み済みの一時ファイルを消してメモリの増加を防ぐ
function clearTemp() {
  const fs = viewer.module.FS;
  for (const f of fs.readdir("/tmp")) {
    if (f.startsWith("nanoprc_")) fs.unlink(`/tmp/${f}`);
  }
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function showModel(i) {
  index = (i + models.length) % models.length;
  select.value = String(index);
  currentName = models[index].label;
  setStatus(`${index + 1} / ${models.length}`);
  await nextFrame();
  try {
    clearTemp();
    viewer.loadBuffer(models[index].decode(), `model${index + 1}.prc`);
  } catch (e) {
    console.error(e);
    setStatus(`${currentName} を読み込めませんでした`);
  }
}

$("prev").addEventListener("click", () => showModel(index - 1));
$("next").addEventListener("click", () => showModel(index + 1));
select.addEventListener("change", () => showModel(Number(select.value)));

async function open(file) {
  if (!viewer || !file) return;
  if (!/\.(pdf|prc)$/i.test(file.name)) {
    setStatus(`対応していない形式です: ${file.name}（.pdf / .prc のみ）`);
    return;
  }
  setStatus(`読み込み中: ${file.name}`);
  const id = ++requestId;
  models = [];
  nav.hidden = true;
  // 解析は同期処理なので、先に表示を更新させる
  await nextFrame();
  if (/\.pdf$/i.test(file.name)) {
    let found = [];
    try {
      const { findModels } = await import("./models.js");
      found = await findModels(await file.arrayBuffer());
    } catch (e) {
      // 暗号化などで解析できない場合は、そのままビューアに渡す
      console.warn(e);
    }
    if (id !== requestId) return;
    if (found.length > 1) {
      models = found;
      select.replaceChildren(...found.map((m, i) => new Option(m.label, i)));
      nav.hidden = false;
      return showModel(0);
    }
  }
  try {
    currentName = file.name;
    await viewer.loadFile(file);
    setStatus(file.name);
  } catch (e) {
    console.error(e);
    setStatus(`読み込みに失敗しました: ${file.name}（再読み込みしてください）`);
  }
}

fileInput.addEventListener("change", () => {
  open(fileInput.files[0]);
  fileInput.value = "";
});

// SDL 側のドロップ処理と二重にならないよう、キャプチャ段階で受ける
for (const type of ["dragenter", "dragover", "dragleave", "drop"]) {
  window.addEventListener(type, (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (type === "drop") open(e.dataTransfer.files[0]);
    drop.hidden = type === "drop" || (type === "dragleave" && e.relatedTarget !== null);
  }, true);
}

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

try {
  console.log = watchLog;
  viewer = await createNanoPRCViewer({
    canvas,
    locateFile: (path) => assets[path] ?? path,
  });
  fileInput.disabled = false;
  setStatus("サンプルを表示中。PDF / PRC を開くか、ドロップしてください");
} catch (e) {
  console.error(e);
  setStatus("初期化に失敗しました。WebGL2 対応ブラウザか確認してください");
} finally {
  console.log = originalLog;
}
