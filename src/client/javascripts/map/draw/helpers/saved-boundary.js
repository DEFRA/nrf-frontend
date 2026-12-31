const EMPTY_FEATURE_PROPERTIES = Object.freeze({})

/**
 * @param {Pick<import('./draw-tools.js').DrawToolsPlugins, 'drawPlugin'> & { initialFeature: import('geojson').Feature|null }} params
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
 * The saved boundary, and the panel that checks it.
 * @typedef {object} SavedBoundaryParams
 * @property {import('geojson').Feature|null} initialFeature
 * @property {import('../../shared-helpers/common-map-plugins.js').MapBounds|null} bounds
 * @property {{ checkExistingBoundary: (feature: import('geojson').Feature) => void }} boundaryInfoPanel
 */

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {Pick<import('./draw-tools.js').DrawToolsPlugins, 'drawPlugin'> & SavedBoundaryParams} params - bounds includes the room around the boundary the server added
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
