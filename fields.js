import { getTeamLogo } from "./logos.js?v=7";

export const labels = {
  division: "Division", splitText: "Split", stageText: "Stage",
  team1Name: "Team 1 name", team2Name: "Team 2 name",
  team1Score: "Team 1 score", team2Score: "Team 2 score",
  team1Logo: "Team 1 logo", team2Logo: "Team 2 logo",
  gameSelect: "Individual game", headline: "Headline",
  seriesType: "Series format", splitYear: "Split year"
};

// Each section has its own controls. The field keys identify the shared values.
export const defaultLogos = [];
export const values = {
  division: "ELDER", stageText: "Swiss Stage", splitText: "FALL SPLIT",
  splitYear: String(new Date().getFullYear()), headline: "HIGHLIGHTS", seriesType: "BEST OF 5",
  team1Name: "AEON FORGE", team2Name: "AEON AETHER", team1Score: "2", team2Score: "1",
  team1Logo: { url: "", file: null }, team2Logo: { url: "", file: null }
};

export function setField(key, value) {
  values[key] = value;
  for (const input of document.querySelectorAll(`[data-field="${key}"]`)) {
    if (input.value !== value) input.value = value;
  }
}

export function setLogo(team, url = "", file = null) {
  const key = `team${team}Logo`;
  values[key] = { url, file };
  for (const group of document.querySelectorAll(`[data-logo="${key}"]`)) {
    const input = group.querySelector('input[type="url"]');
    if (input.value !== url) input.value = url;
    group.querySelector("output").textContent = file?.name || "";
    group.querySelector("button").hidden = !file;
    group.querySelector('input[type="file"]').value = "";
  }
}

export function textInput(key, id) {
  const input = document.createElement("input");
  input.id = id;
  input.value = values[key];
  input.autocomplete = "off";
  if (key.endsWith("Score")) {
    input.type = "number";
    input.min = "0";
    input.step = "1";
    input.required = true;
  }
  if (key.endsWith("Name")) input.setAttribute("list", "teamNames");
  return input;
}

function logoControls(group, key, id, changed) {
  const team = Number(key[4]);
  group.dataset.logo = key;
  group.innerHTML = `
    <label for="${id}Url">${labels[key]} URL</label>
    <input id="${id}Url" type="url" placeholder="https://example.com/logo.png">
    <label class="upload" for="${id}File">Upload ${labels[key].toLowerCase()}</label>
    <input id="${id}File" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml">
    <output></output>
    <button type="button" hidden>Remove upload</button>`;
  const [url, file] = group.querySelectorAll("input");
  url.addEventListener("input", () => {
    setLogo(team, url.value);
    changed();
  });
  file.addEventListener("change", () => {
    if (file.files.length) setLogo(team, "", file.files[0]);
    changed();
  });
  group.querySelector("button").onclick = () => {
    setLogo(team);
    changed();
  };
}

export function buildSections(selected, changed, autocompleteTeam) {
  const host = document.getElementById("sections");
  host.replaceChildren();
  for (const graphic of selected) {
    const section = document.createElement("details");
    section.id = `section-${graphic.id}`;
    const summary = document.createElement("summary");
    summary.textContent = graphic.title;
    section.append(summary);
    for (const key of graphic.fields) {
      const group = document.createElement("div");
      group.className = "field";
      const id = `${graphic.id}-${key}`;
      if (key.endsWith("Logo")) {
        logoControls(group, key, id, changed);
      } else {
        const label = document.createElement("label");
        label.textContent = labels[key];
        label.htmlFor = key === "gameSelect" ? key : id;
        if (key === "gameSelect") {
          group.innerHTML = '<select id="gameSelect" disabled><option value="">Entire series / manual</option></select>';
        } else {
          const input = textInput(key, id);
          input.dataset.field = key;
          input.addEventListener("input", () => {
            setField(key, input.value);
            changed();
          });
          if (key.endsWith("Name")) input.addEventListener("change", () => {
            autocompleteTeam(Number(key[4]));
            changed();
          });
          group.append(input);
        }
        group.prepend(label);
      }
      section.append(group);
    }
    host.append(section);
  }
  for (const team of [1, 2]) {
    const { url, file } = values[`team${team}Logo`];
    setLogo(team, url, file);
  }
}

export function snapshot() {
  const text = (key, fallback = "") => values[key].trim() || fallback;
  const team = index => ({
    name: text(`team${index}Name`, `TEAM ${index}`),
    score: Number(text(`team${index}Score`, "NaN")),
    fallback: defaultLogos[index - 1],
    file: values[`team${index}Logo`].file,
    url: values[`team${index}Logo`].url.trim()
  });
  return {
    division: text("division", "DIVISION"), stageText: text("stageText", "Swiss Stage"),
    splitText: text("splitText", "FALL SPLIT"), splitYear: text("splitYear"),
    headline: text("headline", "HIGHLIGHTS"), seriesType: text("seriesType", "BEST OF 5"),
    gameNumber: document.getElementById("gameSelect")?.selectedIndex || 0,
    team1: team(1), team2: team(2), warnings: []
  };
}

export async function collectData(graphics) {
  const data = snapshot();
  const fields = new Set(graphics.flatMap(graphic => graphic.fields));
  await Promise.all([1, 2].map(async index => {
    const team = data[`team${index}`];
    if (fields.has(`team${index}Score`) && (!Number.isSafeInteger(team.score) || team.score < 0)) {
      throw new Error("Scores must be non-negative whole numbers.");
    }
    if (fields.has(`team${index}Logo`)) {
      team.logo = await getTeamLogo(index, team, data.warnings);
    }
  }));
  return data;
}
