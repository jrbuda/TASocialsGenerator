import { canvasBlob, makeSvg, renderGraphic } from "./render.js?v=12";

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

function filenamePrefix(data, includeTeams = true) {
  const context = [data.splitYear, data.splitText, data.division].filter(Boolean).map(safeFilename);
  if (includeTeams) context.push(`${safeFilename(data.team1.name)}_vs_${safeFilename(data.team2.name)}`);
  return context.join("_");
}

function graphicFilename(data, artboard, extension = "png") {
  const suffix = artboard.filenameSuffix?.(data) || "";
  return `${filenamePrefix(data, !artboard.matches)}${suffix}_${artboard.filename}.${extension}`;
}

async function graphicPng(data, graphic) {
  return canvasBlob(await renderGraphic(data, graphic));
}

export async function exportPng(data, graphic) {
  saveBlob(await graphicPng(data, graphic), graphicFilename(data, graphic));
}

export function exportSvg(data, graphic) {
  const svg = makeSvg(data, graphic);
  saveBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), graphicFilename(data, graphic, "svg"));
}

export async function exportZip(data, selected, reportProgress) {
  if (!window.JSZip) throw new Error("JSZip did not load. Check the script in index.html.");
  const zip = new window.JSZip();
  for (const graphic of selected) {
    reportProgress("Rendering " + graphic.title + "…");
    zip.file(graphicFilename(data, graphic), await graphicPng(data, graphic));
  }
  reportProgress("Creating ZIP…");
  const includeTeams = selected.some(graphic => graphic.fields.includes("team1Name"));
  saveBlob(await zip.generateAsync({ type: "blob" }), filenamePrefix(data, includeTeams) + "_graphics.zip");
}
