import { checkCertificateAccess } from './check-certificate-access.js'
import { createMockRequest } from '../../../test-utils/create-mock-request.js'
import {
  defraIdAccountEmail,
  mockUser,
  otherDefraIdUserSub
} from '../../../test-utils/fixtures/mock-user.js'
import { certificateQuote } from '../../../test-utils/fixtures/quote.js'

const { reference } = certificateQuote
const ownerProfile = { id: mockUser.sub, email: mockUser.email }
const requestFor = (profile) =>
  createMockRequest({ auth: { credentials: { profile } } })

describe('checkCertificateAccess logging', () => {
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
        expect.stringContaining(`access denied for ${reference}`)
      )
    }
  )

  it('should warn with the reference only, in the message, when the owner email differs', async () => {
    const request = requestFor({ ...ownerProfile, email: defraIdAccountEmail })

    await checkCertificateAccess({ request, quote: certificateQuote })

    expect(request.logger.warn).toHaveBeenCalledWith(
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
