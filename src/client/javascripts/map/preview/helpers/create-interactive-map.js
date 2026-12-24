import { InteractiveMap } from '@defra/interactive-map'
import {
  DEFAULT_MAP_CENTER,
  MAP_MAX_ZOOM
} from '../../shared-helpers/constants.js'
import { ENGLAND_MAX_BOUNDS } from '../../../../../shared/england-max-bounds.js'
import { transformRequest } from '../../shared-helpers/transform-request.js'

/**
 * @param {string} mapElementId
 * @param {import('../../shared-helpers/common-map-plugins.js').BoundaryMapParams & { overrides?: Record<string, unknown> }} params - overrides replace any of the options below, e.g. the default style or the controls shown
 */
export function createInteractiveMap(
  mapElementId,
  { mapStyles, plugins, bounds, center, overrides = {} }
) {
  return new InteractiveMap(mapElementId, {
    behaviour: 'inline',
    mapLabel: 'Red line boundary',
    mapStyle: mapStyles[0],
    center: center || DEFAULT_MAP_CENTER,
    bounds,
    maxBounds: ENGLAND_MAX_BOUNDS,
    maxZoom: MAP_MAX_ZOOM,
    containerHeight: '100%',
    enableZoomControls: true,
    enableFullscreen: true,
    // A read-only preview of an already-uploaded boundary has no use for a
    // shareable pan/zoom URL, and the library's default 'sync' behaviour
    // calls history.replaceState() on the initial fitBounds — which can
    // trigger a GTM History Change-based Page View a second time.
    urlPosition: 'none',
    transformRequest,
    plugins,
    ...overrides
  })
}
