import matchup from "../graphics/matchup/index.js?v=12";
import { Canvg } from "https://cdn.jsdelivr.net/npm/canvg@4.0.3/+esm";
import { parseSvg, embeddedLogo, normaliseFont } from "./svg.js?v=12";

const templates = new Map();

export async function loadArtwork(graphics) {
  await Promise.all(graphics.map(async graphic => {
    const path = graphic.template;
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Cannot load ${path} (HTTP ${response.status}).`);
    const svg = parseSvg(await response.text());
    if (graphic.id !== "thumbnail") normaliseFont(svg);
    templates.set(path, svg);
  }));
  const original = templates.get(matchup.template);
  await document.fonts.load('54.167px "Bebas Neue"');
  await document.fonts.ready;
  if (!document.fonts.check('54.167px "Bebas Neue"')) {
    throw new Error("Bebas Neue could not be loaded. Check Google Fonts access.");
  }
  return [embeddedLogo(original, "AEON_Forge.png1"), embeddedLogo(original, "AEON_Aether.png")];
}

export function makeSvg(data, graphic) {
  const svg = templates.get(graphic.template).cloneNode(true);
  graphic.draw(svg, data, graphic);
  // Drop embedded defaults that were replaced by a custom logo.
  const usedImages = new Set([...svg.querySelectorAll("use")].map(use =>
    use.getAttribute("href") || use.getAttributeNS("http://www.w3.org/1999/xlink", "href")
  ));
  for (const image of svg.querySelectorAll("defs image[id]")) {
    if (!usedImages.has("#" + image.id)) image.remove();
  }
  const root = svg.documentElement;
  const {width, height} = graphic;
  root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  root.setAttribute("preserveAspectRatio", "xMidYMid meet");
  return new XMLSerializer().serializeToString(svg);
}

function newCanvas(artboard) {
  const canvas = document.createElement("canvas");
  canvas.width = artboard.width;
  canvas.height = artboard.height;
  return canvas;
}

async function renderSvg(svg, canvas) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("Canvas rendering is unavailable in this browser.");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const renderer = Canvg.fromString(ctx, svg);
  try {
    // The app sizes the backing canvas. Keep Canvg from setting inline pixel
    // dimensions that override the responsive homepage card styles.
    await renderer.render({ ignoreDimensions: true });
  } finally {
    renderer.stop();
  }
}

export function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed.")), "image/png");
  });
}

export async function renderGraphic(data, artboard) {
  const canvas = newCanvas(artboard);
  await renderSvg(makeSvg(data, artboard), canvas);
  return canvas;
}
