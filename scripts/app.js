import { graphics } from "../graphics/index.js?v=12";
import { setupHomepage } from "./homepage.js?v=12";
import { loadArtwork, renderGraphic } from "./render.js?v=12";
import { buildSections, collectData, defaultLogos } from "./fields.js?v=12";
import { bindSeries, autocompleteTeam, updateGames, configureSeriesTargets } from "./series.js?v=12";
import { bindEditor, buildHotspots, closeEditor } from "./editor.js?v=12";
import { exportPng, exportSvg, exportZip } from "./exports.js?v=12";

const $ = id => document.getElementById(id);
let selected = [];
let active;
let previewTimer;
let previewRequest = 0;
let exporting = false;

function setStatus(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}

async function refreshPreview() {
  if (exporting || $("workspace").hidden) return;
  clearTimeout(previewTimer);
  const request = ++previewRequest;
  try {
    setStatus("Rendering preview…");
    const data = await collectData([active]);
    if (request !== previewRequest) return;
    const canvas = await renderGraphic(data, active);
    if (request !== previewRequest) return;
    const visible = $("previewCanvas");
    visible.width = canvas.width;
    visible.height = canvas.height;
    visible.getContext("2d").drawImage(canvas, 0, 0);
    $("logoWarning").textContent = data.warnings.join(" ");
    setStatus(`${canvas.width} × ${canvas.height}`);
  } catch (error) {
    if (request !== previewRequest) return;
    $("previewCanvas").width = active.width;
    $("logoWarning").textContent = "";
    setStatus(error.message, true);
  }
}

function schedulePreview(delay = 300) {
  ++previewRequest;
  clearTimeout(previewTimer);
  if (!exporting && !$("workspace").hidden) previewTimer = setTimeout(refreshPreview, delay);
}

function selectPreview(id, revealSettings = true) {
  if (exporting) return;
  active = selected.find(graphic => graphic.id === id);
  closeEditor();
  for (const button of $("tabs").children) {
    const current = button.dataset.preview === id;
    button.classList.toggle("active", current);
    button.setAttribute("aria-pressed", String(current));
  }
  const stage = $("previewStage");
  stage.style.aspectRatio = `${active.width} / ${active.height}`;
  stage.classList.toggle("wide", active.width > active.height);
  $("previewCanvas").width = active.width;
  $("previewCanvas").height = active.height;
  $("logoWarning").textContent = "";
  const section = $("section-" + id);
  section.open = true;
  if (revealSettings && !$("sidebarFields").hidden) {
    $("sidebarFields").scrollTop = section.offsetTop;
  }
  buildHotspots(active, schedulePreview, message => setStatus(message, true));
  schedulePreview(0);
}

function startWorkspace(selection) {
  selected = selection;
  $("home").hidden = true;
  $("workspace").hidden = false;
  $("tabs").replaceChildren();
  for (const graphic of selected) {
    const button = document.createElement("button");
    button.dataset.preview = graphic.id;
    button.textContent = graphic.title;
    button.onclick = () => selectPreview(graphic.id);
    $("tabs").append(button);
  }
  buildSections(selected, schedulePreview, autocompleteTeam);
  updateGames();
  configureSeriesTargets(selected);
  $("exportAllBtn").hidden = selected.length < 2;
  $("exportAllBtn").textContent = `Export all ${selected.length} as ZIP`;
  $("sidebarFields").scrollTop = 0;
  selectPreview(selected.includes(active) ? active.id : selected[0].id, false);
  $("tabs").querySelector(".active").focus();
}

async function download(format) {
  if (exporting) return;
  exporting = true;
  ++previewRequest;
  clearTimeout(previewTimer);
  closeEditor();
  const controls = [$("sidebar"), $("tabs"), $("previewHotspots"), $("changeGraphics"),
    $("exportPng"), $("exportSvg"), $("exportAllBtn"), $("previewBtn")];
  controls.forEach(control => { control.inert = true; });
  try {
    setStatus("Preparing export…");
    const data = await collectData(format === "ZIP" ? selected : [active]);
    $("logoWarning").textContent = data.warnings.join(" ");
    if (format === "ZIP") await exportZip(data, selected, setStatus);
    else if (format === "SVG") exportSvg(data, active);
    else await exportPng(data, active);
    setStatus(format + " exported.");
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    controls.forEach(control => { control.inert = false; });
    exporting = false;
  }
}

function bindWorkspace() {
  bindEditor(schedulePreview);
  $("toggleSidebar").onclick = () => {
    const collapsed = !$("sidebarFields").hidden;
    $("sidebarFields").hidden = collapsed;
    $("workspace").classList.toggle("collapsed", collapsed);
    $("toggleSidebar").setAttribute("aria-expanded", String(!collapsed));
    $("sidebarLabel").textContent = collapsed ? "Show sidebar" : "Hide sidebar";
    $("toggleSidebar").title = $("sidebarLabel").textContent;
  };
  $("changeGraphics").onclick = () => {
    ++previewRequest;
    clearTimeout(previewTimer);
    closeEditor();
    $("workspace").hidden = true;
    $("home").hidden = false;
    $("continue").focus();
  };
  $("previewBtn").onclick = refreshPreview;
  $("exportPng").onclick = () => download("PNG");
  $("exportSvg").onclick = () => download("SVG");
  $("exportAllBtn").onclick = () => download("ZIP");
}

async function init() {
  $("homeStatus").textContent = "Loading artwork…";
  try {
    // Load the lists while the homepage artwork is still loading.
    bindSeries({ schedulePreview, selectPreview, closeEditor });
    defaultLogos.push(...await loadArtwork(graphics));
    bindWorkspace();
    setupHomepage(startWorkspace);
    $("homeStatus").textContent = "";
  } catch (error) {
    $("homeStatus").textContent = error.message;
  }
}

init();
