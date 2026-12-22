import { submitForm } from './submit-form.js'

/**
 * Accepts analytics cookies, as the cookies page's form does, so a test can
 * load a page for a visitor who has consented.
 * @param {{ server: import('@hapi/hapi').Server, cookie?: string | null }} params cookie: the session to accept for, when the test has one
 * @returns {Promise<import('./submit-form.js').SubmitFormResult>} the submit's response, with the browser's cookies after the choice is saved
 */
export const acceptAnalyticsCookies = ({ server, cookie }) =>
  submitForm({
    requestUrl: '/cookies',
    server,
    formData: { analytics: 'yes', source: 'page' },
    cookie
  })
