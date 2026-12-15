import { describe, it, expect } from 'vitest'
import getNextPage from './get-next-page.js'
import { unsafeRedirectUrls } from '../../../test-utils/fixtures/unsafe-redirect-urls.js'

const startPagePath = '/manage/start-page'
const planningTypePath = '/quote/planning-type'

describe('private beta signup get next page', () => {
  it('returns the page that was remembered', () => {
    expect(getNextPage({ redirectTo: planningTypePath })).toBe(planningTypePath)
  })

  it.each([
    { scenario: 'no page was remembered', formData: {} },
    {
      scenario: 'the remembered page is an empty string',
      formData: { redirectTo: '' }
    },
    { scenario: 'the remembered page is null', formData: { redirectTo: null } }
  ])('returns the start page when $scenario', ({ formData }) => {
    expect(getNextPage(formData)).toBe(startPagePath)
  })

  it.each(unsafeRedirectUrls)(
    'returns the start page when the remembered page is %s',
    (_scenario, url) => {
      expect(getNextPage({ redirectTo: url })).toBe(startPagePath)
    }
  )
})
