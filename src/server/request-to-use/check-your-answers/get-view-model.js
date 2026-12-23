import { formatAddress, formatNumber } from '@defra/nrf-library'
import { getPageTitle } from '../../common/helpers/page-title.js'
import { planningTypeOptions } from '../../quote/planning-type/options.js'
import { housingOptions } from '../../quote/confirm-housing/options.js'
import { acceptLevyOptions } from '../accept-levy/options.js'
import { variationOptions } from '../variation/options.js'
import { originalCommittedOptions } from '../original-committed/options.js'
import { defraAccountUserTypeOptions } from '../defra-account-user-type/options.js'
import { changeAction } from '../helpers/change-action/index.js'
import { getRequestEmailAddress } from '../helpers/request-email-address/index.js'
import { getAddressForRelationship } from '../helpers/request-to-use-session/index.js'
import { routePath as changeAcceptLevyPath } from '../change/accept-levy/route-path.js'
import { routePath as changeVariationPath } from '../change/variation/route-path.js'
import { routePath as changeOriginalCommittedPath } from '../change/original-committed/route-path.js'
import { routePath as changeOriginalReferencePath } from '../change/original-reference/route-path.js'
import { routePath as changeEnterAddressPath } from '../change/enter-address/route-path.js'
import { routePath as readThisPath } from '../read-this/route-path.js'
import { routePath as reviewQuoteDetailsPath } from '../review-quote-details/route-path.js'
import { routePath as changeDeleteQuoteDetailsPath } from '../change/delete-quote-details/route-path.js'
import { confirmInformationOptions } from './options.js'

export const pageHeading = 'Check your answers'

// The quote journey's check your answers page has the same heading, so the
// title needs its own wording to be unique within the service.
const pageTitleText = 'Check your answers before requesting to use the levy'

const sectionHeading = 'Requesting to use the nature restoration levy'

// The user type is resolved from the Defra ID relationship when the address
// is confirmed; it cannot be changed from this page. The row shows the wording
// of the matching who are you requesting to use the levy for option.
const userTypeOptionValues = {
  individual: 'individual',
  employee: 'organisation',
  agent: 'agent'
}

/**
 * Red line boundary answer, derived from the saved boundary rather than
 * boundaryEntryType. boundaryFilename is user-controlled: it only ever flows
 * into value.text, which govukSummaryList escapes (value.html would not be).
 * @param {import('../../common/types/session.js').QuoteSessionData} quote - the quote session data
 * @returns {string} the row value for the red line boundary
 */
const boundaryAnswerText = (quote) => {
  if (quote?.boundaryFilename) {
    return quote.boundaryFilename
  }

  return quote?.boundaryGeojson ? 'Added' : 'Not added'
}

const notApplicableText = 'Not applicable'

/**
 * The planning amendment answers. The original permission rows only apply to
 * an amendment, and the reference only applies when the original permission
 * was committed to using the levy; answers saved before a later change made
 * them inapplicable are never shown. A required row whose answer is blank is
 * kept rather than dropped, although the page's route prerequisite stops it
 * rendering while one is blank. The reference only has a change link once the
 * original permission is committed: until then the committed answer's own
 * change page leads to it.
 * @param {import('../../common/types/session.js').RequestToUseSessionData} [requestToUse] - the request to use session data
 * @returns {import('../../common/types/view-model.js').SummaryListRow[]} summary list rows for the planning amendment answers
 */
const planningAmendmentRows = (requestToUse) => {
  if (requestToUse?.variation == null) {
    return []
  }

  const rows = [
    {
      key: { text: 'Amendment to an existing planning permission' },
      value: {
        text: variationOptions.find(
          (option) => option.value === requestToUse.variation
        )?.text
      },
      actions: changeAction(
        'whether the development is an amendment to an existing planning permission',
        changeVariationPath
      )
    }
  ]

  if (requestToUse.variation !== 'yes') {
    return rows
  }

  const originalCommitted =
    originalCommittedOptions.find(
      (option) => option.value === requestToUse.originalCommitted
    )?.text ?? ''

  return [
    ...rows,
    {
      key: { text: 'Original planning permission committed to the levy' },
      value: { text: originalCommitted },
      actions: changeAction(
        'whether the original planning permission was committed to using the nature restoration levy',
        changeOriginalCommittedPath
      )
    },
    {
      key: { text: 'Original NRL reference' },
      value: {
        text:
          requestToUse.originalCommitted === 'no'
            ? notApplicableText
            : (requestToUse.originalNrlReference ?? '')
      },
      ...(requestToUse.originalCommitted === 'yes' && {
        actions: changeAction(
          'original NRL reference',
          changeOriginalReferencePath
        )
      })
    }
  ]
}

/**
 * The answers given in the request to use journey itself. The agent typed the
 * developer's full name on the enter address page; everyone else's name comes
 * from their Defra ID account. Omitted rather than shown blank: a name is
 * only missing when the Defra ID profile carries none, and an individual
 * never has a business name.
 * @param {object} params
 * @param {import('../../common/types/session.js').RequestToUseSessionData} params.requestToUse - the request to use session data
 * @param {import('../../common/types/session.js').EnterAddressAnswers} [params.address] - the saved enter address answers, already checked against the signed-in relationship
 * @param {string} [params.accountFullName] - the signed-in user's own name
 * @returns {import('../../common/types/view-model.js').SummaryListRow[]} summary list rows for the request to use answers
 */
const requestToUseRows = ({ requestToUse, address, accountFullName }) => {
  const variant = requestToUse?.signin?.actualUserType
  const isAgent = variant === 'agent'
  const fullName = isAgent ? address?.fullName : accountFullName
  const businessName = requestToUse?.signin?.organisation?.organisationName
  const userTypeText = defraAccountUserTypeOptions.find(
    (option) => option.value === userTypeOptionValues[variant]
  )?.text
  // An edit from this page opens the change aliases of the enter address and
  // accept levy pages, whose back links and submits return here rather than
  // walking the journey on.

  return [
    {
      key: { text: 'Accept levy amount' },
      value: {
        text: acceptLevyOptions.find(
          (option) => option.value === requestToUse?.acceptLevy
        )?.text
      },
      actions: changeAction(
        'whether you accept the levy amount',
        changeAcceptLevyPath
      )
    },
    ...planningAmendmentRows(requestToUse),
    {
      key: { text: 'Requesting to use the levy as' },
      value: { text: userTypeText }
    },
    ...(fullName
      ? [
          {
            key: { text: 'Full name' },
            value: { text: fullName },
            ...(isAgent && {
              actions: changeAction('full name', changeEnterAddressPath)
            })
          }
        ]
      : []),
    ...(businessName
      ? [
          {
            key: { text: 'Developer business name' },
            value: { text: businessName }
          }
        ]
      : []),
    {
      key: { text: 'Address' },
      value: { html: formatAddress(address) },
      actions: changeAction('address', changeEnterAddressPath)
    }
  ].filter((row) => row.value.text != null || row.value.html != null)
}

/**
 * The saved quote's own answers, read-only: changes go through the review
 * and amend page, linked below the list. Housing units only apply when the
 * development has housing. The email address is the one the request is made
 * under, as getRequestEmailAddress gives it.
 * @param {object} params
 * @param {import('../../common/types/session.js').QuoteSessionData} [params.quote] - the quote session data saved when the quote was created
 * @param {string | undefined} [params.emailAddress] - the email address the request is made under
 * @returns {import('../../common/types/view-model.js').SummaryListRow[]} summary list rows for the quote's development details
 */
const developmentDetailsRows = ({ quote, emailAddress }) =>
  [
    {
      key: { text: 'Planning permission type' },
      value: {
        text: planningTypeOptions.find(
          (option) => option.value === quote?.planningType
        )?.text
      }
    },
    {
      key: { text: 'Housing' },
      value: {
        text: housingOptions.find((option) => option.value === quote?.isHousing)
          ?.text
      }
    },
    ...(quote?.isHousing === 'yes'
      ? [
          {
            key: { text: 'Number of housing units' },
            value: { text: formatNumber(quote?.housingUnits) }
          }
        ]
      : []),
    {
      key: { text: 'Red line boundary' },
      value: { text: boundaryAnswerText(quote) }
    },
    {
      key: { text: 'Email address' },
      value: { text: emailAddress }
    }
  ].filter((row) => row.value.text != null)

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {import('../../common/types/view-model.js').ViewModel} view model for the check your answers page
 */
export default function getViewModel({ session, signedInUser } = {}) {
  const requestToUse = session?.requestToUse
  const address = getAddressForRelationship({
    requestToUse,
    currentRelationshipId: signedInUser?.currentRelationshipId
  })

  return {
    pageTitle: getPageTitle(pageTitleText),
    pageHeading,
    sectionHeading,
    backLinkPath: readThisPath,
    rows: requestToUseRows({
      requestToUse,
      address,
      accountFullName: signedInUser?.displayName
    }),
    developmentDetailsRows: developmentDetailsRows({
      quote: session?.quote,
      emailAddress: getRequestEmailAddress({
        signedInUser,
        quote: session?.quote
      })
    }),
    confirmInformationOptions,
    reviewQuotePath: reviewQuoteDetailsPath,
    // The Delete quote details link opens the delete page's change alias,
    // whose back link and Cancel link return here.
    deleteQuotePath: changeDeleteQuoteDetailsPath
  }
}
