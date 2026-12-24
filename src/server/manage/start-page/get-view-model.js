import { getPageTitle } from '../../common/helpers/page-title.js'
import { config } from '../../../config/config.js'

export default function () {
  return {
    pageTitle: getPageTitle(),
    pageHeading: config.get('serviceName')
  }
}
