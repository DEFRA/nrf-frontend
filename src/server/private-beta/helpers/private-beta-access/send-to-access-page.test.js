import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createMockYar } from '../../../../test-utils/create-mock-yar.js'
import { accessCookieName } from '../../../../test-utils/fixtures/private-beta.js'
import { createMockGateRequest } from '../../../../test-utils/create-mock-request.js'
import { sendToAccessPage } from './send-to-access-page.js'

const ACCESS_PAGE_PATH = '/private-beta-signup'
const COOKIES_PATH = '/cookies'
const CHANGE_UNIT_NUMBER_PATH = '/quote/unit-number'
const CHANGE_MODE_SEARCH = '?change=true'
const PRIVATE_BETA_KEY = 'privateBeta'

describe('sendToAccessPage', () => {
  it('redirects a GET to the access page with the status code unchanged', () => {
    const h = createMockRedirectToolkit()

    sendToAccessPage({ request: createMockGateRequest(), h })

    expect(h.redirect).toHaveBeenCalledWith(ACCESS_PAGE_PATH)
    expect(h.response.code).not.toHaveBeenCalled()
    expect(h.response.takeover).toHaveBeenCalledTimes(1)
  })

  it('redirects a submit with a 303, so the form is not sent again', () => {
    const h = createMockRedirectToolkit()

    sendToAccessPage({ request: createMockGateRequest({ method: 'post' }), h })

    expect(h.response.code).toHaveBeenCalledWith(303)
  })

  it('remembers the page asked for, with its query string', () => {
    const h = createMockRedirectToolkit()
    const yar = createMockYar()

    sendToAccessPage({
      request: createMockGateRequest({
        path: CHANGE_UNIT_NUMBER_PATH,
        search: CHANGE_MODE_SEARCH,
        yar
      }),
      h
    })

    expect(yar.get(PRIVATE_BETA_KEY)).toEqual({
      redirectTo: `${CHANGE_UNIT_NUMBER_PATH}${CHANGE_MODE_SEARCH}`
    })
  })

  it('remembers a submit made to a path that also serves a page', () => {
    const h = createMockRedirectToolkit()
    const yar = createMockYar()

    sendToAccessPage({
      request: createMockGateRequest({ method: 'post', yar }),
      h
    })

    expect(yar.get(PRIVATE_BETA_KEY)).toEqual({ redirectTo: COOKIES_PATH })
  })

  it('does not remember a submit to a path that serves no page', () => {
    const h = createMockRedirectToolkit()
    const yar = createMockYar()

    sendToAccessPage({
      request: createMockGateRequest({
        method: 'post',
        path: '/quote/draw-boundary/save',
        hasPage: false,
        yar
      }),
      h
    })

    expect(yar.get(PRIVATE_BETA_KEY)).toBeNull()
  })

  it.each([
    ['the browser logs', '/api/browser-logs', 'post'],
    ['a map tile', '/os-base-map/tile/15/10706/16499.pbf', 'get'],
    ['a sea mask tile', '/os-base-map/sea-mask/7/1/2.pbf', 'get'],
    ['a place search', '/os-names-search', 'get']
  ])(
    'does not remember %s, which a page asks for as data',
    (_title, path, method) => {
      const h = createMockRedirectToolkit()
      const yar = createMockYar()

      sendToAccessPage({
        request: createMockGateRequest({ path, method, yar }),
        h
      })

      expect(yar.get(PRIVATE_BETA_KEY)).toBeNull()
    }
  )

  it('ends the access cookie only when asked', () => {
    const withoutEnding = createMockRedirectToolkit()
    sendToAccessPage({ request: createMockGateRequest(), h: withoutEnding })
    expect(withoutEnding.response.unstate).not.toHaveBeenCalled()

    const ending = createMockRedirectToolkit()
    sendToAccessPage({
      request: createMockGateRequest(),
      h: ending,
      clearCookie: true
    })
    expect(ending.response.unstate).toHaveBeenCalledWith(accessCookieName)
  })
})
