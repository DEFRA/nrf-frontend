import { submitForm } from './submit-form.js'

/**
 * Submits an email address on the private beta access page, as a user who has
 * just been asked for one, and gives the browser's cookies for the requests
 * that follow. The backend's check of the invite list must be stubbed first.
 * @param {{ server: import('@hapi/hapi').Server, email: string, cookie?: string | null }} params cookie: the session the access page redirected from, when there was one
 * @returns {Promise<import('./submit-form.js').SubmitFormResult>} the redirect response and the cookies after it
 */
export const enterPrivateBetaEmail = ({ server, email, cookie }) =>
  submitForm({
    requestUrl: '/private-beta-signup',
    server,
    formData: { email },
    cookie
  })
