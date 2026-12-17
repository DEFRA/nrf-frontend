import { routePath as enterAddressPath } from '../../../server/request-to-use/enter-address/route-path.js'
import { routePath as reviewDetailsPath } from '../../../server/request-to-use/review-details/route-path.js'
import { routePath as readThisPath } from '../../../server/request-to-use/read-this/route-path.js'
import { routePath as checkYourAnswersPath } from '../../../server/request-to-use/check-your-answers/route-path.js'
import { routePath as confirmationPath } from '../../../server/request-to-use/confirmation/route-path.js'
import { routePath as commitmentCertificatePath } from '../../../server/request-to-use/commitment-certificate/route-path.js'

// Request to use pages from the enter address page onwards, where the user is signed in
const signOutPaths = new Set([
  enterAddressPath,
  reviewDetailsPath,
  readThisPath,
  checkYourAnswersPath,
  confirmationPath
])

// Pages whose path has a parameter, so they are matched on the route's path
const signOutRoutePaths = new Set([commitmentCertificatePath])

/**
 * @param {import('@hapi/hapi').Request} [request]
 * @returns {boolean} whether the service navigation has a sign out button: when signed in, on the enter address page, the pages after it and the commitment certificate page
 */
export function showsSignOut(request) {
  const isAuthenticated = request?.auth?.credentials?.isAuthenticated || false

  return (
    isAuthenticated &&
    (signOutPaths.has(request?.path) ||
      signOutRoutePaths.has(request?.route?.path))
  )
}
