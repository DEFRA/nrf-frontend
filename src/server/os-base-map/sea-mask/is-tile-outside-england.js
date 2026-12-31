import { ENGLAND_MAX_BOUNDS } from '../../../shared/england-max-bounds.js'

// Every tile a user can pan to is still masked against the real coastline.
const [westBound, southBound, eastBound, northBound] = ENGLAND_MAX_BOUNDS

const degreesInCircle = 360
const degreesInHalfCircle = 180

/** @typedef {{ z: number, x: number, y: number }} TileAddress */

/**
 * @param {Pick<TileAddress, 'x' | 'z'>} tile
 * @returns {number} the tile's west edge, in degrees
 */
function tileToLongitude({ x, z }) {
  return (x / 2 ** z) * degreesInCircle - degreesInHalfCircle
}

/**
 * @param {Pick<TileAddress, 'y' | 'z'>} tile
 * @returns {number} the tile's north edge, in degrees
 */
function tileToLatitude({ y, z }) {
  const mercatorY = Math.PI * (1 - (2 * y) / 2 ** z)
  return (Math.atan(Math.sinh(mercatorY)) * degreesInHalfCircle) / Math.PI
}

/**
 * @param {TileAddress} tile
 * @returns {boolean}
 */
export function isTileOutsideEngland({ z, x, y }) {
  const west = tileToLongitude({ x, z })
  const east = tileToLongitude({ x: x + 1, z })
  const north = tileToLatitude({ y, z })
  const south = tileToLatitude({ y: y + 1, z })

  return (
    east < westBound ||
    west > eastBound ||
    north < southBound ||
    south > northBound
  )
}
