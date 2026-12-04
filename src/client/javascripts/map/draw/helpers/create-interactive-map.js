import { InteractiveMap } from '@defra/interactive-map'
import maplibreProvider from '@defra/interactive-map/providers/maplibre'
import {
  DEFAULT_MAP_CENTER,
  DRAW_MAP_MAX_ZOOM
} from '../../shared-helpers/constants.js'
import { ENGLAND_MAX_BOUNDS } from '../../../../../shared/england-max-bounds.js'
import { configureMaplibreWorker } from '../../shared-helpers/configure-maplibre-worker.js'
import { transformRequest } from '../../shared-helpers/transform-request.js'

const DEFAULT_ZOOM = 8.5

/**
 * @param {string} mapElementId
 * @param {{ mapStyles: ReturnType<typeof import('../../shared-helpers/styles.js').getMapStyles>, plugins: import('../../shared-helpers/map-types.js').MapPlugin[], bounds: number[]|null, center: number[]|null }} params
 */
export function createInteractiveMap(
  mapElementId,
  { mapStyles, plugins, bounds, center }
) {
  configureMaplibreWorker()

  return new InteractiveMap(mapElementId, {
    behaviour: 'inline',
    mapProvider: maplibreProvider(),
    mapStyle: mapStyles[0],
    center: center || DEFAULT_MAP_CENTER,
    bounds,
    maxBounds: ENGLAND_MAX_BOUNDS,
    maxZoom: DRAW_MAP_MAX_ZOOM,
    zoom: DEFAULT_ZOOM,
    containerHeight: '100%',
    // Avoids a spurious history.replaceState() on the initial map move,
    // which can trigger a GTM History Change-based Page View a second time.
    urlPosition: 'none',
    transformRequest,
    plugins
  })
}
