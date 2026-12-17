import { showsSignOut } from './shows-sign-out.js'

const signedOutRequest = { path: '/request-to-use/enter-address' }

describe('#showsSignOut', () => {
  it('Should show no sign out button when signed out', () => {
    expect(showsSignOut(signedOutRequest)).toBe(false)
  })

  it.each([
    '/request-to-use/enter-address',
    '/request-to-use/review-details',
    '/request-to-use/read-this',
    '/request-to-use/check-your-answers',
    '/request-to-use/confirmation'
  ])('Should show a sign out button on %s when signed in', (path) => {
    const request = { path, auth: { credentials: { isAuthenticated: true } } }

    expect(showsSignOut(request)).toBe(true)
  })

  it.each([
    '/manage/start-page',
    '/request-to-use/have-nrl-reference',
    '/request-to-use/enter-email',
    '/quote/planning-type'
  ])('Should show no sign out button on %s when signed in', (path) => {
    const request = { path, auth: { credentials: { isAuthenticated: true } } }

    expect(showsSignOut(request)).toBe(false)
  })

  it('Should show a sign out button on the commitment certificate page when signed in', () => {
    const request = {
      path: '/request-to-use/commitment-certificate/NRL-123456',
      route: { path: '/request-to-use/commitment-certificate/{reference}' },
      auth: { credentials: { isAuthenticated: true } }
    }

    expect(showsSignOut(request)).toBe(true)
  })

  it('Should show no sign out button on the commitment certificate page when signed out', () => {
    const request = {
      path: '/request-to-use/commitment-certificate/NRL-123456',
      route: { path: '/request-to-use/commitment-certificate/{reference}' }
    }

    expect(showsSignOut(request)).toBe(false)
  })
})
