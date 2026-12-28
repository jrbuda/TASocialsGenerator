import { setTeamName, setDivision, setSplit, setStage } from "../shared/social.js?v=12";
import { putLogo } from "../../scripts/svg.js?v=12";

export default {
  id: "matchup", title: "Matchup",
  template: new URL("./matchup.svg", import.meta.url).href,
  x: 0, width: 1024, height: 1024, filename: "matchup",
  layers: { division: "DIVISION5", split: "SPLIT2", stage: "SERIES-INFO1" },
  fields: ["division", "splitText", "stageText", "team1Name", "team1Logo", "team2Name", "team2Logo"],
  hotspots: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "logo", team: "team1", label: "Change Team 1 logo", x: 42, y: 272, w: 341, h: 342 },
    { type: "logo", team: "team2", label: "Change Team 2 logo", x: 643, y: 272, w: 341, h: 342 },
    { type: "text", field: "team1Name", label: "Edit Team 1 name", x: 12, y: 614, w: 405, h: 125 },
    { type: "text", field: "team2Name", label: "Edit Team 2 name", x: 609, y: 614, w: 405, h: 125 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 },
    { type: "text", field: "stageText", label: "Edit stage text", x: 85, y: 845, w: 855, h: 135 }
  ],
  draw
};

function draw(svg, data, artboard) {
  putLogo(svg, "AEON_Forge.png1", data.team1.logo);
  putLogo(svg, "AEON_Aether.png", data.team2.logo);
  setTeamName(svg, "left-team-name1", "AEON_Forge.png1", data.team1.name);
  setTeamName(svg, "right-team-name", "AEON_Aether.png", data.team2.name);
  setDivision(svg, artboard, data.division);
  setSplit(svg, artboard, data.splitText);
  setStage(svg, artboard, data.stageText);
}
