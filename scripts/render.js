import { Canvg } from "https://cdn.jsdelivr.net/npm/canvg@4.0.3/+esm";
import { parseSvg, embeddedLogo, normaliseFont } from "./svg.js?v=9";

const templates = new Map();

export async function loadArtwork(graphics) {
  const paths = new Set(graphics.map(graphic => graphic.template));
  await Promise.all([...paths].map(async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Cannot load ${path} (HTTP ${response.status}).`);
    templates.set(path, parseSvg(await response.text()));
  }));
  const original = templates.get("./graphics/shared/template.svg");
  normaliseFont(original);
  await document.fonts.load('54.167px "Bebas Neue"');
  await document.fonts.ready;
  if (!document.fonts.check('54.167px "Bebas Neue"')) {
    throw new Error("Bebas Neue could not be loaded. Check Google Fonts access.");
  }
  return [embeddedLogo(original, "AEON_Forge.png1"), embeddedLogo(original, "AEON_Aether.png")];
}

function makeSvg(data, graphic) {
  const svg = templates.get(graphic.template).cloneNode(true);
  graphic.draw(svg, data, graphic);
  const root = svg.documentElement;
  const {x, width, height} = graphic;
  root.setAttribute("viewBox", `${x} 0 ${width} ${height}`);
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
