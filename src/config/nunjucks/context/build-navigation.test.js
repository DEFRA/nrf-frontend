import { buildNavigation } from './build-navigation.js'

const signedOutRequest = { path: '/request-to-use/enter-address' }

describe('#buildNavigation', () => {
  it('Should provide no navigation items when signed out', () => {
    expect(buildNavigation(signedOutRequest)).toEqual([])
  })

  it.each([
    '/request-to-use/enter-address',
    '/request-to-use/review-details',
    '/request-to-use/read-this',
    '/request-to-use/check-your-answers',
    '/request-to-use/confirmation'
  ])('Should provide a sign out link on %s when signed in', (path) => {
    const request = { path, auth: { credentials: { isAuthenticated: true } } }

    expect(buildNavigation(request)).toEqual([
      { text: 'Sign out', href: '/auth/sign-out' }
    ])
  })

  it.each([
    '/manage/start-page',
    '/request-to-use/have-nrl-reference',
    '/request-to-use/enter-email',
    '/quote/planning-type'
  ])('Should provide no sign out link on %s when signed in', (path) => {
    const request = { path, auth: { credentials: { isAuthenticated: true } } }

    expect(buildNavigation(request)).toEqual([])
  })

  it('Should provide a sign out link on the commitment certificate page when signed in', () => {
    const request = {
      path: '/request-to-use/commitment-certificate/NRL-123456',
      route: { path: '/request-to-use/commitment-certificate/{reference}' },
      auth: { credentials: { isAuthenticated: true } }
    }

    expect(buildNavigation(request)).toEqual([
      { text: 'Sign out', href: '/auth/sign-out' }
    ])
  })

  it('Should provide no sign out link on the commitment certificate page when signed out', () => {
    const request = {
      path: '/request-to-use/commitment-certificate/NRL-123456',
      route: { path: '/request-to-use/commitment-certificate/{reference}' }
    }

    expect(buildNavigation(request)).toEqual([])
  })
})
