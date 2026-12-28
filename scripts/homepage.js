import { graphics } from "../graphics/index.js?v=12";
import { renderGraphic } from "./render.js?v=12";
import { snapshot } from "./fields.js?v=12";

const form = document.getElementById("selection");
const choices = document.getElementById("choices");
const selectAll = document.getElementById("selectAll");
const proceed = document.getElementById("continue");

function updateSelection() {
  const count = form.querySelectorAll("input:checked").length;
  selectAll.textContent = count === graphics.length ? "Clear selection" : "Select all";
  proceed.disabled = !count;
  proceed.textContent = count ? `Continue with ${count} graphic${count === 1 ? "" : "s"}` : "Continue";
}

export function setupHomepage(start) {
  const sample = snapshot();
  sample.team1.logo = sample.team1.fallback;
  sample.team2.logo = sample.team2.fallback;
  for (const graphic of graphics) {
    const card = document.createElement("label");
    card.className = "choice";
    card.innerHTML = `
      <span class="choice-name"><input type="checkbox" value="${graphic.id}">${graphic.title}</span>
      <div class="artwork"></div>`;
    choices.append(card);
    renderGraphic(sample, graphic).then(canvas => {
      card.querySelector(".artwork").append(canvas);
    }).catch(error => {
      document.getElementById("homeStatus").textContent = error.message;
    });
  }
  form.onchange = updateSelection;
  selectAll.onclick = () => {
    const checked = !!form.querySelector("input:not(:checked)");
    for (const input of form.querySelectorAll("input")) input.checked = checked;
    updateSelection();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const selected = graphics.filter(graphic => form.querySelector(`[value="${graphic.id}"]`).checked);
    if (selected.length) start(selected);
  };
}
