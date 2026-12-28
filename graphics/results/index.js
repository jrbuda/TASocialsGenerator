import { setTeamName, setDivision, setSplit } from "../shared/social.js?v=12";
import { centreText, putLogo } from "../../scripts/svg.js?v=12";

export default {
  id: "results", title: "Results",
  template: new URL("./results.svg", import.meta.url).href,
  x: 0, width: 1024, height: 1024, filename: "results",
  layers: { division: "DIVISION1", split: "SPLIT" },
  filenameSuffix: data => `_${data.team1.score}-${data.team2.score}`,
  fields: ["division", "splitText", "team1Name", "team1Logo", "team1Score", "team2Name", "team2Logo", "team2Score"],
  hotspots: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "logo", team: values => `team${winnerIndex(values)}`, label: "Change winning team logo", x: 341, y: 275, w: 342, h: 340 },
    { type: "text", fields: values => [`team${winnerIndex(values)}Name`], label: "Edit winning team name", x: 286, y: 612, w: 451, h: 135 },
    { type: "text", fields: ["team1Score", "team2Score"], label: "Edit final scores", x: 260, y: 760, w: 506, h: 230 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 }
  ],
  draw
};

function winnerIndex(values) {
  return Number(values.team1Score) >= Number(values.team2Score) ? 1 : 2;
}

function draw(svg, data, artboard) {
  if (data.team1.score === data.team2.score) {
    throw new Error("Results require a winner. Change the scores so they aren't tied.");
  }
  const winner = data.team1.score > data.team2.score ? data.team1 : data.team2;
  const loser = winner === data.team1 ? data.team2 : data.team1;
  putLogo(svg, "AEON_Forge.png", winner.logo);
  setTeamName(svg, "left-team-name", "AEON_Forge.png", winner.name);
  setDivision(svg, artboard, data.division);
  setSplit(svg, artboard, data.splitText);
  const resultText = [...svg.querySelectorAll("text")].find(text =>
    Math.abs(parseFloat(text.style.fontSize) - 300) < 0.001
  );
  if (!resultText) throw new Error("Could not locate the gold results score in template.svg.");
  centreText(resultText, `${winner.score}-${loser.score}`, artboard.x + artboard.width / 2, 500);
}
