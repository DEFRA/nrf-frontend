import { describe, it, expect } from 'vitest'
import joi from 'joi'

import { getSignOutFormFields, signOutFormFieldKeys } from './sign-out-form.js'
import {
  otherSignedOutCallbackUrl,
  signOutCredentials,
  signedOutCallbackUrl
} from '../../test-utils/fixtures/sign-out.js'

describe('sign-out form', () => {
  it('holds the id token, the sign-out callback URL and the state, for Defra ID', () => {
    expect(getSignOutFormFields(signOutCredentials)).toEqual([
      { name: 'id_token_hint', value: signOutCredentials.idToken },
      { name: 'post_logout_redirect_uri', value: signedOutCallbackUrl },
      { name: 'state', value: signOutCredentials.signOutState }
    ])
  })

  it('leaves the state empty for a session made before it had one', () => {
    const fields = getSignOutFormFields({
      idToken: signOutCredentials.idToken
    })

    expect(fields.find(({ name }) => name === 'state').value).toBeUndefined()
  })

  it.each([
    ['the fields it renders', {}],
    ['an empty state', { state: '' }]
  ])('accepts %s', (_, override) => {
    const payload = {
      ...Object.fromEntries(
        getSignOutFormFields(signOutCredentials).map(({ name, value }) => [
          name,
          value
        ])
      ),
      ...override
    }

    expect(joi.object(signOutFormFieldKeys()).validate(payload).error).toBe(
      undefined
    )
  })

  it.each([
    [
      "a callback URL other than the service's",
      { post_logout_redirect_uri: otherSignedOutCallbackUrl }
    ],
    ['an id token that is not a JWT', { id_token_hint: 'not-a-jwt' }],
    [
      'a state longer than one the service makes',
      { state: `${signOutCredentials.signOutState}a` }
    ],
    ['a state with characters outside base64url', { state: '<'.repeat(22) }]
  ])('rejects %s', (_, payload) => {
    const { error } = joi.object(signOutFormFieldKeys()).validate(payload)

    expect(error).toBeDefined()
  })
})
