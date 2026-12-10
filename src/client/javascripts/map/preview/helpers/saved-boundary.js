import {
  BOUNDARY_FILL_OPACITY,
  BOUNDARY_LINE_WIDTH,
  BOUNDARY_STROKE_COLOR
} from '../../shared-helpers/constants.js'

// Renders the saved boundary as a static, non-interactive GeoJSON source with
// fixed fill/line paint layers. This is only for read-only preview use (the
// file preview and certificate maps). The draw map hydrates the saved boundary
// into MapboxDraw instead (its own saved-boundary helper), because there it
// must stay editable — reusing this function there would
// render the shape without making it selectable/editable in the draw tool.

/**
 * @param {import('maplibre-gl').Map} map - MapLibre map instance
 * @param {object} options
 * @param {string} options.sourceId
 * @param {import('geojson').GeoJSON} options.geojson
 * @param {string} options.color
 * @param {number} options.fillOpacity
 * @param {number} options.lineWidth
 * @param {import('maplibre-gl').LineLayerSpecification['paint']} [options.linePaint]
 * @returns {boolean}
 */
export function renderSavedBoundary(
  map,
  { sourceId, geojson, color, fillOpacity, lineWidth, linePaint = {} }
) {
  if (!geojson) {
    return false
  }

  if (map.getSource(sourceId)) {
    return false
  }

  map.addSource(sourceId, {
    type: 'geojson',
    data: geojson,
    // Disable geojson-vt's simplification: a small red line boundary (e.g. a
    // single building footprint a few metres across) gets simplified down to
    // a degenerate/zero-area shape in the low-zoom internal tiles, so it
    // silently disappears when the map is zoomed out. This is a single
    // static shape, not a large dataset needing LOD simplification, so full
    // precision at every zoom is cheap.
    tolerance: 0
  })

  map.addLayer({
    id: `${sourceId}-fill`,
    type: 'fill',
    source: sourceId,
    paint: {
      'fill-color': color,
      'fill-opacity': fillOpacity
    }
  })

  map.addLayer({
    id: `${sourceId}-line`,
    type: 'line',
    source: sourceId,
    paint: {
      'line-color': color,
      'line-width': lineWidth,
      ...linePaint
    }
  })

  return true
}

const BOUNDARY_SOURCE_ID = 'boundary'

/**
 * @param {import('maplibre-gl').Map} map
 * @param {import('geojson').Feature|null} initialFeature
 */
export function wireSavedBoundary(map, initialFeature) {
  // A single once('style.load', ...) listener can miss the point at which
  // the style actually finishes loading — 'styledata' fires multiple times
  // while a style is being built up, so re-check on every occurrence rather
  // than trusting the first one.
  //
  // Check getStyle(), not isStyleLoaded(): the latter is also false while base
  // map tiles load, and 'styledata' doesn't fire when a tile finishes, so on
  // slow tiles the boundary would never be added.
  //
  // This listener is kept subscribed (not once()) rather than detached after
  // the first successful render, because switching the base map style (via
  // the map styles panel) calls maplibre's setStyle(), which fully replaces
  // the style and clears any manually-added sources/layers — including this
  // boundary. Re-running on every styledata event re-adds it after a style
  // switch too; renderSavedBoundary is a no-op while the source still exists.
  function renderIfStyleReady() {
    if (!map.getStyle()) {
      return
    }

    renderSavedBoundary(map, {
      sourceId: BOUNDARY_SOURCE_ID,
      geojson: initialFeature,
      color: BOUNDARY_STROKE_COLOR,
      fillOpacity: BOUNDARY_FILL_OPACITY,
      lineWidth: BOUNDARY_LINE_WIDTH
    })
  }

  renderIfStyleReady()
  map.on('styledata', renderIfStyleReady)
}
