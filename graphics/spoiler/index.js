import { setDivision, setSplit, setStage } from "../shared/social.js?v=12";

export default {
  id: "spoiler", title: "Spoiler Warning",
  template: new URL("./spoiler.svg", import.meta.url).href,
  x: 0, width: 1024, height: 1024, filename: "spoiler-warning",
  layers: { division: "DIVISION3", split: "SPLIT1", stage: "SERIES-INFO" },
  fields: ["division", "splitText", "stageText"],
  hotspots: [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: 103, w: 355, h: 124 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: 103, w: 355, h: 124 },
    { type: "text", field: "stageText", label: "Edit stage text", x: 85, y: 845, w: 855, h: 135 }
  ],
  draw
};

function draw(svg, data, artboard) {
  setDivision(svg, artboard, data.division);
  setSplit(svg, artboard, data.splitText);
  setStage(svg, artboard, data.stageText);
}
