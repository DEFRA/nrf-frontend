const EMPTY_FEATURE_PROPERTIES = Object.freeze({})

/**
 * @param {{ drawPlugin: import('@defra/interactive-map/plugins/draw').DrawPlugin, initialFeature: import('geojson').Feature|null }} params
 * @returns {boolean}
 */
export function hydrateInitialDrawFeature({ drawPlugin, initialFeature }) {
  if (
    initialFeature?.type !== 'Feature' ||
    !initialFeature?.geometry ||
    typeof drawPlugin?.addFeature !== 'function'
  ) {
    return false
  }

  drawPlugin.addFeature({
    ...initialFeature,
    id: initialFeature.id || crypto.randomUUID(),
    properties: initialFeature.properties ?? EMPTY_FEATURE_PROPERTIES
  })

  return true
}

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {{ drawPlugin: import('@defra/interactive-map/plugins/draw').DrawPlugin, initialFeature: import('geojson').Feature|null, bounds: import('../../shared-helpers/common-map-plugins.js').MapBounds|null, boundaryInfoPanel: { checkExistingBoundary: (feature: import('geojson').Feature) => void } }} params - bounds is [west, south, east, north], with the room around the boundary the server added
 */
export function wireSavedBoundary(
  interactiveMap,
  { drawPlugin, initialFeature, bounds, boundaryInfoPanel }
) {
  // The draw plugin creates its underlying MapboxDraw control asynchronously
  // (a React effect gated on the map being ready), so drawPlugin.addFeature is a
  // no-op if called straight from 'map:ready' — it silently drops the feature
  // because the control doesn't exist yet. 'draw:ready' fires once that control
  // has actually been created.
  function onDrawReady() {
    const hydrated = hydrateInitialDrawFeature({ drawPlugin, initialFeature })

    if (hydrated) {
      if (bounds) {
        interactiveMap.fitToBounds(bounds)
      }
      boundaryInfoPanel.checkExistingBoundary(initialFeature)
    }
  }

  interactiveMap.on('draw:ready', onDrawReady)
}
