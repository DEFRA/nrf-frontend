import { submitForm } from './submit-form.js'
import { saveCheckedDrawnBoundary } from './save-checked-drawn-boundary.js'
import { withValidQuoteSession } from './with-valid-quote-session.js'
import { boundaryGeojsonWithEdp } from './fixtures/boundary-geojson.js'
import { routePath as planningTypePath } from '../server/quote/planning-type/routes.js'
import { routePath as confirmHousingPath } from '../server/quote/confirm-housing/routes.js'
import { routePath as unitNumberPath } from '../server/quote/unit-number/routes.js'
import { routePath as boundaryTypePath } from '../server/quote/boundary-type/routes.js'
import { savePath as drawBoundarySavePath } from '../server/quote/draw-boundary/routes.js'
import { routePath as emailPath } from '../server/quote/email/routes.js'

/**
 * Prime a quote session in which every required question has been answered,
 * by driving the real routes end to end (planning type → housing → units →
 * drawn boundary → email). The session then satisfies the complete quote
 * schema, so pages gated on quote completeness (check-your-answers) render.
 * Returns the combined session cookie.
 * @param {import('@hapi/hapi').Server} server
 * @param {import('../server/common/types/boundary.js').BoundaryCheck} [boundaryGeojson] - the checked boundary geojson to save
 *   with the drawn boundary step (defaults to an eligible boundary)
 * @returns {Promise<string>}
 */
export async function withCompleteQuoteSession(
  server,
  boundaryGeojson = boundaryGeojsonWithEdp
) {
  let { cookie } = await submitForm({
    requestUrl: planningTypePath,
    server,
    formData: { planningType: 'full-planning-permission' },
    cookie: await withValidQuoteSession(server)
  })
  ;({ cookie } = await submitForm({
    requestUrl: confirmHousingPath,
    server,
    formData: { isHousing: 'yes' },
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: unitNumberPath,
    server,
    formData: { housingUnits: '42' },
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: boundaryTypePath,
    server,
    formData: { boundaryEntryType: 'draw' },
    cookie
  }))
  ;({ cookie } = await saveCheckedDrawnBoundary({
    server,
    savePath: drawBoundarySavePath,
    boundaryGeojson,
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: emailPath,
    server,
    formData: { email: 'test@example.com' },
    cookie
  }))
  return cookie
}
