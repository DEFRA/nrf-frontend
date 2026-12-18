import { config } from '../../config/config.js'
import { defraIdAccountEmail } from './mock-user.js'
import { fullQuote } from './quote.js'

/** An email address on the private beta invite list. */
export const invitedEmail = fullQuote.email.address

/** An email address that is not on the private beta invite list. */
export const uninvitedEmail = defraIdAccountEmail

/** What each address looks like in a log line. */
export const maskedInvitedEmail = 't***@example.com'
export const maskedUninvitedEmail = 's***@example.com'

/** The cookie that holds a browser's private beta access, as the service sets it. */
export const accessCookieName = 'private-beta-access'

/**
 * The period an invited email address gives private beta access for, as the
 * config sets it. Read on each call, so a test that changes the setting sees
 * the new value.
 * @returns {number} milliseconds
 */
export const accessTtlMs = () => config.get('privateBeta.accessTtl')
