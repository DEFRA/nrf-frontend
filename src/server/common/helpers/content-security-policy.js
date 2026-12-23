import Blankie from 'blankie'
import { config } from '../../../config/config.js'

const gtmOrigin = 'https://*.googletagmanager.com'
const gaOrigin = 'https://*.google-analytics.com'
const gaRegion1Origin = 'https://*.google-analytics.com'

// OS vector tile styles load their sprite sheets from the OS stylesheet repo.
const mapExternalOrigins = ['https://raw.githubusercontent.com']

/**
 * The content security policy plugin, built from config when called.
 * @returns {import('@hapi/hapi').ServerRegisterPluginObject<unknown>} The plugin to register
 */
const getContentSecurityPolicy = () => {
  const cdpUploaderUrl = config.get('cdpUploader.url')
  const defraIdBaseUrl = config.get('defraId.baseUrl')
  // Browsers apply form-action to redirects that follow a form POST, so a POST
  // that redirects to a protected page and on to Defra ID sign-in needs its host.
  const cspRedirectHosts = config.get('defraId.cspRedirectHosts') ?? []
  const gtmId = config.get('gtmId')
  return {
    plugin: Blankie,
    options: {
      defaultSrc: ['self'],
      baseUri: ['self'],
      fontSrc: ['self', ...(gtmId ? ['https://fonts.gstatic.com'] : [])],
      connectSrc: [
        'self',
        'wss',
        ...mapExternalOrigins,
        ...(gtmId ? [gtmOrigin, gaOrigin, gaRegion1Origin] : [])
      ],
      mediaSrc: ['self'],
      styleSrc: [
        'self',
        ...(gtmId
          ? ['unsafe-inline', gtmOrigin, 'https://fonts.googleapis.com']
          : [])
      ],
      scriptSrc: ['self', ...(gtmId ? [gtmOrigin] : [])],
      imgSrc: [
        'self',
        'data:',
        ...mapExternalOrigins,
        ...(gtmId
          ? [gtmOrigin, gaOrigin, gaRegion1Origin, 'https://fonts.gstatic.com']
          : [])
      ],
      frameSrc: ['self', ...(gtmId ? [gtmOrigin] : [])],
      objectSrc: ['none'],
      frameAncestors: ['none'],
      formAction: [
        'self',
        ...(cdpUploaderUrl ? [cdpUploaderUrl] : []),
        ...(defraIdBaseUrl ? [defraIdBaseUrl] : []),
        ...cspRedirectHosts
      ],
      manifestSrc: ['self'],
      // blob: lets maplibre-gl start its worker if assets are served cross-origin
      workerSrc: ['self', 'blob:'],
      childSrc: ['self', 'blob:'],
      generateNonces: 'script'
    }
  }
}

export { getContentSecurityPolicy }
