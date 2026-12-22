# The Archives — Social Graphic Generator

Single-page tool that produces **matchup**, **spoiler warning**, **results** and
**YouTube thumbnail** graphics. Select an Archives series (the latest split is
shown first; earlier ones can be picked) or enter the details manually. Export individual PNGs or all four as a ZIP. The social graphics are
1024 × 1024 and the thumbnail is 1920 × 1080.

Everything happens in the browser. There is no server-side code, no database and
no API keys. The app uses `index.html`, `styles.css`, `app.js`, `api.js`, and
the artwork in `template.svg` and `thumbnail.svg`. The Archives API is accessed
through the existing same-origin server proxy.

This repository holds the app only. Hosting is maintained separately by the
maintainer; changes arrive as pull requests, get reviewed, and are deployed from
here. Nothing needed to run or develop the app lives outside this repo.

## Running it locally

It must be served over HTTP; opening `index.html` from disk will not work because
the app `fetch()`es `template.svg` and the browser blocks that on `file://`.

```bash
node tools/dev-server.mjs
# then open http://127.0.0.1:8080/
```

Node 18+ is required for the dev server. No build step or dependencies to install.
Use the dev server for API and logo testing because the Archives API requires
the proxy. See [the local test guide](docs/pr-2-production-parity-test-plan.md).

## How it works

`template.svg` is one artboard strip, 1024 px wide per graphic:

| Artboard | x offset | Exported as |
| --- | --- | --- |
| matchup | 0 | `<teams>_matchup.png` |
| spoiler warning | 1074 | `<teams>_spoiler-warning.png` |
| results | 2148 | `<teams>_results.png` |
| thumbnail (separate SVG) | 0 | `<teams>_thumbnail.png` |

At load, `template.svg` is fetched as text and parsed with `DOMParser`. For each
render, the app:

1. clones the parsed document, replaces the two logo `<use>` placeholders with
   `<image>` elements carrying the chosen logo as a data URL;
2. rewrites the team names and division, measuring the string in Bebas Neue and
   shrinking it to fit its slot (see `centreText`);
3. hands the whole strip to [canvg](https://github.com/canvg/canvg) to rasterise
   the selected artboard onto a canvas of the appropriate dimensions;
4. converts the canvas to a PNG blob and downloads it, or zips all four with
   [JSZip](https://stuk.github.io/jszip/).

Because the artwork is edited elsewhere (Affinity), the code deliberately does
not hardcode text positions: `fullTransform`/`pointInRoot` walk the nested
`transform` attributes so measured widths and centres stay correct even when the
design file moves things around. Logo slots are found by element id
(`team1Logo`, `team2Logo`, and the matching name groups).

External runtime dependencies, both from jsDelivr: `canvg@4.0.3`, `jszip@3.10.1`.
The Bebas Neue webfont comes from Google Fonts. **No network, no renders** — the
app says so rather than silently substituting a fallback font.

## Logo URLs and CORS

Logos can be uploaded (used as-is) or pulled from a URL. Many hosts do not send
`Access-Control-Allow-Origin`, so a direct `fetch()` is refused even though the
image is public. When a direct request fails, the app retries through the
same-origin endpoint `/logo-proxy/<host>/<path>`.

Archives API calls and Archives-hosted logos use
`/logo-proxy/thearchiveslol.com/...` directly. An unavailable Archives icon
uses a neutral placeholder and displays a warning, so previews and exports
remain available.

That endpoint is a server-side fetcher provided by the deployment, not by the
app. Served anywhere else, the fallback simply 404s and the upload path still
works — so a local checkout is fully usable without it. Which hosts it accepts
is a hosting decision, deliberately allowlisted rather than open.

## Layout

```
index.html            markup: sidebar, preview tabs, canvas, edit popover
styles.css            all styling
app.js                all behaviour (SVG manipulation, canvg render, export)
api.js                Archives API requests, caching and series filtering
template.svg          source artwork: three 1024x1024 artboards side by side
thumbnail.svg         source artwork: 1920x1080 thumbnail
favicon.ico           tab icon, 16/32/48/64, shared with our other tools
apple-touch-icon.png  180px iOS home-screen icon
```

A clone can be served from its root as-is.

`index.html` loads the other two with a `?v=` cache key (`styles.css?v=6`,
`app.js?v=6`), and `app.js` imports `api.js?v=6`. **Bump these cache keys whenever
you change the scripts or stylesheet**: Cloudflare
holds these for four hours on our host, and a browser hard-refresh does not
bypass the edge copy.

## Editing the artwork

`template.svg` is the design source, exported from Affinity — 3.5 MB, with six
embedded base64 images. Keep the artboard order and the 1024 px widths, and keep
the group ids the script looks up; the positions themselves are free because
everything is measured at render time.

**One exception:** the clickable hotspots in `app.js` (`HOTSPOTS`) are fixed
rectangles in artwork pixels. If a re-export moves the logos or the text blocks,
the artwork follows but the hotspots do not, and clicks land on the wrong thing
with no error. Re-measure them whenever the template's layout changes.

The thumbnail template has its own fixed hotspot rectangles and SVG layer IDs.
Keep these IDs when re-exporting the thumbnail. When no logo is supplied, the
app uses the corresponding built-in matchup emblem for both social graphics
and thumbnail.

## Deployment

The maintainer's Apache deployment must publish `index.html`, `styles.css`,
`app.js`, `api.js`, `template.svg`, `thumbnail.svg`, `favicon.ico` and
`apple-touch-icon.png`. Add `api.js` and `thumbnail.svg` to the deployment
script's staging list (for example `deploy/push.ps1` in the hosting repository).
The existing `/logo-proxy/thearchiveslol.com/...` route must allow the Archives
API GET requests as well as icons. Hosting configuration is maintained separately.

## Contributing

Fork, branch, and open a pull request against `main`. Keep changes to the app —
`index.html`, `styles.css`, `app.js`, `api.js`, both SVG templates and the icons — so the PR is
reviewable and can be deployed as-is. Please check that a checkout still renders
all four artboards and exports a ZIP before opening it.

## Credits

The favicon (TA emblem) is reused from
<https://thearchiveslol.com/icons/TA_Icon.png> with permission.
