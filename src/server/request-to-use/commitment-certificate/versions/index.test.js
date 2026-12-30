import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { currentTemplateVersion, templateVersions } from './index.js'

// A certificate keeps the wording it was created with, so a wording change is
// a new version with its own fingerprint here. Change an existing fingerprint
// only to correct that version for every certificate that already uses it.
const fingerprints = {
  1: '9b04ffe7fa7e1871989f4134baf595fe87405885576bfe3153863bd9f14a8783'
}

/**
 * @param {string} version
 * @returns {string} a hash of the version's template and view model, the same whatever line endings Git checks out
 */
const getFingerprint = (version) => {
  const hash = createHash('sha256')
  for (const file of ['index.njk', 'get-view-model.js']) {
    const url = new URL(`./v${version}/${file}`, import.meta.url)
    hash.update(readFileSync(url, 'utf8').replaceAll('\r\n', '\n'))
  }
  return hash.digest('hex')
}

describe('Commitment certificate template versions', () => {
  it('should have a fingerprint for every version', () => {
    expect([...templateVersions.keys()].map(String)).toEqual(
      Object.keys(fingerprints)
    )
  })

  it.each(Object.entries(fingerprints))(
    'should not have changed the template or view model of version %s',
    (version, fingerprint) => {
      expect(getFingerprint(version)).toBe(fingerprint)
    }
  )

  it('should give new certificates the latest version', () => {
    expect(currentTemplateVersion).toBe(Math.max(...templateVersions.keys()))
  })
})
