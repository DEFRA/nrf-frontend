import { fullQuote, originalNrlReference } from './quote.js'
import { boundaryGeojson } from './boundary-geojson.js'
import { recalculatedLevy } from './levy.js'
import { quoteBoundarySession } from './boundary-session.js'

export const requestToUseJourneySession = {
  manage: { whatWouldYouLikeToDo: 'request-to-use' },
  retrieveQuote: {}
}

export const quoteJourneySession = {
  manage: { whatWouldYouLikeToDo: 'quote' }
}

// Answers left from an earlier journey, so a helper that starts a fresh
// session can be shown to clear or replace them.
export const staleJourneySession = {
  manage: { whatWouldYouLikeToDo: 'quote' },
  quote: { planningType: 'other', housingUnits: 7 },
  retrieveQuote: { hasNrlReference: 'yes', nrlReference: originalNrlReference },
  requestToUse: { nrlReference: originalNrlReference },
  ...quoteBoundarySession
}

export const reviewQuoteSession = {
  quote: {
    planningType: 'full-planning-permission',
    isHousing: 'yes',
    housingUnits: 42,
    boundaryEntryType: 'draw',
    boundaryGeojson,
    boundaryFilename: null,
    email: 'test@example.com'
  },
  requestToUse: { nrlReference: fullQuote.reference }
}

export const acceptLevySession = {
  ...reviewQuoteSession,
  requestToUse: { ...reviewQuoteSession.requestToUse, levy: recalculatedLevy }
}

// The full session state magic link redemption leaves behind, plus keys from
// earlier steps that a successful delete must also wipe
export const redeemedQuoteSession = {
  ...reviewQuoteSession,
  retrieveQuote: { nrlReference: fullQuote.reference },
  pendingUploadId: 'an-upload-key-clearJourneySessions-removes'
}
