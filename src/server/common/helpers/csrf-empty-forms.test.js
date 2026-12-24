import Hapi from '@hapi/hapi'

import { CSRF_COOKIE_NAME, getCsrf } from './csrf.js'
import checkYourAnswersRoutes from '../../quote/check-your-answers/routes.js'
import filePreviewRoutes from '../../quote/file-preview/routes.js'
import changeFilePreviewRoutes from '../../request-to-use/change/file-preview/routes.js'

// These forms post nothing but the CSRF token, and their payload schemas allow
// no fields, so they only work because crumb removes the token before
// validation. Page tests run with crumb skipped, so this checks it with crumb on.
const emptyFormRoutes = [
  checkYourAnswersRoutes,
  filePreviewRoutes,
  changeFilePreviewRoutes
].map((routes) => routes.find(({ method }) => method === 'POST'))

const tokenPath = '/csrf-token'

describe('Forms that post only the CSRF token', () => {
  let server

  beforeAll(async () => {
    server = Hapi.server()
    const csrf = getCsrf()
    await server.register({
      ...csrf,
      options: { ...csrf.options, skip: () => false }
    })
    server.route({
      method: 'GET',
      path: tokenPath,
      handler: (request) => request.plugins.crumb
    })
    // Each route's own path and payload schema, with a handler that stands in
    // for the controller
    server.route(
      emptyFormRoutes.map(({ path, options }) => ({
        method: 'POST',
        path,
        options: { validate: options.validate },
        handler: () => 'submitted'
      }))
    )
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  it.each(emptyFormRoutes.map(({ path }) => path))(
    'should accept a submission of %s with a valid CSRF token',
    async (path) => {
      const tokenResponse = await server.inject({ url: tokenPath })
      const token = tokenResponse.result

      const response = await server.inject({
        method: 'POST',
        url: path,
        headers: { cookie: `${CSRF_COOKIE_NAME}=${token}` },
        payload: { [CSRF_COOKIE_NAME]: token }
      })

      expect(response.statusCode).toBe(200)
      expect(response.result).toBe('submitted')
    }
  )

  it.each(emptyFormRoutes.map(({ path }) => path))(
    'should reject a submission of %s without a CSRF token',
    async (path) => {
      const response = await server.inject({ method: 'POST', url: path })

      expect(response.statusCode).toBe(403)
    }
  )
})
