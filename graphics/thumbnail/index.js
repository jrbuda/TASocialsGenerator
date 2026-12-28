import { getSvgGroup, globalLogoCentre, putLogo, splitTeamName, textWidth, transformToRoot } from "../../scripts/svg.js?v=12";

export default {
  id: "thumbnail", title: "YouTube Thumbnail",
  template: new URL("./thumbnail.svg", import.meta.url).href,
  x: 0, width: 1920, height: 1080, filename: "thumbnail",
  filenameSuffix: data => data.gameNumber ? `_game-${data.gameNumber}` : "",
  fields: ["division", "splitText", "stageText", "team1Name", "team1Logo", "team2Name", "team2Logo", "gameSelect", "headline", "seriesType", "splitYear"],
  hotspots: [
    { type: "text", field: "headline", label: "Edit headline", x: 410, y: 85, w: 1100, h: 130 },
    { type: "text", field: "seriesType", label: "Edit series format", x: 1690, y: 65, w: 210, h: 150 },
    { type: "logo", team: "team1", label: "Change Team 1 logo", x: 295, y: 320, w: 390, h: 390 },
    { type: "logo", team: "team2", label: "Change Team 2 logo", x: 1235, y: 320, w: 390, h: 390 },
    { type: "text", field: "team1Name", label: "Edit Team 1 name", x: 84, y: 756, w: 810, h: 199 },
    { type: "text", field: "team2Name", label: "Edit Team 2 name", x: 1026, y: 756, w: 810, h: 199 },
    { type: "text", fields: ["division", "stageText"], label: "Edit division and stage", x: 340, y: 986, w: 1240, h: 44 },
    { type: "text", fields: ["splitYear", "splitText"], label: "Edit year and split", x: 340, y: 1030, w: 1240, h: 50 }
  ],
  draw
};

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

function draw(svg, data) {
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
