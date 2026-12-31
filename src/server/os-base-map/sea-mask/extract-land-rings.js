import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'

// Only GB carries aerial imagery. Ireland and the continent are land, but the
// imagery is blank there too, so they are masked and then recoloured by their
// own layer rather than being left as holes in the sea.
const landLayerNames = ['GB_land']
const polygonFeatureType = 3
// A closed ring repeats its first point, so a triangle is the smallest real one.
const minimumRingPoints = 4

/**
 * OS tiles carry a small overlap beyond the tile edge. Differencing against the
 * unbuffered box would leave a hairline of unmasked imagery along every shared
 * edge, so the buffer is measured and handed on with the rings.
 *
 * @param {import('@mapbox/vector-tile').VectorTileLayer} layer
 * @returns {number}
 */
function getLayerBuffer(layer) {
  let buffer = 0

  for (let index = 0; index < layer.length; index++) {
    const [left, top, right, bottom] = layer.feature(index).bbox()
    buffer = Math.max(
      buffer,
      -left,
      -top,
      right - layer.extent,
      bottom - layer.extent
    )
  }

  return Math.max(buffer, 0)
}

/**
 * @param {import('@mapbox/vector-tile').VectorTileFeature} feature
 * @returns {number[][][]}
 */
function getPolygonRings(feature) {
  if (feature.type !== polygonFeatureType) {
    return []
  }

  return feature
    .loadGeometry()
    .filter((ring) => ring.length >= minimumRingPoints)
    .map((ring) => ring.map((point) => [point.x, point.y]))
}

/**
 * The land in a tile, in tile-local coordinates.
 * @typedef {object} LandRings
 * @property {number[][][]} rings
 * @property {number} extent
 * @property {number} buffer
 */

/**
 * @param {Buffer} tileBuffer
 * @returns {LandRings}
 */
export function extractLandRings(tileBuffer) {
  const tile = new VectorTile(new PbfReader(tileBuffer))
  const rings = []
  let extent = 4096
  let buffer = 0

  for (const name of landLayerNames) {
    const layer = tile.layers[name]
    if (!layer) {
      continue
    }

    extent = layer.extent
    buffer = Math.max(buffer, getLayerBuffer(layer))

    for (let index = 0; index < layer.length; index++) {
      rings.push(...getPolygonRings(layer.feature(index)))
    }
  }

  return { rings, extent, buffer }
}
