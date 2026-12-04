import { InteractiveMap } from '@defra/interactive-map'
import maplibreProvider from '@defra/interactive-map/providers/maplibre'
import {
  BOUNDARY_MAP_MAX_ZOOM,
  DEFAULT_MAP_CENTER
} from '../../shared-helpers/constants.js'
import { ENGLAND_MAX_BOUNDS } from '../../../../../shared/england-max-bounds.js'
import { configureMaplibreWorker } from '../../shared-helpers/configure-maplibre-worker.js'
import { transformRequest } from '../../shared-helpers/transform-request.js'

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
    mapLabel: 'Red line boundary',
    mapStyle: mapStyles[0],
    center: center || DEFAULT_MAP_CENTER,
    bounds,
    maxBounds: ENGLAND_MAX_BOUNDS,
    maxZoom: BOUNDARY_MAP_MAX_ZOOM,
    containerHeight: '100%',
    enableZoomControls: true,
    enableFullscreen: true,
    // A read-only preview of an already-uploaded boundary has no use for a
    // shareable pan/zoom URL, and the library's default 'sync' behaviour
    // calls history.replaceState() on the initial fitBounds — which can
    // trigger a GTM History Change-based Page View a second time.
    urlPosition: 'none',
    transformRequest,
    plugins
  })
}
