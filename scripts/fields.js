import { getTeamLogo } from "./logos.js?v=12";
import { graphics } from "../graphics/index.js?v=12";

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

for (const graphic of graphics) {
  Object.assign(labels, graphic.labels);
  Object.assign(values, graphic.defaults);
  for (const key of graphic.fields) {
    if (key.endsWith("Logo") && !values[key]) values[key] = { url: "", file: null };
  }
}

export function setField(key, value) {
  values[key] = value;
  for (const input of document.querySelectorAll(`[data-field="${key}"]`)) {
    if (input.value !== value) input.value = value;
  }
}

export function setLogo(team, url = "", file = null) {
  const key = team + "Logo";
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
  if (key.endsWith("Seed")) {
    input.type = "number";
    input.min = "1";
    input.step = "1";
    input.required = true;
  }
  return input;
}

function logoControls(group, key, id, changed) {
  const team = key.slice(0, -4);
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
  const { url: currentUrl, file: currentFile } = values[key];
  url.value = currentUrl;
  group.querySelector("output").textContent = currentFile?.name || "";
  group.querySelector("button").hidden = !currentFile;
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
            autocompleteTeam(key.slice(0, -4));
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
}

export function snapshot() {
  const text = (key, fallback = "") => values[key]?.trim() || fallback;
  const team = index => ({
    name: text(`team${index}Name`, `TEAM ${index}`),
    score: Number(text(`team${index}Score`, "NaN")),
    fallback: defaultLogos[index - 1],
    file: values[`team${index}Logo`].file,
    url: values[`team${index}Logo`].url.trim()
  });
  const data = {
    division: text("division", "DIVISION"), stageText: text("stageText", "Swiss Stage"),
    splitText: text("splitText", "FALL SPLIT"), splitYear: text("splitYear"),
    headline: text("headline", "HIGHLIGHTS"), seriesType: text("seriesType", "BEST OF 5"),
    gameNumber: document.getElementById("gameSelect")?.selectedIndex || 0,
    team1: team(1), team2: team(2), warnings: []
  };
  for (const [field, logo] of Object.entries(values)) {
    if (!field.endsWith("Logo")) continue;
    const key = field.slice(0, -4);
    if (data[key]) continue;
    data[key] = {
      name: text(key + "Name"),
      seed: values[key + "Seed"],
      file: logo.file,
      url: logo.url.trim()
    };
  }
  return data;
}

export async function collectData(selected) {
  const data = snapshot();
  const fields = new Set(selected.flatMap(graphic => graphic.fields));
  for (const key of fields) {
    if (key.endsWith("Seed") && (!Number.isSafeInteger(Number(values[key])) || Number(values[key]) < 1)) {
      throw new Error("Seeds must be positive whole numbers.");
    }
    if (!key.endsWith("Score")) continue;
    const { score } = data[key.slice(0, -5)];
    if (!Number.isSafeInteger(score) || score < 0) {
      throw new Error("Scores must be non-negative whole numbers.");
    }
  }
  const logos = [...fields].filter(key => key.endsWith("Logo"));
  await Promise.all(logos.map(async key => {
    const team = data[key.slice(0, -4)];
    team.logo = await getTeamLogo(labels[key], team, data.warnings);
  }));
  return data;
}
