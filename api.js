const ORIGIN = "https://thearchiveslol.com";
const TTL = 5 * 60 * 1000;
const FIRST_SEASON = 2026; // Earlier years have no season config.
const cache = new Map();

// The API docs say each run of punctuation or spaces becomes one "_", but the
// files are named per character: "BLIGHT: Ascendant" is BLIGHT__Ascendant.png.
export function logoUrl(name) {
  return `${ORIGIN}/icons/${name.replace(/[^a-z0-9]/gi, "_")}.png`;
}

export function proxyUrl(path) {
  return `./logo-proxy/thearchiveslol.com${path}`;
}

async function request(path, refresh = false) {
  const cached = cache.get(path);
  if (!refresh && cached && cached.expires > Date.now()) return cached.promise;
  const promise = (async () => {
    const response = await fetch(proxyUrl(path), { signal: AbortSignal.timeout(10000), cache: refresh ? "no-store" : "default" });
    if (!response.ok) throw new Error(`Archives API unavailable (HTTP ${response.status}).`);
    const body = await response.json();
    if (body.ok !== true || body.data == null) throw new Error("Invalid Archives API response.");
    return body.data;
  })();
  cache.set(path, { promise, expires: Date.now() + TTL });
  try {
    return await promise;
  } catch (error) {
    if (cache.get(path)?.promise === promise) cache.delete(path);
    throw error;
  }
}

export async function getMatches(tournamentId, refresh = false) {
  const matches = [];
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const page = await request(`/api/tournament/${tournamentId}/matches?limit=${limit}&offset=${offset}`, refresh);
    matches.push(...page.matches);
    if (matches.length >= Number(page.total) || page.matches.length < limit) return matches;
  }
}

// One season's choices that have registered tournaments: the regular splits,
// newest first, then each draft event so a draft is never the default over them.
export function seasonSplits(config, tournaments) {
  const ids = new Set(tournaments.map(tournament => String(tournament.tournament_id)));
  // Season statuses can remain active after a split ends, so they are ignored.
  const registered = split => (config.splits?.[split] || []).filter(d => ids.has(String(d.tournament_id)));
  const entry = (d, division, split) => ({ id: d.tournament_id, division, split, year: d.year ?? config.year });
  const regular = ["autumn", "summer", "spring", "winter"].flatMap(split => {
    const name = `${split === "autumn" ? "Fall" : split[0].toUpperCase() + split.slice(1)} Split`;
    const divisions = registered(split).map(d => entry(d, d.division_label.replace(/\s+division$/i, ""), name));
    return divisions.length ? [{ key: split, label: name, divisions }] : [];
  });
  // A draft event is labelled by its month, e.g. "October Draft". Its graphics
  // read "Draft" for the split and the month for the division.
  const drafts = registered("draft").sort((a, b) => b.tournament_id - a.tournament_id).map(d => {
    const month = d.division_label.replace(/\s+draft$/i, "");
    return { key: `draft-${d.tournament_id}`, label: `Draft (${month})`, divisions: [entry(d, month, "Draft")] };
  });
  return [...regular, ...drafts];
}

export function seriesDate(series) {
  const dates = (series.games || []).map(game => Date.parse(game.gameDate)).filter(Number.isFinite);
  if (dates.length) return Math.max(...dates);
  const scheduled = series.scheduledTime || "";
  // The API uses month/day and Eastern wall-clock time without a year.
  const match = scheduled.match(/^([A-Za-z]+ \d+) (\d+:\d+ [AP]M) ET$/);
    if (!match) return Date.parse(scheduled) || 0;
  const wallTime = Date.parse(`${match[1]}, ${series.year} ${match[2]} GMT`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(new Date(wallTime)).find(part => part.type === "timeZoneName").value;
  return wallTime - Number(offset.replace("GMT", "")) * 3600000;
}

export function seriesKey(series) {
  return `${series.tournamentId}:${series.id}`;
}

export function seriesOptions(series, { completed, search = "", division = "", streamed = false }) {
  const query = search.trim().toLowerCase();
  return series.filter(item => Boolean(item.winner) === completed &&
    (completed || (Boolean(item.scheduledTime) && seriesDate(item) >= Date.now())) &&
    (!division || item.division === division) && (!streamed || item.isStreamed) &&
    `${item.team1} ${item.team2} ${item.division} ${item.scheduledTime || ""}`.toLowerCase().includes(query))
    .sort((a, b) => completed ? seriesDate(b) - seriesDate(a) : seriesDate(a) - seriesDate(b));
}

export async function loadSeries(refresh = false, wantedYear = "", wantedSplit = "") {
  const current = new Date().getFullYear();
  const calendar = Array.from({ length: current - FIRST_SEASON + 1 }, (_, index) => current - index);
  const [tournaments, ...configs] = await Promise.all([
    request("/api/tournaments", refresh),
    ...calendar.map(value => {
      const config = request(`/api/seasons/config?year=${value}`, refresh);
      return value === current ? config : config.catch(() => ({}));
    })
  ]);
  // Only years with something to show are offered, newest first, so a new year
  // becomes the default once its first split is set up.
  const seasons = configs.map((config, index) => ({ year: String(calendar[index]), splits: seasonSplits(config, tournaments) }))
    .filter(season => season.splits.length);
  const season = seasons.find(item => item.year === wantedYear) || seasons[0];
  const split = season?.splits.find(item => item.key === wantedSplit) || season?.splits[0];
  const divisions = split?.divisions || [];
  const results = await Promise.allSettled(divisions.map(async division => {
    const [matches, standings] = await Promise.allSettled([
      getMatches(division.id, refresh), request(`/api/tournament/${division.id}/standings`, refresh)
    ]);
    return {
      series: matches.status === "fulfilled" ? matches.value.map(match => ({ ...match, ...division, id: match.id, tournamentId: division.id })) : [],
      teams: standings.status === "fulfilled" ? standings.value.standings.map(row => row.team) : [],
      incomplete: matches.status === "rejected" || standings.status === "rejected"
    };
  }));
  const loaded = results.filter(result => result.status === "fulfilled").map(result => result.value);
  const series = loaded.flatMap(result => result.series);
  const teams = [...new Set([...loaded.flatMap(result => result.teams), ...series.flatMap(item => [item.team1, item.team2])].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { series, teams, divisions, years: seasons.map(item => item.year), year: season?.year || "",
    splits: season?.splits || [], split: split?.key || "", incomplete: loaded.length !== results.length || loaded.some(result => result.incomplete) };
}
