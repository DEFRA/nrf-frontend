import joi from 'joi'

import { buildFrontendUrl } from '../common/helpers/build-frontend-url.js'
import { SIGNED_OUT_PATH } from './auth-urls.js'

/**
 * A hidden field of a sign-out form.
 * @typedef {object} SignOutFormField
 * @property {string} name
 * @property {string | undefined} value
 */

/**
 * The parameters Defra ID's end session endpoint takes, as hidden form fields.
 * They travel in a form's body rather than a URL because the id token can make
 * a URL too long for the proxies in between.
 * @param {Pick<import('../plugins/defra-identity.js').UserSession, 'idToken' | 'signOutState'>} credentials - the signed-in user's id token and sign-out state
 * @returns {SignOutFormField[]} the fields, in the order Defra ID documents them
 */
export const getSignOutFormFields = ({ idToken, signOutState }) => [
  { name: 'id_token_hint', value: idToken },
  {
    name: 'post_logout_redirect_uri',
    value: buildFrontendUrl(SIGNED_OUT_PATH)
  },
  { name: 'state', value: signOutState }
]

// Generous: an id token grows with each organisation the user is linked to
const ID_TOKEN_MAX_LENGTH = 16384
// A JWT: header, payload and signature, each base64url
const ID_TOKEN_PATTERN = /^[\w-]+\.[\w-]+\.[\w-]+$/
// 16 random bytes, base64url, as createUserSession makes it
const SIGN_OUT_STATE_PATTERN = /^[\w-]{22}$/

/**
 * Joi keys for the sign-out fields, for any form that carries them.
 * @returns {Record<string, import('joi').Schema>} the keys, for joi.object
 */
export const signOutFormFieldKeys = () => ({
  id_token_hint: joi
    .string()
    .max(ID_TOKEN_MAX_LENGTH)
    .pattern(ID_TOKEN_PATTERN),
  post_logout_redirect_uri: joi
    .string()
    .valid(buildFrontendUrl(SIGNED_OUT_PATH)),
  state: joi.string().pattern(SIGN_OUT_STATE_PATTERN).allow('')
})
