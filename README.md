# nrf-frontend

[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_nrf-frontend&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=DEFRA_nrf-frontend)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_nrf-frontend&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=DEFRA_nrf-frontend)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_nrf-frontend&metric=coverage)](https://sonarcloud.io/summary/new_code?id=DEFRA_nrf-frontend)

## Requirements

### Node.js / NPM

For the minimum Node / NPM versions, see package.json `engines`, and also .nvmrc.

To switch to the required version of Node, ensure you have [nvm](https://github.com/nvm-sh/nvm) installed, and then run:

```
nvm use
```

## Local Development

The frontend runs locally as part of the [nrf-solution](https://github.com/DEFRA/nrf-solution) meta-repo: `tilt up` from the nrf-solution root brings up the full stack — this service, its Docker Compose dependencies (LocalStack, Redis, MongoDB) — with hot reload.

See the [nrf-solution README](https://github.com/DEFRA/nrf-solution/blob/main/README.md) for setup, ports and troubleshooting.

## Interactive map

The boundary check result page and the draw boundary page use [@defra/interactive-map](https://github.com/DEFRA/interactive-map) with MapLibre GL to display and draw red line boundaries. The map client code is in `src/client/javascripts/map/`, built as two webpack entries: `map/upload/index.js` (`upload-preview-map`) and `map/draw/index.js` (`draw-boundary-map`).

### Key details

- **Bundled ESM** — the package's ESM build is bundled by webpack, which also emits MapLibre's web worker as a `/public/<hash>.mjs` asset. The package sets the worker URL itself, so we don't configure it. Only the package's CSS files are copied, by `CopyPlugin` in `webpack.config.js`.
- **Separate webpack entry points** — each map page has its own entry (`upload-preview-map`, `draw-boundary-map`) so map code is only loaded on pages that need it.
- **Server-side coordinate projection** — the impact assessor API defaults to returning geometry in WGS84 (EPSG:4326), which MapLibre requires. No client-side reprojection is needed.
- **CSP** — map `<script>` tags must include `nonce="{{ nonce }}"` (Blankie). MapLibre's worker is same-origin, covered by `'self'` in `workerSrc`; `blob:` is only needed if assets are served cross-origin, when MapLibre wraps the worker in a blob URL, and the `MAP_STYLE_URL` origin is added to `connectSrc` automatically.
- **`MAP_STYLE_URL`** — set this env var to a [Mapbox Style Spec](https://maplibre.org/maplibre-style-spec/) URL (e.g. OS Maps). Defaults to MapLibre demo tiles for local dev.

## Other docs

- [Application caching](./docs/app-caching.md)
- [Licence](./docs/licence.md)
