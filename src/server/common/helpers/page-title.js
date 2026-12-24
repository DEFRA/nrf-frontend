import { config } from '../../../config/config.js'

export const getPageTitle = (prefix) => {
  const suffix = `${config.get('serviceName')} - GOV.UK`
  return prefix ? `${prefix} - ${suffix}` : suffix
}
