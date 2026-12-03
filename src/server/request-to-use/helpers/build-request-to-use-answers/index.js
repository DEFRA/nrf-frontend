import { getDisplayName } from '../../../common/helpers/get-organisation-heading-data.js'

/**
 * The request to use answers the backend saves with the commitment certificate.
 * @typedef {object} RequestToUseAnswers
 * @property {string} developerFullName
 * @property {{ addressLine1: string, addressLine2: string, townOrCity: string, county: string, postcode: string }} address
 * @property {{ isAmendment: boolean, isOriginalNrl?: boolean, originalNrlReference?: string }} amendment
 * @property {{ planningType: string | undefined }} quote undefined when the quote session has gone, which the backend rejects
 */

/**
 * @typedef {object} AmendmentSessionAnswers
 * @property {string} [variation]
 * @property {string} [originalCommitted]
 * @property {string} [originalNrlReference]
 */

/**
 * Only the amendment answers that apply: the session can still hold answers
 * given before the user changed an earlier one, and the backend rejects those.
 * @param {AmendmentSessionAnswers} requestToUse - the request to use session data
 * @returns {RequestToUseAnswers['amendment']}
 */
const toAmendment = ({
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
 * Builds the request to use answers from the session and the signed-in Defra
 * ID profile. An agent types the developer's name; everyone else's comes from
 * their Defra ID account.
 * @param {object} params
 * @param {AmendmentSessionAnswers & { signin?: { actualUserType?: string } }} params.requestToUse - the request to use session data
 * @param {RequestToUseAnswers['address'] & { fullName: string }} params.address - the saved enter address answers, already checked against the signed-in relationship
 * @param {{ planningType?: string } | null} params.quote - the quote session data
 * @param {{ name?: string, firstName?: string, lastName?: string }} params.profile - the Defra ID profile from the auth credentials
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

  return {
    developerFullName: isAgent ? fullName : getDisplayName(profile),
    address: addressLines,
    amendment: toAmendment(requestToUse),
    quote: { planningType: quote?.planningType }
  }
}
