import { getPageTitle } from '../../common/helpers/page-title.js'
import { planningTypeOptions } from '../../quote/planning-type/options.js'
import { housingOptions } from '../../quote/confirm-housing/options.js'
import { routePath as changePlanningTypePath } from '../change/planning-type/route-path.js'
import { routePath as changeConfirmHousingPath } from '../change/confirm-housing/route-path.js'
import { routePath as changeUnitNumberPath } from '../change/unit-number/route-path.js'
import { routePath as changeBoundaryTypePath } from '../change/boundary-type/route-path.js'

/**
 * Change actions link to the change alias for that answer; rows without one
 * yet keep the placeholder href.
 * @param {string} visuallyHiddenText - row name announced to screen readers
 * @param {string} [href='#'] - the change page for this row
 * @returns {object} summary list actions for one row
 */
const changeAction = (visuallyHiddenText, href = '#') => ({
  items: [{ href, text: 'Change', visuallyHiddenText }]
})

/**
 * Red line boundary answer, derived from the saved boundary rather than
 * boundaryEntryType: the change boundary type page persists the chosen entry
 * type before any boundary of that kind exists, so an abandoned change must
 * not relabel the row. boundaryFilename is user-controlled: it only ever
 * flows into value.text, which govukSummaryList escapes (value.html would
 * not be).
 * @param {object} data - the quote session data
 * @returns {{text: string, visuallyHiddenText: string}} the row value and the change link hidden text
 */
const boundaryAnswer = (data) => {
  if (data?.boundaryFilename) {
    return {
      text: data.boundaryFilename,
      visuallyHiddenText: 'uploaded red line boundary'
    }
  }

  return {
    text: data?.boundaryGeojson ? 'Added' : 'Not added',
    visuallyHiddenText: 'red line boundary'
  }
}

/**
 * The email address the request is made under: the signed-in Defra ID
 * account's, or the quote's own until the user signs in. A signed-in profile
 * without an email leaves the row out rather than show the quote's.
 * @param {object} params
 * @param {import('../../common/helpers/get-signed-in-user.js').SignedInUser} [params.signedInUser] - undefined when signed out
 * @param {object} [params.quote] - the quote session data
 * @returns {string | undefined} the row value
 */
const emailAddress = ({ signedInUser, quote }) =>
  signedInUser ? signedInUser.email : quote?.email

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {object} view model for the review and amend the quote details page
 */
export default function getViewModel({ session, signedInUser } = {}) {
  // The quote answers plus the NRL reference the heading names, which lives in
  // the request to use session rather than the quote session.
  const data = {
    ...session?.quote,
    nrlReference: session?.requestToUse?.nrlReference
  }
  const pageHeading = `Review and amend the quote details for ${data?.nrlReference}`
  const boundary = boundaryAnswer(data)

  const rows = [
    {
      key: { text: 'Planning permission type' },
      value: {
        text: planningTypeOptions.find(
          (option) => option.value === data?.planningType
        )?.text
      },
      actions: changeAction('planning permission type', changePlanningTypePath)
    },
    {
      key: { text: 'Housing' },
      value: {
        text: housingOptions.find((option) => option.value === data?.isHousing)
          ?.text
      },
      actions: changeAction(
        'whether you are developing housing',
        changeConfirmHousingPath
      )
    },
    // Housing units only apply when the development has housing.
    ...(data?.isHousing === 'yes'
      ? [
          {
            key: { text: 'Number of housing units' },
            value: { text: data?.housingUnits },
            actions: changeAction(
              'number of housing units',
              changeUnitNumberPath
            )
          }
        ]
      : []),
    {
      key: { text: 'Red line boundary' },
      value: { text: boundary.text },
      actions: changeAction(boundary.visuallyHiddenText, changeBoundaryTypePath)
    },
    // No change action: the email address cannot be changed from this page.
    {
      key: { text: 'Email address' },
      value: { text: emailAddress({ signedInUser, quote: session?.quote }) }
    }
  ].filter((row) => row.value.text != null)

  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    rows
  }
}
