// JSDoc typedefs for the @defra/interactive-map objects the map pages use,
// which the package does not type. The module has no runtime code.

/**
 * @typedef {object} InteractiveMap
 * @property {(event: string, handler: (payload?: any) => void) => void} on
 * @property {(id: string, config: Record<string, unknown>) => void} addButton
 * @property {(id: string, config: Record<string, unknown>) => void} addPanel
 * @property {(id: string) => void} showPanel
 * @property {(id: string) => void} hidePanel
 * @property {(id: string, state: string, value: boolean) => void} toggleButtonState
 * @property {(bounds: number[]) => void} fitToBounds
 * @property {() => void} [checkExistingBoundary]
 */

/**
 * A plugin passed to the interactive map, configured by its factory.
 * @typedef {{ id?: string } & Record<string, unknown>} MapPlugin
 */

/**
 * What a page's createInteractiveMap needs to build its boundary map.
 * @typedef {object} BoundaryMapParams
 * @property {ReturnType<typeof import('./styles.js').getMapStyles>} mapStyles
 * @property {MapPlugin[]} plugins
 * @property {number[]|null} bounds - [west, south, east, north]
 * @property {number[]|null} center - [longitude, latitude]
 */

/**
 * @typedef {MapPlugin & {
 *   enable: () => void,
 *   disable: () => void,
 *   clear: () => void,
 *   selectFeature: (selection: { featureId: string, layerId: string, idProperty: string }) => void
 * }} InteractPlugin
 */

/**
 * @typedef {MapPlugin & {
 *   addFeature: (feature: import('geojson').Feature) => void,
 *   editFeature: (featureId: string) => void,
 *   deleteFeature: (featureId: string) => void,
 *   newPolygon: (featureId: string, options?: Record<string, unknown>) => void
 * }} DrawPlugin
 */

export {}
