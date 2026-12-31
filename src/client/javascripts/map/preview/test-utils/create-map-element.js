const DEFAULT_MAP_ELEMENT_ID = 'boundary-map'

/**
 * The data attributes the preview map element has.
 * @typedef {object} PreviewMapElementOptions
 * @property {import('geojson').Feature|string} [existingBoundaryGeojson]
 * @property {import('../../../../../server/common/types/boundary.js').BoundaryCheck['boundaryMetadata']|string} [existingBoundaryMetadata]
 * @property {string} [id]
 * @property {Record<string, string>} [dataset]
 */

/**
 * @param {PreviewMapElementOptions} [params] - dataset adds any other data attributes, in camelCase
 */
export function createMapElement({
  id = DEFAULT_MAP_ELEMENT_ID,
  existingBoundaryGeojson,
  existingBoundaryMetadata,
  dataset = {}
} = {}) {
  const el = document.createElement('div')
  el.id = id
  // A page always renders this attribute, even with no boundary
  el.dataset.existingBoundaryGeojson = ''
  Object.assign(el.dataset, dataset)
  if (existingBoundaryGeojson !== undefined) {
    el.dataset.existingBoundaryGeojson =
      typeof existingBoundaryGeojson === 'string'
        ? existingBoundaryGeojson
        : JSON.stringify(existingBoundaryGeojson)
  }
  if (existingBoundaryMetadata !== undefined) {
    el.dataset.existingBoundaryMetadata =
      typeof existingBoundaryMetadata === 'string'
        ? existingBoundaryMetadata
        : JSON.stringify(existingBoundaryMetadata)
  }
  document.body.appendChild(el)
  return el
}
