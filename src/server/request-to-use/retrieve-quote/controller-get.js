import Boom from '@hapi/boom'
import { QUOTE_ACCESS_STATUS } from '@defra/nrf-library'
import {
  getQuoteFromBackend,
  redeemEmailQuoteLinkToken
} from '../../common/services/nrf-backend.js'
import { isPrefetchRequest } from '../../common/helpers/is-prefetch-request/index.js'
import { statusCodes } from '../../common/constants/status-codes.js'
import { seedSessionFromQuote } from '../helpers/seed-session-from-quote/index.js'
import { expiredLinkSession } from '../helpers/expired-link-session/index.js'
import { startAlreadyCommittedSession } from '../helpers/start-already-committed-session/index.js'
import { routePath as reviewQuoteDetailsPath } from '../review-quote-details/route-path.js'
import { routePath as linkExpiredPath } from '../link-expired/route-path.js'
import { routePath as alreadyCommittedPath } from '../already-committed/route-path.js'
import { isCommittedQuote } from '../../common/helpers/is-committed-quote.js'

/**
 * Reads the quote a magic link is for. An expired link only needs the quote to
 * find out whether it is committed, so a failed read gives null rather than
 * stopping the user from reaching the link expired page.
 * @param {{ reference: string, accessStatus: string }} params
 * @returns {Promise<import('../../common/types/backend-quote.js').BackendQuote | null>} the quote, or null when it could not be read for an expired link
 */
const readLinkedQuote = async ({ reference, accessStatus }) => {
  try {
    const { payload } = await getQuoteFromBackend({ reference })
    return payload
  } catch (error) {
    // getQuoteFromBackend has already logged the error.
    if (accessStatus === QUOTE_ACCESS_STATUS.expired) {
      return null
    }
    throw error
  }
}

// Handles the magic link in the retrieve your quote email (see the backend
// email-quote-link endpoint that sends it).
export const retrieveQuoteEmailLinkGetController = {
  async handler(request, h) {
    // A previewer or scanner must not spend the single-use link.
    if (isPrefetchRequest(request)) {
      return h.response().code(statusCodes.ok)
    }

    const { reference, token } = request.params

    const accessStatus = await redeemEmailQuoteLinkToken({ reference, token })

    // An unknown reference and a wrong token get the same page, so a visitor
    // cannot tell whether a quote exists.
    if (
      accessStatus !== QUOTE_ACCESS_STATUS.valid &&
      accessStatus !== QUOTE_ACCESS_STATUS.expired
    ) {
      return Boom.notFound()
    }

    const quote = await readLinkedQuote({ reference, accessStatus })

    // Checked before expiry: a committed quote cannot be reviewed or requested
    // again, so a new link would be of no use.
    if (isCommittedQuote(quote)) {
      startAlreadyCommittedSession({ request, reference })
      return h.redirect(alreadyCommittedPath).code(statusCodes.found)
    }

    if (accessStatus === QUOTE_ACCESS_STATUS.expired) {
      // The expired link is the proof that lets the user ask for a new one.
      expiredLinkSession.save(request, { reference, token })
      return h.redirect(linkExpiredPath).code(statusCodes.found)
    }

    seedSessionFromQuote({ request, quote })

    return h.redirect(reviewQuoteDetailsPath).code(statusCodes.found)
  }
}
