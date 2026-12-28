import { centreText, getSvgGroup, getSvgText, globalLogoCentre } from "../../scripts/svg.js?v=8";

export function setTeamName(svg, nameGroup, logoGroup, name) {
  centreText(getSvgText(svg, nameGroup), name.toUpperCase(), globalLogoCentre(svg, logoGroup), 405, true);
}

export function setDivision(svg, artboard, division) {
  const id = artboard.layers.division;
  centreText(getSvgText(svg, id), division.toUpperCase(), artboard.x + 822, 280);
}

export function setSplit(svg, artboard, split) {
  const id = artboard.layers.split;
  centreText(getSvgText(svg, id), split.toUpperCase(), artboard.x + 202, 320);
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
