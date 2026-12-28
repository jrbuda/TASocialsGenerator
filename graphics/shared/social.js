import { centreText, getSvgGroup, getSvgText, globalLogoCentre, measureText, transformToRoot } from "../../scripts/svg.js?v=12";

export function setTeamName(svg, nameGroup, logoGroup, name) {
  centreText(getSvgText(svg, nameGroup), name.toUpperCase(), globalLogoCentre(svg, logoGroup), 405, true);
}

// The outlined panels in template.svg are centred at (213, 165) and (814, 165).
// Measure the visible lettering after fitting so long labels stay vertically centred.
function setPanelLabel(text, value, x, y, maxWidth) {
  const matrix = transformToRoot(text.parentElement);
  const centre = matrix.inverse().transformPoint({ x, y });
  const label = value.toUpperCase();
  const originalSize = parseFloat(text.style.fontSize);
  const width = measureText(label, originalSize).width;
  const size = Math.min(originalSize, maxWidth / (width * Math.hypot(matrix.a, matrix.b)) * originalSize);
  const metrics = measureText(label, size);
  text.style.fontSize = `${size}px`;
  text.style.textAnchor = "middle";
  text.setAttribute("x", String(centre.x));
  text.setAttribute("y", String(centre.y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2));
  text.textContent = label;
}

export function setDivision(svg, artboard, division) {
  setPanelLabel(getSvgText(svg, artboard.layers.division), division, 814, artboard.panelY ?? 165, 280);
}

export function setSplit(svg, artboard, split) {
  setPanelLabel(getSvgText(svg, artboard.layers.split), split, 213, artboard.panelY ?? 165, 320);
}

export function setStage(svg, artboard, stageLabel) {
  const id = artboard.layers.stage;
  const group = getSvgGroup(svg, id);
  const label = [...group.querySelectorAll("text")].find(text =>
    text.textContent.trim().toLowerCase() === "swiss stage"
  ) || group.querySelector("text");
  if (!label) throw new Error(`No stage label found in SVG layer ${id}.`);
  centreText(label, stageLabel, artboard.x + artboard.width / 2, 880);
}
