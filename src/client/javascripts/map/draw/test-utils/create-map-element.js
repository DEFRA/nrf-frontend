const MAP_ELEMENT_ID = 'draw-boundary-map'

/**
 * The data attributes the draw map element has.
 * @typedef {object} DrawMapElementOptions
 * @property {string} [csrfToken]
 * @property {string} [backLinkPath]
 * @property {string} [boundaryValidationUrl]
 * @property {string} [saveAndContinueUrl]
 * @property {import('geojson').Feature} [existingBoundaryGeojson]
 * @property {import('../../../../../server/common/types/boundary.js').BoundaryCheck['boundaryMetadata']} [existingBoundaryMetadata]
 */

/**
 * @param {DrawMapElementOptions} [params]
 */
export function createMapElement({
  csrfToken = 'csrf-token',
  backLinkPath = '/quote/boundary-type',
  boundaryValidationUrl = '/quote/draw-boundary/check',
  saveAndContinueUrl = '/quote/draw-boundary/save',
  existingBoundaryGeojson,
  existingBoundaryMetadata
} = {}) {
  const el = document.createElement('div')
  el.id = MAP_ELEMENT_ID
  el.dataset.csrfToken = csrfToken
  el.dataset.backLinkPath = backLinkPath
  el.dataset.boundaryValidationUrl = boundaryValidationUrl
  el.dataset.saveAndContinueUrl = saveAndContinueUrl
  if (existingBoundaryGeojson !== undefined) {
    el.dataset.existingBoundaryGeojson = JSON.stringify(existingBoundaryGeojson)
  }
  if (existingBoundaryMetadata !== undefined) {
    el.dataset.existingBoundaryMetadata = JSON.stringify(
      existingBoundaryMetadata
    )
  }
  document.body.appendChild(el)
  return el
}
