import { describe, expect, it, vi } from 'vitest'
import { checkForValidQuoteSession } from './index.js'
import { getQuoteDataFromCache } from '../quote-session-cache/index.js'
import { createMockYar } from '../../../../test-utils/create-mock-yar.js'
import {
  quoteJourneySession,
  requestToUseJourneySession
} from '../../../../test-utils/fixtures/session.js'

vi.mock('../quote-session-cache/index.js')

const makeRequest = ({
  path,
  method = 'get',
  query = {},
  session = quoteJourneySession
} = {}) => ({
  path,
  method,
  query,
  yar: createMockYar(session)
})

const makeH = () => {
  const h = {
    continue: Symbol('continue'),
    redirect: vi.fn()
  }
  h.redirect.mockReturnValue({ takeover: () => Symbol('takeover') })
  return h
}

describe('checkForValidQuoteSession', () => {
  it('continues when a quote session exists', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({
      planningType: 'full-planning-permission'
    })
    const request = makeRequest({ path: '/quote/unit-number' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues when session is initialised but empty', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({})
    const request = makeRequest({ path: '/quote/planning-type' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('redirects to start when no quote session exists', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue(null)
    const request = makeRequest({ path: '/quote/planning-type' })
    const h = makeH()

    checkForValidQuoteSession(request, h)

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it.each([
    { scenario: 'nothing has been chosen', session: {} },
    {
      scenario: 'request to use was chosen',
      session: { manage: requestToUseJourneySession.manage }
    }
  ])(
    'redirects to start when the quote journey is not selected because $scenario',
    ({ session }) => {
      vi.mocked(getQuoteDataFromCache).mockReturnValue({})
      const request = makeRequest({ path: '/quote/planning-type', session })
      const h = makeH()

      checkForValidQuoteSession(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it('continues without session check for non-quote paths', () => {
    const request = makeRequest({ path: '/about' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(getQuoteDataFromCache).not.toHaveBeenCalled()
  })

  it('redirects to application-type-not-available when planningType is "other"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ planningType: 'other' })
    const request = makeRequest({ path: '/quote/boundary-type' })
    const h = makeH()

    checkForValidQuoteSession(request, h)

    expect(h.redirect).toHaveBeenCalledWith(
      '/quote/application-type-not-available'
    )
  })

  it('carries change=true to application-type-not-available when the intercepted request had it', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ planningType: 'other' })
    const request = makeRequest({
      path: '/quote/check-your-answers',
      query: { change: 'true' }
    })
    const h = makeH()

    checkForValidQuoteSession(request, h)

    expect(h.redirect).toHaveBeenCalledWith(
      '/quote/application-type-not-available?change=true'
    )
  })

  it('continues on planning-type when planningType is "other"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ planningType: 'other' })
    const request = makeRequest({ path: '/quote/planning-type' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues on application-type-not-available when planningType is "other"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ planningType: 'other' })
    const request = makeRequest({
      path: '/quote/application-type-not-available'
    })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues without session check for confirmation page', () => {
    const request = makeRequest({ path: '/quote/confirmation' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(getQuoteDataFromCache).not.toHaveBeenCalled()
  })

  it('continues without session check for delete quote confirmation page', () => {
    const request = makeRequest({ path: '/quote/delete-quote-confirmation' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(getQuoteDataFromCache).not.toHaveBeenCalled()
  })

  it('redirects to not-housing when isHousing is "no"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ isHousing: 'no' })
    const request = makeRequest({ path: '/quote/boundary-type' })
    const h = makeH()

    checkForValidQuoteSession(request, h)

    expect(h.redirect).toHaveBeenCalledWith('/quote/not-housing')
  })

  it('carries change=true to not-housing when the intercepted request had it', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ isHousing: 'no' })
    const request = makeRequest({
      path: '/quote/check-your-answers',
      query: { change: 'true' }
    })
    const h = makeH()

    checkForValidQuoteSession(request, h)

    expect(h.redirect).toHaveBeenCalledWith('/quote/not-housing?change=true')
  })

  it('continues on not-housing when isHousing is "no"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ isHousing: 'no' })
    const request = makeRequest({ path: '/quote/not-housing' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues on confirm-housing when isHousing is "no"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ isHousing: 'no' })
    const request = makeRequest({ path: '/quote/confirm-housing' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues on planning-type when isHousing is "no"', () => {
    vi.mocked(getQuoteDataFromCache).mockReturnValue({ isHousing: 'no' })
    const request = makeRequest({ path: '/quote/planning-type' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues without session check for non-GET requests', () => {
    const request = makeRequest({ path: '/quote/unit-number', method: 'post' })
    const h = makeH()

    const result = checkForValidQuoteSession(request, h)

    expect(result).toBe(h.continue)
    expect(getQuoteDataFromCache).not.toHaveBeenCalled()
  })
})
