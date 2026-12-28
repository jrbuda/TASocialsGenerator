import { playoff, drawFinals } from "../shared/playoffs.js?v=12";

function match(title, lower, left, right) {
  const teams = [left, right].map(([name, logo], index) => ({
    name, logo,
    nameGroup: `${index ? "right" : "left"}-team-name${lower ? "1" : ""}`,
    logoBox: { x: index ? 709 : 106, y: lower ? 653 : 296, w: 214, h: 214 },
    nameBox: { x: index ? 676 : 73, y: lower ? 867 : 510, w: 280, h: 85 }
  }));
  return { title, teams };
}

export default playoff({
  id: "finals", title: "Finals",
  template: new URL("./finals.svg", import.meta.url).href,
  panelY: 165,
  matches: [
    match("Grand final", false,
      ["LA-Z Boyz Esports Club", "LA_Z_BOYZ_ESPORTS_CLUB.png"],
      ["Vancouver Impact Challengers", "Vancouver_Impact_Challengers.png"]),
    match("Consolation", true,
      ["Vancouver Impact Atelier", "Vancouver_Impact_Atelier.png"],
      ["Legally Distinct SKT T2", "Legally_Distinct_SKT_T2_Telecom.png"])
  ],
  draw: drawFinals
});
