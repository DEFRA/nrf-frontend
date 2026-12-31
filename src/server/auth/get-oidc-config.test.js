import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse } from 'msw'
import { captureRequests } from '../../test-utils/msw-capture.js'
import { setConfig } from '../../test-utils/set-config.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { getOidcConfig, resetOidcConfigCache } from './get-oidc-config.js'

const mswServer = setupMswServer()

const baseUrl = 'https://example.com'
const wellKnownPath = '/.well-known/openid-configuration'
const discoveryDocument = {
  authorization_endpoint: `${baseUrl}/auth`,
  token_endpoint: `${baseUrl}/token`,
  end_session_endpoint: `${baseUrl}/logout`
}

const captureDiscovery = () =>
  captureRequests({
    mswServer,
    method: 'get',
    url: `${baseUrl}${wellKnownPath}`,
    respond: () => HttpResponse.json(discoveryDocument)
  })

describe('getOidcConfig', () => {
  beforeEach(() => {
    resetOidcConfigCache()
    setConfig({
      'defraId.baseUrl': baseUrl,
      'defraId.wellKnownPath': wellKnownPath
    })
  })

  it('should fetch and return OIDC configuration', async () => {
    const requests = captureDiscovery()

    expect(await getOidcConfig()).toEqual(discoveryDocument)
    expect(requests).toHaveLength(1)
  })

  it('should memoise the configuration and not re-fetch on subsequent calls', async () => {
    const requests = captureDiscovery()

    await getOidcConfig()
    await getOidcConfig()

    expect(requests).toHaveLength(1)
  })

  it('should throw error when the base URL and path are not configured', async () => {
    setConfig({ 'defraId.baseUrl': '', 'defraId.wellKnownPath': '' })

    await expect(getOidcConfig({ error: vi.fn() })).rejects.toThrow(
      'DEFRA_ID_BASE_URL and DEFRA_ID_WELL_KNOWN_PATH must be configured'
    )
  })
})
