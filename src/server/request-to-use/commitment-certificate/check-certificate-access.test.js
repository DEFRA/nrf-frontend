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

    await checkCertificateAccess(request, certificateQuote)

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
    'should log the reference only when denying %s',
    async (_, profile, quote) => {
      const request = requestFor(profile)

      await expect(checkCertificateAccess(request, quote)).rejects.toThrow()

      expect(request.logger.info).toHaveBeenCalledWith(
        { reference },
        expect.stringContaining('access denied')
      )
    }
  )

  it('should warn with the reference only when the owner email differs', async () => {
    const request = requestFor({ ...ownerProfile, email: defraIdAccountEmail })

    await checkCertificateAccess(request, certificateQuote)

    expect(request.logger.warn).toHaveBeenCalledWith(
      { reference },
      expect.stringContaining('does not match')
    )
  })

  it('should not warn when the Defra ID account has no email', async () => {
    const request = requestFor({ id: mockUser.sub })

    await checkCertificateAccess(request, certificateQuote)

    expect(request.logger.warn).not.toHaveBeenCalled()
  })
})
