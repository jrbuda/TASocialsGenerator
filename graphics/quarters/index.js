import { playoff, drawBracket } from "../shared/playoffs.js?v=12";

function match(title, right, lower, top, bottom) {
  const y = lower ? 604 : 244;
  const teams = [top, bottom].map(([name, logo, seed], index) => ({
    name, logo, seed,
    logoBox: { x: right ? 832 : 45, y: y + index * 180, w: 150, h: 150 },
    nameBox: { x: right ? 637 : 250, y: y + 82 + index * 100, w: 140, h: 70 },
    seedBox: { x: right ? 783 : 194, y: y + (index ? 270 : 0), w: 48, h: 55 }
  }));
  return { title, teams };
}

export default playoff({
  id: "quarters", title: "Quarterfinals",
  template: new URL("./quarters.svg", import.meta.url).href,
  panelY: 115,
  advancement: [
    { key: "leftFinalist", title: "Left finalist", box: { x: 362, y: 515, w: 150, h: 150 } },
    { key: "rightFinalist", title: "Right finalist", box: { x: 542, y: 515, w: 150, h: 150 } },
    { key: "champion", title: "Champion", box: { x: 437, y: 260, w: 150, h: 150 } }
  ],
  matches: [
    match("Quarterfinal 1", false, false,
      ["Maroon Clubhouse", "Maroon_Clubhouse.png", "1"], ["UW Madison Varsity", "UW_Madison_Varsity.png", "8"]),
    match("Quarterfinal 2", false, true,
      ["Texas League Premier", "Texas_League_Premier.png", "4"], ["North Texas", "North_Texas.png", "5"]),
    match("Quarterfinal 3", true, false,
      ["AEON Javengers", "AEON_Javengers.png", "2"], ["CAD Chimera", "CAD_Chimera.png", "7"]),
    match("Quarterfinal 4", true, true,
      ["Cuddle Party", "Cuddle_Party.png", "3"], ["UAESA Amber", "UAESA_Amber.png", "6"])
  ],
  draw: drawBracket
});
