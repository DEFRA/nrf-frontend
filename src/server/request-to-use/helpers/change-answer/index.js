import { isDropoutPage } from '../../../quote/helpers/change-mode/index.js'
import { routePath as checkYourAnswersPath } from '../../check-your-answers/route-path.js'
import { routePath as reviewQuoteDetailsPath } from '../../review-quote-details/route-path.js'
import { routePath as applicationTypeNotAvailablePath } from '../../../quote/application-type-not-available/route-path.js'
import { routePath as notHousingPath } from '../../../quote/not-housing/route-path.js'
import { routePath as notInEdpPath } from '../../../quote/not-in-edp/route-path.js'
import { routePath as excludedAreaPath } from '../../../quote/excluded-area/route-path.js'
import { routePath as changeApplicationTypeNotAvailablePath } from '../../change/application-type-not-available/route-path.js'
import { routePath as changeNotHousingPath } from '../../change/not-housing/route-path.js'
import { routePath as changeNotInEdpPath } from '../../change/not-in-edp/route-path.js'
import { routePath as changeExcludedAreaPath } from '../../change/excluded-area/route-path.js'

/**
 * The check your answers page as a change page's back link, which every
 * change page linking back to it uses. The change flag tells that page the
 * user is backing out of an edit made from it: with an answer missing it then
 * keeps the incomplete answers error page, where a direct load is sent back to
 * the review and amend page.
 */
export const checkYourAnswersBackLinkPath = `${checkYourAnswersPath}?change=true`

/**
 * Wraps a question page's view model for its change alias: the alias serves
 * the page's own template, so the view model spreads the page's and swaps the
 * back link — an edit from the review or check your answers page returns
 * there, not to the journey's previous page.
 * @param {object} params
 * @param {string} params.backLinkPath - where the change page's back link goes
 * @param {(...args: any[]) => import('../../../common/types/view-model.js').ViewModel} params.getQuotePageViewModel - the page's view model
 * @returns {(...args: any[]) => import('../../../common/types/view-model.js').ViewModel} the change page's view model, taking the same arguments
 */
export const withBackLink =
  ({ backLinkPath, getQuotePageViewModel }) =>
  (...args) => ({
    ...getQuotePageViewModel(...args),
    backLinkPath
  })

// Quote dropout pages reachable from a change page and their request to use
// change aliases: under the /quote/ prefix the quote journey's session guard
// would bounce a request to use session to the start page, so the dropout must
// render at its alias, guarded by the review quote session instead.
export const dropoutPageAliases = new Map([
  [applicationTypeNotAvailablePath, changeApplicationTypeNotAvailablePath],
  [notHousingPath, changeNotHousingPath],
  [notInEdpPath, changeNotInEdpPath],
  [excludedAreaPath, changeExcludedAreaPath]
])

/**
 * The request to use change pages exist only in change mode — every POST
 * from one edits an answer saved by the quote journey — so the
 * save-to-session-unless-dropout wrapper treats every submission as a
 * change without needing ?change=true.
 * @returns {boolean} true
 */
export const isChangeFromReviewPage = () => true

/**
 * A saved edit returns to the review page rather than continuing the quote
 * journey. Dropout pages still win: an ineligible answer must show its
 * dropout page, at its change alias when one exists — it is not saved, so
 * backing out of the dropout returns to the review page with the previous
 * answer.
 * @param {{ nextPage: string }} params
 * @returns {string} redirect path
 */
export const redirectToReviewPageUnlessDropout = ({ nextPage }) =>
  isDropoutPage(nextPage)
    ? (dropoutPageAliases.get(nextPage) ?? nextPage)
    : reviewQuoteDetailsPath
