import { config } from '../../config/config.js'
import { defraIdAccountEmail } from './mock-user.js'
import { fullQuote } from './quote.js'

/** An email address on the private beta invite list. */
export const invitedEmail = fullQuote.email.address

/** An email address that is not on the private beta invite list. */
export const uninvitedEmail = defraIdAccountEmail

/** The cookie that holds a browser's private beta access, as the service sets it. */
export const accessCookieName = 'private-beta-access'

/** The 3 hours the access cookie lasts, as its Set-Cookie header gives them. */
export const accessCookieLifetime = '; Max-Age=10800;'

/**
 * The period an invited email address gives private beta access for, as the
 * config sets it. Read on each call, so a test that changes the setting sees
 * the new value.
 * @returns {number} milliseconds
 */
export const accessTtlMs = () => config.get('privateBeta.accessTtl')
