import { getDisplayName } from '../../../common/helpers/get-organisation-heading-data.js'

/**
 * The request to use answers the backend saves with the commitment certificate.
 * @typedef {object} RequestToUseAnswers
 * @property {{ defraId: string, email: string, firstName: string, lastName: string }} user
 * @property {{ defraId: string, name: string, relationshipType: 'employee' | 'agent' }} [organisation] absent for an individual
 * @property {string} developerFullName
 * @property {{ addressLine1: string, addressLine2: string, townOrCity: string, county: string, postcode: string }} address
 * @property {{ isAmendment: boolean, isOriginalNrl?: boolean, originalNrlReference?: string }} amendment
 * @property {{ planningType: string | undefined }} quote undefined when the quote session has gone, which the backend rejects
 * @property {ReassessImpact} [reassessImpact] only when the housing units or boundary changed
 */

/**
 * Asks the backend to assess the impact again, with the new boundary when it
 * changed.
 * @typedef {object} ReassessImpact
 * @property {{ boundaryEntryType: string, boundaryGeojson: BoundaryCheckPayload, boundaryFilename?: string }} [boundary]
 */

/**
 * The boundary check fields the backend accepts for a new boundary.
 * @typedef {Pick<import('../../../common/types/boundary.js').BoundaryCheck, 'intersectingEdps' | 'intersectingExcludedAreas' | 'boundaryGeometryWgs84' | 'boundaryMetadata' | 'boundaryGeometryOriginal'>} BoundaryCheckPayload
 */

/**
 * @typedef {object} AmendmentSessionAnswers
 * @property {string} [variation]
 * @property {string} [originalCommitted]
 * @property {string} [originalNrlReference]
 * @property {boolean} [originalBoundaryMatched]
 */

/**
 * The request to use session's snapshot of who signed in, taken when the
 * address was confirmed.
 * @typedef {object} SignInSnapshot
 * @property {'individual' | 'employee' | 'agent'} [actualUserType]
 * @property {{ organisationId?: string, organisationName?: string }} [organisation]
 */

/**
 * The fields of the Defra ID profile in the auth credentials that the answers
 * are built from.
 * @typedef {object} DefraIdProfile
 * @property {string} id - the Defra ID user id (the token's sub claim)
 * @property {string} email
 * @property {string} [name]
 * @property {string} [firstName]
 * @property {string} [lastName]
 */

/**
 * @param {DefraIdProfile} profile
 * @returns {RequestToUseAnswers['user']}
 */
const toUser = (profile) => ({
  defraId: profile.id,
  email: profile.email,
  firstName: profile.firstName ?? '',
  lastName: profile.lastName ?? ''
})

/**
 * The developer's organisation, from the snapshot taken when the address was
 * confirmed: an employee's employer, or the developer an agent acts for. An
 * individual has none, and neither does a snapshot without the organisation's
 * id and name, which the backend needs to save it.
 * @param {SignInSnapshot} [signin]
 * @returns {RequestToUseAnswers['organisation'] | undefined}
 */
const toOrganisation = (signin) => {
  const { actualUserType, organisation } = signin ?? {}
  const { organisationId, organisationName } = organisation ?? {}
  if (
    (actualUserType !== 'employee' && actualUserType !== 'agent') ||
    !organisationId ||
    !organisationName
  ) {
    return undefined
  }
  return {
    defraId: organisationId,
    name: organisationName,
    relationshipType: actualUserType
  }
}

/**
 * Only the amendment answers that apply: the session can still hold answers
 * given before the user changed an earlier one, and the backend rejects those.
 * @param {AmendmentSessionAnswers} requestToUse - the request to use session data
 * @returns {RequestToUseAnswers['amendment']}
 */
export const toAmendment = ({
  variation,
  originalCommitted,
  originalNrlReference
}) => {
  if (variation !== 'yes') {
    return { isAmendment: false }
  }
  if (originalCommitted !== 'yes') {
    return { isAmendment: true, isOriginalNrl: false }
  }
  return { isAmendment: true, isOriginalNrl: true, originalNrlReference }
}

/**
 * Only the boundary check fields the backend accepts: the session copy can
 * carry others, such as the uploaded file name.
 * @param {import('../../../common/types/boundary.js').BoundaryCheck} boundaryGeojson
 * @returns {BoundaryCheckPayload}
 */
const toBoundaryCheckPayload = ({
  intersectingEdps,
  intersectingExcludedAreas,
  boundaryGeometryWgs84,
  boundaryMetadata,
  boundaryGeometryOriginal
}) => ({
  intersectingEdps,
  intersectingExcludedAreas,
  boundaryGeometryWgs84,
  boundaryMetadata,
  boundaryGeometryOriginal
})

/**
 * The re-assessment to request, when the housing units or boundary changed:
 * the saved boundary goes with it only when it was the boundary that changed.
 * The type comes from the file name, as on the review page, because the
 * boundary type answer is saved before the new boundary and an abandoned
 * change leaves it out of step. A changed boundary is always in the quote
 * session, as check your answers needs complete answers.
 * @param {object} params
 * @param {import('../../../common/types/session.js').ReassessImpactFlag} [params.reassessImpact] - the request to use session's flag
 * @param {import('../../../common/types/session.js').QuoteSessionData | null} params.quote - the quote session data
 * @returns {ReassessImpact | undefined}
 */
export const toReassessImpact = ({ reassessImpact, quote }) => {
  if (!reassessImpact) {
    return undefined
  }
  if (!reassessImpact.boundaryChanged || !quote?.boundaryGeojson) {
    return {}
  }
  const { boundaryGeojson, boundaryFilename } = quote
  const payload = toBoundaryCheckPayload(boundaryGeojson)
  return {
    boundary: boundaryFilename
      ? {
          boundaryEntryType: 'upload',
          boundaryGeojson: payload,
          boundaryFilename
        }
      : { boundaryEntryType: 'draw', boundaryGeojson: payload }
  }
}

/**
 * The original NRL reference the capacity check sends, so only the units the
 * amendment adds are checked: only for an amendment of a committed original
 * whose boundary matched the current one.
 * @param {AmendmentSessionAnswers} requestToUse - the request to use session data
 * @returns {string | undefined}
 */
export const getCapacityOriginalReference = (requestToUse) =>
  requestToUse.originalBoundaryMatched
    ? toAmendment(requestToUse).originalNrlReference
    : undefined

/**
 * Builds the request to use answers from the session and the signed-in Defra
 * ID profile. An agent types the developer's name; everyone else's comes from
 * their Defra ID account.
 * @param {object} params
 * @param {AmendmentSessionAnswers & { signin?: SignInSnapshot, reassessImpact?: import('../../../common/types/session.js').ReassessImpactFlag }} params.requestToUse - the request to use session data
 * @param {RequestToUseAnswers['address'] & { fullName: string }} params.address - the saved enter address answers, already checked against the signed-in relationship
 * @param {import('../../../common/types/session.js').QuoteSessionData | null} params.quote - the quote session data
 * @param {DefraIdProfile} params.profile
 * @returns {RequestToUseAnswers}
 */
export function buildRequestToUseAnswers({
  requestToUse,
  address,
  quote,
  profile
}) {
  const { fullName, ...addressLines } = address
  const isAgent = requestToUse.signin?.actualUserType === 'agent'
  const organisation = toOrganisation(requestToUse.signin)
  const reassessImpact = toReassessImpact({
    reassessImpact: requestToUse.reassessImpact,
    quote
  })

  return {
    user: toUser(profile),
    ...(organisation && { organisation }),
    developerFullName: isAgent ? fullName : getDisplayName(profile),
    address: addressLines,
    amendment: toAmendment(requestToUse),
    quote: { planningType: quote?.planningType },
    ...(reassessImpact && { reassessImpact })
  }
}
