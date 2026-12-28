# Local Development Guide — Archives API + Thumbnail (PR #2)

This is a short guide for testing the generator locally without setting up Apache,
Docker, or a production clone. For final deployment checks, use the real Apache host.

## TL;DR

Run this from the repository root (Node 18+):

```bash
node tools/dev-server.mjs
```

Then open:

```text
http://127.0.0.1:8080/
```

Do not use VS Code Live Server for API or logo testing. The live Archives API rejects
other origins, and its icons send no CORS headers. A plain static server reproduces those
failures and cannot exercise the same-origin proxy path.

If port 8080 is in use:

```powershell
# PowerShell
$env:PORT=8081; node tools/dev-server.mjs
```

```bash
# bash/WSL
PORT=8081 node tools/dev-server.mjs
```

## What the dev server does

`tools/dev-server.mjs` is a zero-dependency helper that:

- serves the repo root as the static site;
- proxies `/api-proxy/...` to `https://thearchiveslol.com/...`;
- proxies `/logo-proxy/thearchiveslol.com/...` to the same host;
- applies the same API path/query restrictions proposed for production;
- allows GET requests only and keeps the proxy same-origin.

The rebuilt app uses the existing production `/logo-proxy/thearchiveslol.com/`
route for API requests and Archives icons. The alternative `/api-proxy` route
remains available in the dev server for comparison.

## Test checklist

Use Chrome or Edge DevTools and watch the Console and Network tabs.

The [original cropping issue](homepage-before.png) shows only the upper-left
corner of each graphic. Check that each card shows the whole design with a
margin around it and that the thumbnail keeps its 16:9 proportions.

| Area | Try this | Expected |
| --- | --- | --- |
| Boot | Open the dev-server URL | All seven cards show the full artwork, including the wide thumbnail. Check desktop and narrow widths. Select all and continue to see seven preview tabs and sections. |
| Selection | Choose only Spoiler Warning, then change graphics and add Thumbnail | Only chosen tabs and sections appear. The sidebar can be hidden and each section collapsed. |
| Shared fields | Edit division in one section and stage on a hotspot | Other sections show the new values. Reopening the chooser preserves edits. |
| API | Watch Network on the homepage, then continue to the workspace and click "Reload lists" | Series and team requests start on page load through `/logo-proxy/thearchiveslol.com/...`. Entering the workspace reuses the lists. Reload lists requests fresh data. |
| Series | Choose "Single series" and select a completed series | Team names, logos, scores, division, split, and year populate the applicable fields. Playoff team slots stay independent. |
| Filters | Search, filter by division, toggle "Streamed matches only" | Completed and upcoming lists both narrow correctly |
| Refresh | Change a team order with "Swap teams", then click "Refresh results" | Scores update; team order/edit state is preserved |
| Games | Select an individual game | Thumbnail opens; headline becomes the game headline; export filename gets `_game-N` |
| Playoffs | Select a bracket match in "Fill matchup" and choose a series. Edit a seed and upload a champion logo. Type a team that is not in the list. | The chosen pair fills in. Other matches keep their teams. The champion logo appears in both brackets. Unfilled slots and unknown teams show a placeholder logo, never another team's. |
| Uploads | Upload/drop a logo and edit a text hotspot | Changes apply to preview and exports |
| Exports | Export PNG for each preview and "Export all 7 as ZIP" | 1024×1024 for six social graphics, 1920×1080 for the thumbnail. The ZIP contains seven PNGs. A subset ZIP contains only the chosen graphics. |

If filters or selections drop the current series from the list, check that the selected
series label and "Refresh results" still agree.

The current live season has no real upcoming series, so an empty upcoming list is expected.
To test that flow, temporarily use a mock response or wait for the API to return future
non-bye matches.

## Regression checks

- **Missing icon:** `BLIGHT: Ascendant` uses `/icons/BLIGHT__Ascendant.png`.
  To force a 404, enter a nonexistent Archives icon URL in a team logo field.
  Confirm that previews and exports use a placeholder and display the warning.
- **Inline editor:** confirm Apply/Cancel/Escape return focus to the opening
  hotspot and clicking outside dismisses the editor.
- **Stage label fallback:** temporarily rename the "Swiss Stage" text in a test
  copy of `graphics/matchup/matchup.svg` and `graphics/spoiler/spoiler.svg` and
  confirm the matchup and spoiler labels still render.

## Production notes

Local success does not prove the deployed site works. The production app is Apache at
`https://socialgen.budaslounge.com/`. Deployment configuration is maintainer-managed and is
not part of this repository. Before deploy:

1. **API route:** verify production's existing `/logo-proxy/thearchiveslol.com/...`
   route permits the API GET paths and query strings used by the app.
2. **New assets:** publish `index.html` and recursively copy `assets/`, `styles/`,
   `scripts/` and `graphics/` as described in the [README](../README.md#layout).

After those are addressed, do one smoke test on the real staging/production URL.

## If you need more production parity

The dev server reproduces the browser-visible request path, not Apache itself. For a deeper
check, use the real staging host or mirror the production Apache vhost. Local Apache is
optional and not required for day-to-day work.

## Report back

Include the commit tested, browser/version, what passed or failed, and any console/network
errors. Screenshots of the seven previews and one exported ZIP are enough for visual review.
