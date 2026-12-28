import { playoff, drawBracket } from "../shared/playoffs.js?v=12";

function match(title, right, top, bottom) {
  const teams = [top, bottom].map(([name, logo, seed], index) => ({
    name, logo, seed,
    logoBox: { x: right ? 669 : 156, y: index ? 701 : 224, w: 199, h: 199 },
    nameBox: { x: right ? 540 : 264, y: index ? 580 : 474, w: 218, h: 74 },
    seedBox: { x: right ? 808 : 162, y: index ? 639 : 427, w: 55, h: 58 }
  }));
  return { title, teams };
}

export default playoff({
  id: "semis", title: "Semifinals",
  template: new URL("./semis.svg", import.meta.url).href,
  panelY: 115,
  advancement: [
    { key: "champion", title: "Champion", box: { x: 411, y: 209, w: 199, h: 199 }, replaceLabel: "CHAMPS" }
  ],
  matches: [
    match("Semifinal 1", false,
      ["LA-Z Boyz Esports Club", "LA_Z_BOYZ_ESPORTS_CLUB.png", "1"],
      ["Vancouver Impact Atelier", "Vancouver_Impact_Atelier.png", "4"]),
    match("Semifinal 2", true,
      ["Vancouver Impact Challengers", "Vancouver_Impact_Challengers.png", "2"],
      ["Legally Distinct SKT T2", "Legally_Distinct_SKT_T2_Telecom.png", "6"])
  ],
  draw: drawBracket
});
