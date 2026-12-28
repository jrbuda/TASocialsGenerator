import { values, setField, setLogo, defaultLogos } from "./fields.js?v=12";
import { logoUrl, getMatches, loadSeries, seriesKey, seriesOptions } from "./api.js?v=12";

const $ = id => document.getElementById(id);
let apiSeries = [];
let apiTeams = [];
let selectedSeries = null;
let singleSeries = null; // The series behind team 1 and 2, never a bracket pick.
let swapped = false;
let listRequest = 0;
let resultRequest = 0;
let automaticHeadline = null;
let selectedGame = "";
let schedulePreview;
let selectPreview;
let closeEditor;

function apiStatus(message, error = false) {
  $("apiStatus").textContent = message;
  $("apiStatus").classList.toggle("error", error);
}

function setOptions(select, placeholder, options, value = select.value) {
  select.replaceChildren(new Option(placeholder, ""), ...options.map(([label, key]) => new Option(label, key)));
  select.value = value;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

function updateSeriesOptions() {
  const filters = { search: $("seriesSearch").value, division: $("divisionFilter").value, streamed: $("streamedFilter").checked };
  for (const [id, completed] of [["completedSeries", true], ["upcomingSeries", false]]) {
    const items = seriesOptions(apiSeries, { ...filters, completed });
    const options = items.map(item => {
      const result = completed ? ` · ${item.t1Wins}–${item.t2Wins}` : "";
      const date = item.scheduledTime || item.games?.at(-1)?.gameDate?.slice(0, 10) || "";
      return [`${date} · ${item.division} · ${item.team1} vs ${item.team2}${result}${item.isStreamed ? " · Streamed" : ""}`, seriesKey(item)];
    });
    const key = selectedSeries && Boolean(selectedSeries.winner) === completed ? seriesKey(selectedSeries) : "";
    setOptions($(id), items.length ? `Choose ${completed ? "completed" : "upcoming"} series` : "No matching series", options, key);
  }
}

async function reloadSeries(refresh = false) {
  const request = ++listRequest;
  $("reloadSeries").disabled = true;
  apiStatus("Loading Archives series and teams…");
  try {
    const data = await loadSeries(refresh, $("yearSelect").value, $("splitSelect").value);
    if (request !== listRequest) return;
    apiSeries = data.series;
    apiTeams = data.teams;
    $("yearSelect").replaceChildren(...data.years.map(year => new Option(year)));
    $("yearSelect").value = data.year;
    $("yearSelect").disabled = data.years.length === 0;
    $("splitSelect").replaceChildren(...data.splits.map(split => new Option(split.label, split.key)));
    $("splitSelect").value = data.split;
    $("splitSelect").disabled = data.splits.length === 0;
    $("teamNames").replaceChildren(...apiTeams.map(name => new Option(name)));
    setOptions($("divisionFilter"), "All divisions", data.divisions.map(d => [d.division, d.division]));
    updateSeriesOptions();
    apiStatus(data.incomplete ? "Some Archives data could not load. Reload lists to retry." :
      data.divisions.length ? `${data.splits.find(item => item.key === data.split).label} ${data.year} · ${apiSeries.length} series · ${apiTeams.length} teams` : "No configured split found. Manual editing is available.", data.incomplete);
  } catch (error) {
    if (request === listRequest) apiStatus(`${error.message} Manual editing is available.`, true);
  } finally {
    if (request === listRequest) $("reloadSeries").disabled = false;
  }
}

function changeSplit() {
  apiSeries = []; // Never leave the old split's matches listed under the new one.
  updateSeriesOptions();
  reloadSeries();
}

// The team each side's logo was last set up for.
const logoTeams = new Map();

function setTeamFromApi(team, name) {
  setField(team + "Name", name);
  logoTeams.set(team, name);
  setLogo(team, logoUrl(name));
}

export function autocompleteTeam(team) {
  const name = values[team + "Name"].trim();
  const previous = logoTeams.get(team) || "";
  const match = apiTeams.find(item => item.toLowerCase() === name.toLowerCase());
  if (name.toLowerCase() === previous.toLowerCase()) {
    if (match) setField(team + "Name", match); // Same team: keep its logo.
    return;
  }
  logoTeams.set(team, name);
  if (match) {
    setTeamFromApi(team, match);
  } else if (values[team + "Logo"].url === logoUrl(previous)) {
    setLogo(team); // Drop the previous team's logo.
  }
}

export function updateGames(value = selectedGame) {
  selectedGame = value;
  const select = $("gameSelect");
  if (!select) return;
  select.onchange = updateGameHeadline;
  const games = [...(singleSeries?.games || [])].sort((a, b) => Date.parse(a.gameDate) - Date.parse(b.gameDate));
  const options = games.map((game, index) => [`Game ${index + 1} · ${game.matchId}`, game.matchId]);
  setOptions($("gameSelect"), "Entire series / manual", options, value);
  $("gameSelect").disabled = options.length === 0;
}

function updateGameHeadline() {
  selectedGame = $("gameSelect")?.value || "";
  if (selectedGame) {
    automaticHeadline = `GAME ${$("gameSelect").selectedIndex} HIGHLIGHTS`;
    setField("headline", automaticHeadline);
    selectPreview("thumbnail");
  } else {
    if (values.headline === automaticHeadline) setField("headline", "HIGHLIGHTS");
    automaticHeadline = null;
    schedulePreview();
  }
}

function setSeriesScores(series) {
  setField("team1Score", String((swapped ? series.t2Wins : series.t1Wins) ?? 0));
  setField("team2Score", String((swapped ? series.t1Wins : series.t2Wins) ?? 0));
  // The API gives no format; an unfinished series keeps what is in the field.
  const wins = Math.max(series.t1Wins ?? 0, series.t2Wins ?? 0);
  if (series.winner && wins) setField("seriesType", `BEST OF ${wins * 2 - 1}`);
}

export function configureSeriesTargets(selected) {
  const select = $("seriesTarget");
  const targets = [];
  if (selected.some(graphic => graphic.fields.includes("team1Name"))) {
    targets.push(["Single series", "team1,team2"]);
  }
  for (const graphic of selected) {
    for (const match of graphic.matches || []) {
      targets.push([match.title, match.teams.map(team => team.key).join(",")]);
    }
  }
  const previous = select.value;
  select.replaceChildren(...targets.map(([title, value]) => new Option(title, value)));
  if (targets.some(([, value]) => value === previous)) select.value = previous;
  $("seriesTargetField").hidden = targets.length < 2;
  $("swapTeams").hidden = !selected.some(graphic => graphic.fields.includes("team1Name"));
  $("refreshResults").hidden = !selected.some(graphic => graphic.fields.includes("team1Score"));
}

function chooseSeries(select, other) {
  const series = apiSeries.find(item => seriesKey(item) === select.value);
  ++resultRequest;
  selectedSeries = series || null;
  const target = $("seriesTarget").value;
  const bracket = target && target !== "team1,team2";
  $("refreshResults").disabled = !series || Boolean(bracket);
  other.value = "";
  if (!bracket) {
    singleSeries = selectedSeries;
    updateGames("");
    updateGameHeadline();
  }
  $("selectedSeriesLabel").textContent = series ? `Selected: ${series.team1} vs ${series.team2}` : "No series selected";
  if (!series) return;
  if (bracket) {
    const [first, second] = target.split(",");
    setTeamFromApi(first, series.team1);
    setTeamFromApi(second, series.team2);
  } else {
    if (swapped) defaultLogos.reverse();
    swapped = false;
    setTeamFromApi("team1", series.team1);
    setTeamFromApi("team2", series.team2);
    setSeriesScores(series);
  }
  setField("division", String(series.division));
  setField("splitText", String(series.split));
  setField("splitYear", String(series.year));
  closeEditor();
  schedulePreview(0);
}

async function refreshResults() {
  if (!selectedSeries) return;
  const request = ++resultRequest;
  const series = selectedSeries;
  $("refreshResults").disabled = true;
  apiStatus("Refreshing selected series results…");
  try {
    const matches = await getMatches(series.tournamentId, true);
    if (request !== resultRequest) return;
    const match = matches.find(item => item.id === series.id);
    if (!match) throw new Error("Selected series is missing from the latest response.");
    selectedSeries = singleSeries = { ...series, ...match };
    apiSeries = apiSeries.map(item => seriesKey(item) === seriesKey(series) ? selectedSeries : item);
    setSeriesScores(selectedSeries);
    updateGames();
    if (selectedGame && $("gameSelect") && !$("gameSelect").value) updateGameHeadline();
    updateSeriesOptions();
    apiStatus(`Results refreshed · ${values.team1Score}–${values.team2Score}`);
    schedulePreview(0);
  } catch (error) {
    if (request === resultRequest) apiStatus(error.message, true);
  } finally {
    if (request === resultRequest) $("refreshResults").disabled = false;
  }
}

function swapTeams() {
  for (const suffix of ["Name", "Score"]) {
    const left = values[`team1${suffix}`];
    setField(`team1${suffix}`, values[`team2${suffix}`]);
    setField(`team2${suffix}`, left);
  }
  const left = values.team1Logo;
  setLogo("team1", values.team2Logo.url, values.team2Logo.file);
  setLogo("team2", left.url, left.file);
  defaultLogos.reverse();
  const first = logoTeams.get("team1");
  logoTeams.set("team1", logoTeams.get("team2"));
  logoTeams.set("team2", first);
  swapped = !swapped;
  closeEditor();
  schedulePreview(0);
}

export function bindSeries(events) {
  ({ schedulePreview, selectPreview, closeEditor } = events);
  $("seriesTarget").addEventListener("change", () => {
    $("completedSeries").value = "";
    $("upcomingSeries").value = "";
    $("selectedSeriesLabel").textContent = "No series selected";
    $("refreshResults").disabled = true;
    ++resultRequest;
  });
  $("yearSelect").addEventListener("change", changeSplit);
  $("splitSelect").addEventListener("change", changeSplit);
  $("seriesSearch").addEventListener("input", updateSeriesOptions);
  $("divisionFilter").addEventListener("change", updateSeriesOptions);
  $("streamedFilter").addEventListener("change", updateSeriesOptions);
  $("completedSeries").addEventListener("change", () => chooseSeries($("completedSeries"), $("upcomingSeries")));
  $("upcomingSeries").addEventListener("change", () => chooseSeries($("upcomingSeries"), $("completedSeries")));
  $("reloadSeries").addEventListener("click", () => reloadSeries(true));
  $("refreshResults").addEventListener("click", refreshResults);
  $("swapTeams").addEventListener("click", swapTeams);
  reloadSeries();
}
