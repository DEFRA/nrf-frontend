/**
 * @typedef {import('../../types/boundary.js').GeoJson} GeoJson
 * @typedef {import('../../types/boundary.js').BoundaryCorners} BoundaryCorners
 * @typedef {import('../../types/boundary.js').BoundaryCheck['boundaryMetadata']} BoundaryCheckMetadata
 * @typedef {{ bounds: BoundaryCorners, centre?: number[] }} BoundaryMapMetadata
 */

// The map fits the exact bounding box it is given, then applies its own
// safe-zone padding for the controls on top. Expanding the box itself is the
// only way to add extra room around a boundary. A ratio of 0.5 (added per
// side) doubles the box's width and height, roughly doubling the empty space
// shown around the boundary.
const BOUNDARY_FIT_BUFFER_RATIO = 0.5

/**
 * Every [longitude, latitude] position in a geometry, Feature or collection.
 * @param {GeoJson | unknown[] | null | undefined} node
 * @returns {number[][]}
 */
function collectPositions(node) {
  if (Array.isArray(node)) {
    return typeof node[0] === 'number' && typeof node[1] === 'number'
      ? [node]
      : node.flatMap((child) => collectPositions(child))
  }
  if (!node) {
    return []
  }
  const children = node.features ?? node.geometries ?? [node.geometry]
  return node.coordinates
    ? collectPositions(node.coordinates)
    : children.flatMap((child) => collectPositions(child))
}

/**
 * One pass over the positions: a detailed boundary can have more vertices
 * than Math.min or Math.max can take as arguments. Room is added on every side.
 * @param {number[][]} positions
 * @returns {BoundaryCorners}
 */
function getBufferedCorners(positions) {
  let [west, south] = positions[0]
  let [east, north] = positions[0]
  for (const [longitude, latitude] of positions) {
    west = Math.min(west, longitude)
    south = Math.min(south, latitude)
    east = Math.max(east, longitude)
    north = Math.max(north, latitude)
  }
  const longitudeBuffer = (east - west) * BOUNDARY_FIT_BUFFER_RATIO
  const latitudeBuffer = (north - south) * BOUNDARY_FIT_BUFFER_RATIO

  return {
    bottomLeft: [west - longitudeBuffer, south - latitudeBuffer],
    topRight: [east + longitudeBuffer, north + latitudeBuffer]
  }
}

/**
 * The metadata a boundary map reads from its element: the bounds to fit to,
 * with room around the boundary, taken from the boundary's own positions. Any
 * metadata from the boundary check (centre, area) is kept. A saved boundary
 * has no such metadata, so this is what gives it bounds.
 * @param {{ geometry?: GeoJson | null, boundaryMetadata?: BoundaryCheckMetadata | null }} params
 * - geometry is the boundary as WGS84 GeoJSON; boundaryMetadata is from the boundary check
 * @returns {BoundaryMapMetadata | BoundaryCheckMetadata | null} null when there is neither a boundary nor metadata
 */
export function getBoundaryMapMetadata({ geometry, boundaryMetadata = null }) {
  const positions = collectPositions(geometry)
  if (positions.length === 0) {
    return boundaryMetadata
  }

  return { ...boundaryMetadata, bounds: getBufferedCorners(positions) }
}
