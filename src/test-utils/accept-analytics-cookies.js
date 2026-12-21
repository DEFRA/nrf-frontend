import { submitForm } from './submit-form.js'

/**
 * Accepts analytics cookies, as the cookies page's form does, so a test can
 * load a page for a visitor who has consented.
 * @param {{ server: import('@hapi/hapi').Server }} params
 * @returns {Promise<string | null>} the browser's cookies after the choice is saved
 */
export const acceptAnalyticsCookies = async ({ server }) => {
  const { cookie } = await submitForm({
    requestUrl: '/cookies',
    server,
    formData: { analytics: 'yes', source: 'page' }
  })
  return cookie
}
