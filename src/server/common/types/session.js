// JSDoc typedefs for the journey session namespaces. The module has no
// runtime code.

/**
 * The quote journey's answers, also seeded from a saved quote in the request
 * to use journey.
 * @typedef {object} QuoteSessionData
 * @property {string | null} [planningType]
 * @property {string | null} [isHousing]
 * @property {string | null} [boundaryEntryType]
 * @property {import('./boundary.js').BoundaryCheck | null} [boundaryGeojson]
 * @property {string | null} [boundaryFilename]
 * @property {number | string | null} [housingUnits]
 * @property {string | null} [email]
 * @property {boolean} [disableAnalyticsAudit]
 */

/**
 * The enter address answers.
 * @typedef {object} EnterAddressAnswers
 * @property {string} [fullName] only an agent types one
 * @property {string} addressLine1
 * @property {string} [addressLine2]
 * @property {string} townOrCity
 * @property {string} [county]
 * @property {string} postcode
 */

/**
 * The request to use journey's own answers.
 * @typedef {object} RequestToUseSessionData
 * @property {string} [nrlReference]
 * @property {string} [originalNrlReference]
 * @property {boolean} [originalBoundaryMatched] whether the current boundary matched the original reference's
 * @property {number} [originalHousingUnits] the housing units on the original commitment certificate, saved with the original reference
 * @property {import('../services/nrf-impact-assessor.js').LevyCalculation} [levy]
 * @property {string} [acceptLevy]
 * @property {string} [variation]
 * @property {string} [originalCommitted]
 * @property {{ intendedUserType?: string, checkEmail?: 'continue' | 'different-email', continuedWithEmail?: string, actualUserType?: 'individual' | 'employee' | 'agent', organisation?: { organisationName?: string, organisationId?: string }, relationshipId?: string }} [signin]
 * @property {EnterAddressAnswers} [address]
 * @property {ReassessImpactFlag} [reassessImpact] set once the housing units or boundary change
 */

/**
 * Records that the housing units or the boundary changed in request to use.
 * @typedef {object} ReassessImpactFlag
 * @property {boolean} boundaryChanged whether the boundary, not only the units, changed
 */

/**
 * @typedef {object} RetrieveQuoteSessionData
 * @property {string | null} [hasNrlReference]
 * @property {string | null} [nrlReference]
 * @property {string | null} [email]
 */

/**
 * The private beta access page's state.
 * @typedef {object} PrivateBetaSessionData
 * @property {string | null} [redirectTo] the in-service page to send the user on to once they have entered an email address
 */

/**
 * @typedef {object} ManageSessionData
 * @property {string} [whatWouldYouLikeToDo]
 */

export {}
