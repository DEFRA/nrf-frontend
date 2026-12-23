import { submitForm } from './submit-form.js'
import { saveCheckedDrawnBoundary } from './save-checked-drawn-boundary.js'
import { withValidQuoteSession } from './with-valid-quote-session.js'
import { boundaryGeojsonWithEdp } from './fixtures/boundary-geojson.js'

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
    requestUrl: '/quote/planning-type',
    server,
    formData: { planningType: 'full-planning-permission' },
    cookie: await withValidQuoteSession(server)
  })
  ;({ cookie } = await submitForm({
    requestUrl: '/quote/confirm-housing',
    server,
    formData: { isHousing: 'yes' },
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: '/quote/unit-number',
    server,
    formData: { housingUnits: '42' },
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: '/quote/boundary-type',
    server,
    formData: { boundaryEntryType: 'draw' },
    cookie
  }))
  ;({ cookie } = await saveCheckedDrawnBoundary({
    server,
    savePath: '/quote/draw-boundary/save',
    boundaryGeojson,
    cookie
  }))
  ;({ cookie } = await submitForm({
    requestUrl: '/quote/email',
    server,
    formData: { email: 'test@example.com' },
    cookie
  }))
  return cookie
}
