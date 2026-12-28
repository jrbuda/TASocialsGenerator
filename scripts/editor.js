import { labels, textInput, values, setField, setLogo } from "./fields.js?v=12";
import { autocompleteTeam } from "./series.js?v=12";
import { droppedImageUrl, isImageFile } from "./logos.js?v=12";

const popover = document.getElementById("editPopover");
const inputs = document.getElementById("popoverInputs");
const hotspots = document.getElementById("previewHotspots");
let trigger;

export function closeEditor(restoreFocus = false) {
  if (popover.hidden) return;
  popover.hidden = true;
  inputs.replaceChildren();
  if (restoreFocus && trigger?.isConnected) trigger.focus();
}

function openEditor(button, fields) {
  closeEditor();
  trigger = button;
  for (const key of fields) {
    const input = textInput(key, `popup-${key}`);
    input.dataset.fieldKey = key;
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = labels[key];
    inputs.append(label, input);
  }
  popover.hidden = false;
  inputs.querySelector("input").focus();
  inputs.querySelector("input").select();
}

export function bindEditor(changed) {
  popover.onsubmit = event => {
    event.preventDefault();
    for (const input of inputs.querySelectorAll("input")) {
      const key = input.dataset.fieldKey;
      if (values[key] === input.value) continue;
      setField(key, input.value);
      if (key.endsWith("Name")) autocompleteTeam(key.slice(0, -4));
    }
    closeEditor(true);
    changed();
  };
  document.getElementById("popoverCancel").onclick = () => closeEditor(true);
  popover.onkeydown = event => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeEditor(true);
    }
  };
  document.addEventListener("pointerdown", event => {
    if (!popover.contains(event.target)) closeEditor();
  });
  for (const type of ["dragover", "drop"]) {
    document.addEventListener(type, event => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    });
  }
}

function installLogoDrop(button, team, changed, reportError) {
  button.ondragover = event => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    button.classList.add("dragging");
  };
  button.ondragleave = () => button.classList.remove("dragging");
  button.ondrop = event => {
    event.preventDefault();
    button.classList.remove("dragging");
    const file = [...event.dataTransfer.files].find(isImageFile);
    const url = file ? "" : droppedImageUrl(event.dataTransfer).trim();
    if (!file && !/^https?:\/\//i.test(url)) {
      reportError("Drop an image file or a direct HTTP(S) image URL.");
      return;
    }
    setLogo(team(), url, file);
    changed();
  };
}

export function buildHotspots(graphic, changed, reportError) {
  hotspots.replaceChildren();
  for (const spot of graphic.hotspots) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `preview-hotspot ${spot.type === "logo" ? "dropzone" : "editzone"}`;
    button.setAttribute("aria-label", spot.label);
    button.title = spot.label;
    button.style.left = `${spot.x / graphic.width * 100}%`;
    button.style.top = `${spot.y / graphic.height * 100}%`;
    button.style.width = `${spot.w / graphic.width * 100}%`;
    button.style.height = `${spot.h / graphic.height * 100}%`;
    if (spot.type === "logo") {
      const team = () => typeof spot.team === "function" ? spot.team(values) : spot.team;
      button.onclick = () => document.getElementById(`${graphic.id}-${team()}LogoFile`).click();
      installLogoDrop(button, team, changed, reportError);
    } else {
      button.onclick = () => {
        const fields = typeof spot.fields === "function" ? spot.fields(values) : spot.fields;
        openEditor(button, fields || [spot.field]);
      };
    }
    hotspots.append(button);
  }
}
