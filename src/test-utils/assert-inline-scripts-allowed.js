import { JSDOM } from 'jsdom'

/**
 * Asserts every inline script on the page carries the nonce that the
 * response's content security policy allows.
 * @param {import('@hapi/hapi').ServerInjectResponse} response - the page response
 */
export const assertInlineScriptsAllowed = ({ payload, headers }) => {
  const nonce = /script-src [^;]*'nonce-([^']+)'/.exec(
    headers['content-security-policy']
  )?.[1]
  expect(nonce).toBeTruthy()

  const { document } = new JSDOM(payload).window
  const inlineScripts = [...document.querySelectorAll('script:not([src])')]
  expect(inlineScripts).not.toHaveLength(0)
  inlineScripts.forEach((script) =>
    expect(script).toHaveAttribute('nonce', nonce)
  )
}
