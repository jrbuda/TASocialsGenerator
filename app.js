/**
 * The Archives | Graphic Generator
 * Social artboards (1024 × 1024) and thumbnail (1920 × 1080).
 * Use with the accompanying index.html, styles.css and both SVG templates.
 */
import { Canvg } from "https://cdn.jsdelivr.net/npm/canvg@4.0.3/+esm";

import { logoUrl, getMatches, loadSeries, seriesKey, seriesOptions } from "./api.js?v=6";

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const FONT_FAMILY = '"Bebas Neue"';
const TEMPLATE_URL = "./template.svg";
const THUMBNAIL_URL = "./thumbnail.svg";
const LOGO_PROXY = "./logo-proxy/";
const SIZE = 1024;

const ARTBOARDS = Object.freeze({
  matchup: { x: 0, width: SIZE, height: SIZE, filename: "matchup" },
  spoiler: { x: 1074, width: SIZE, height: SIZE, filename: "spoiler-warning" },
  results: { x: 2148, width: SIZE, height: SIZE, filename: "results" },
  thumbnail: { x: 0, width: 1920, height: 1080, filename: "thumbnail" }
});

// Hotspot rectangles are fixed in artwork pixels for each SVG. Re-measure
// them whenever a template re-export moves its logos or text blocks.
const HOTSPOTS = Object.freeze({
  matchup: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "logo", team: 1, label: "Change Team 1 logo", x: 42, y: 272, w: 341, h: 342 },
    { type: "logo", team: 2, label: "Change Team 2 logo", x: 643, y: 272, w: 341, h: 342 },
    { type: "text", field: "team1Name", label: "Edit Team 1 name", x: 12, y: 614, w: 405, h: 125 },
    { type: "text", field: "team2Name", label: "Edit Team 2 name", x: 609, y: 614, w: 405, h: 125 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 },
    { type: "text", field: "stageText", label: "Edit stage text", x: 85, y: 845, w: 855, h: 135 }
  ],
  spoiler: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 },
    { type: "text", field: "stageText", label: "Edit stage text", x: 85, y: 845, w: 855, h: 135 }
  ],
  results: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "logo", team: "winner", label: "Change winning team logo", x: 341, y: 275, w: 342, h: 340 },
    { type: "text", field: "winnerName", label: "Edit winning team name", x: 286, y: 612, w: 451, h: 135 },
    { type: "score", label: "Edit final scores", x: 260, y: 760, w: 506, h: 230 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 }
  ],
  thumbnail: [
    { type: "text", field: "headline", label: "Edit headline", x: 410, y: 85, w: 1100, h: 130 },
    { type: "text", field: "seriesType", label: "Edit series format", x: 1690, y: 65, w: 210, h: 150 },
    { type: "logo", team: 1, label: "Change Team 1 logo", x: 295, y: 320, w: 390, h: 390 },
    { type: "logo", team: 2, label: "Change Team 2 logo", x: 1235, y: 320, w: 390, h: 390 },
    { type: "text", field: "team1Name", label: "Edit Team 1 name", x: 84, y: 756, w: 810, h: 199 },
    { type: "text", field: "team2Name", label: "Edit Team 2 name", x: 1026, y: 756, w: 810, h: 199 },
    { type: "text", fields: ["division", "stageText"], label: "Edit division and stage", x: 340, y: 986, w: 1240, h: 44 },
    { type: "text", fields: ["splitYear", "splitText"], label: "Edit year and split", x: 340, y: 1030, w: 1240, h: 50 }
  ]
});

const $ = id => document.getElementById(id);
const filePromises = new WeakMap();
const urlPromises = new Map();
const droppedFiles = new Map();
const defaultLogoOrder = [0, 1];

let templateSource = "";
let thumbnailSource = "";
let defaultLogos = [];
let activeArtboard = "matchup";
let editingFields = [];
let lastTrigger = null;
let previewTimer = 0;
let previewRequest = 0;
let exportBusy = false;
let ready = false;

function setStatus(message, isError = false) {
  const element = $("status");
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function requireElement(id) {
  const element = $(id);
  if (!element) throw new Error(`Missing HTML element #${id}. Keep the existing index.html.`);
  return element;
}

function readFile(file) {
  if (filePromises.has(file)) return filePromises.get(file);
  const result = new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Unable to read ${file.name || "the logo"}.`));
    reader.readAsDataURL(file);
  });
  filePromises.set(file, result);
  return result;
}

function isImageFile(file) {
  return Boolean(file && (file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(file.name)));
}

function makeProxyUrl(url) {
  try {
    const original = new URL(url, location.href);
    if (!["https:", "http:"].includes(original.protocol)) return null;
    // This exact path is expected by the already-deployed allowlisted proxy.
    // The application does not provide a server-side proxy itself.
    return new URL(LOGO_PROXY + original.host + original.pathname + original.search, location.href).href;
  } catch {
    return null;
  }
}

async function fetchLogo(url, displayedUrl) {
  let response;
  try {
    response = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Error(`Cannot fetch logo from ${displayedUrl} (possibly CORS).`);
  }
  if (!response.ok) throw new Error(`Logo request returned HTTP ${response.status}: ${displayedUrl}`);
  const blob = await response.blob();
  if (!blob.type.toLowerCase().startsWith("image/")) {
    throw new Error(`The logo URL returned ${blob.type || "an unknown content type"}, not an image.`);
  }
  return readFile(new File([blob], "downloaded-logo", { type: blob.type }));
}

async function logoFromUrl(url) {
  if (urlPromises.has(url)) return urlPromises.get(url);
  const pending = (async () => {
    const original = new URL(url, location.href);
    if (original.origin === "https://thearchiveslol.com") {
      try {
        return await fetchLogo(makeProxyUrl(url), url);
      } catch (error) {
        const collapsed = url.replace(/(?<!\/)_{2,}/g, "_");
        if (collapsed === url) throw error;
        return fetchLogo(makeProxyUrl(collapsed), url);
      }
    }
    try {
      return await fetchLogo(url, url);
    } catch (directError) {
      const fallbackUrl = makeProxyUrl(url);
      if (!fallbackUrl) throw directError;
      try {
        return await fetchLogo(fallbackUrl, url);
      } catch (proxyError) {
        if (/HTTP 403/.test(proxyError.message)) {
          const host = new URL(url, location.href).host;
          throw new Error(`The logo host ${host} is not allowed by this site's proxy. Upload the image instead.`);
        }
        throw new Error(`${directError.message} Proxy retry failed: ${proxyError.message}`);
      }
    }
  })();
  urlPromises.set(url, pending);
  try {
    return await pending;
  } catch (error) {
    urlPromises.delete(url);
    throw error;
  }
}

async function getTeamLogo(index, warnings) {
  const dropped = droppedFiles.get(index);
  const chosen = requireElement(`team${index}LogoFile`).files?.[0];
  const url = requireElement(`team${index}LogoUrl`).value.trim();
  const file = dropped || chosen;
  if (file) return readFile(file);
  if (url) {
    try {
      return await logoFromUrl(url);
    } catch (error) {
      const original = new URL(url, location.href);
      if (original.origin !== "https://thearchiveslol.com" || !original.pathname.startsWith("/icons/")) throw error;
      warnings.push(`Team ${index} logo unavailable. Using a placeholder; upload a replacement.`);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 300;
      const context = canvas.getContext("2d");
      context.fillStyle = "#303030";
      context.beginPath();
      context.arc(150, 150, 130, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "#ddd";
      context.font = "bold 100px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("?", 150, 150);
      return canvas.toDataURL("image/png");
    }
  }
  return defaultLogos[defaultLogoOrder[index - 1]];
}

async function collectData() {
  const score1Raw = requireElement("team1Score").value.trim();
  const score2Raw = requireElement("team2Score").value.trim();
  const score1 = Number(score1Raw);
  const score2 = Number(score2Raw);
  if (!score1Raw || !score2Raw || ![score1, score2].every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error("Both scores must be non-negative whole numbers.");
  }
  const warnings = [];
  const [logo1, logo2] = await Promise.all([getTeamLogo(1, warnings), getTeamLogo(2, warnings)]);
  return {
    warnings,
    division: requireElement("division").value.trim() || "DIVISION",
    stageText: requireElement("stageText").value.trim() || "Swiss Stage",
    splitText: requireElement("splitText").value.trim() || "FALL SPLIT",
    splitYear: requireElement("splitYear").value.trim(),
    gameNumber: Math.max(0, $("gameSelect").selectedIndex),
    headline: requireElement("headline").value.trim() || "HIGHLIGHTS",
    seriesType: requireElement("seriesType").value.trim() || "BEST OF 5",
    team1: { name: requireElement("team1Name").value.trim() || "TEAM 1", score: score1, logo: logo1 },
    team2: { name: requireElement("team2Name").value.trim() || "TEAM 2", score: score2, logo: logo2 }
  };
}

function parseSvg(source = templateSource) {
  const documentSvg = new DOMParser().parseFromString(source, "image/svg+xml");
  if (documentSvg.querySelector("parsererror")) throw new Error("template.svg is not valid SVG.");
  return documentSvg;
}

function getSvgGroup(svg, id) {
  const group = svg.getElementById(id);
  if (!group) throw new Error(`Could not find SVG layer ${id}. Check template.svg.`);
  return group;
}

function getSvgText(svg, id) {
  const text = getSvgGroup(svg, id).querySelector("text");
  if (!text) throw new Error(`SVG layer ${id} has no text element.`);
  return text;
}

function embeddedLogo(svg, groupId) {
  const use = getSvgGroup(svg, groupId).querySelector("use");
  const href = use?.getAttributeNS(XLINK_NS, "href") || use?.getAttribute("href");
  const image = href && svg.getElementById(href.slice(1));
  const data = image?.getAttributeNS(XLINK_NS, "href") || image?.getAttribute("href");
  if (!data) throw new Error(`Missing default logo for ${groupId}.`);
  return data;
}

// Coordinates are transformed through ALL Affinity parent groups. Never use
// the original text x coordinate as though it were an artboard coordinate.
function transformToRoot(element) {
  const parts = [];
  for (let node = element; node?.nodeType === Node.ELEMENT_NODE; node = node.parentElement) {
    const transform = node.getAttribute("transform");
    if (transform) parts.unshift(new DOMMatrix(transform));
  }
  return parts.reduce((matrix, part) => matrix.multiply(part), new DOMMatrix());
}

function globalLogoCentre(svg, groupId) {
  const group = getSvgGroup(svg, groupId);
  const slot = group.querySelector("use, image");
  if (!slot) throw new Error(`No logo image found in ${groupId}.`);
  const x = parseFloat(slot.getAttribute("x") || "0");
  const y = parseFloat(slot.getAttribute("y") || "0");
  const width = parseFloat(slot.getAttribute("width") || "512");
  const height = parseFloat(slot.getAttribute("height") || "512");
  return transformToRoot(group).transformPoint({ x: x + width / 2, y: y + height / 2 }).x;
}

function putLogo(svg, groupId, imageData) {
  if (!imageData) return;
  const group = getSvgGroup(svg, groupId);
  const old = group.querySelector("use, image");
  if (!old) throw new Error(`No logo image found in ${groupId}.`);
  const image = svg.createElementNS(SVG_NS, "image");
  for (const name of ["x", "y", "width", "height"]) {
    const fallback = name === "width" || name === "height" ? "512px" : "0";
    image.setAttribute(name, old.getAttribute(name) || fallback);
  }
  image.setAttribute("preserveAspectRatio", "xMidYMid meet");
  image.setAttribute("href", imageData);
  image.setAttributeNS(XLINK_NS, "xlink:href", imageData);
  old.replaceWith(image);
}

// Font measurements must use the same Bebas Neue face that canvg renders.
function textWidth(text, fontSize, family = FONT_FAMILY, weight = "400") {
  const canvas = textWidth.canvas || (textWidth.canvas = document.createElement("canvas"));
  const ctx = canvas.getContext("2d");
  ctx.font = `${weight} ${fontSize}px ${family}`;
  return ctx.measureText(text).width;
}

function splitTeamName(value) {
  const text = String(value).trim().replace(/\s+/g, " ");
  const characters = Array.from(text);
  if (characters.length <= 18) return [text];
  const words = text.split(" ");
  if (words.length === 1) {
    const midpoint = Math.ceil(characters.length / 2);
    return [characters.slice(0, midpoint).join(""), characters.slice(midpoint).join("")];
  }
  let bestLines = [text];
  let bestPenalty = Infinity;
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ");
    const right = words.slice(i).join(" ");
    const leftLength = Array.from(left).length;
    const rightLength = Array.from(right).length;
    const penalty = Math.abs(leftLength - rightLength) + 2 * (
      Math.max(0, leftLength - 18) + Math.max(0, rightLength - 18)
    );
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestLines = [left, right];
    }
  }
  return bestLines;
}

/**
 * Centre text in GLOBAL artboard coordinates, despite Affinity group transforms.
 * Build explicitly positioned SVG tspans so each line is centred independently.
 */
function centreText(text, newValue, globalX, maxWidth, wrapTeamName = false) {
  const lines = wrapTeamName ? splitTeamName(newValue) : [String(newValue)];
  const matrix = transformToRoot(text.parentElement);
  const scale = Math.hypot(matrix.a, matrix.b) || 1;
  const allowedLocalWidth = maxWidth / scale;
  const defaultFontSize = parseFloat(text.style.fontSize) || 54.167;
  const longest = Math.max(1, ...lines.map(line => textWidth(line, defaultFontSize)));
  const fontSize = longest > allowedLocalWidth
    ? Math.max(10, defaultFontSize * allowedLocalWidth / longest)
    : defaultFontSize;
  const centreLocalX = matrix.inverse().transformPoint({ x: globalX, y: 0 }).x;
  const baselineY = parseFloat(text.getAttribute("y") || "0");

  text.style.fontFamily = `${FONT_FAMILY}, sans-serif`;
  text.style.fontSize = `${fontSize}px`;
  text.setAttribute("text-anchor", "start");
  text.style.textAnchor = "start";
  text.setAttribute("x", "0");
  text.textContent = "";

  lines.forEach((line, index) => {
    const tspan = text.ownerDocument.createElementNS(SVG_NS, "tspan");
    tspan.setAttribute("x", `${centreLocalX - textWidth(line, fontSize) / 2}px`);
    // For two-line names, keep the top baseline at the original line and add
    // a second line beneath it, without overlapping the logo above.
    const y = baselineY + (lines.length > 1 ? index * fontSize * 0.9 : 0);
    tspan.setAttribute("y", `${y}px`);
    tspan.textContent = line;
    text.appendChild(tspan);
  });
}

function normaliseFont(svg) {
  for (const text of svg.querySelectorAll("text")) {
    text.style.fontFamily = `${FONT_FAMILY}, sans-serif`;
  }
}

function setTeamName(svg, nameGroup, logoGroup, name) {
  centreText(getSvgText(svg, nameGroup), name.toUpperCase(), globalLogoCentre(svg, logoGroup), 405, true);
}

function setDivision(svg, artboard, division) {
  const id = { matchup: "DIVISION5", spoiler: "DIVISION3", results: "DIVISION1" }[artboard];
  centreText(getSvgText(svg, id), division.toUpperCase(), ARTBOARDS[artboard].x + 822, 280);
}

function setSplit(svg, artboard, split) {
  const id = { matchup: "SPLIT2", spoiler: "SPLIT1", results: "SPLIT" }[artboard];
  centreText(getSvgText(svg, id), split.toUpperCase(), ARTBOARDS[artboard].x + 202, 320);
}

function setStage(svg, artboard, stageLabel) {
  const id = { matchup: "SERIES-INFO1", spoiler: "SERIES-INFO" }[artboard];
  if (!id) return; // The results graphic has no stage label.
  const group = getSvgGroup(svg, id);
  const label = [...group.querySelectorAll("text")].find(text =>
    text.textContent.trim().toLowerCase() === "swiss stage"
  ) || group.querySelector("text");
  if (!label) throw new Error(`No stage label found in SVG layer ${id}.`);
  centreText(label, stageLabel, ARTBOARDS[artboard].x + SIZE / 2, 880);
}

function setMatchup(svg, data) {
  putLogo(svg, "AEON_Forge.png1", data.team1.logo);
  putLogo(svg, "AEON_Aether.png", data.team2.logo);
  setTeamName(svg, "left-team-name1", "AEON_Forge.png1", data.team1.name);
  setTeamName(svg, "right-team-name", "AEON_Aether.png", data.team2.name);
  setDivision(svg, "matchup", data.division);
  setSplit(svg, "matchup", data.splitText);
  setStage(svg, "matchup", data.stageText);
}

function setSpoiler(svg, data) {
  setDivision(svg, "spoiler", data.division);
  setSplit(svg, "spoiler", data.splitText);
  setStage(svg, "spoiler", data.stageText);
}

function setResults(svg, data) {
  if (data.team1.score === data.team2.score) {
    throw new Error("Results require a winner. Change the scores so they aren't tied.");
  }
  const winner = data.team1.score > data.team2.score ? data.team1 : data.team2;
  const loser = winner === data.team1 ? data.team2 : data.team1;
  putLogo(svg, "AEON_Forge.png", winner.logo);
  setTeamName(svg, "left-team-name", "AEON_Forge.png", winner.name);
  setDivision(svg, "results", data.division);
  setSplit(svg, "results", data.splitText);
  const resultText = [...svg.querySelectorAll("text")].find(text =>
    Math.abs(parseFloat(text.style.fontSize) - 300) < 0.001
  );
  if (!resultText) throw new Error("Could not locate the gold results score in template.svg.");
  centreText(resultText, `${winner.score}-${loser.score}`, ARTBOARDS.results.x + SIZE / 2, 500);
}

// Thumbnail text retains its original Arial weight, colour and transformed layer.
// Each line receives its own baseline in the original 1920×1080 coordinates.
function thumbnailLines(svg, id, lines, centreX, baselines, maxWidth, baseSize) {
  const group = getSvgGroup(svg, id);
  const originals = [...group.querySelectorAll("text")];
  const first = originals[0];
  const parent = first.parentElement;
  const matrix = transformToRoot(parent);
  const scale = Math.hypot(matrix.a, matrix.b) || 1;
  const weight = first.style.fontWeight || "700";
  const family = weight === "900" ? '"Arial Black", Arial, sans-serif' : "Arial, sans-serif";
  const nominalSize = baseSize || parseFloat(first.style.fontSize);
  const longest = Math.max(1, ...lines.map(line => textWidth(line, nominalSize, family, weight)));
  const size = Math.min(nominalSize, maxWidth / scale * nominalSize / longest);
  const inverse = matrix.inverse();
  const newTexts = lines.map((line, index) => {
    const node = first.cloneNode(false);
    node.style.fontFamily = family;
    node.style.fontWeight = weight;
    node.style.fontSize = `${size}px`;
    node.style.letterSpacing = "0px";
    node.style.textAnchor = "start";
    node.setAttribute("text-anchor", "start");
    const point = inverse.transformPoint({x: centreX, y: baselines[index]});
    node.setAttribute("x", String(point.x - textWidth(line, size, family, weight) / 2));
    node.setAttribute("y", String(point.y));
    node.textContent = line;
    return node;
  });
  first.before(...newTexts);
  originals.forEach(node => node.remove());
}

function setThumbnail(svg, data) {
  // Remove off-canvas artboard previews from this Affinity export.
  for (const id of ["Artboard1", "Artboard2"]) svg.getElementById(id)?.remove();
  putLogo(svg, "Maroon_Clubhouse.png", data.team1.logo);
  putLogo(svg, "AEON_Javengers.png", data.team2.logo);
  for (const [id, logo, team] of [
    ["blue-team-name", "Maroon_Clubhouse.png", data.team1],
    ["red-team-name", "AEON_Javengers.png", data.team2]
  ]) {
    const lines = splitTeamName(team.name.toUpperCase());
    thumbnailLines(svg, id, lines, globalLogoCentre(svg, logo),
      lines.length === 1 ? [879] : [845, 919], 760, 49);
  }
  thumbnailLines(svg, "headline", [data.headline.toUpperCase()], 960, [193.5], 1100);
  const series = data.seriesType.toUpperCase();
  const seriesLines = /^BEST\s+OF\s+.+$/.test(series)
    ? ["BEST", series.replace(/^BEST\s+/, "")] : splitTeamName(series);
  thumbnailLines(svg, "series-type", seriesLines, 1789,
    seriesLines.length === 1 ? [148] : [126, 169], 164);
  thumbnailLines(svg, "match-date", [
    `${data.division} ${data.stageText}`.toUpperCase(),
    [data.splitYear, data.splitText].filter(Boolean).join(" ").toUpperCase()
  ], 960, [1026.25, 1065.25], 1100);
}

function makeSvg(data, artboard) {
  if (!ARTBOARDS[artboard]) throw new Error(`Unknown artboard: ${artboard}`);
  const svg = parseSvg(artboard === "thumbnail" ? thumbnailSource : templateSource);
  if (artboard !== "thumbnail") normaliseFont(svg);
  if (artboard === "matchup") setMatchup(svg, data);
  if (artboard === "spoiler") setSpoiler(svg, data);
  if (artboard === "results") setResults(svg, data);
  if (artboard === "thumbnail") setThumbnail(svg, data);
  const root = svg.documentElement;
  const {x, width, height} = ARTBOARDS[artboard];
  root.setAttribute("viewBox", `${x} 0 ${width} ${height}`);
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  root.setAttribute("preserveAspectRatio", "xMidYMid meet");
  return new XMLSerializer().serializeToString(svg);
}

function newCanvas(artboard) {
  const canvas = document.createElement("canvas");
  canvas.width = ARTBOARDS[artboard].width;
  canvas.height = ARTBOARDS[artboard].height;
  return canvas;
}

async function renderSvg(svg, canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("Canvas rendering is unavailable in this browser.");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const renderer = Canvg.fromString(ctx, svg);
  try {
    await renderer.render();
  } finally {
    renderer.stop();
  }
}

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed.")), "image/png");
  });
}

async function graphicPng(data, artboard) {
  const canvas = newCanvas(artboard);
  await renderSvg(makeSvg(data, artboard), canvas);
  return canvasBlob(canvas);
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function safeFilename(text) {
  return String(text).replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 45) || "team";
}

function filenamePrefix(data) {
  const context = [data.splitYear, data.splitText, data.division].filter(Boolean).map(safeFilename);
  return [...context, `${safeFilename(data.team1.name)}_vs_${safeFilename(data.team2.name)}`].join("_");
}

function graphicFilename(data, artboard) {
  const game = artboard === "thumbnail" && data.gameNumber ? `_game-${data.gameNumber}` : "";
  const score = artboard === "results" ? `_${data.team1.score}-${data.team2.score}` : "";
  return `${filenamePrefix(data)}${game}${score}_${ARTBOARDS[artboard].filename}.png`;
}

function winnerIndex() {
  const left = Number(requireElement("team1Score").value);
  const right = Number(requireElement("team2Score").value);
  return left >= right ? 1 : 2;
}

function closeEditor(restoreFocus = false) {
  const popover = requireElement("editPopover");
  if (popover.hidden) return;
  popover.hidden = true;
  requireElement("popoverInputs").replaceChildren();
  editingFields = [];
  if (restoreFocus && lastTrigger?.isConnected) lastTrigger.focus();
}

function openEditor(fields) {
  if (exportBusy) return;
  closeEditor();
  editingFields = fields;
  const host = requireElement("popoverInputs");
  const labels = {
    team1Name: "Team 1 name", team2Name: "Team 2 name", division: "Division",
    stageText: "Stage text", team1Score: "Team 1 score", team2Score: "Team 2 score",
    splitText: "Split text", splitYear: "Split year", headline: "Thumbnail headline", seriesType: "Series format"
  };
  fields.forEach(id => {
    const original = requireElement(id);
    const label = document.createElement("label");
    label.htmlFor = `popup-${id}`;
    label.textContent = labels[id] || id;
    const input = document.createElement("input");
    input.id = `popup-${id}`;
    input.type = original.type === "number" ? "number" : "text";
    if (input.type === "number") {
      input.min = "0";
      input.step = "1";
    }
    input.value = original.value;
    if (/^team[12]Name$/.test(id)) input.setAttribute("list", "teamNames");
    host.append(label, input);
  });
  requireElement("editPopover").hidden = false;
  const first = host.querySelector("input");
  first?.focus();
  first?.select();
}

function saveEditor(event) {
  event.preventDefault();
  const values = editingFields.map(id => ({ id, value: requireElement(`popup-${id}`).value }));
  for (const { id, value } of values) {
    if (id.endsWith("Score") && (!value.trim() || !Number.isSafeInteger(Number(value)) || Number(value) < 0)) {
      setStatus("Scores must be non-negative whole numbers.", true);
      return;
    }
  }
  for (const { id, value } of values) {
    const original = requireElement(id);
    const changed = original.value !== value;
    original.value = value;
    if (changed && /^team[12]Name$/.test(id)) autocompleteTeam(Number(id[4]));
  }
  closeEditor(true);
  schedulePreview();
}

function positionHotspot(button, spot) {
  const {width, height} = ARTBOARDS[activeArtboard];
  button.style.left = `${spot.x / width * 100}%`;
  button.style.top = `${spot.y / height * 100}%`;
  button.style.width = `${spot.w / width * 100}%`;
  button.style.height = `${spot.h / height * 100}%`;
}

function assignedTeam(spot) {
  return spot.team === "winner" ? winnerIndex() : spot.team;
}

function assignLogoFile(team, file) {
  if (!isImageFile(file)) throw new Error("Please drop a PNG, JPG, WebP, GIF, or SVG image.");
  droppedFiles.set(team, file);
  const picker = requireElement(`team${team}LogoFile`);
  try {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    picker.files = transfer.files;
  } catch {
    // The dropped-file map is the cross-browser fallback when FileList is read-only.
  }
  requireElement(`team${team}LogoUrl`).value = "";
  setStatus(`${file.name} assigned to Team ${team}.`);
  schedulePreview();
}

function assignLogoUrl(team, value) {
  const url = String(value || "").trim();
  if (!/^https?:\/\//i.test(url)) throw new Error("Drop an image file or a direct http(s) image URL.");
  droppedFiles.delete(team);
  requireElement(`team${team}LogoFile`).value = "";
  requireElement(`team${team}LogoUrl`).value = url;
  schedulePreview();
}

function droppedImageUrl(dataTransfer) {
  const html = dataTransfer.getData("text/html");
  if (html) {
    const image = new DOMParser().parseFromString(html, "text/html").querySelector("img[src]");
    if (image?.src) return image.src;
  }
  const uri = dataTransfer.getData("text/uri-list").split("\n").find(item => item.trim() && !item.startsWith("#"));
  return uri || dataTransfer.getData("text/plain");
}

function installLogoDrop(button, spot) {
  button.addEventListener("dragover", event => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    button.classList.add("dragging");
  });
  button.addEventListener("dragleave", event => {
    if (!button.contains(event.relatedTarget)) button.classList.remove("dragging");
  });
  button.addEventListener("drop", event => {
    event.preventDefault();
    event.stopPropagation();
    button.classList.remove("dragging");
    if (exportBusy) return;
    try {
      const team = assignedTeam(spot);
      const file = [...(event.dataTransfer?.files || [])].find(isImageFile);
      if (file) assignLogoFile(team, file);
      else assignLogoUrl(team, droppedImageUrl(event.dataTransfer));
    } catch (error) {
      setStatus(error.message, true);
    }
  });
}

function rebuildHotspots() {
  const host = requireElement("previewHotspots");
  host.replaceChildren();
  HOTSPOTS[activeArtboard].forEach(spot => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `preview-hotspot ${spot.type === "logo" ? "dropzone" : spot.type === "score" ? "scorezone" : "editzone"}`;
    button.setAttribute("aria-label", spot.label);
    button.title = spot.type === "logo" ? `${spot.label} (click or drop an image)` : spot.label;
    positionHotspot(button, spot);
    button.addEventListener("click", () => {
      if (exportBusy) return;
      lastTrigger = button;
      if (spot.type === "logo") {
        requireElement(`team${assignedTeam(spot)}LogoFile`).click();
      } else if (spot.type === "score") {
        openEditor(["team1Score", "team2Score"]);
      } else {
        const nameField = spot.field === "winnerName" ? `team${winnerIndex()}Name` : spot.field;
        openEditor(spot.fields || [nameField]);
      }
    });
    if (spot.type === "logo") installLogoDrop(button, spot);
    host.appendChild(button);
  });
}

function selectPreview(artboard) {
  if (!ARTBOARDS[artboard] || exportBusy) return;
  activeArtboard = artboard;
  const {width, height} = ARTBOARDS[artboard];
  const stage = requireElement("previewStage");
  stage.style.aspectRatio = `${width} / ${height}`;
  stage.classList.toggle("wide", artboard === "thumbnail");
  const visible = requireElement("previewCanvas");
  visible.width = width;
  visible.height = height;
  closeEditor();
  document.querySelectorAll("[data-preview]").forEach(button => {
    const selected = button.dataset.preview === artboard;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  rebuildHotspots();
  schedulePreview(0);
}

async function refreshPreview() {
  if (!ready || exportBusy) return;
  const request = ++previewRequest;
  try {
    setStatus("Rendering preview…");
    const artboard = activeArtboard;
    const data = await collectData();
    if (request !== previewRequest) return;
    const canvas = newCanvas(artboard);
    await renderSvg(makeSvg(data, artboard), canvas);
    if (request !== previewRequest) return;
    const visibleCanvas = requireElement("previewCanvas");
    visibleCanvas.width = canvas.width;
    visibleCanvas.height = canvas.height;
    const visible = visibleCanvas.getContext("2d");
    visible.drawImage(canvas, 0, 0);
    $("logoWarning").textContent = data.warnings.join(" ");
    setStatus(`Preview ready · ${canvas.width} × ${canvas.height}`);
  } catch (error) {
    console.error(error);
    if (request === previewRequest) setStatus(error.message, true);
  }
}

function schedulePreview(delay = 300) {
  ++previewRequest; // Invalidate any older in-progress preview immediately.
  clearTimeout(previewTimer);
  if (ready && !exportBusy) previewTimer = setTimeout(refreshPreview, delay);
}

async function whileExporting(work) {
  if (exportBusy || !ready) return;
  exportBusy = true;
  clearTimeout(previewTimer);
  ++previewRequest;
  const buttons = document.querySelectorAll(".button-grid button, .preview-tabs button");
  buttons.forEach(button => { button.disabled = true; });
  try {
    await work();
  } catch (error) {
    console.error(error);
    setStatus(error.message, true);
    alert(error.message);
  } finally {
    buttons.forEach(button => { button.disabled = false; });
    exportBusy = false;
    schedulePreview(100);
  }
}

async function exportGraphic(artboard) {
  await whileExporting(async () => {
    const data = await collectData();
    setStatus(`Exporting ${artboard}…`);
    const blob = await graphicPng(data, artboard);
    saveBlob(blob, graphicFilename(data, artboard));
    $("logoWarning").textContent = data.warnings.join(" ");
    setStatus("PNG exported.");
  });
}

async function exportZip() {
  await whileExporting(async () => {
    if (!window.JSZip) throw new Error("JSZip did not load. Check the script in index.html.");
    const data = await collectData();
    if (data.team1.score === data.team2.score) {
      throw new Error("A winner is needed to export results. Change the tied scores first.");
    }
    const zip = new window.JSZip();
    for (const key of Object.keys(ARTBOARDS)) {
      setStatus(`Rendering ${key}…`);
      zip.file(graphicFilename(data, key), await graphicPng(data, key));
    }
    setStatus("Creating ZIP…");
    saveBlob(await zip.generateAsync({ type: "blob" }), `${filenamePrefix(data)}_graphics.zip`);
    $("logoWarning").textContent = data.warnings.join(" ");
    setStatus("ZIP exported.");
  });
}

let apiSeries = [];
let apiTeams = [];
let selectedSeries = null;
let swapped = false;
let listRequest = 0;
let resultRequest = 0;
let automaticHeadline = null;

function apiStatus(message, error = false) {
  $("apiStatus").textContent = message;
  $("apiStatus").classList.toggle("error", error);
}

function setOptions(select, placeholder, options, value = select.value) {
  select.replaceChildren(new Option(placeholder, ""), ...options.map(([label, key]) => new Option(label, key)));
  select.value = value;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

function updateSeriesOptions() {
  const filters = { search: $("seriesSearch").value, division: $("divisionFilter").value, streamed: $("streamedFilter").checked };
  for (const [id, completed] of [["completedSeries", true], ["upcomingSeries", false]]) {
    const items = seriesOptions(apiSeries, { ...filters, completed });
    const options = items.map(item => {
      const result = completed ? ` · ${item.t1Wins}–${item.t2Wins}` : "";
      const date = item.scheduledTime || item.games?.at(-1)?.gameDate?.slice(0, 10) || "";
      return [`${date} · ${item.division} · ${item.team1} vs ${item.team2}${result}${item.isStreamed ? " · Streamed" : ""}`, seriesKey(item)];
    });
    const key = selectedSeries && Boolean(selectedSeries.winner) === completed ? seriesKey(selectedSeries) : "";
    setOptions($(id), items.length ? `Choose ${completed ? "completed" : "upcoming"} series` : "No matching series", options, key);
  }
}

async function reloadSeries(refresh = false) {
  const request = ++listRequest;
  $("reloadSeries").disabled = true;
  apiStatus("Loading Archives series and teams…");
  try {
    const data = await loadSeries(refresh, $("yearSelect").value, $("splitSelect").value);
    if (request !== listRequest) return;
    apiSeries = data.series;
    apiTeams = data.teams;
    $("yearSelect").replaceChildren(...data.years.map(year => new Option(year)));
    $("yearSelect").value = data.year;
    $("yearSelect").disabled = data.years.length === 0;
    $("splitSelect").replaceChildren(...data.splits.map(split => new Option(split.label, split.key)));
    $("splitSelect").value = data.split;
    $("splitSelect").disabled = data.splits.length === 0;
    $("teamNames").replaceChildren(...apiTeams.map(name => new Option(name)));
    setOptions($("divisionFilter"), "All divisions", data.divisions.map(d => [d.division, d.division]));
    updateSeriesOptions();
    apiStatus(data.incomplete ? "Some Archives data could not load. Reload lists to retry." :
      data.divisions.length ? `${data.splits.find(item => item.key === data.split).label} ${data.year} · ${apiSeries.length} series · ${apiTeams.length} teams` : "No configured split found. Manual editing is available.", data.incomplete);
  } catch (error) {
    if (request === listRequest) apiStatus(`${error.message} Manual editing is available.`, true);
  } finally {
    if (request === listRequest) $("reloadSeries").disabled = false;
  }
}

function changeSplit() {
  apiSeries = []; // Never leave the old split's matches listed under the new one.
  updateSeriesOptions();
  reloadSeries();
}

// The team each side's logo was last set up for.
const logoTeams = ["AEON FORGE", "AEON AETHER"];

function setTeamFromApi(team, name) {
  $(`team${team}Name`).value = name;
  logoTeams[team - 1] = name;
  assignLogoUrl(team, logoUrl(name));
}

function autocompleteTeam(team) {
  const name = $(`team${team}Name`).value.trim();
  const previous = logoTeams[team - 1];
  const match = apiTeams.find(item => item.toLowerCase() === name.toLowerCase());
  if (name.toLowerCase() === previous.toLowerCase()) {
    if (match) $(`team${team}Name`).value = match; // Same team: keep its logo.
    return;
  }
  logoTeams[team - 1] = name;
  if (match) {
    setTeamFromApi(team, match);
  } else if ($(`team${team}LogoUrl`).value === logoUrl(previous)) {
    $(`team${team}LogoUrl`).value = ""; // Drop the previous team's logo.
  }
}

function updateGames(value = "") {
  const games = [...(selectedSeries?.games || [])].sort((a, b) => Date.parse(a.gameDate) - Date.parse(b.gameDate));
  const options = games.map((game, index) => [`Game ${index + 1} · ${game.matchId}`, game.matchId]);
  setOptions($("gameSelect"), "Entire series / manual", options, value);
  $("gameSelect").disabled = options.length === 0;
}

function updateGameHeadline() {
  const headline = $("headline");
  if ($("gameSelect").value) {
    automaticHeadline = `GAME ${$("gameSelect").selectedIndex} HIGHLIGHTS`;
    headline.value = automaticHeadline;
    selectPreview("thumbnail");
  } else {
    if (headline.value === automaticHeadline) headline.value = "HIGHLIGHTS";
    automaticHeadline = null;
    schedulePreview();
  }
}

function setSeriesScores(series) {
  $("team1Score").value = (swapped ? series.t2Wins : series.t1Wins) ?? 0;
  $("team2Score").value = (swapped ? series.t1Wins : series.t2Wins) ?? 0;
  // The API gives no format; an unfinished series keeps what is in the field.
  const wins = Math.max(series.t1Wins ?? 0, series.t2Wins ?? 0);
  if (series.winner && wins) $("seriesType").value = `BEST OF ${wins * 2 - 1}`;
}

function chooseSeries(select, other) {
  const series = apiSeries.find(item => seriesKey(item) === select.value);
  ++resultRequest;
  selectedSeries = series || null;
  $("refreshResults").disabled = !series;
  other.value = "";
  updateGames();
  updateGameHeadline();
  $("selectedSeriesLabel").textContent = series ? `Selected: ${series.team1} vs ${series.team2}` : "No series selected";
  if (!series) return;
  swapped = false;
  defaultLogoOrder.splice(0, 2, 0, 1);
  setTeamFromApi(1, series.team1);
  setTeamFromApi(2, series.team2);
  setSeriesScores(series);
  $("division").value = series.division;
  $("splitText").value = series.split;
  $("splitYear").value = series.year;
  closeEditor();
  schedulePreview(0);
}

async function refreshResults() {
  if (!selectedSeries) return;
  const request = ++resultRequest;
  const series = selectedSeries;
  $("refreshResults").disabled = true;
  apiStatus("Refreshing selected series results…");
  try {
    const matches = await getMatches(series.tournamentId, true);
    if (request !== resultRequest) return;
    const match = matches.find(item => item.id === series.id);
    if (!match) throw new Error("Selected series is missing from the latest response.");
    selectedSeries = { ...series, ...match };
    apiSeries = apiSeries.map(item => seriesKey(item) === seriesKey(series) ? selectedSeries : item);
    setSeriesScores(selectedSeries);
    const game = $("gameSelect").value;
    updateGames(game);
    if (game && !$("gameSelect").value) updateGameHeadline();
    updateSeriesOptions();
    apiStatus(`Results refreshed · ${$("team1Score").value}–${$("team2Score").value}`);
    schedulePreview(0);
  } catch (error) {
    if (request === resultRequest) apiStatus(error.message, true);
  } finally {
    if (request === resultRequest) $("refreshResults").disabled = false;
  }
}

function swapTeams() {
  if (exportBusy) return;
  const files = [1, 2].map(team => droppedFiles.get(team) || $(`team${team}LogoFile`).files?.[0]);
  for (const suffix of ["Name", "Score", "LogoUrl"]) {
    const left = $(`team1${suffix}`);
    const right = $(`team2${suffix}`);
    [left.value, right.value] = [right.value, left.value];
  }
  for (const team of [1, 2]) {
    const picker = $(`team${team}LogoFile`);
    picker.value = "";
    droppedFiles.delete(team);
    const file = files[2 - team];
    if (file) {
      droppedFiles.set(team, file);
      try {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        picker.files = transfer.files;
      } catch { /* The dropped-file map also supports read-only FileLists. */ }
    }
  }
  defaultLogoOrder.reverse();
  logoTeams.reverse();
  swapped = !swapped;
  closeEditor();
  schedulePreview(0);
}

function bindApiEvents() {
  $("yearSelect").addEventListener("change", changeSplit);
  $("splitSelect").addEventListener("change", changeSplit);
  $("seriesSearch").addEventListener("input", updateSeriesOptions);
  $("divisionFilter").addEventListener("change", updateSeriesOptions);
  $("streamedFilter").addEventListener("change", updateSeriesOptions);
  $("completedSeries").addEventListener("change", () => chooseSeries($("completedSeries"), $("upcomingSeries")));
  $("upcomingSeries").addEventListener("change", () => chooseSeries($("upcomingSeries"), $("completedSeries")));
  $("reloadSeries").addEventListener("click", () => reloadSeries(true));
  $("refreshResults").addEventListener("click", refreshResults);
  $("swapTeams").addEventListener("click", swapTeams);
  $("gameSelect").addEventListener("change", updateGameHeadline);

}
function bindEvents() {
  bindApiEvents();
  requireElement("previewBtn").addEventListener("click", refreshPreview);
  requireElement("exportMatchupBtn").addEventListener("click", () => exportGraphic("matchup"));
  requireElement("exportSpoilerBtn").addEventListener("click", () => exportGraphic("spoiler"));
  requireElement("exportResultsBtn").addEventListener("click", () => exportGraphic("results"));
  requireElement("exportThumbnailBtn").addEventListener("click", () => exportGraphic("thumbnail"));
  requireElement("exportAllBtn").addEventListener("click", exportZip);
  requireElement("editPopover").addEventListener("submit", saveEditor);
  requireElement("popoverCancel").addEventListener("click", () => closeEditor(true));
  requireElement("editPopover").addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeEditor(true); }
  });
  document.addEventListener("pointerdown", event => {
    const popover = requireElement("editPopover");
    if (!popover.hidden && !popover.contains(event.target)) closeEditor();
  });
  document.querySelectorAll("[data-preview]").forEach(button => {
    button.addEventListener("click", () => selectPreview(button.dataset.preview));
  });
  // Only bind the sidebar inputs. The inline editor has its own Apply action.
  document.querySelectorAll("aside input").forEach(input => {
    input.addEventListener("input", () => {
      if (/^team[12]LogoUrl$/.test(input.id)) {
        const team = Number(input.id[4]);
        droppedFiles.delete(team);
        requireElement(`team${team}LogoFile`).value = "";
      }
      schedulePreview();
    });
    input.addEventListener("change", () => {
      if (/^team[12]Name$/.test(input.id)) autocompleteTeam(Number(input.id[4]));
      if (/^team[12]LogoFile$/.test(input.id)) {
        const team = Number(input.id[4]);
        droppedFiles.delete(team);
        if (input.files?.length) requireElement(`team${team}LogoUrl`).value = "";
      }
      schedulePreview();
    });
  });
  // Prevent dropping a file outside a logo hotspot from navigating away.
  document.addEventListener("dragover", event => {
    if ([...(event.dataTransfer?.types || [])].includes("Files")) event.preventDefault();
  });
  document.addEventListener("drop", event => {
    if ([...(event.dataTransfer?.types || [])].includes("Files")) event.preventDefault();
  });
}

async function init() {
  try {
    bindEvents();
    void reloadSeries();
    rebuildHotspots();
    setStatus("Loading template…");
    const [response, thumbnailResponse] = await Promise.all([fetch(TEMPLATE_URL), fetch(THUMBNAIL_URL)]);
    if (!response.ok) throw new Error(`Cannot load template.svg (HTTP ${response.status}). Serve the files over HTTP(S).`);
    templateSource = await response.text();
    if (!thumbnailResponse.ok) throw new Error(`Cannot load thumbnail.svg (HTTP ${thumbnailResponse.status}).`);
    thumbnailSource = await thumbnailResponse.text();
    if (!templateSource.includes("MATCHUP-SCREEN")) {
      throw new Error("template.svg does not appear to be The Archives Affinity template.");
    }
    const original = parseSvg();
    defaultLogos = [embeddedLogo(original, "AEON_Forge.png1"), embeddedLogo(original, "AEON_Aether.png")];
    setStatus("Loading Bebas Neue…");
    await Promise.all([
      document.fonts.load('54.167px "Bebas Neue"'),
      document.fonts.load('83.333px "Bebas Neue"'),
      document.fonts.load('300px "Bebas Neue"'),
      document.fonts.load('900 49px "Arial Black"'),
      document.fonts.load('700 26px Arial')
    ]);
    await document.fonts.ready;
    if (!document.fonts.check('54.167px "Bebas Neue"')) {
      throw new Error("Bebas Neue could not be loaded. Check Google Fonts access.");
    }
    ready = true;
    await refreshPreview();
  } catch (error) {
    console.error(error);
    setStatus(error.message, true);
  }
}

init();
