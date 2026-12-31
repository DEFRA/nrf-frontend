import joi from 'joi'
import {
  defraIdSchema,
  levyCalculationSchema,
  maxAddressLineLength,
  maxFullNameLength,
  requestToUseUserTypes
} from '@defra/nrf-library'
import { createSessionNamespace } from '../../../common/helpers/session-namespace/index.js'
import enterAddressValidation from '../../enter-address/form-validation.js'
import enterNrlReferenceValidation from '../../enter-nrl-reference/form-validation.js'
import acceptLevyValidation from '../../accept-levy/form-validation.js'
import originalReferenceValidation from '../../original-reference/form-validation.js'
import defraAccountUserTypeValidation from '../../defra-account-user-type/form-validation.js'
import variationValidation from '../../variation/form-validation.js'
import originalCommittedValidation from '../../original-committed/form-validation.js'
import checkEmailValidation from '../../check-email/form-validation.js'
import enterEmailValidation from '../../enter-email/form-validation.js'
import { getEnterAddressVariant } from '../get-enter-address-variant/index.js'

const nrlReference = enterNrlReferenceValidation().extract('nrlReference')

// The reference entered on the original reference page, kept apart from the
// quote's own nrlReference so the not matched page can show what was entered.
// Optional because it is not set until that page has been completed.
const originalNrlReference = originalReferenceValidation()
  .extract('originalReference')
  .optional()

// Whether the current boundary matched the original reference's. The
// reference is kept even when it did not, for the not matched pages to show,
// so this says whether it can be used.
const originalBoundaryMatched = joi.boolean().optional()

// The housing units on the original commitment certificate, for the page that
// tells the user to use it. Saved with the original reference. The backend
// sends 0 for a certificate with no units, so the rule allows it.
const originalHousingUnits = joi.number().integer().min(0).optional()

const acceptLevy = acceptLevyValidation().extract('acceptLevy').optional()

const intendedUserType = defraAccountUserTypeValidation().extract(
  'defraAccountUserType'
)

const variation = variationValidation().extract('variation').optional()

const originalCommitted = originalCommittedValidation()
  .extract('originalCommitted')
  .optional()

// The levy calculation exactly as the impact assessor returned it, so check
// your answers can send every field to the backend as the calculation history.
// The calculation date stays the string the impact assessor sent.
const levy = levyCalculationSchema.fork('calculationDate', (date) => date.raw())

// The enter address answers. The text fields are hand-written with the page
// validation's length caps (nrf-library's for the address lines), because the
// fullName rule is conditional on the hidden formVariant field, which is never
// saved. The postcode is the page's own rule, so the two cannot drift.
const maxTextLength = 255

const fullName = joi.string().max(maxFullNameLength).allow('').optional()
const addressLine1 = joi.string().max(maxAddressLineLength).allow('').optional()
const addressLine2 = joi.string().max(maxAddressLineLength).allow('').optional()
const townOrCity = joi.string().max(maxAddressLineLength).allow('').optional()
const county = joi.string().max(maxAddressLineLength).allow('').optional()
const postcode = enterAddressValidation()
  .extract('postcode')
  .allow('')
  .optional()

// A snapshot of who was submitting, taken when the address is confirmed, so
// the review page and the eventual commitment certificate record have the
// resolved account type and organisation without re-reading the claims.
const actualUserType = joi
  .string()
  .valid(...requestToUseUserTypes)
  .optional()
const organisation = joi
  .object({
    organisationName: joi.string().max(maxTextLength).allow('').optional(),
    // Empty for an individual, who has no organisation
    organisationId: defraIdSchema.allow('').optional()
  })
  .optional()

// The Defra ID relationship (the account or organisation picked in the org
// picker) the address was entered under. The address is only read back while
// it matches the signed-in relationship.
const relationshipId = joi.string().max(maxTextLength).optional()

const continuedWithEmail = enterEmailValidation().extract('email').optional()

// intendedUserType is the user's answer before signing in, kept as a record
// only. actualUserType, organisation and relationshipId come from the Defra ID
// account the user signed in with and are cleared when they switch account. So
// is checkEmail: it says the user chose to continue with that account's email
// address, which says nothing about the next account's. That address is saved
// as continuedWithEmail, and checkEmail is only read back while it is the
// signed-in account's.
const signin = joi.object({
  intendedUserType: intendedUserType.optional(),
  checkEmail: checkEmailValidation().extract('checkEmail').optional(),
  continuedWithEmail,
  actualUserType,
  organisation,
  relationshipId
})

// Set once the user saves a different number of housing units or a new
// boundary, so the commitment certificate request asks for the impact to be
// assessed again. It stays set if the answer is changed back: the impact
// assessed for the saved quote may already have been replaced by then.
// boundaryChanged says whether the boundary, not only the units, changed.
const reassessImpact = joi
  .object({ boundaryChanged: joi.boolean().required() })
  .optional()

const address = joi.object({
  fullName,
  addressLine1,
  addressLine2,
  townOrCity,
  county,
  postcode
})

export const requestToUseSession = createSessionNamespace({
  key: 'requestToUse',
  schema: joi.object({
    nrlReference,
    originalNrlReference,
    originalBoundaryMatched,
    originalHousingUnits,
    levy,
    acceptLevy,
    variation,
    originalCommitted,
    signin,
    address,
    reassessImpact
  })
})

// What saveOriginalReference saves, which no longer applies once the original
// permission is not an amendment's, or was not committed to the levy.
export const originalCommitmentKeys = [
  'originalNrlReference',
  'originalBoundaryMatched',
  'originalHousingUnits'
]

/**
 * The original NRL reference, and what the backend said about it.
 * @typedef {object} OriginalReferenceAnswer
 * @property {string} originalReference
 * @property {boolean} boundaryMatched
 * @property {number} [originalHousingUnits]
 */

/**
 * Saves the NRL reference for the original planning permission, whether the
 * current boundary matched its boundary and the housing units on its
 * commitment certificate, leaving the rest of the request to use session
 * untouched.
 * @param {import('@hapi/hapi').Request} request
 * @param {OriginalReferenceAnswer} answer
 * @returns {import('../../../common/types/session.js').RequestToUseSessionData | null} the merged request to use data
 */
export const saveOriginalReference = (request, answer) =>
  requestToUseSession.save(request, {
    originalNrlReference: answer.originalReference,
    originalBoundaryMatched: answer.boundaryMatched,
    originalHousingUnits: answer.originalHousingUnits
  })

/**
 * Saves the who are you requesting to use the levy for answer as the user's
 * intended user type, keeping any other sign in values already saved.
 * @param {import('@hapi/hapi').Request} request
 * @param {{ defraAccountUserType: string }} payload
 * @returns {import('../../../common/types/session.js').RequestToUseSessionData | null} the merged request to use data
 */
export const saveDefraAccountUserType = (request, payload) =>
  requestToUseSession.save(request, {
    signin: {
      ...requestToUseSession.get(request)?.signin,
      intendedUserType: payload.defraAccountUserType
    }
  })

/**
 * Saves the enter address answers together with a snapshot of the resolved
 * user type and the organisation, leaving the rest of the request to use
 * session untouched. The user type is resolved on the server from the Defra ID
 * relationship; the hidden formVariant field is never saved.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('../../../common/types/session.js').EnterAddressAnswers} payload
 * @returns {import('../../../common/types/session.js').RequestToUseSessionData | null} the merged request to use data
 */
export const saveEnterAddress = (request, payload) => {
  const { organisation: profileOrganisation = {}, currentRelationshipId } =
    request.auth.credentials?.profile ?? {}
  const resolvedUserType = getEnterAddressVariant({
    userRelationshipType: profileOrganisation.userRelationshipType
  })
  const { relationshipId: _previous, ...savedSignin } =
    requestToUseSession.get(request)?.signin ?? {}

  return requestToUseSession.save(request, {
    address: {
      fullName: payload.fullName ?? '',
      addressLine1: payload.addressLine1,
      addressLine2: payload.addressLine2 ?? '',
      townOrCity: payload.townOrCity,
      county: payload.county ?? '',
      postcode: payload.postcode
    },
    signin: {
      ...savedSignin,
      actualUserType: resolvedUserType,
      organisation: {
        organisationName: profileOrganisation.organisationName ?? '',
        organisationId: profileOrganisation.organisationId ?? ''
      },
      ...(currentRelationshipId && { relationshipId: currentRelationshipId })
    }
  })
}

/**
 * The saved enter address answers, but only while they were entered under the
 * Defra ID relationship the user is signed in with now. The sign in callback
 * removes such an address when another account signs in; this is the read-side
 * check, so one left behind for any other reason is never shown either.
 * @param {object} params
 * @param {import('../../../common/types/session.js').RequestToUseSessionData | null} [params.requestToUse] - the request to use session
 * @param {string} [params.currentRelationshipId] - the signed-in user's relationship
 * @returns {import('../../../common/types/session.js').EnterAddressAnswers | undefined} the saved address, or undefined when there is none for this account
 */
export const getAddressForRelationship = ({
  requestToUse,
  currentRelationshipId
}) =>
  requestToUse?.signin?.relationshipId === currentRelationshipId
    ? requestToUse?.address
    : undefined

/**
 * @param {import('@hapi/hapi').Request} request
 * @returns {import('../../../common/types/session.js').EnterAddressAnswers | undefined} the saved address for the signed-in relationship
 */
export const getAddressForCurrentAccount = (request) =>
  getAddressForRelationship({
    requestToUse: requestToUseSession.get(request),
    currentRelationshipId:
      request.auth.credentials?.profile?.currentRelationshipId
  })

/**
 * Whether a levy is saved with every field the commitment certificate request
 * needs. A levy priced by an earlier release has no EDP, so it counts as no
 * levy and the review page prices a new one.
 * @param {import('../../../common/types/session.js').RequestToUseSessionData | null} [requestToUse] - the request to use session data
 * @returns {boolean}
 */
export const hasCompleteLevy = (requestToUse) =>
  Boolean(requestToUse?.levy) &&
  levy.validate(requestToUse.levy).error === undefined

/**
 * The re-assessment to record after a change: a boundary change is never
 * forgotten by a later units change.
 * @param {object} params
 * @param {import('../../../common/types/session.js').ReassessImpactFlag} [params.previous] - the flag already saved
 * @param {boolean} params.boundaryChanged - whether it was the boundary that changed
 * @returns {import('../../../common/types/session.js').ReassessImpactFlag}
 */
const toReassessImpactFlag = ({ previous, boundaryChanged }) => ({
  boundaryChanged: Boolean(previous?.boundaryChanged) || boundaryChanged
})

/**
 * Clears the levy calculation and the accepted levy, so a changed answer
 * cannot be submitted with the levy priced before it. Without a levy, the
 * pages after the review page send the user back to it to price a new one.
 * A changed housing units answer or boundary is also recorded, in the same
 * save, so the commitment certificate request asks for the impact to be
 * assessed again. A new boundary must be compared with the original
 * reference's again, so whether the old one matched is cleared.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request
 * @param {'housingUnits' | 'boundaryGeojson'} [params.changedAnswer] - the quote answer that changed, when it was one the impact depends on
 * @returns {void}
 */
export const clearLevy = ({ request, changedAnswer }) => {
  const levyKeys = ['levy', 'acceptLevy']
  if (!changedAnswer) {
    requestToUseSession.save(request, {}, { discard: levyKeys })
    return
  }
  const boundaryChanged = changedAnswer === 'boundaryGeojson'
  requestToUseSession.save(
    request,
    {
      reassessImpact: toReassessImpactFlag({
        previous: requestToUseSession.get(request)?.reassessImpact,
        boundaryChanged
      })
    },
    {
      discard: boundaryChanged
        ? [...levyKeys, 'originalBoundaryMatched']
        : levyKeys
    }
  )
}

/**
 * Clears what belongs to the Defra ID account the user signed in with (the
 * address, the organisation and the resolved user type), keeping the intended
 * user type and every other answer.
 * @param {import('@hapi/hapi').Request} request
 * @returns {void}
 */
export const clearAccountAnswers = (request) => {
  const session = requestToUseSession.get(request)
  if (!session) {
    return
  }
  const { address: _address, signin: savedSignin, ...rest } = session
  const savedIntendedUserType = savedSignin?.intendedUserType
  requestToUseSession.clear(request)
  requestToUseSession.save(request, {
    ...rest,
    ...(savedIntendedUserType && {
      signin: { intendedUserType: savedIntendedUserType }
    })
  })
}
