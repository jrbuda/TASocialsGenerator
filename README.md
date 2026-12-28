# The Archives — Social Graphic Generator

Single-page tool that produces **matchup**, **spoiler warning**, **results** and
**YouTube thumbnail** graphics. Choose one or more graphics on the homepage,
then select an Archives series or enter the details manually. The sidebar shows
a collapsible section for each selected graphic. Editing a shared field in any
section updates all its copies, including edits made directly on the preview.

Use **Change graphics** to adjust the selection and keep your edits. **Export PNG**
downloads the active preview. The ZIP contains only the selected graphics.
Social graphics are 1024 × 1024 and thumbnails are 1920 × 1080.

The browser uses the existing same-origin proxy for Archives requests.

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

The homepage renders each card from the same artwork and drawing code as the
editor. The app parses each template once and clones it for each render.
The graphic's drawing function replaces text and logos, then
[canvg](https://github.com/canvg/canvg) rasterises the selected artboard.
[JSZip](https://stuk.github.io/jszip/) bundles the selected PNGs.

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
index.html            homepage and workspace markup
styles.css            layout and controls
app.js                navigation, preview scheduling and export actions
homepage.js           graphic selection and sample previews
graphics.js           ordered list of available graphics
matchup.js            matchup fields, hotspots and artwork
spoiler.js            spoiler warning fields, hotspots and artwork
results.js            results fields, hotspots and artwork
thumbnail.js          thumbnail fields, hotspots and artwork
fields.js             shared values, sidebar controls and render snapshots
editor.js             hotspot buttons, inline editing and drop targets
series.js             series selection, autocomplete, game selection and refresh
api.js                Archives API requests, caching and series filtering
logos.js              image loading, proxy fallback and placeholders
social.js             shared social artwork labels
svg.js                SVG transforms, text sizing and logo placement
render.js             template loading and canvas rendering
exports.js            filenames, PNG downloads and ZIP packaging
template.svg          source artwork: three 1024x1024 artboards side by side
thumbnail.svg         source artwork: 1920x1080 thumbnail
favicon.ico           tab icon, 16/32/48/64, shared with our other tools
apple-touch-icon.png  180px iOS home-screen icon
```

A clone can be served from its root as-is.

The stylesheet and module URLs use a `?v=7` cache key. **Bump the version
in the HTML and module imports whenever you change the scripts or stylesheet.**
Cloudflare holds these for four hours on our host, and a browser hard-refresh does not
bypass the edge copy.

## Editing the artwork

`template.svg` is the design source, exported from Affinity — 3.5 MB, with six
embedded base64 images. Keep the artboard order and the 1024 px widths, and keep
the group ids the script looks up; the positions themselves are free because
everything is measured at render time.

Each graphic module defines its own fixed hotspot rectangles in artwork pixels.
Re-measure them when a template re-export moves text or logos. To add a graphic,
define its fields, artwork dimensions, hotspots and draw function in its own
module and register it in `graphics.js`. The homepage, sidebar, tabs and exports
use this registration.

The thumbnail template has its own fixed hotspot rectangles and SVG layer IDs.
Keep these IDs when re-exporting the thumbnail. When no logo is supplied, the
app uses the corresponding built-in matchup emblem for both social graphics
and thumbnail.

## Deployment

Publish `index.html`, `styles.css`, **all root-level JavaScript modules listed
above**, `template.svg`, `thumbnail.svg`, `favicon.ico` and `apple-touch-icon.png`.
Update the hosting repository's staging list (for example `deploy/push.ps1`)
to include every imported module at its original path.
The existing `/logo-proxy/thearchiveslol.com/...` route must allow the Archives
API GET requests as well as icons. Hosting configuration is maintained separately.

## Contributing

Fork, branch, and open a pull request against `main`. Check all four previews,
a subset export and a single PNG using the [local test guide](docs/pr-2-production-parity-test-plan.md).

## Credits

The favicon (TA emblem) is reused from
<https://thearchiveslol.com/icons/TA_Icon.png> with permission.
