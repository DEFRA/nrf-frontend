import {
  invitedEmail,
  uninvitedEmail
} from '../../../test-utils/fixtures/private-beta.js'
import { mockPrivateBetaUsersCheck } from '../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { isInvitedToPrivateBeta } from './nrf-backend.js'

describe('isInvitedToPrivateBeta', () => {
  const mswServer = setupMswServer()

  it('posts the email address in the request body and returns true when the backend says it is invited', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })

    const invited = await isInvitedToPrivateBeta({ email: invitedEmail })

    expect(invited).toBe(true)
    expect(requests).toEqual([{ email: invitedEmail }])
  })

  it('returns false when the backend says the email address is not invited', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    await expect(
      isInvitedToPrivateBeta({ email: uninvitedEmail })
    ).resolves.toBe(false)
  })

  it('throws when the backend cannot be asked, so that access is never granted by default', async () => {
    mockPrivateBetaUsersCheck(mswServer, { status: 500 })

    await expect(
      isInvitedToPrivateBeta({ email: invitedEmail })
    ).rejects.toThrow()
  })
})
