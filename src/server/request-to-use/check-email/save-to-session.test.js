import { saveCheckEmail } from './save-to-session.js'
import { requestToUseSession } from '../helpers/request-to-use-session/index.js'
import { createSessionRequest } from '../../../test-utils/create-session-request.js'
import { defraIdAccountEmail } from '../../../test-utils/fixtures/mock-user.js'
import { continuedEmailCheck } from '../../../test-utils/fixtures/check-your-answers-sessions.js'

// getSignedInUser also builds the change organisation link for the request
const signedInAs = (email) => ({
  path: '/request-to-use/check-email',
  url: { search: '' },
  auth: { credentials: { profile: { email } } }
})

describe('saveCheckEmail', () => {
  it('saves continuing with the signed-in email address, keeping the other sign in values', () => {
    const request = createSessionRequest({
      session: {
        requestToUse: { signin: { intendedUserType: 'organisation' } }
      },
      ...signedInAs(` ${defraIdAccountEmail.toUpperCase()} `)
    })

    saveCheckEmail(request, { checkEmail: continuedEmailCheck.checkEmail })

    expect(requestToUseSession.get(request)).toEqual({
      signin: { intendedUserType: 'organisation', ...continuedEmailCheck }
    })
  })

  it('no longer names an email address when the user chooses to sign in again', () => {
    const request = createSessionRequest({
      session: { requestToUse: { signin: continuedEmailCheck } },
      ...signedInAs(defraIdAccountEmail)
    })

    saveCheckEmail(request, { checkEmail: 'different-email' })

    expect(requestToUseSession.get(request)).toEqual({
      signin: { checkEmail: 'different-email' }
    })
  })
})
