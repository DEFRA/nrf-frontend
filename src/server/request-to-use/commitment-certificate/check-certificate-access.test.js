import { checkCertificateAccess } from './check-certificate-access.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { mockInternalStaffAccessCheck } from '../../../test-utils/mock-internal-staff-access-check.js'
import { createMockRequest } from '../../../test-utils/create-mock-request.js'
import {
  defraIdAccountEmail,
  mockUser,
  otherDefraIdUserSub
} from '../../../test-utils/fixtures/mock-user.js'
import {
  allowListedStaffEmail,
  staffEmail
} from '../../../test-utils/fixtures/internal-staff-access.js'
import { certificateQuote } from '../../../test-utils/fixtures/quote.js'

const mswServer = setupMswServer()

const { reference } = certificateQuote
const ownerProfile = { id: mockUser.sub, email: mockUser.email }
const requestFor = (profile) =>
  createMockRequest({ auth: { credentials: { profile } } })

describe('checkCertificateAccess logging', () => {
  beforeEach(() => {
    mockInternalStaffAccessCheck(mswServer)
  })

  it('should log nothing for the owner', async () => {
    const request = requestFor(ownerProfile)

    await checkCertificateAccess({ request, quote: certificateQuote })

    expect(request.logger.info).not.toHaveBeenCalled()
    expect(request.logger.warn).not.toHaveBeenCalled()
  })

  it.each([
    [
      'another user',
      { ...ownerProfile, id: otherDefraIdUserSub },
      certificateQuote
    ],
    ['a quote with no user', ownerProfile, { ...certificateQuote, user: null }]
  ])(
    'should log the reference only, in the message, when denying %s',
    async (_, profile, quote) => {
      const request = requestFor(profile)

      await expect(checkCertificateAccess({ request, quote })).rejects.toThrow()

      expect(request.logger.info).toHaveBeenCalledWith(
        {
          event: {
            action: 'commitment-certificate-access',
            reason: 'not-quote-owner'
          }
        },
        expect.stringContaining(`access denied for ${reference}`)
      )
    }
  )

  it('should warn with the reference only, in the message, when the owner email differs', async () => {
    const request = requestFor({ ...ownerProfile, email: defraIdAccountEmail })

    await checkCertificateAccess({ request, quote: certificateQuote })

    expect(request.logger.warn).toHaveBeenCalledWith(
      {
        event: {
          action: 'commitment-certificate-access',
          reason: 'email-mismatch'
        }
      },
      expect.stringContaining(
        `does not match the email saved on quote ${reference}`
      )
    )
  })

  it('should not warn when the Defra ID account has no email', async () => {
    const request = requestFor({ id: mockUser.sub })

    await checkCertificateAccess({ request, quote: certificateQuote })

    expect(request.logger.warn).not.toHaveBeenCalled()
  })
})

describe('checkCertificateAccess allow-list', () => {
  const otherProfile = {
    id: otherDefraIdUserSub,
    email: staffEmail
  }

  it('should not ask the backend when the user is the owner', async () => {
    const requests = mockInternalStaffAccessCheck(mswServer)

    await checkCertificateAccess({
      request: requestFor(ownerProfile),
      quote: certificateQuote
    })

    expect(requests).toEqual([])
  })

  it.each([
    ['another user', certificateQuote],
    ['a quote with no user', { ...certificateQuote, user: null }]
  ])(
    'should allow a user on the allow-list to view %s quote',
    async (_, quote) => {
      const requests = mockInternalStaffAccessCheck(mswServer, {
        allowedEmails: [allowListedStaffEmail]
      })
      const request = requestFor(otherProfile)

      await checkCertificateAccess({ request, quote })

      expect(requests).toEqual([
        {
          accessType: 'commitment_certificate',
          email: staffEmail
        }
      ])
      expect(request.logger.info).toHaveBeenCalledWith(
        {
          event: {
            action: 'commitment-certificate-view',
            outcome: 'success',
            reason: 'allow-list'
          }
        },
        expect.stringContaining(
          `${reference} viewed by a user on the allow-list, Defra ID ${otherDefraIdUserSub}`
        )
      )
    }
  )

  it('should deny a user who is not on the allow-list', async () => {
    mockInternalStaffAccessCheck(mswServer)

    await expect(
      checkCertificateAccess({
        request: requestFor(otherProfile),
        quote: certificateQuote
      })
    ).rejects.toMatchObject({ output: { statusCode: 403 } })
  })

  it('should deny a user with no email without asking the backend', async () => {
    const requests = mockInternalStaffAccessCheck(mswServer)

    await expect(
      checkCertificateAccess({
        request: requestFor({ id: otherDefraIdUserSub }),
        quote: certificateQuote
      })
    ).rejects.toMatchObject({ output: { statusCode: 403 } })
    expect(requests).toEqual([])
  })

  it('should not grant access when the allow-list check fails', async () => {
    mockInternalStaffAccessCheck(mswServer, { status: 500 })

    await expect(
      checkCertificateAccess({
        request: requestFor(otherProfile),
        quote: certificateQuote
      })
    ).rejects.toMatchObject({ output: { statusCode: 500 } })
  })
})
