import { createServer } from '../../server.js'

describe('#contentSecurityPolicy', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  it('Should set the CSP policy header', async () => {
    const resp = await server.inject({
      method: 'GET',
      url: '/manage/start-page'
    })

    expect(resp.headers['content-security-policy']).toBeDefined()
  })

  it('Should include base-uri self', async () => {
    const resp = await server.inject({
      method: 'GET',
      url: '/manage/start-page'
    })
    expect(resp.headers['content-security-policy']).toContain("base-uri 'self'")
  })
})
