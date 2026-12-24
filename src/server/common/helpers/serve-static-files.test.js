import { setupTestServer } from '../../../test-utils/setup-test-server.js'

describe('#serveStaticFiles', () => {
  describe('When secure context is disabled', () => {
    const getServer = setupTestServer()

    it('Should serve favicon as expected', async () => {
      const { statusCode } = await getServer().inject({
        method: 'GET',
        url: '/favicon.ico'
      })

      expect(statusCode).toBe(204)
    })
  })
})
