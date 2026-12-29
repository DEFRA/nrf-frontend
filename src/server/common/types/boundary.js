// JSDoc typedefs for boundaries. The module has no runtime code.

/**
 * A GeoJSON geometry, feature or feature collection.
 * @typedef {import('geojson').GeoJSON} GeoJson
 */

/**
 * The south-west and north-east corners of a boundary, each as [longitude, latitude].
 * @typedef {{ bottomLeft: [number, number], topRight: [number, number] }} BoundaryCorners
 */

/**
 * The checked boundary the boundary check returns and the quote session keeps
 * as boundaryGeojson. A boundary seeded from a saved quote has only the WGS84
 * geometry and the EDP labels and ids.
 * @typedef {object} BoundaryCheck
 * @property {GeoJson} [boundaryGeometryOriginal]
 * @property {GeoJson} boundaryGeometryWgs84
 * @property {Array<{ label: string, edpId: number, overlapAreaHa?: number }>} intersectingEdps
 * @property {string[]} [intersectingExcludedAreas]
 * @property {{ area: { hectares: number, acres: number }, perimeter: { kilometres: number, miles: number }, centre: [number, number], bounds: Record<'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft', [number, number]> }} [boundaryMetadata]
 */

export {}
