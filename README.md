# The Archives — Social Graphic Generator

Choose one or more graphics on the homepage, then select an Archives series
or enter the details manually. The sidebar shows a collapsible section for
each selected graphic. Edits to shared fields update all their copies.

Matchup, spoiler warning, results and the YouTube thumbnail use the single
series. Quarterfinals, semifinals and finals have separate team slots.
Use **Fill matchup** to choose a playoff match before selecting its series.
Unfilled slots show "TBD" and a placeholder logo.
The quarterfinal and semifinal seed fields are editable. You can add logos
to the finalist and champion boxes, with a shared champion logo across both
brackets. The finals template includes the grand final and consolation match.

**Change graphics** preserves your edits. **Export PNG**
downloads the active graphic. The ZIP contains one PNG per selected graphic.
The six social graphics are 1024 × 1024 and the thumbnail is 1920 × 1080.

The browser uses the existing same-origin proxy for Archives requests.

This repository holds the app only. Hosting is maintained separately by the
maintainer; changes arrive as pull requests, get reviewed, and are deployed from
here. Nothing needed to run or develop the app lives outside this repo.

## Running it locally

It must be served over HTTP; opening `index.html` from disk will not work because
the app fetches the SVG templates and the browser blocks that on `file://`.

```bash
node tools/dev-server.mjs
# then open http://127.0.0.1:8080/
```

Node 18+ is required for the dev server. No build step or dependencies to install.
Use the dev server for API and logo testing because the Archives API requires
the proxy. See [the local test guide](docs/pr-2-production-parity-test-plan.md).

## How it works

Each graphic loads its own SVG from its folder. The original Affinity
strip in `graphics/shared/template.svg` is the source for the standalone
matchup, spoiler and results templates.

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
index.html                        homepage and workspace markup
assets/                           favicon and shared Archives icon
styles/base.css                   common controls and typography
styles/homepage.css               graphic selection and preview cards
styles/workspace.css              layout, toolbar and preview tabs
styles/sidebar.css                settings, series controls and uploads
styles/editor.css                 preview canvas, hotspots and inline editor
scripts/app.js                    navigation, preview scheduling and export actions
scripts/homepage.js               graphic selection and sample previews
scripts/fields.js                 shared values, sidebar controls and render snapshots
scripts/editor.js                 hotspot buttons, inline editing and drop targets
scripts/series.js                 series selection, autocomplete, games and refresh
scripts/api.js                    Archives API requests, caching and filtering
scripts/logos.js                  image loading, proxy fallback and placeholders
scripts/svg.js                    SVG transforms, text sizing and logo placement
scripts/render.js                 template loading and canvas rendering
scripts/exports.js                filenames, PNG downloads and ZIP packaging
graphics/index.js                 ordered list of available graphics
graphics/matchup/index.js         matchup fields, hotspots and artwork
graphics/matchup/matchup.svg      standalone matchup artwork
graphics/spoiler/index.js         spoiler warning fields, hotspots and artwork
graphics/spoiler/spoiler.svg      standalone spoiler warning artwork
graphics/results/index.js         results fields, hotspots and artwork
graphics/results/results.svg      standalone results artwork
graphics/thumbnail/index.js       thumbnail fields, hotspots and artwork
graphics/thumbnail/thumbnail.svg  1920x1080 thumbnail source
graphics/quarters/                quarterfinal bracket and SVG
graphics/semis/                   semifinal bracket and SVG
graphics/finals/                  grand final and consolation match and SVG
graphics/shared/playoffs.js       common playoff controls and artwork
graphics/shared/social.js         shared social artwork labels
graphics/shared/template.svg      original Affinity artboard strip
```

A clone can be served from its root as-is.

The stylesheet and module URLs use a `?v=12` cache key. **Bump the version
in the HTML and module imports whenever you change the scripts or stylesheet.**
Cloudflare holds these for four hours on our host, and a browser hard-refresh does not
bypass the edge copy.

## Editing the artwork

`graphics/shared/template.svg` is the design source, exported from Affinity — 3.5 MB, with six
embedded base64 images. Keep the group IDs and 1024 px dimensions when replacing an individual
artboard. The playoff templates use the original text positions to locate
team names and seeds.

Each graphic module defines its own fixed hotspot rectangles in artwork pixels.
Re-measure them when a template re-export moves text or logos. To add a graphic,
define its fields, artwork dimensions, hotspots and draw function in its own
module and register it in `graphics/index.js`. The homepage, sidebar, tabs and exports
use this registration.

The thumbnail template has its own fixed hotspot rectangles and SVG layer IDs.
Keep these IDs when re-exporting the thumbnail. When no logo is supplied, the
app uses the corresponding built-in matchup emblem for both social graphics
and thumbnail.

## Deployment

Publish `index.html` and the complete `assets/`, `styles/`, `scripts/` and
`graphics/` directories. The hosting repository's staging script (for example
`deploy/push.ps1`) must copy these directories recursively and preserve their paths.
The existing `/logo-proxy/thearchiveslol.com/...` route must allow the Archives
API GET requests as well as icons. Hosting configuration is maintained separately.

## Contributing

Fork, branch, and open a pull request against `main`. Check all seven previews,
a subset ZIP and individual PNG exports using the [local test guide](docs/pr-2-production-parity-test-plan.md).

## Credits

The favicon (TA emblem) is reused from
<https://thearchiveslol.com/icons/TA_Icon.png> with permission.
