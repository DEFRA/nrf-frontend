import { createCommonMapPlugins } from '../shared-helpers/common-map-plugins.js'
import { FILL_LAYER_IDS } from '../shared-helpers/datasets.js'
import { wireFillOpacityOnZoom } from '../shared-helpers/fill-opacity-on-zoom.js'
import { readExistingBoundary } from '../shared-helpers/read-boundary-metadata.js'
import { wireSavedBoundary } from './helpers/saved-boundary.js'
import { wireMapErrorLogging } from '../shared-helpers/map-error-logging.js'
import { createInteractiveMap } from './helpers/create-interactive-map.js'

// The element carrying the boundary. Its id is the map's id, and the map saves
// the style a person picks in localStorage under that id, so each page with a
// preview map needs its own id to keep one page's style off another's.
const MAP_ELEMENT_SELECTOR = '[data-existing-boundary-geojson]'

/**
 * A page can ask for a plainer map through data attributes on the map element:
 * - data-map-style-id: a style id from getMapStyles
 * - data-map-controls="none": only the scale bar, no zoom, fullscreen, key,
 *   datasets or style choices
 * - data-map-controls="zoom": as "none", plus the + and - zoom buttons
 * - data-map-mouse-zoom="off": the mouse wheel, double click and box select no
 *   longer zoom the map, so scrolling the page never gets caught by the map
 * @param {HTMLElement} mapElement
 */
function readMapOptions(mapElement) {
  const { mapStyleId, mapControls, mapMouseZoom } = mapElement.dataset
  return {
    styleId: mapStyleId,
    controlsHidden: mapControls === 'none' || mapControls === 'zoom',
    zoomButtons: mapControls === 'zoom',
    mouseZoomOff: mapMouseZoom === 'off'
  }
}

/**
 * @param {import('maplibre-gl').Map} map
 */
function disableMouseZoom(map) {
  map.scrollZoom.disable()
  map.doubleClickZoom.disable()
  map.boxZoom.disable()
}

/**
 * The plugins and option overrides for the map the page asked for.
 * @param {{ mapOptions: ReturnType<typeof readMapOptions>, commonPlugins: ReturnType<typeof createCommonMapPlugins> }} params
 */
function getMapConfig({ mapOptions, commonPlugins }) {
  const { mapStyles, datasetsPlugin, mapKeyPlugin, mapStylesPlugin } =
    commonPlugins
  const { styleId, controlsHidden, zoomButtons } = mapOptions
  const requestedStyle = mapStyles.find(({ id }) => id === styleId)

  return {
    plugins: controlsHidden
      ? [commonPlugins.scaleBarPlugin]
      : [
          datasetsPlugin,
          mapKeyPlugin,
          mapStylesPlugin,
          commonPlugins.scaleBarPlugin
        ],
    overrides: {
      // An unknown style id keeps the default style
      ...(requestedStyle && { mapStyle: requestedStyle }),
      ...(controlsHidden && {
        enableMapControls: false,
        enableZoomControls: zoomButtons,
        enableFullscreen: false
      })
    }
  }
}

/**
 * The preview map, its options and the boundary it shows.
 * @typedef {object} PreviewMapParams
 * @property {ReturnType<typeof createInteractiveMap>} interactiveMap
 * @property {ReturnType<typeof readMapOptions>} mapOptions
 * @property {import('geojson').Feature | undefined} initialFeature
 */

/**
 * @param {PreviewMapParams} params
 */
function wireMap({ interactiveMap, mapOptions, initialFeature }) {
  /** @param {{ map: import('maplibre-gl').Map }} mapReadyEvent */
  function onMapReady({ map }) {
    if (mapOptions.mouseZoomOff) {
      disableMouseZoom(map)
    }
    wireMapErrorLogging(map)
    wireSavedBoundary(map, initialFeature)
  }

  interactiveMap.on('map:ready', onMapReady)

  wireFillOpacityOnZoom(interactiveMap, { fillLayerIds: FILL_LAYER_IDS })
}

function initPreviewMap() {
  const mapElement = document.querySelector(MAP_ELEMENT_SELECTOR)

  if (!mapElement) {
    return
  }

  const { initialFeature, bounds, center } = readExistingBoundary(mapElement)

  const mapOptions = readMapOptions(mapElement)
  const commonPlugins = createCommonMapPlugins()
  const { plugins, overrides } = getMapConfig({ mapOptions, commonPlugins })

  const interactiveMap = createInteractiveMap(mapElement.id, {
    mapStyles: commonPlugins.mapStyles,
    bounds,
    center,
    plugins,
    overrides
  })

  wireMap({ interactiveMap, mapOptions, initialFeature })
}

document.addEventListener('DOMContentLoaded', initPreviewMap)
