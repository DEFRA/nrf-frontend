import { getByRole } from '@testing-library/dom'

import { loadPage } from './load-page.js'

/**
 * The sign-out fields a page's form holds, as the browser would post them:
 * every hidden input but the CSRF token, so a field added later is posted and
 * asserted too. Hidden inputs have no role or label, so they are found by type.
 * @param {HTMLFormElement} form
 * @returns {import('./sign-out-through-defra-id.js').SignOutFormData} the fields' values
 */
export const getSignOutFormData = (form) =>
  Object.fromEntries(
    [...form.querySelectorAll('input[type="hidden"]')]
      .filter(({ name }) => name !== 'csrfToken')
      .map(({ name, value }) => [name, value])
  )

/**
 * The header's sign-out form, found from its button.
 * @param {Document} document
 * @returns {HTMLFormElement | null}
 */
export const getHeaderSignOutForm = (document) =>
  getByRole(document, 'button', { name: 'Sign out' }).closest('form')

/**
 * Loads a signed-in page and reads the sign-out fields from its header form.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.cookie - the signed-in session cookie
 * @param {string} params.requestUrl - a page that shows the sign out button
 * @returns {Promise<{ form: HTMLFormElement | null, formData: import('./sign-out-through-defra-id.js').SignOutFormData }>} the form and its sign-out fields
 */
export const readHeaderSignOutForm = async ({ server, cookie, requestUrl }) => {
  const document = await loadPage({ requestUrl, server, cookie })
  const form = getHeaderSignOutForm(document)
  return { form, formData: getSignOutFormData(form) }
}
